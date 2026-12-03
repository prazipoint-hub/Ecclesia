import { z } from 'zod';
import { prisma } from '@/database';
import type { AuthorizedUser } from '@/types';
import { ForbiddenError, NotFoundError, ValidationError } from '@/types/errors';
import { allowedAt, can } from '@/features/access/service/scope';

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
export const MiniCreateSchema = z.object({ districtId: text(1, 191), name: text(2, 120), description: z.string().trim().max(2000).optional(), circuitIds: z.array(text(1, 191)).min(1).max(100) }).strict();
export const ProgrammeSchema = z.object({ title: text(2, 160), description: z.string().trim().max(4000).optional(), programmeType: text(2, 80), organizationId: text(1, 191).optional(), startsAt: z.coerce.date(), endsAt: z.coerce.date().optional() }).strict().refine((x) => !x.endsAt || x.endsAt >= x.startsAt, { message: 'endsAt must not precede startsAt' });

export class MiniConferenceService {
  async list(user: AuthorizedUser) {
    const church = await prisma.church.findUnique({ where: { id: user.churchId }, select: { circuit: { select: { districtId: true } } } });
    const districtId = church?.circuit?.districtId;
    if (!districtId) return [];
    const rows = await prisma.miniConference.findMany({ where: { districtId }, include: { district: { select: { id: true, name: true } }, _count: { select: { circuits: true, programmes: true } } }, orderBy: { name: 'asc' } });
    const visible = [];
    for (const row of rows) if (await allowedAt(user, 'mini_conference:view', { type: 'MINI_CONFERENCE', id: row.id })) visible.push(row);
    return visible;
  }
  private async mini(id: string) {
    const row = await prisma.miniConference.findUnique({ where: { id }, include: { district: { select: { id: true, name: true, conferenceId: true } }, circuits: { include: { circuit: { select: { id: true, name: true, districtId: true } } } } } });
    if (!row) throw new NotFoundError('Mini-Conference');
    return row;
  }
  private async need(user: AuthorizedUser, permission: string, id: string) {
    if (!(await allowedAt(user, permission, { type: 'MINI_CONFERENCE', id }))) throw new ForbiddenError(`Forbidden: ${permission} permission required for this Mini-Conference`);
  }
  async create(user: AuthorizedUser, raw: unknown) {
    const input = MiniCreateSchema.parse(raw);
    if (!(await allowedAt(user, 'mini_conference:manage', { type: 'DISTRICT', id: input.districtId }))) throw new ForbiddenError('Forbidden: mini_conference:manage permission required for this district');
    const circuits = await prisma.circuit.findMany({ where: { id: { in: input.circuitIds }, districtId: input.districtId }, select: { id: true } });
    if (circuits.length !== new Set(input.circuitIds).size) throw new ValidationError('Every participating Circuit must belong to the selected District');
    return prisma.$transaction(async (tx) => {
      const mini = await tx.miniConference.create({ data: { districtId: input.districtId, name: input.name, description: input.description ?? null } });
      await tx.miniConferenceCircuit.createMany({ data: circuits.map((c) => ({ miniConferenceId: mini.id, circuitId: c.id })) });
      return { ...mini, circuitIds: circuits.map((c) => c.id) };
    });
  }
  async dashboard(user: AuthorizedUser, id: string) {
    await this.need(user, 'mini_conference:view', id);
    const mini = await this.mini(id);
    const circuitIds = mini.circuits.map((c) => c.circuitId);
    const churches = circuitIds.length ? await prisma.church.findMany({ where: { circuitId: { in: circuitIds } }, select: { id: true, name: true, circuitId: true, organizations: { where: { status: 'ACTIVE' }, select: { id: true, name: true, shortName: true } }, committees: { select: { id: true, name: true } } } }) : [];
    const churchIds = churches.map((c) => c.id);
    const [programmes, appointments, receipts, expenditures] = await Promise.all([
      prisma.miniConferenceProgramme.findMany({ where: { miniConferenceId: id }, orderBy: { startsAt: 'asc' }, take: 200 }),
      prisma.appointment.findMany({ where: { scopeType: 'MINI_CONFERENCE', scopeId: id }, select: { id: true, memberId: true, status: true, termStart: true, termEnd: true, position: { select: { name: true } } }, take: 200 }),
      churchIds.length ? prisma.circuitReceipt.findMany({ where: { circuitId: { in: circuitIds }, status: 'ISSUED' }, select: { currency: true, amount: true }, take: 5000 }) : [],
      churchIds.length ? prisma.circuitExpenditure.findMany({ where: { circuitId: { in: circuitIds }, status: { in: ['APPROVED', 'PAID'] } }, select: { currency: true, amount: true }, take: 5000 }) : [],
    ]);
    const totals = (rows: Array<{ currency: string; amount: number | { toFixed: (n: number) => string } }>) => Object.entries(rows.reduce<Record<string, number>>((out, r) => ({ ...out, [r.currency]: (out[r.currency] ?? 0) + Number(typeof r.amount === 'number' ? r.amount.toFixed(2) : r.amount.toFixed(2)) }), {})).map(([currency, amount]) => ({ currency, amount }));
    return { id: mini.id, name: mini.name, status: mini.status, district: mini.district, circuits: mini.circuits.map((x) => x.circuit), committees: churches.flatMap((c) => c.committees.map((v) => ({ ...v, churchId: c.id, church: c.name }))), organizations: churches.flatMap((c) => c.organizations.map((v) => ({ ...v, churchId: c.id, church: c.name }))), programmes, leadership: appointments, financialSummary: { incomeByCurrency: totals(receipts), expenditureByCurrency: totals(expenditures), readOnly: true } };
  }
  async addProgramme(user: AuthorizedUser, id: string, raw: unknown) {
    await this.need(user, 'mini_conference:programme:manage', id);
    const input = ProgrammeSchema.parse(raw); const mini = await this.mini(id);
    if (input.organizationId) {
      const org = await prisma.organization.findUnique({ where: { id: input.organizationId }, select: { church: { select: { circuitId: true } } } });
      if (!org || !mini.circuits.some((x) => x.circuitId === org.church.circuitId)) throw new ValidationError('Organisation must belong to a participating Circuit');
    }
    return prisma.miniConferenceProgramme.create({ data: { miniConferenceId: id, ...input, createdBy: user.id } });
  }
}
export const miniConferenceService = new MiniConferenceService();
