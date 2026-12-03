import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';

const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => {
  const { createMockPrisma: create } = await import('./helpers/mockPrisma');
  mocked.prisma = create();
  return { prisma: mocked.prisma, default: mocked.prisma };
});

import { MiniConferenceService } from '@/features/hierarchy/service/miniConference';
import type { AuthorizedUser } from '@/types';

const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const service = new MiniConferenceService();
const MINI = 'mini-1';
const OTHER_MINI = 'mini-2';
const DISTRICT = 'district-1';
const OTHER_DISTRICT = 'district-2';
const CIRCUIT = 'circuit-1';
const OTHER_CIRCUIT = 'circuit-2';
const ORG = 'org-1';

const user = (id = 'user-1'): AuthorizedUser => ({ id, email: 'user@example.test', churchId: 'church-1', permissions: [], sessionId: 'session-1', tokenId: 'token-1' });
const grant = (permission: string, scopeId = MINI) => ({ scopeType: 'MINI_CONFERENCE', scopeId, role: { permissions: [{ permission: { name: permission } }] } });

function hierarchy(miniId = MINI) {
  prisma.miniConference.findUnique.mockImplementation(async (args: any) => {
    if (args.select) return miniId === OTHER_MINI ? { districtId: OTHER_DISTRICT } : { districtId: DISTRICT };
    return {
      id: miniId, name: 'District Gathering', status: 'ACTIVE', districtId: DISTRICT,
      district: { id: DISTRICT, name: 'Central', conferenceId: 'conference-1' },
      circuits: [{ miniConferenceId: miniId, circuitId: CIRCUIT, circuit: { id: CIRCUIT, name: 'Circuit A', districtId: DISTRICT } }],
    };
  });
  prisma.district.findUnique.mockResolvedValue({ conferenceId: 'conference-1' });
  prisma.church.findMany.mockResolvedValue([{ id: 'church-1', name: 'Church A', circuitId: CIRCUIT, committees: [{ id: 'committee-1', name: 'Finance' }], organizations: [{ id: ORG, name: 'UMYF', shortName: 'UMYF' }] }]);
  prisma.miniConferenceProgramme.findMany.mockResolvedValue([]);
  prisma.appointment.findMany.mockResolvedValue([]);
  prisma.circuitReceipt.findMany.mockResolvedValue([{ currency: 'USD', amount: { toFixed: () => '12.50' } }]);
  prisma.circuitExpenditure.findMany.mockResolvedValue([{ currency: 'USD', amount: { toFixed: () => '2.50' } }]);
}

beforeEach(() => {
  vi.resetAllMocks();
  prisma.$transaction.mockImplementation((async (arg: unknown) => typeof arg === 'function' ? arg(prisma) : Promise.all(arg as unknown[])) as never);
  prisma.district.findUnique.mockResolvedValue({ conferenceId: 'conference-1' });
});

describe('Mini-Conference operational scope', () => {
  test('dashboard combines existing scoped units without granting financial posting', async () => {
    hierarchy();
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([grant('mini_conference:view')]);
    const dashboard = await service.dashboard(user(), MINI);
    expect(dashboard.circuits).toEqual([{ id: CIRCUIT, name: 'Circuit A', districtId: DISTRICT }]);
    expect(dashboard.committees).toEqual([{ id: 'committee-1', name: 'Finance', churchId: 'church-1', church: 'Church A' }]);
    expect(dashboard.organizations).toEqual([{ id: ORG, name: 'UMYF', shortName: 'UMYF', churchId: 'church-1', church: 'Church A' }]);
    expect(dashboard.financialSummary).toEqual({ incomeByCurrency: [{ currency: 'USD', amount: 12.5 }], expenditureByCurrency: [{ currency: 'USD', amount: 2.5 }], readOnly: true });
    await expect(service.addProgramme(user(), MINI, { title: 'Posting attempt', programmeType: 'Finance', startsAt: '2026-01-01' })).rejects.toThrow('mini_conference:programme:manage');
  });

  test('denies users without a grant, another Mini-Conference grant, and altered ids', async () => {
    hierarchy();
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([]);
    await expect(service.dashboard(user(), MINI)).rejects.toThrow('mini_conference:view');
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([grant('mini_conference:view', OTHER_MINI)]);
    await expect(service.dashboard(user(), MINI)).rejects.toThrow('mini_conference:view');
    hierarchy(OTHER_MINI);
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([grant('mini_conference:view', MINI)]);
    await expect(service.dashboard(user(), OTHER_MINI)).rejects.toThrow('mini_conference:view');
  });

  test('only accepts district Circuits and participant-organisation programmes', async () => {
    prisma.circuit.findMany.mockResolvedValue([{ id: CIRCUIT }]);
    prisma.miniConference.create.mockResolvedValue({ id: MINI, districtId: DISTRICT, name: 'Gathering' });
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([{ scopeType: 'DISTRICT', scopeId: DISTRICT, role: { permissions: [{ permission: { name: 'mini_conference:manage' } }] } }]);
    await expect(service.create(user(), { districtId: DISTRICT, name: 'Gathering', circuitIds: [CIRCUIT, OTHER_CIRCUIT] })).rejects.toThrow('Every participating Circuit');

    hierarchy();
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([grant('mini_conference:programme:manage')]);
    prisma.organization.findUnique.mockResolvedValue({ church: { circuitId: OTHER_CIRCUIT } });
    await expect(service.addProgramme(user(), MINI, { title: 'Outside unit', programmeType: 'Service', organizationId: ORG, startsAt: '2026-01-01' })).rejects.toThrow('participating Circuit');
    expect(prisma.miniConferenceProgramme.create).not.toHaveBeenCalled();
  });

  test('creates programmes only through a scoped management appointment', async () => {
    hierarchy();
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([grant('mini_conference:programme:manage')]);
    prisma.organization.findUnique.mockResolvedValue({ church: { circuitId: CIRCUIT } });
    prisma.miniConferenceProgramme.create.mockImplementation(async ({ data }: any) => ({ id: 'programme-1', ...data }));
    const result = await service.addProgramme(user('leader-1'), MINI, { title: 'Youth service', programmeType: 'WORSHIP', organizationId: ORG, startsAt: '2026-02-01' });
    expect(result).toMatchObject({ miniConferenceId: MINI, organizationId: ORG, createdBy: 'leader-1' });
  });
});
