import { familyRepository } from '../repository';
import { Family } from '@prisma/client';
import { AuthorizedUser } from '@/types';
import { v4 as uuidv4 } from 'uuid';
import { prisma } from '@/database';
import { assertAt } from '@/features/access/service/scope';
import { ForbiddenError, NotFoundError, ValidationError } from '@/types/errors';

export class FamilyService {
  /**
   * Get family by ID
   */
  async getFamily(id: string, user: AuthorizedUser) {
    const family = await familyRepository.findById(id);
    if (!family) return null;
    await assertAt(user, 'family:view', { type: 'CHURCH', id: family.churchId });
    return family;
  }

  /**
   * List families for church
   */
  async listFamilies(
    churchId: string,
    user: AuthorizedUser,
    options?: { skip?: number; take?: number; sectionId?: string }
  ) {
    await assertAt(user, 'family:view', { type: 'CHURCH', id: churchId });
    if (options?.sectionId) {
      const section = await prisma.section.findUnique({ where: { id: options.sectionId }, select: { churchId: true } });
      if (!section || section.churchId !== churchId) throw new ValidationError('Section does not belong to this church');
      await assertAt(user, 'family:view', { type: 'SECTION', id: options.sectionId });
    }
    return familyRepository.listByChurch(churchId, options);
  }

  /**
   * Create family
   */
  async createFamily(
    data: {
      name: string;
      churchId: string;
      sectionId?: string;
      headOfFamilyId?: string;
    },
    user: AuthorizedUser
  ): Promise<Family> {
    await assertAt(user, 'family:create', { type: 'CHURCH', id: data.churchId });
    if (data.sectionId) {
      const section = await prisma.section.findUnique({ where: { id: data.sectionId }, select: { churchId: true } });
      if (!section || section.churchId !== data.churchId) throw new ValidationError('Section does not belong to this church');
      await assertAt(user, 'family:create', { type: 'SECTION', id: data.sectionId });
    }
    if (data.headOfFamilyId) {
      const head = await prisma.member.findUnique({ where: { id: data.headOfFamilyId }, select: { churchId: true } });
      if (!head || head.churchId !== data.churchId) throw new ValidationError('Head of family does not belong to this church');
    }

    const family = await familyRepository.create({
      id: uuidv4(),
      name: data.name,
      churchId: data.churchId,
      sectionId: data.sectionId || null,
      headOfFamilyId: data.headOfFamilyId || null,
    });

    // Audit log
    await this.logAudit({
      familyId: family.id,
      action: 'FAMILY_CREATED',
      actorId: user.id,
      churchId: data.churchId,
      changes: { created: family },
    });

    return family;
  }

  /**
   * Add member to family
   */
  async addMemberToFamily(
    familyId: string,
    memberId: string,
    relationshipType: string,
    user: AuthorizedUser
  ) {
    const family = await familyRepository.findById(familyId);
    if (!family) {
      throw new NotFoundError('Family');
    }
    await assertAt(user, 'family:update', { type: 'CHURCH', id: family.churchId });
    if (family.sectionId) await assertAt(user, 'family:update', { type: 'SECTION', id: family.sectionId });
    const member = await prisma.member.findUnique({ where: { id: memberId }, select: { churchId: true } });
    if (!member || member.churchId !== family.churchId) throw new ValidationError('Member does not belong to this family church');

    const relationship = await familyRepository.addMember(familyId, memberId, relationshipType);

    // Audit log
    await this.logAudit({
      familyId,
      action: 'FAMILY_MEMBER_ADDED',
      actorId: user.id,
      churchId: family.churchId,
      changes: { memberId, relationshipType },
    });

    return relationship;
  }

  /**
   * Get family members with relationships
   */
  async getFamilyMembers(familyId: string, user: AuthorizedUser) {
    const family = await familyRepository.findById(familyId);
    if (!family) {
      throw new NotFoundError('Family');
    }
    await assertAt(user, 'family:view', { type: 'CHURCH', id: family.churchId });
    if (family.sectionId) await assertAt(user, 'family:view', { type: 'SECTION', id: family.sectionId });

    return familyRepository.getMembers(familyId);
  }

  /**
   * Get families for member
   */
  async getMemberFamilies(memberId: string, user: AuthorizedUser) {
    // Verify user can access this member
    const memberSvc = await prisma.member.findUnique({
      where: { id: memberId },
      select: { churchId: true },
    });

    if (!memberSvc) throw new NotFoundError('Member');
    await assertAt(user, 'family:view', { type: 'CHURCH', id: memberSvc.churchId });

    return familyRepository.getForMember(memberId);
  }

  /**
   * Log audit event
   */
  private async logAudit(data: {
    familyId: string;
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
        entityType: 'FAMILY',
        entityId: data.familyId,
        churchId: data.churchId,
        changes: JSON.stringify(data.changes),
        timestamp: new Date(),
      },
    });
  }
}

export const familyService = new FamilyService();
