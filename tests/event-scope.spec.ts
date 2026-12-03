import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';
const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => { const { createMockPrisma: create } = await import('./helpers/mockPrisma'); mocked.prisma = create(); return { prisma: mocked.prisma, default: mocked.prisma }; });
import { eventService } from '@/features/events/service';
const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const user = { id: 'u1', memberId: 'm1', churchId: 'church-1', permissions: ['event:view', 'event:create', 'event:update', 'event:attendance:record'] } as any;
const event = { id: 'event-1', churchId: 'church-1', organizationId: 'org-1', sectionId: null, startDateTime: new Date(), endDateTime: null } as any;
beforeEach(() => { vi.resetAllMocks(); prisma.scopedRoleAssignment.findMany.mockResolvedValue([]); prisma.event.findFirst.mockResolvedValue(event); prisma.auditLog.create.mockResolvedValue({}); });
describe('event target-scope authorization', () => {
  test('flat event permission cannot read an altered Organisation event', async () => {
    await expect(eventService.get('event-1', user)).rejects.toThrow('Unauthorized');
  });
  test('an active Organisation grant can read only its target event', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([{ scopeType: 'ORGANIZATION', scopeId: 'org-1', role: { permissions: [{ permission: { name: 'event:view' } }] } }]);
    prisma.organization.findUnique.mockResolvedValue({ churchId: 'church-1' });
    prisma.church.findUnique.mockResolvedValue(null);
    await expect(eventService.get('event-1', { ...user, permissions: [] })).resolves.toMatchObject({ id: 'event-1' });
  });
});
