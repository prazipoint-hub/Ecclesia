import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';
const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => { const { createMockPrisma: make } = await import('./helpers/mockPrisma'); mocked.prisma = make(); return { prisma: mocked.prisma, default: mocked.prisma }; });
import { sectionAuditService } from '@/features/finance/section/service/audits';
const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const user = { id: 'u1', memberId: 'm1', churchId: 'church-1', email: 'u@test', permissions: [], sessionId: 's', tokenId: 't' };
const grant = (permission: string, scopeId = 'section-1') => [{ scopeType: 'SECTION', scopeId, role: { permissions: [{ permission: { name: permission } }] } }];
beforeEach(() => { vi.resetAllMocks(); prisma.scopedRoleAssignment.findMany.mockResolvedValue(grant('section_audit:manage')); prisma.section.findUnique.mockResolvedValue({ id: 'section-1', churchId: 'church-1' }); prisma.sectionAuditCycle.findFirst.mockResolvedValue(null); prisma.auditLog.create.mockResolvedValue({}); });
describe('bi-annual Section audits', () => {
  test('creates one scoped half-year cycle and preserves its completion history', async () => {
    prisma.sectionAuditCycle.create.mockImplementation(async ({ data }: any) => ({ id: 'audit-1', status: 'OPEN', ...data }));
    const audit = await sectionAuditService.start(user, 'section-1', { periodStart: new Date('2026-01-01'), periodEnd: new Date('2026-06-30'), evidence: ['ledger.pdf'] });
    expect(audit).toMatchObject({ cycle: 1, sectionId: 'section-1', evidence: ['ledger.pdf'] });
    prisma.sectionAuditCycle.findUnique.mockResolvedValue({ id: 'audit-1', sectionId: 'section-1', churchId: 'church-1', status: 'OPEN', evidence: ['ledger.pdf'] });
    prisma.sectionAuditCycle.update.mockImplementation(async ({ data }: any) => ({ id: 'audit-1', ...data }));
    const completed = await sectionAuditService.complete(user, 'section-1', 'audit-1', { findings: 'No exceptions', approve: true });
    expect(completed).toMatchObject({ status: 'APPROVED', findings: 'No exceptions' });
  });
  test('denies a different Section and refuses a completed audit mutation', async () => {
    await expect(sectionAuditService.start(user, 'section-2', { periodStart: new Date('2026-07-01'), periodEnd: new Date('2026-12-31') })).rejects.toThrow('Unauthorized');
    prisma.sectionAuditCycle.findUnique.mockResolvedValue({ id: 'audit-1', sectionId: 'section-1', churchId: 'church-1', status: 'COMPLETED' });
    await expect(sectionAuditService.complete(user, 'section-1', 'audit-1', {})).rejects.toThrow('immutable');
  });
});
