import { Prisma } from '@prisma/client';
import { logger } from '@/config/logger';
import { prisma } from '@/database';
import type { AuthorizedUser } from '@/types';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/types/errors';
import { leadershipRepository as repository } from '../repository';
import type { AssignmentListQuery, EndTermInput, StartTermInput, TermListQuery } from '../types';
import { appointmentService } from './appointments';
import { legacyLeadershipMigrationService } from './legacyMigration';

const DAY = 24 * 60 * 60 * 1000;

function require(user: AuthorizedUser, permission: string): void {
  if (!user.permissions.includes(permission)) throw new ForbiddenError(`Forbidden: ${permission} permission required`);
}

/** Optional constitutional limit on terms for one appointment; unset means no limit. */
const maxTerms = () => {
  const value = Number(process.env.LEADERSHIP_MAX_TERMS);
  return Number.isInteger(value) && value > 0 ? value : null;
};

export class LeadershipService {
  async listAssignments(user: AuthorizedUser, query: AssignmentListQuery) {
    require(user, 'leadership:term:manage');
    await legacyLeadershipMigrationService.migrateChurch(user.churchId);
    const now = new Date();
    const where: Prisma.AppointmentWhereInput = {
      churchId: user.churchId,
      ...(query.committeeId && { committeeId: query.committeeId }),
      ...(query.memberId && { memberId: query.memberId }),
      ...(query.activeOnly && { status: 'ACTIVE', termStart: { lte: now }, OR: [{ termEnd: null }, { termEnd: { gt: now } }] }),
    };
    const [rows, total] = await Promise.all([
      prisma.appointment.findMany({ where, include: { member: { select: { id: true, firstName: true, lastName: true, membershipNumber: true } }, position: { select: { name: true, mappedRoleId: true } } }, orderBy: { termStart: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      prisma.appointment.count({ where }),
    ]);
    return { items: rows.map((a) => ({ id: a.id, member: a.member, role: a.position.mappedRoleId ? { id: a.position.mappedRoleId, name: a.position.name } : null, committee: a.committeeId ? { id: a.committeeId } : null, position: a.position.name, startDate: a.termStart, endDate: a.termEnd, termCount: 1, currentTerm: a.status === 'ACTIVE' ? { id: a.id, termNumber: 1, startDate: a.termStart, plannedEndDate: a.termEnd } : null })), total, page: query.page, pageSize: query.pageSize };
  }

  async startTerm(user: AuthorizedUser, assignmentId: string, input: StartTermInput) {
    require(user, 'leadership:term:manage');
    await legacyLeadershipMigrationService.migrateChurch(user.churchId);
    let assignment = await prisma.appointment.findFirst({ where: { churchId: user.churchId, OR: [{ id: assignmentId }, { legacyAssignmentId: assignmentId }] } });
    // Older URLs name the legacy assignment, while a migrated assignment with
    // several terms has one canonical row per term. Resolve that legacy key to
    // its latest canonical history row without writing back to the old tables.
    if (!assignment) {
      const legacy = await prisma.leadershipAssignment.findFirst({ where: { id: assignmentId, churchId: user.churchId }, select: { memberId: true, roleId: true, sectionId: true } });
      if (legacy) {
        const position = await prisma.positionDefinition.findUnique({ where: { churchId_code: { churchId: user.churchId, code: `LEGACY_ROLE_${legacy.roleId}` } } });
        if (position) assignment = await prisma.appointment.findFirst({ where: { churchId: user.churchId, memberId: legacy.memberId, positionId: position.id, ...(legacy.sectionId ? { sectionId: legacy.sectionId } : {}) }, orderBy: { termStart: 'desc' } });
      }
    }
    if (!assignment) throw new NotFoundError('Appointment');
    const startDate = input.startDate ?? new Date();
    if (assignment.status === 'ACTIVE' && (!assignment.termEnd || assignment.termEnd > startDate)) throw new ConflictError('This appointment already has an active term; end it first');
    if (assignment.termEnd && startDate < assignment.termEnd) throw new ValidationError('A new term cannot start before the previous term ended');
    const limit = maxTerms();
    const priorTerms = await prisma.appointment.count({ where: { churchId: user.churchId, memberId: assignment.memberId, positionId: assignment.positionId, scopeType: assignment.scopeType, scopeId: assignment.scopeId } });
    if (limit && priorTerms >= limit) throw new ConflictError(`Term limit reached: this appointment may serve at most ${limit} term(s)`);

    try {
      const term = await prisma.appointment.create({ data: { churchId: user.churchId, memberId: assignment.memberId, positionId: assignment.positionId, scopeType: assignment.scopeType, scopeId: assignment.scopeId, sectionId: assignment.sectionId, committeeId: assignment.committeeId, department: assignment.department, termStart: startDate, termEnd: input.plannedEndDate ?? null, status: 'ACTIVE', createdBy: user.id, approvedBy: user.id, approvedAt: new Date() } });
      await appointmentService.syncGrantsForMember(assignment.memberId);
      await this.audit(user, 'LEADERSHIP_TERM_STARTED', term.id, { assignmentId, renewalOf: assignment.id });
      return term;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictError('Another term was started at the same time; refresh and retry');
      throw error;
    }
  }

  async endTerm(user: AuthorizedUser, termId: string, input: EndTermInput) {
    require(user, 'leadership:term:manage');
    await legacyLeadershipMigrationService.migrateChurch(user.churchId);
    const term = await prisma.appointment.findFirst({ where: { churchId: user.churchId, OR: [{ id: termId }, { legacyTermId: termId }] } });
    if (!term) throw new NotFoundError('Term');
    if (term.status !== 'ACTIVE') throw new ConflictError(`This term is already ${term.status.toLowerCase()}`);
    const endDate = input.endDate ?? new Date();
    if (endDate < term.termStart) throw new ValidationError('A term cannot end before it started');
    if (input.successorId) {
      if (input.successorId === term.memberId) throw new ValidationError('The successor cannot be the outgoing leader');
      if (!(await repository.findMember(user.churchId, input.successorId))) throw new ValidationError('Successor not found');
    }

    const status = input.status === 'TERMINATED' ? 'REVOKED' : 'ENDED';
    const ended = await prisma.appointment.updateMany({ where: { id: term.id, status: 'ACTIVE' }, data: { status, termEnd: endDate, ...(status === 'REVOKED' ? { revokedAt: endDate, revokedBy: user.id, revokeReason: input.notes ?? null } : {}) } });
    if (!ended.count) throw new ConflictError('This term has already been ended');
    // Do not call `revoke` here: the appointment has already been transitioned
    // above.  Keep the grant lifecycle in lockstep with the historical row.
    await prisma.scopedRoleAssignment.updateMany({
      where: { sourceType: 'APPOINTMENT', sourceId: term.id, revokedAt: null },
      data: status === 'REVOKED'
        ? { revokedAt: endDate, revokedBy: user.id }
        : { endsAt: endDate },
    });
    await this.audit(user, 'LEADERSHIP_TERM_ENDED', termId, { status: input.status, successorId: input.successorId ?? null });
    return { id: term.id, status, endDate, successorId: input.successorId ?? null };
  }

  async listTerms(user: AuthorizedUser, query: TermListQuery) {
    require(user, 'leadership:term:manage');
    await legacyLeadershipMigrationService.migrateChurch(user.churchId);
    const now = new Date();
    const status = query.status === 'COMPLETED' ? 'ENDED' : query.status === 'TERMINATED' ? 'REVOKED' : query.status;
    const where: Prisma.AppointmentWhereInput = {
      churchId: user.churchId,
      ...(status && { status }),
      ...(query.expiringWithinDays && {
        status: 'ACTIVE',
        termEnd: { gte: now, lte: new Date(now.getTime() + query.expiringWithinDays * DAY) },
      }),
    };
    const [rows, total] = await Promise.all([
      prisma.appointment.findMany({ where, include: { member: { select: { id: true, firstName: true, lastName: true, membershipNumber: true } }, position: { select: { name: true, mappedRoleId: true } } }, orderBy: { termStart: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      prisma.appointment.count({ where }),
    ]);
    return {
      items: rows.map((t) => ({
        id: t.id, assignmentId: t.id, termNumber: 1, status: t.status === 'ENDED' ? 'COMPLETED' : t.status === 'REVOKED' ? 'TERMINATED' : t.status, startDate: t.termStart, plannedEndDate: t.termEnd,
        endDate: t.status === 'ACTIVE' ? null : t.termEnd, successorId: null, notes: t.revokeReason,
        member: t.member, roleName: t.position.name, committeeName: t.committeeId, position: t.position.name,
        daysRemaining: t.status === 'ACTIVE' && t.termEnd ? Math.ceil((t.termEnd.getTime() - now.getTime()) / DAY) : null,
      })),
      total, page: query.page, pageSize: query.pageSize,
    };
  }

  private async audit(user: AuthorizedUser, action: string, entityId: string, details: Record<string, unknown>) {
    try {
      await prisma.auditLog.create({ data: { churchId: user.churchId, action, entityType: 'LEADERSHIP', entityId, actorId: user.memberId ?? user.id, changes: JSON.stringify(details) } });
    } catch (error) {
      logger.error({ err: error, action }, 'Failed to write leadership audit log');
    }
  }
}

export const leadershipService = new LeadershipService();
