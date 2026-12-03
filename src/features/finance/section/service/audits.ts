import { prisma } from '@/database';
import { Prisma } from '@prisma/client';
import { assertAt } from '@/features/access/service/scope';
import type { AuthorizedUser } from '@/types';
import { ConflictError, NotFoundError, ValidationError } from '@/types/errors';
import { randomUUID } from 'crypto';

type FindingRow = { id: string; auditId: string; title: string; description: string; severity: string; owner: string | null; raisedAt: Date; dueDate: Date | null; managementResponse: string | null; status: string; remediationNotes: string | null; completedAt: Date | null; createdBy: string; updatedAt: Date };

const bounds = (start: Date, end: Date) => {
  if (end <= start) throw new ValidationError('Audit period end must follow its start');
  const year = start.getUTCFullYear();
  if (end.getUTCFullYear() !== year || (start.getUTCMonth() < 6) !== (end.getUTCMonth() < 6)) throw new ValidationError('An audit cycle must cover one half-year');
  return { cycle: start.getUTCMonth() < 6 ? 1 : 2 };
};

export const sectionAuditService = {
  async list(user: AuthorizedUser, sectionId: string) {
    await assertAt(user, 'section_audit:view', { type: 'SECTION', id: sectionId });
    const cycles = await prisma.sectionAuditCycle.findMany({ where: { sectionId }, orderBy: [{ periodStart: 'desc' }, { cycle: 'desc' }] });
    if (!cycles.length) return [];
    const ids = cycles.map((cycle) => cycle.id);
    const findings = await prisma.$queryRaw<FindingRow[]>(Prisma.sql`SELECT * FROM SectionAuditFinding WHERE auditId IN (${Prisma.join(ids)}) ORDER BY status ASC, dueDate ASC, raisedAt DESC`);
    const checklistRows = await prisma.$queryRaw<Array<{ id: string; checklist: string | null }>>(Prisma.sql`SELECT id, checklist FROM SectionAuditCycle WHERE id IN (${Prisma.join(ids)})`);
    const checklist = new Map(checklistRows.map((row) => [row.id, typeof row.checklist === 'string' ? JSON.parse(row.checklist) : row.checklist]));
    return cycles.map((cycle) => ({ ...cycle, checklist: checklist.get(cycle.id) ?? null, auditFindings: findings.filter((finding) => finding.auditId === cycle.id) }));
  },
  async start(user: AuthorizedUser, sectionId: string, input: { periodStart: Date; periodEnd: Date; evidence?: string[]; checklist?: Array<{ label: string; complete: boolean }> }) {
    await assertAt(user, 'section_audit:manage', { type: 'SECTION', id: sectionId });
    const section = await prisma.section.findUnique({ where: { id: sectionId } });
    if (!section) throw new NotFoundError('Section');
    const { cycle } = bounds(input.periodStart, input.periodEnd);
    const existing = await prisma.sectionAuditCycle.findFirst({ where: { sectionId, cycle, periodStart: input.periodStart, periodEnd: input.periodEnd } });
    if (existing) return existing;
    const audit = await prisma.sectionAuditCycle.create({ data: { sectionId, churchId: section.churchId, periodStart: input.periodStart, periodEnd: input.periodEnd, cycle, auditorId: user.memberId ?? user.id, evidence: input.evidence ?? [] } });
    if (input.checklist) await prisma.$executeRaw(Prisma.sql`UPDATE SectionAuditCycle SET checklist = ${JSON.stringify(input.checklist)} WHERE id = ${audit.id}`);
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
  async addFinding(user: AuthorizedUser, sectionId: string, auditId: string, input: { title: string; description: string; severity: string; owner?: string; dueDate?: Date }) {
    await assertAt(user, 'section_audit:manage', { type: 'SECTION', id: sectionId });
    const audit = await prisma.sectionAuditCycle.findUnique({ where: { id: auditId } });
    if (!audit || audit.sectionId !== sectionId) throw new NotFoundError('Section audit');
    const id = randomUUID();
    await prisma.$executeRaw(Prisma.sql`INSERT INTO SectionAuditFinding (id, auditId, title, description, severity, owner, raisedAt, dueDate, status, createdBy, updatedAt) VALUES (${id}, ${auditId}, ${input.title}, ${input.description}, ${input.severity}, ${input.owner ?? null}, NOW(3), ${input.dueDate ?? null}, 'OPEN', ${user.memberId ?? user.id}, NOW(3))`);
    const finding = (await prisma.$queryRaw<FindingRow[]>(Prisma.sql`SELECT * FROM SectionAuditFinding WHERE id = ${id} LIMIT 1`))[0];
    await prisma.auditLog.create({ data: { churchId: audit.churchId, action: 'SECTION_AUDIT_FINDING_RAISED', entityType: 'SECTION_AUDIT_FINDING', entityId: finding.id, actorId: user.memberId ?? user.id, changes: JSON.stringify({ auditId, severity: input.severity }) } });
    return finding;
  },
  async updateFinding(user: AuthorizedUser, sectionId: string, auditId: string, findingId: string, input: { managementResponse?: string; status?: string; remediationNotes?: string; owner?: string; dueDate?: Date | null }) {
    await assertAt(user, 'section_audit:manage', { type: 'SECTION', id: sectionId });
    const finding = (await prisma.$queryRaw<FindingRow[]>(Prisma.sql`SELECT f.* FROM SectionAuditFinding f JOIN SectionAuditCycle a ON a.id = f.auditId WHERE f.id = ${findingId} AND f.auditId = ${auditId} AND a.sectionId = ${sectionId} LIMIT 1`))[0];
    if (!finding) throw new NotFoundError('Audit finding');
    const completedAt = input.status === 'RESOLVED' ? new Date() : input.status ? null : finding.completedAt;
    await prisma.$executeRaw(Prisma.sql`UPDATE SectionAuditFinding SET managementResponse = ${input.managementResponse ?? finding.managementResponse}, status = ${input.status ?? finding.status}, remediationNotes = ${input.remediationNotes ?? finding.remediationNotes}, owner = ${input.owner ?? finding.owner}, dueDate = ${input.dueDate === undefined ? finding.dueDate : input.dueDate}, completedAt = ${completedAt}, updatedAt = NOW(3) WHERE id = ${findingId}`);
    return (await prisma.$queryRaw<FindingRow[]>(Prisma.sql`SELECT * FROM SectionAuditFinding WHERE id = ${findingId} LIMIT 1`))[0];
  },
};
