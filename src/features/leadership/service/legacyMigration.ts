import { Prisma } from '@prisma/client';
import { prisma } from '@/database';
import { logger } from '@/config/logger';
import { catalogueService, codeOf } from './catalogue';
import { appointmentService } from './appointments';

type LegacyTerm = { id: string; startDate: Date; plannedEndDate: Date | null; endDate: Date | null; status: string };
type LegacyAssignment = {
  id: string; churchId: string; memberId: string; roleId: string; position: string | null; startDate: Date; endDate: Date | null;
  sectionId: string | null; committeeId: string | null; role: { name: string }; terms: LegacyTerm[];
};

const statusOf = (term: Pick<LegacyTerm, 'status' | 'endDate' | 'plannedEndDate'>) =>
  term.status === 'TERMINATED' ? 'REVOKED' : term.status === 'COMPLETED' || term.endDate || term.plannedEndDate ? 'ENDED' : 'ACTIVE';

/**
 * One-way, idempotent bridge from the retired leadership tables.  It creates no
 * Member or User records and deliberately never updates the source rows.  Every
 * created appointment keeps an immutable link to its legacy assignment/term.
 */
export class LegacyLeadershipMigrationService {
  async migrateChurch(churchId: string) {
    await catalogueService.ensure(churchId);
    const rows = (await prisma.leadershipAssignment.findMany({
      where: { churchId },
      include: { role: { select: { name: true } }, terms: { orderBy: { termNumber: 'asc' } } },
    }) ?? []) as LegacyAssignment[];
    let created = 0; let linked = 0;
    const members = new Set<string>();
    for (const assignment of rows) {
      const position = await this.positionFor(assignment);
      const terms = assignment.terms.length
        ? assignment.terms.map((t) => ({ key: t.id, start: t.startDate, end: t.endDate ?? t.plannedEndDate, status: statusOf(t) }))
        : [{ key: assignment.id, start: assignment.startDate, end: assignment.endDate, status: assignment.endDate ? 'ENDED' : 'ACTIVE' }];
      for (const term of terms) {
        const where = assignment.terms.length ? { legacyTermId: term.key } : { legacyAssignmentId: term.key };
        const existing = await prisma.appointment.findFirst({ where });
        if (existing) { linked += 1; continue; }
        const scopeType = assignment.sectionId ? 'SECTION' : 'CHURCH';
        const scopeId = assignment.sectionId ?? assignment.churchId;
        try {
          await prisma.appointment.create({
            data: {
              churchId, memberId: assignment.memberId, positionId: position.id, scopeType, scopeId,
              sectionId: assignment.sectionId, committeeId: assignment.committeeId, termStart: term.start, termEnd: term.end,
              status: term.status, createdBy: 'legacy-migration', approvedBy: 'legacy-migration', approvedAt: term.start,
              ...(assignment.terms.length ? { legacyTermId: term.key } : { legacyAssignmentId: term.key }),
            },
          });
          created += 1; members.add(assignment.memberId);
        } catch (error) {
          // A pre-existing canonical appointment can be the same historical fact.
          // Do not create a duplicate merely to attach legacy provenance.
          if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
          linked += 1;
        }
      }
    }
    for (const memberId of members) await appointmentService.syncGrantsForMember(memberId);
    return { scanned: rows.length, created, linked };
  }

  private async positionFor(assignment: LegacyAssignment) {
    // A dedicated legacy position preserves the exact legacy role-to-permission
    // mapping without changing a configured catalogue position or broadening it.
    const code = `LEGACY_ROLE_${assignment.roleId}`;
    const existing = await prisma.positionDefinition.findUnique({ where: { churchId_code: { churchId: assignment.churchId, code } } });
    if (existing) return existing;
    const name = assignment.position?.trim() || assignment.role.name;
    try {
      return await prisma.positionDefinition.create({
        data: {
          churchId: assignment.churchId, code, name, groupName: 'Legacy leadership (migrated)',
          scopeKind: assignment.sectionId ? 'SECTION' : 'CHURCH', allowMultiple: true, mappedRoleId: assignment.roleId,
          aliases: JSON.stringify([codeOf(name)]),
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const winner = await prisma.positionDefinition.findUnique({ where: { churchId_code: { churchId: assignment.churchId, code } } });
        if (winner) return winner;
      }
      logger.error({ err: error, assignmentId: assignment.id }, 'Could not create a legacy position definition');
      throw error;
    }
  }
}

export const legacyLeadershipMigrationService = new LegacyLeadershipMigrationService();
