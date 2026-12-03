import { Prisma } from '@prisma/client';
import type { AuthorizedUser } from '@/types';
import { ForbiddenError, NotFoundError } from '@/types/errors';
import { activeGrants, allowedAt, type ScopeType } from '@/features/access/service/scope';
import { dashboardRepository as repository } from '../repository/dashboard';

const DAY = 24 * 60 * 60 * 1000;
const money = (value: Prisma.Decimal.Value) => new Prisma.Decimal(value);
const num = (value: Prisma.Decimal) => Number(value.toFixed(2));
const monthKey = (d: Date) => d.toISOString().slice(0, 7);
const startOfMonthUtc = (d: Date, back = 0) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1));
const weekStart = (d: Date) => {
  const day = d.getUTCDay();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((day + 6) % 7)));
};

type Money = { amount: Prisma.Decimal.Value };
const sum = (rows: Money[]) => rows.reduce((total, r) => total.plus(money(r.amount)), money(0));

export class DashboardService {
  /** Every block is included only if the viewer holds the permission that block needs; a missing block is null. */
  async church(user: AuthorizedUser) {
    const now = new Date();
    const [membersAllowed, eventsAllowed, financeAllowed, pastoralAllowed] = await Promise.all([
      this.allowed(user, 'member:view', 'CHURCH', user.churchId),
      this.allowed(user, 'event:view', 'CHURCH', user.churchId),
      this.allowed(user, 'finance:view', 'CHURCH', user.churchId),
      this.allowed(user, 'pastoral:dashboard:view', 'CHURCH', user.churchId),
    ]);
    const [members, attendance, finance, pastoral, upcoming] = await Promise.all([
      membersAllowed ? this.members(user.churchId, now) : null,
      eventsAllowed ? this.attendance(user.churchId, now) : null,
      financeAllowed ? this.finance(user.churchId, now) : null,
      pastoralAllowed ? this.pastoral(user.churchId, now) : null,
      eventsAllowed ? repository.upcomingEvents(user.churchId, now, 5) : null,
    ]);
    return { generatedAt: now, members, attendance, finance, pastoral, upcomingEvents: upcoming };
  }

  async section(user: AuthorizedUser, sectionId: string) {
    const section = await repository.findSection(user.churchId, sectionId);
    if (!section) throw new NotFoundError('Section');
    const now = new Date();
    const since = startOfMonthUtc(now, 5);
    const [membersAllowed, eventsAllowed, financeAllowed] = await Promise.all([
      this.allowed(user, 'member:view', 'SECTION', section.id),
      this.allowed(user, 'event:view', 'SECTION', section.id),
      this.allowed(user, 'section_finance:view', 'SECTION', section.id),
    ]);
    const [members, attendance, receipts, spending] = await Promise.all([
      membersAllowed ? this.members(user.churchId, now, sectionId) : null,
      eventsAllowed ? this.attendance(user.churchId, now, sectionId) : null,
      financeAllowed ? repository.sectionReceiptsSince(sectionId, since) : null,
      financeAllowed ? repository.sectionSpendingSince(sectionId, since) : null,
    ]);
    const financeCurrencies = receipts && spending
      ? [...new Set([...receipts.map((row) => row.currency), ...spending.map((row) => row.currency ?? 'USD')])].sort()
      : [];
    const sectionFinance = receipts && spending ? {
      months: this.monthlySeries(now, receipts.map((r) => ({ at: r.issuedAt, amount: r.amount })), spending.map((s) => ({ at: s.approvedAt!, amount: s.amount }))),
      monthsByCurrency: Object.fromEntries(financeCurrencies.map((currency) => [currency, this.monthlySeries(
        now,
        receipts.filter((row) => row.currency === currency).map((row) => ({ at: row.issuedAt, amount: row.amount })),
        spending.filter((row) => (row.currency ?? 'USD') === currency).map((row) => ({ at: row.approvedAt!, amount: row.amount })),
      )])),
    } : null;
    return {
      generatedAt: now,
      section,
      members,
      attendance,
      finance: sectionFinance,
    };
  }

