import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';

const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => {
  const { createMockPrisma: create } = await import('./helpers/mockPrisma');
  mocked.prisma = create();
  return { prisma: mocked.prisma, default: mocked.prisma };
});

import { legacyLeadershipMigrationService } from '@/features/leadership/service/legacyMigration';

const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const assignment = (over: Record<string, unknown> = {}) => ({
  id: 'legacy-a1', churchId: 'church-1', memberId: 'member-1', roleId: 'role-treasurer', position: 'Treasurer',
  startDate: new Date('2024-01-01'), endDate: null, sectionId: null, committeeId: 'committee-1', role: { name: 'Treasurer' }, terms: [], ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  prisma.positionDefinition.findMany.mockResolvedValue([]);
  prisma.positionDefinition.createMany.mockResolvedValue({ count: 0 });
  prisma.positionDefinition.findUnique.mockResolvedValue(null);
  prisma.positionDefinition.create.mockResolvedValue({ id: 'legacy-position' });
  prisma.appointment.findFirst.mockResolvedValue(null);
  prisma.appointment.create.mockResolvedValue({ id: 'appointment-1' });
  prisma.user.findUnique.mockResolvedValue(null);
});

describe('legacy leadership → appointment compatibility migration', () => {
  test('maps every historical term without creating members or user accounts', async () => {
    prisma.leadershipAssignment.findMany.mockResolvedValue([assignment({ terms: [
      { id: 'term-1', startDate: new Date('2022-01-01'), plannedEndDate: new Date('2022-12-31'), endDate: new Date('2022-12-31'), status: 'COMPLETED' },
      { id: 'term-2', startDate: new Date('2023-01-01'), plannedEndDate: null, endDate: null, status: 'ACTIVE' },
    ] })]);

    await expect(legacyLeadershipMigrationService.migrateChurch('church-1')).resolves.toEqual({ scanned: 1, created: 2, linked: 0 });
    expect(prisma.appointment.create.mock.calls.map((c) => c[0].data)).toEqual(expect.arrayContaining([
      expect.objectContaining({ memberId: 'member-1', positionId: 'legacy-position', committeeId: 'committee-1', legacyTermId: 'term-1', status: 'ENDED', termStart: new Date('2022-01-01'), termEnd: new Date('2022-12-31') }),
      expect.objectContaining({ memberId: 'member-1', legacyTermId: 'term-2', status: 'ACTIVE', termStart: new Date('2023-01-01'), termEnd: null }),
    ]));
    expect(prisma.member.create).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  test('keeps section scope, links an assignment without terms once, and is safe to rerun', async () => {
    prisma.leadershipAssignment.findMany.mockResolvedValue([assignment({ sectionId: 'section-1', terms: [] })]);
    await legacyLeadershipMigrationService.migrateChurch('church-1');
    expect(prisma.appointment.create.mock.calls[0][0].data).toMatchObject({ scopeType: 'SECTION', scopeId: 'section-1', sectionId: 'section-1', legacyAssignmentId: 'legacy-a1' });

    prisma.appointment.findFirst.mockResolvedValue({ id: 'existing' });
    const result = await legacyLeadershipMigrationService.migrateChurch('church-1');
    expect(result).toEqual({ scanned: 1, created: 0, linked: 1 });
  });

  test('preserves replacements and same-position holders as distinct appointment records', async () => {
    prisma.leadershipAssignment.findMany.mockResolvedValue([
      assignment({ id: 'old', memberId: 'member-old', endDate: new Date('2025-01-01') }),
      assignment({ id: 'new', memberId: 'member-new', startDate: new Date('2025-01-01') }),
    ]);
    await legacyLeadershipMigrationService.migrateChurch('church-1');
    expect(prisma.appointment.create).toHaveBeenCalledTimes(2);
    expect(prisma.appointment.create.mock.calls.map((c) => c[0].data.memberId)).toEqual(['member-old', 'member-new']);
  });
});
