import type { AuthorizedUser } from '@/types';
import { settingsReader } from '@/features/admin/service/settings';
import { pastoralCareRepository as repository } from '../repository';
import { audit, memberInChurch, require } from './common';
import { redact } from './counseling';
import { NotFoundError } from '@/types/errors';
import { allowedAt } from '@/features/access/service/scope';
import { prisma } from '@/database';

const DAY = 24 * 60 * 60 * 1000;

export class PastoralDashboardService {
  async overview(user: AuthorizedUser) {
    await require(user, 'pastoral:dashboard:view');
    const UNVISITED_AFTER_DAYS = await settingsReader.get(user.churchId, 'pastoral.unvisitedAfterDays');
    const now = new Date();
    const monthAgo = new Date(now.getTime() - 30 * DAY);
    const unvisitedCutoff = new Date(now.getTime() - UNVISITED_AFTER_DAYS * DAY);
    const [byPriority, urgent, overdue, upcoming, visits30, visited, activeMembers, prayer, flagged] = await Promise.all([
      repository.openCasesByPriority(user.churchId),
      repository.urgentCases(user.churchId, 10),
      repository.countOverdueFollowUps(user.churchId, now),
      repository.upcomingFollowUps(user.churchId, now, new Date(now.getTime() + 7 * DAY), 10),
      repository.countVisitsSince(user.churchId, monthAgo),
      repository.visitedMemberIdsSince(user.churchId, unvisitedCutoff),
      repository.countActiveMembers(user.churchId),
      repository.countPrayerByStatus(user.churchId),
      repository.latestAssessmentsFlagged(user.churchId, 10),
    ]);
    const count = (rows: Array<{ _count: { _all: number } }>) => rows.reduce((sum, r) => sum + r._count._all, 0);
    const visitedIds = visited.map((row) => row.memberId);
    const unvisited = await prisma.member.findMany({ where: { churchId: user.churchId, membershipStatus: 'ACTIVE', archivedAt: null, id: { notIn: visitedIds } }, select: { id: true, firstName: true, lastName: true, membershipNumber: true, phone: true, section: { select: { name: true } } }, orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }], take: 200 });
    return {
      openCases: { total: count(byPriority), byPriority: Object.fromEntries(byPriority.map((r) => [r.priority, r._count._all])) },
      priorityCases: urgent,
      followUps: { overdue, dueThisWeek: upcoming },
      visitsLast30Days: visits30,
      unvisitedMembers: { thresholdDays: UNVISITED_AFTER_DAYS, count: Math.max(activeMembers - visited.length, 0), activeMembers, members: unvisited },
      prayerRequests: Object.fromEntries(prayer.map((r) => [r.status, r._count._all])),
      flaggedAssessments: flagged,
    };
  }

  /** One page that assembles whatever of a member's care record the viewer is allowed to see. */
  async careProfile(user: AuthorizedUser, memberId: string) {
    await require(user, 'pastoral:case:view');
    const member = await memberInChurch(user, memberId);
    if (!member) throw new NotFoundError('Member');
    const can = async (permission: string) => allowedAt(user, permission, { type: 'CHURCH', id: user.churchId });
    const [visitsAllowed, counselingAllowed, referralsAllowed, followupsAllowed, assessmentsAllowed, prayerAllowed, sacramentAllowed] = await Promise.all([
      can('pastoral:visit:view'), can('pastoral:counseling:view'), can('pastoral:referral:view'),
      can('pastoral:followup:view'), can('pastoral:assessment:view'), can('pastoral:prayer:view'), can('pastoral:sacrament:manage'),
    ]);
    const p = (allowed: boolean, load: () => Promise<unknown>, empty: unknown = null) => (allowed ? load() : Promise.resolve(empty));
    const base = { churchId: user.churchId, memberId };
    const page = { skip: 0, take: 20 };

    const [cases, visits, counseling, referrals, followUps, assessments, prayer, baptism, confirmation, lifeEvents] = await Promise.all([
      repository.memberCases(user.churchId, memberId),
      p(visitsAllowed, async () => (await repository.listVisits(base, page)).items),
      p(counselingAllowed, async () => (await repository.listCounseling(base, page)).items.map(redact)),
      p(referralsAllowed, async () => (await repository.listReferrals(base, page)).items),
      p(followupsAllowed, async () => (await repository.listFollowUps(base, page)).items),
      p(assessmentsAllowed, async () => (await repository.listAssessments(base, { skip: 0, take: 5 })).items),
      p(prayerAllowed, async () => (await repository.listPrayer({ ...base, visibility: { not: 'CONFIDENTIAL' } }, page)).items),
      p(sacramentAllowed, () => repository.findBaptismFor(user.churchId, memberId)),
      p(sacramentAllowed, () => repository.findConfirmationFor(user.churchId, memberId)),
      repository.memberLifeEvents(user.churchId, memberId),
    ]);
    await audit(user, 'PASTORAL_CARE_PROFILE_VIEWED', 'MEMBER', memberId);
    return { member, cases, visits, counseling, referrals, followUps, assessments, prayer, sacraments: { baptism, confirmation }, lifeEvents };
  }
}

export const pastoralDashboardService = new PastoralDashboardService();
