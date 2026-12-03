import { prisma } from '@/database';
import { Prisma } from '@prisma/client';
import { assertAt } from '@/features/access/service/scope';
import type { AuthorizedUser } from '@/types';
import { ConflictError, NotFoundError, ValidationError } from '@/types/errors';

const bounds = (start: Date, end: Date) => {
  if (end <= start) throw new ValidationError('Audit period end must follow its start');
  const year = start.getUTCFullYear();
  if (end.getUTCFullYear() !== year || (start.getUTCMonth() < 6) !== (end.getUTCMonth() < 6)) throw new ValidationError('An audit cycle must cover one half-year');
  return { cycle: start.getUTCMonth() < 6 ? 1 : 2 };
};

export const sectionAuditService = {
  async list(user: AuthorizedUser, sectionId: string) {
    await assertAt(user, 'section_audit:view', { type: 'SECTION', id: sectionId });
    return prisma.sectionAuditCycle.findMany({ where: { sectionId }, orderBy: [{ periodStart: 'desc' }, { cycle: 'desc' }] });
  },
  async start(user: AuthorizedUser, sectionId: string, input: { periodStart: Date; periodEnd: Date; evidence?: string[] }) {
    await assertAt(user, 'section_audit:manage', { type: 'SECTION', id: sectionId });
    const section = await prisma.section.findUnique({ where: { id: sectionId } });
    if (!section) throw new NotFoundError('Section');
    const { cycle } = bounds(input.periodStart, input.periodEnd);
    const existing = await prisma.sectionAuditCycle.findFirst({ where: { sectionId, cycle, periodStart: input.periodStart, periodEnd: input.periodEnd } });
    if (existing) return existing;
    const audit = await prisma.sectionAuditCycle.create({ data: { sectionId, churchId: section.churchId, periodStart: input.periodStart, periodEnd: input.periodEnd, cycle, auditorId: user.memberId ?? user.id, evidence: input.evidence ?? [] } });
    await prisma.auditLog.create({ data: { churchId: section.churchId, action: 'SECTION_AUDIT_STARTED', entityType: 'SECTION_AUDIT', entityId: audit.id, actorId: user.memberId ?? user.id, changes: JSON.stringify({ sectionId, cycle }) } });
    return audit;
  },
  async complete(user: AuthorizedUser, sectionId: string, auditId: string, input: { findings?: string; evidence?: string[]; approve?: boolean }) {
    await assertAt(user, 'section_audit:manage', { type: 'SECTION', id: sectionId });
    const audit = await prisma.sectionAuditCycle.findUnique({ where: { id: auditId } });
    if (!audit || audit.sectionId !== sectionId) throw new NotFoundError('Section audit');
    if (audit.status !== 'OPEN') throw new ConflictError('Completed audits are immutable');
    const status = input.approve ? 'APPROVED' : 'COMPLETED';
    const now = new Date();
    // Prisma's read-side nullable JSON type cannot be reused directly as a
    // write input. Preserve a historical JSON null explicitly instead.
    const evidence = input.evidence ?? (audit.evidence === null ? Prisma.JsonNull : audit.evidence as Prisma.InputJsonValue);
    const updated = await prisma.sectionAuditCycle.update({ where: { id: auditId }, data: { status, findings: input.findings ?? null, evidence, reviewerId: user.memberId ?? user.id, completedAt: now, approvedAt: input.approve ? now : null } });
    await prisma.auditLog.create({ data: { churchId: audit.churchId, action: 'SECTION_AUDIT_COMPLETED', entityType: 'SECTION_AUDIT', entityId: auditId, actorId: user.memberId ?? user.id, changes: JSON.stringify({ status }) } });
    return updated;
  },
};
