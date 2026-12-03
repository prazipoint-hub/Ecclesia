import { prisma } from '@/database';
import { AuthorizedUser } from '@/types';
import { v4 as uuidv4 } from 'uuid';
import { CreateEventDTO, RecordAttendanceDTO, UpdateEventDTO } from '../types';
import { eventRepository } from '../repository';
import { assertAt, type Scope } from '@/features/access/service/scope';

export class EventService {
  async list(filters: { status?: string; from?: Date; to?: Date; take?: number }, user: AuthorizedUser) {
    const result = await eventRepository.list(user.churchId, filters);
    // A scoped organisation/section appointment must not turn a Church-wide
    // event list into a data leak. Filter each persisted event at its own scope.
    const events = [] as typeof result.events;
    for (const event of result.events) {
      if (await this.allowed(user, 'event:view', this.scopeFor(event))) events.push(event);
    }
    return { events, total: events.length };
  }

  async get(eventId: string, user: AuthorizedUser) {
    const event = await eventRepository.findById(eventId, user.churchId);
    if (!event) throw new Error('Event not found');
    await assertAt(user, 'event:view', this.scopeFor(event));
    return event;
  }

  async create(data: CreateEventDTO, user: AuthorizedUser) {
    const actorId = this.actorId(user);
    this.validateDates(data.startDateTime, data.endDateTime);
    await this.validateScope(data, user.churchId);
    await assertAt(user, 'event:create', await this.scopeForInput(data, user.churchId));
    const event = await eventRepository.create({ ...data, churchId: user.churchId, status: 'SCHEDULED' });
    await this.audit('EVENT_CREATED', event.id, actorId, user.churchId, { eventType: event.eventType, sectionId: event.sectionId, organizationId: event.organizationId });
    return event;
  }

  async update(eventId: string, data: UpdateEventDTO, user: AuthorizedUser) {
    const actorId = this.actorId(user);
    const existing = await this.get(eventId, user);
    await assertAt(user, 'event:update', this.scopeFor(existing));
    this.validateDates(data.startDateTime ?? existing.startDateTime, data.endDateTime ?? existing.endDateTime ?? undefined);
    await this.validateScope(data, user.churchId);
    if (data.sectionId || data.organizationId) await assertAt(user, 'event:update', await this.scopeForInput(data, user.churchId));
    const event = await eventRepository.update(eventId, user.churchId, data);
    if (!event) throw new Error('Event not found');
    await this.audit('EVENT_UPDATED', eventId, actorId, user.churchId, { status: data.status, sectionId: data.sectionId, organizationId: data.organizationId });
    return event;
  }

  async listAttendance(eventId: string, user: AuthorizedUser) {
    const event = await this.get(eventId, user);
    const attendance = await eventRepository.listAttendance(eventId, event.churchId);
    if (!attendance) throw new Error('Event not found');
    return attendance;
  }

  async recordAttendance(eventId: string, data: RecordAttendanceDTO, user: AuthorizedUser) {
    const actorId = this.actorId(user);
    const event = await this.get(eventId, user);
    await assertAt(user, 'event:attendance:record', this.scopeFor(event));
    const member = await prisma.member.findFirst({ where: { id: data.memberId, churchId: user.churchId }, select: { id: true } });
    if (!member) throw new Error('Member not found in this church');
    const attendance = await eventRepository.recordAttendance(eventId, data);
    await this.audit('EVENT_ATTENDANCE_RECORDED', eventId, actorId, user.churchId, { memberId: data.memberId, status: data.status });
    return attendance;
  }

  private scopeFor(event: { churchId: string; sectionId?: string | null; organizationId?: string | null }): Scope {
    if (event.organizationId) return { type: 'ORGANIZATION', id: event.organizationId };
    if (event.sectionId) return { type: 'SECTION', id: event.sectionId };
    return { type: 'CHURCH', id: event.churchId };
  }

  private async allowed(user: AuthorizedUser, permission: string, scope: Scope): Promise<boolean> {
    try { await assertAt(user, permission, scope); return true; } catch { return false; }
  }

  private async scopeForInput(data: Pick<CreateEventDTO & UpdateEventDTO, 'sectionId' | 'organizationId'>, churchId: string): Promise<Scope> {
    if (data.organizationId) return { type: 'ORGANIZATION', id: data.organizationId };
    if (data.sectionId) return { type: 'SECTION', id: data.sectionId };
    return { type: 'CHURCH', id: churchId };
  }

  private actorId(user: AuthorizedUser): string {
    if (!user.memberId) throw new Error('Invalid: a member-linked account is required for event management');
    return user.memberId;
  }

  private validateDates(start: Date, end?: Date): void {
    if (end && end < start) throw new Error('Invalid: event end date must be after its start date');
  }

  private async validateScope(data: Pick<CreateEventDTO & UpdateEventDTO, 'sectionId' | 'organizationId'>, churchId: string): Promise<void> {
    if (data.sectionId) {
      const section = await prisma.section.findFirst({ where: { id: data.sectionId, churchId }, select: { id: true } });
      if (!section) throw new Error('Section not found in this church');
    }
    if (data.organizationId) {
      const organization = await prisma.organization.findFirst({ where: { id: data.organizationId, churchId }, select: { id: true } });
      if (!organization) throw new Error('Organization not found in this church');
    }
  }

  private async audit(action: string, eventId: string, actorId: string, churchId: string, changes: Record<string, unknown>) {
    await prisma.auditLog.create({ data: { id: uuidv4(), action, entityType: 'EVENT', entityId: eventId, actorId, churchId, changes: JSON.stringify(changes), timestamp: new Date() } });
  }
}

export const eventService = new EventService();
