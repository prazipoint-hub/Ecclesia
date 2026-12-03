import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';
const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => { const { createMockPrisma: create } = await import('./helpers/mockPrisma'); mocked.prisma = create(); return { prisma: mocked.prisma, default: mocked.prisma }; });
import { smallGroupService } from '@/features/smallGroups/service';
const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const user = { id: 'u1', churchId: 'church-1', permissions: [] } as any;
beforeEach(() => { vi.resetAllMocks(); prisma.scopedRoleAssignment.findMany.mockResolvedValue([]); });
describe('small-group scoped grants', () => {
  test('a scoped group:view grant reads groups only in its Church', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([{ scopeType: 'CHURCH', scopeId: 'church-1', role: { permissions: [{ permission: { name: 'group:view' } }] } }]);
    prisma.church.findUnique.mockResolvedValue(null);
    prisma.smallGroup.findMany.mockResolvedValue([]); prisma.smallGroup.count.mockResolvedValue(0);
    await expect(smallGroupService.list(user, { skip: 0, take: 10 })).resolves.toEqual({ items: [], total: 0 });
    expect(prisma.smallGroup.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ churchId: 'church-1' }) }));
  });
  test('without target grant it denies before loading groups', async () => {
    await expect(smallGroupService.list(user, { skip: 0, take: 10 })).rejects.toThrow('Unauthorized');
    expect(prisma.smallGroup.findMany).not.toHaveBeenCalled();
  });
});