  /** Circuit, district or conference totals for the viewer's own place in the hierarchy: counts per church, nothing personal. */
  async hierarchy(user: AuthorizedUser, level: 'CIRCUIT' | 'DISTRICT' | 'CONFERENCE') {
    // Preserve the endpoint's forbidden response for callers who hold this
    // permission nowhere, while still allowing an out-of-area scoped grant to
    // reach the later target-specific check.
    if (!user.permissions.includes('report:view:all_churches')) {
      const holdsItSomewhere = (await activeGrants(user.id)).some((grant) => grant.role.permissions.some((p) => p.permission.name === 'report:view:all_churches'));
      if (!holdsItSomewhere) throw new ForbiddenError('Forbidden: report:view:all_churches permission required');
    }
    const chain = await repository.findChurchChain(user.churchId);
    const circuit = chain?.circuit;
    const district = circuit?.district;
    const conference = district?.conference;
    const target = level === 'CIRCUIT' ? circuit : level === 'DISTRICT' ? district : conference;
    if (!chain || !target) throw new NotFoundError(`${level.charAt(0)}${level.slice(1).toLowerCase()} for your church`);
    // `target` was derived from the caller's verified Church chain above, so a
    // legacy token permission is bounded to that exact own hierarchy. Any
    // other access path still has to prove an active scoped grant at the
    // requested target.
    if (!user.permissions.includes('report:view:all_churches') && !(await this.allowed(user, 'report:view:all_churches', level, target.id))) {
      throw new ForbiddenError('Forbidden: report:view:all_churches permission required');
    }

    const churches = await repository.churchesIn(
      level === 'CIRCUIT' ? { circuitId: circuit!.id } : level === 'DISTRICT' ? { circuit: { districtId: district!.id } } : { circuit: { district: { conferenceId: conference!.id } } }
    );
    const ids = churches.map((c) => c.id);
    const since = new Date(Date.now() - 30 * DAY);
    const [members, events] = ids.length ? await Promise.all([repository.activeMembersByChurch(ids), repository.attendanceByChurch(ids, since)]) : [[], []];
    const memberCount = new Map(members.map((m) => [m.churchId, m._count._all]));
    const attendance = new Map<string, { events: number; present: number }>();
    for (const e of events) {
      const cur = attendance.get(e.churchId) ?? { events: 0, present: 0 };
      attendance.set(e.churchId, { events: cur.events + 1, present: cur.present + e._count.attendances });
    }
    const rows = churches.map((c) => ({
      churchId: c.id, name: c.name, circuit: c.circuit?.name ?? null,
      activeMembers: memberCount.get(c.id) ?? 0,
      eventsLast30Days: attendance.get(c.id)?.events ?? 0,
      attendanceLast30Days: attendance.get(c.id)?.present ?? 0,
    }));
    return {
      generatedAt: new Date(), level, name: target.name,
      totals: { churches: rows.length, activeMembers: rows.reduce((s, r) => s + r.activeMembers, 0), attendanceLast30Days: rows.reduce((s, r) => s + r.attendanceLast30Days, 0) },
      churches: rows,
    };
  }

  /** Dashboard data has the same server-side scoped authorization as its underlying resources. */
  private allowed(user: AuthorizedUser, permission: string, type: ScopeType, id: string) {
    return allowedAt(user, permission, { type, id });
  }

  // ------------------------------------------------------------ blocks

  private async members(churchId: string, now: Date, sectionId?: string) {
    const [byStatus, byGender, joined] = await Promise.all([
      repository.membersByStatus(churchId, sectionId),
      repository.membersByGender(churchId, sectionId),
      repository.newMembersSince(churchId, startOfMonthUtc(now), sectionId),
    ]);
    const status = Object.fromEntries(byStatus.map((r) => [r.membershipStatus, r._count._all]));
    return { total: byStatus.reduce((s, r) => s + r._count._all, 0), active: status.ACTIVE ?? 0, byStatus: status, activeByGender: Object.fromEntries(byGender.map((r) => [r.gender ?? 'UNSPECIFIED', r._count._all])), joinedThisMonth: joined };
  }

