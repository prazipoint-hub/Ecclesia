import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';

const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => {
  const { createMockPrisma: create } = await import('./helpers/mockPrisma');
  mocked.prisma = create();
  return { prisma: mocked.prisma, default: mocked.prisma };
});

import { familyService } from '@/features/families/service';
const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const user = { id: 'user-1', churchId: 'church-1', permissions: ['family:create', 'family:view', 'family:update'] } as any;
const family = { id: 'family-1', churchId: 'church-1', sectionId: null, members: [] } as any;

beforeEach(() => {
  vi.resetAllMocks();
  prisma.scopedRoleAssignment.findMany.mockResolvedValue([]);
  prisma.family.findUnique.mockResolvedValue(family);
  prisma.member.findUnique.mockResolvedValue({ churchId: 'church-1' });
  prisma.auditLog.create.mockResolvedValue({});
});

describe('family exact scope authorization', () => {
  test('rejects an altered church id even when the JWT contains family:create', async () => {
    await expect(familyService.createFamily({ name: 'Foreign', churchId: 'church-2' }, user)).rejects.toThrow('Unauthorized');
    expect(prisma.family.create).not.toHaveBeenCalled();
  });

  test('rejects a forged Section from another church before creating a family', async () => {
    prisma.section.findUnique.mockResolvedValue({ churchId: 'church-2' });
    await expect(familyService.createFamily({ name: 'North', churchId: 'church-1', sectionId: 'section-2' }, user)).rejects.toThrow('Section does not belong');
    expect(prisma.family.create).not.toHaveBeenCalled();
  });

  test('rejects an altered member id from another church before adding a relationship', async () => {
    prisma.member.findUnique.mockResolvedValue({ churchId: 'church-2' });
    await expect(familyService.addMemberToFamily('family-1', 'member-2', 'CHILD', user)).rejects.toThrow('Member does not belong');
    expect(prisma.familyRelationship.create).not.toHaveBeenCalled();
  });
});
