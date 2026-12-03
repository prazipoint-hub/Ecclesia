import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';

const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => {
  const { createMockPrisma: create } = await import('./helpers/mockPrisma');
  mocked.prisma = create();
  return { prisma: mocked.prisma, default: mocked.prisma };
});

import { hierarchyService } from '@/features/hierarchy/service';
const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const user = { id: 'user-1', churchId: 'church-1', permissions: ['hierarchy:view:all_churches'] } as any;

beforeEach(() => {
  vi.resetAllMocks();
  prisma.scopedRoleAssignment.findMany.mockResolvedValue([]);
});

describe('hierarchy workspace scope', () => {
  test('a flat cross-church claim cannot load an altered Church id', async () => {
    await expect(hierarchyService.getWorkspace('church-2', user)).rejects.toThrow('Unauthorized');
  });

  test('an active target grant is accepted', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([{ scopeType: 'CHURCH', scopeId: 'church-2', role: { permissions: [{ permission: { name: 'hierarchy:view:all_churches' } }] } }]);
    prisma.church.findUnique.mockResolvedValue(null);
    await expect(hierarchyService.getWorkspace('church-2', user)).rejects.toThrow('Church not found');
  });
});
