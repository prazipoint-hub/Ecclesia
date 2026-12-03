import { sectionRepository } from '../repository';
import { Section } from '@prisma/client';
import { AuthorizedUser } from '@/types';
import { v4 as uuidv4 } from 'uuid';
import { prisma } from '@/database';
import { appointmentService } from '@/features/leadership/service/appointments';
import { assertAt, allowedAt } from '@/features/access/service/scope';

export class SectionService {
  /**
   * Get section by ID
   */
  async getSection(id: string, user: AuthorizedUser): Promise<Section | null> {
    return sectionRepository.findById(id, user);
  }

  /**
   * List sections for church
   */
  async listSections(
    churchId: string,
    user: AuthorizedUser,
    options?: { skip?: number; take?: number }
  ) {
    return sectionRepository.listByChurch(churchId, user, options);
  }

  /**
   * Create section
   */
  async createSection(
    data: {
      name: string;
      churchId: string;
      code?: string;
    },
    user: AuthorizedUser
  ): Promise<Section> {
    // This named administrator permission is deliberately global; ordinary
    // section creation still resolves at the target Church.
    if (!user.permissions.includes('section:create:all_churches')) {
      await assertAt(user, 'section:create', { type: 'CHURCH', id: data.churchId });
    }

    const section = await sectionRepository.create({
      id: uuidv4(),
      name: data.name,
      churchId: data.churchId,
      code: data.code || null,
    });

    // Audit log
    await this.logAudit({
      sectionId: section.id,
      action: 'SECTION_CREATED',
      actorId: user.id,
      churchId: data.churchId,
      changes: { created: section },
    });

    return section;
  }

  /**
   * Assign section leadership
   * Critical: Establishes section leader, vice leader, secretary, treasurer
   */
  async assignLeadership(
    data: {
      sectionId: string;
      memberId: string;
      position: 'LEADER' | 'VICE_LEADER' | 'SECRETARY' | 'TREASURER';
      effectiveDate?: Date;
    },
    user: AuthorizedUser
  ) {
    // Load first: caller-supplied Church/Section values are never authority.
    const section = await prisma.section.findUnique({ where: { id: data.sectionId } });
    if (!section) {
      throw new Error('Section not found');
    }
    if (!(await allowedAt(user, 'section:manage', { type: 'SECTION', id: section.id }))) {
      // Keep the existing non-disclosing contract for an altered Section id.
      throw new Error('Section not found');
    }

    // Verify member exists and is in this church
    const member = await prisma.member.findUnique({
      where: { id: data.memberId },
    });
    if (!member || member.churchId !== section.churchId) {
      throw new Error('Member not found in this church');
    }

    const roleName = `Section ${data.position}`;
    const role = await prisma.role.upsert({
      where: { churchId_name: { churchId: section.churchId, name: roleName } },
      update: {},
      create: { id: uuidv4(), churchId: section.churchId, name: roleName },
    });

    // End the prior canonical appointment; historical legacy assignments are intentionally read-only.
    await prisma.appointment.updateMany({
      where: {
        churchId: section.churchId,
        sectionId: data.sectionId,
        position: { code: `SECTION_${data.position}` },
        status: 'ACTIVE',
        OR: [{ termEnd: null }, { termEnd: { gt: data.effectiveDate || new Date() } }],
      },
      data: {
        termEnd: data.effectiveDate || new Date(), status: 'ENDED',
      },
    });

    const position = await prisma.positionDefinition.upsert({
      where: { churchId_code: { churchId: section.churchId, code: `SECTION_${data.position}` } },
      update: { mappedRoleId: role.id },
      create: { churchId: section.churchId, code: `SECTION_${data.position}`, name: roleName, groupName: 'Section leadership', scopeKind: 'SECTION', allowMultiple: false, mappedRoleId: role.id },
    });

    // Create the replacement as an appointment; a linked account receives only this section-scoped role.
    const assignment = await prisma.appointment.create({
      data: {
        churchId: section.churchId,
        memberId: data.memberId,
        positionId: position.id,
        scopeType: 'SECTION',
        scopeId: data.sectionId,
        sectionId: data.sectionId,
        termStart: data.effectiveDate || new Date(),
        status: 'ACTIVE',
        createdBy: user.id,
        approvedBy: user.id,
        approvedAt: new Date(),
      },
    });
    await appointmentService.syncGrantsForMember(data.memberId);

    // Audit log
    await this.logAudit({
      sectionId: data.sectionId,
      action: 'SECTION_LEADERSHIP_ASSIGNED',
      actorId: user.id,
      churchId: section.churchId,
      changes: {
        memberId: data.memberId,
        position: data.position,
      },
    });

    return assignment;
  }

  /**
   * Get section members
   */
  async getSectionMembers(sectionId: string, user: AuthorizedUser) {
    const section = await sectionRepository.findById(sectionId, user);
    if (!section) {
      throw new Error('Section not found');
    }

    return prisma.member.findMany({
      where: { sectionId },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });
  }

  /**
   * Get section leadership
   */
  async getSectionLeadership(sectionId: string, user: AuthorizedUser) {
    const section = await sectionRepository.findById(sectionId, user);
    if (!section) {
      throw new Error('Section not found');
    }

    return sectionRepository.getLeadership(sectionId);
  }

  /**
   * Log audit event
   */
  private async logAudit(data: {
    sectionId: string;
    action: string;
    actorId: string;
    churchId: string;
    changes: any;
  }): Promise<void> {
    await prisma.auditLog.create({
      data: {
        id: uuidv4(),
        action: data.action,
        actorId: data.actorId,
        entityType: 'SECTION',
        entityId: data.sectionId,
        churchId: data.churchId,
        changes: JSON.stringify(data.changes),
        timestamp: new Date(),
      },
    });
  }
}

export const sectionService = new SectionService();