  /** Eight weeks of attendance, so a dip is visible at a glance. */
  private async attendance(churchId: string, now: Date, sectionId?: string) {
    const since = new Date(weekStart(now).getTime() - 7 * 7 * DAY);
    const events = await repository.recentEvents(churchId, since, sectionId);
    const weeks = new Map<string, { events: number; present: number }>();
    for (let i = 0; i < 8; i++) weeks.set(new Date(since.getTime() + i * 7 * DAY).toISOString().slice(0, 10), { events: 0, present: 0 });
    for (const e of events) {
      const key = weekStart(e.startDateTime).toISOString().slice(0, 10);
      const cur = weeks.get(key);
      if (cur) weeks.set(key, { events: cur.events + 1, present: cur.present + e._count.attendances });
    }
    const series = [...weeks.entries()].map(([week, v]) => ({ week, ...v }));
    const total = series.reduce((s, w) => s + w.present, 0);
    const counted = events.length;
    return { weeks: series, totalPresent: total, averagePerEvent: counted ? Math.round((total / counted) * 10) / 10 : 0, truncated: events.length === 500 };
  }

  private async finance(churchId: string, now: Date) {
    const since = startOfMonthUtc(now, 5);
    const [receipts, spending, awaiting] = await Promise.all([repository.receiptsSince(churchId, since), repository.spendingSince(churchId, since), repository.awaitingApproval(churchId)]);
    const thisMonth = startOfMonthUtc(now);
    const byCurrency = new Map<string, Prisma.Decimal>();
    const byType = new Map<string, Prisma.Decimal>();
    const byTypeAndCurrency = new Map<string, Prisma.Decimal>();
    for (const r of receipts.filter((x) => x.issuedAt >= thisMonth)) {
      byCurrency.set(r.currency, (byCurrency.get(r.currency) ?? money(0)).plus(money(r.amount)));
      byType.set(r.incomeType, (byType.get(r.incomeType) ?? money(0)).plus(money(r.amount)));
      const key = `${r.incomeType}:${r.currency}`;
      byTypeAndCurrency.set(key, (byTypeAndCurrency.get(key) ?? money(0)).plus(money(r.amount)));
    }
    const spendingByCurrency = new Map<string, Prisma.Decimal>();
    for (const row of spending.filter((item) => item.approvedAt! >= thisMonth)) {
      const currency = row.currency ?? 'USD';
      spendingByCurrency.set(currency, (spendingByCurrency.get(currency) ?? money(0)).plus(money(row.amount)));
    }
    const currencies = [...new Set([...receipts.map((row) => row.currency), ...spending.map((row) => row.currency ?? 'USD')])].sort();
    const monthsByCurrency = Object.fromEntries(currencies.map((currency) => [currency, this.monthlySeries(
      now,
      receipts.filter((row) => row.currency === currency).map((row) => ({ at: row.issuedAt, amount: row.amount })),
      spending.filter((row) => (row.currency ?? 'USD') === currency).map((row) => ({ at: row.approvedAt!, amount: row.amount })),
    )]));
    return {
      incomeThisMonth: Object.fromEntries([...byCurrency].map(([c, v]) => [c, num(v)])),
      incomeThisMonthByType: Object.fromEntries([...byType].map(([t, v]) => [t, num(v)])),
      incomeThisMonthByTypeAndCurrency: Object.fromEntries([...byTypeAndCurrency].map(([key, value]) => [key, num(value)])),
      spendingThisMonth: num(sum(spending.filter((s) => s.approvedAt! >= thisMonth))),
      spendingThisMonthByCurrency: Object.fromEntries([...spendingByCurrency].map(([currency, value]) => [currency, num(value)])),
      awaitingApproval: awaiting,
      months: this.monthlySeries(now, receipts.map((r) => ({ at: r.issuedAt, amount: r.amount })), spending.map((s) => ({ at: s.approvedAt!, amount: s.amount }))),
      monthsByCurrency,
      note: 'Income and spending are shown separately for each currency.',
      truncated: receipts.length === 5000 || spending.length === 5000,
    };
  }

  private monthlySeries(now: Date, income: Array<{ at: Date; amount: Prisma.Decimal.Value }>, spend: Array<{ at: Date; amount: Prisma.Decimal.Value }>) {
    return Array.from({ length: 6 }, (_, i) => {
      const start = startOfMonthUtc(now, 5 - i);
      const key = monthKey(start);
      return {
        month: key,
        income: num(sum(income.filter((r) => monthKey(r.at) === key))),
        spending: num(sum(spend.filter((r) => monthKey(r.at) === key))),
      };
    });
  }

  private async pastoral(churchId: string, now: Date) {
    const [openCases, overdue] = await Promise.all([repository.openCases(churchId), repository.overdueFollowUps(churchId, now)]);
    return { openCases, overdueFollowUps: overdue };
  }
}

export const dashboardService = new DashboardService();
