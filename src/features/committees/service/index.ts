import { prisma } from '@/database';
import { AuthorizedUser } from '@/types';
import { v4 as uuidv4 } from 'uuid';
import { CreateCommitteeDTO, UpdateCommitteeDTO } from '../types';
import { committeeRepository } from '../repository';
import { assertAt } from '@/features/access/service/scope';

export class CommitteeService {
  async list(user: AuthorizedUser) { await assertAt(user, 'committee:view', { type: 'CHURCH', id: user.churchId }); return committeeRepository.list(user.churchId); }
  async create(data: CreateCommitteeDTO, user: AuthorizedUser) {
    await assertAt(user, 'committee:create', { type: 'CHURCH', id: user.churchId });
    const actorId = this.actor(user);
    const existing = await prisma.committee.findFirst({ where: { churchId: user.churchId, name: data.name }, select: { id: true } });
    if (existing) throw new Error('Invalid: a committee with this name already exists');
    const committee = await committeeRepository.create({ ...data, churchId: user.churchId });
    await this.audit('COMMITTEE_CREATED', committee.id, actorId, user.churchId, { name: committee.name });
    return committee;
  }
  async update(id: string, data: UpdateCommitteeDTO, user: AuthorizedUser) {
    const existing = await prisma.committee.findUnique({ where: { id }, select: { id: true, churchId: true } });
    if (!existing) throw new Error('Committee not found');
    await assertAt(user, 'committee:update', { type: 'COMMITTEE', id: existing.id });
    const actorId = this.actor(user);
    if (data.name) {
      const duplicate = await prisma.committee.findFirst({ where: { churchId: user.churchId, name: data.name, NOT: { id } }, select: { id: true } });
      if (duplicate) throw new Error('Invalid: a committee with this name already exists');
    }
    const committee = await committeeRepository.update(id, user.churchId, data);
    if (!committee) throw new Error('Committee not found');
    await this.audit('COMMITTEE_UPDATED', id, actorId, user.churchId, { name: data.name });
    return committee;
  }
  private actor(user: AuthorizedUser) { if (!user.memberId) throw new Error('Invalid: a member-linked account is required for committee administration'); return user.memberId; }
  private async audit(action: string, entityId: string, actorId: string, churchId: string, changes: Record<string, unknown>) { await prisma.auditLog.create({ data: { id: uuidv4(), action, entityType: 'COMMITTEE', entityId, actorId, churchId, changes: JSON.stringify(changes), timestamp: new Date() } }); }
}
export const committeeService = new CommitteeService();
