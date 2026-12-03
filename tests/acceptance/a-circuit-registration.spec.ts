import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from '../helpers/mockPrisma';

const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => {
  const { createMockPrisma: create } = await import('../helpers/mockPrisma');
  mocked.prisma = create();
  return { prisma: mocked.prisma, default: mocked.prisma };
});
vi.mock('@/services/email', () => ({ emailService: { send: vi.fn() } }));

import { createApp } from '@/app';
import { jwtSecret } from '@/config/secrets';

const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const app = createApp();
const district = { id: 'district-a', conferenceId: 'conference-a', name: 'North', conference: { id: 'conference-a', name: 'Conference A' } };
const header = () => ({ Authorization: `Bearer ${jwt.sign({ sub: 'registrar', email: 'registrar@example.test', churchId: 'church-a', memberId: 'member-a', permissions: ['circuit:register'], sessionId: 'session-a', tokenId: 'token-a' }, jwtSecret)}` });
const body = { name: 'Central Circuit', conferenceId: 'conference-a', districtId: 'district-a', location: 'Harare', identificationNumber: 'CIR-ACCEPT-1', firstChurch: { name: 'Central Main' }, secretary: { firstName: 'Ruth', lastName: 'Moyo', email: 'ruth@example.test' } };

beforeEach(() => {
  vi.resetAllMocks();
  prisma.session.findFirst.mockResolvedValue({ id: 'session-a', deviceId: null });
  prisma.$transaction.mockImplementation((async (arg: unknown) => typeof arg === 'function' ? arg(prisma) : Promise.all(arg as unknown[])) as never);
  prisma.auditLog.create.mockResolvedValue({});
  prisma.scopedRoleAssignment.findMany.mockResolvedValue([{ scopeType: 'DISTRICT', scopeId: 'district-a', role: { permissions: [{ permission: { name: 'circuit:register' } }] } }]);
  prisma.district.findUnique.mockResolvedValue(district);
  prisma.circuit.findFirst.mockResolvedValue(null);
  prisma.circuit.create.mockResolvedValue({ id: 'circuit-a', ...body, status: 'ACTIVE', registeredAt: new Date(), districtId: 'district-a', district });
  prisma.member.findFirst.mockResolvedValue(null); prisma.user.findUnique.mockResolvedValue(null); prisma.member.findMany.mockResolvedValue([]);
  prisma.church.create.mockResolvedValue({ id: 'church-new', name: 'Central Main' }); prisma.role.create.mockResolvedValue({ id: 'secretary-role' }); prisma.permission.findMany.mockResolvedValue([{ id: 'permission-1' }]); prisma.rolePermission.createMany.mockResolvedValue({ count: 1 }); prisma.member.create.mockResolvedValue({ id: 'secretary-member' }); prisma.positionDefinition.upsert.mockResolvedValue({ id: 'secretary-position' }); prisma.appointment.create.mockResolvedValue({ id: 'secretary-appointment' }); prisma.invitation.create.mockResolvedValue({ id: 'secretary-invitation', expiresAt: new Date() });
});

describe('Acceptance A — Circuit registration', () => {
  test('persists the hierarchy, secretary appointment and bounded onboarding grant', async () => {
    const result = await request(app).post('/api/v2/hierarchy/circuits').set(header()).send(body);
    expect(result.status).toBe(201);
    expect(prisma.circuit.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ districtId: 'district-a', identificationNumber: 'CIR-ACCEPT-1', location: 'Harare' }) }));
    expect(prisma.appointment.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ memberId: 'secretary-member', scopeType: 'CIRCUIT', scopeId: 'circuit-a', status: 'ACTIVE' }) }));
    const permissionNames = prisma.permission.findMany.mock.calls[0][0].where.name.in as string[];
    expect(permissionNames.some((name) => /finance|approve|journal/i.test(name))).toBe(false);
  });

  test('rejects a forged Conference/District relationship before a Circuit is created', async () => {
    prisma.district.findUnique.mockResolvedValue({ ...district, conferenceId: 'conference-b' });
    const result = await request(app).post('/api/v2/hierarchy/circuits').set(header()).send(body);
    expect(result.status).toBe(400);
    expect(prisma.circuit.create).not.toHaveBeenCalled();
  });
});
