import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { prisma } from '@/database';

export class DocumentRepository {
  templates(churchId: string, type?: string) {
    return prisma.documentTemplate.findMany({ where: { churchId, ...(type ? { type } : {}) }, orderBy: { name: 'asc' } });
  }
  findTemplate(churchId: string, id: string) {
    return prisma.documentTemplate.findFirst({ where: { id, churchId } });
  }
  createTemplate(data: Prisma.DocumentTemplateUncheckedCreateInput) {
    return prisma.documentTemplate.create({ data });
  }
  updateTemplate(id: string, data: Prisma.DocumentTemplateUncheckedUpdateInput) {
    return prisma.documentTemplate.update({ where: { id }, data });
  }
  church(churchId: string) {
    return prisma.church.findUnique({ where: { id: churchId }, select: { name: true } });
  }
  member(churchId: string, id: string) {
    return prisma.member.findFirst({ where: { id, churchId }, select: { id: true, firstName: true, lastName: true, membershipNumber: true, archivedAt: true } });
  }
  create(data: Prisma.GeneratedDocumentUncheckedCreateInput) {
    return prisma.generatedDocument.create({ data });
  }
  find(churchId: string, id: string) {
    return prisma.generatedDocument.findFirst({ where: { id, churchId }, include: { member: { select: { firstName: true, lastName: true } } } });
  }
  async list(churchId: string, q: { type?: string; memberId?: string; skip: number; take: number }) {
    const where: Prisma.GeneratedDocumentWhereInput = { churchId, ...(q.type ? { type: q.type } : {}), ...(q.memberId ? { memberId: q.memberId } : {}) };
    const [items, total] = await Promise.all([
      prisma.generatedDocument.findMany({ where, orderBy: { createdAt: 'desc' }, skip: q.skip, take: q.take, select: { id: true, type: true, serial: true, title: true, memberId: true, voidedAt: true, createdAt: true } }),
      prisma.generatedDocument.count({ where }),
    ]);
    return { items, total };
  }
  /** Only a document that is still valid can be voided. */
  void(churchId: string, id: string, reason: string, now: Date) {
    return prisma.generatedDocument.updateMany({ where: { id, churchId, voidedAt: null }, data: { voidedAt: now, voidReason: reason } });
  }
  async createFile(data: { churchId: string; scopeType: string; scopeId: string; name: string; description: string | null; mimeType: string; size: number; content: string; createdBy: string }) {
    const id = randomUUID();
    await prisma.$executeRaw(Prisma.sql`INSERT INTO ScopedDocument (id, churchId, scopeType, scopeId, name, description, mimeType, size, content, createdBy, createdAt, updatedAt) VALUES (${id}, ${data.churchId}, ${data.scopeType}, ${data.scopeId}, ${data.name}, ${data.description}, ${data.mimeType}, ${data.size}, ${data.content}, ${data.createdBy}, NOW(3), NOW(3))`);
    return (await this.findFile(data.churchId, id))!;
  }
  findFile(churchId: string, id: string) {
    return prisma.$queryRaw<Array<{ id: string; churchId: string; scopeType: string; scopeId: string; name: string; description: string | null; mimeType: string; size: number; content: string; createdBy: string; archivedAt: Date | null; archivedBy: string | null; createdAt: Date; updatedAt: Date }>>(Prisma.sql`SELECT * FROM ScopedDocument WHERE churchId = ${churchId} AND id = ${id} LIMIT 1`).then((rows) => rows[0] ?? null);
  }
  async files(churchId: string, q: { scopeType: string; scopeId: string; includeArchived: boolean; skip: number; take: number }) {
    type Row = { id: string; scopeType: string; scopeId: string; name: string; description: string | null; mimeType: string; size: number; archivedAt: Date | null; createdAt: Date; updatedAt: Date };
    const active = q.includeArchived ? Prisma.empty : Prisma.sql`AND archivedAt IS NULL`;
    const [items, total] = await Promise.all([
      prisma.$queryRaw<Row[]>(Prisma.sql`SELECT id, scopeType, scopeId, name, description, mimeType, size, archivedAt, createdAt, updatedAt FROM ScopedDocument WHERE churchId = ${churchId} AND scopeType = ${q.scopeType} AND scopeId = ${q.scopeId} ${active} ORDER BY createdAt DESC LIMIT ${q.take} OFFSET ${q.skip}`),
      prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`SELECT COUNT(*) AS total FROM ScopedDocument WHERE churchId = ${churchId} AND scopeType = ${q.scopeType} AND scopeId = ${q.scopeId} ${active}`),
    ]);
    return { items, total: Number(total[0]?.total ?? 0) };
  }
  async updateFile(churchId: string, id: string, data: { name?: string; description?: string | null }) {
    if (data.name !== undefined && data.description !== undefined) await prisma.$executeRaw(Prisma.sql`UPDATE ScopedDocument SET name = ${data.name}, description = ${data.description}, updatedAt = NOW(3) WHERE id = ${id} AND churchId = ${churchId}`);
    else if (data.name !== undefined) await prisma.$executeRaw(Prisma.sql`UPDATE ScopedDocument SET name = ${data.name}, updatedAt = NOW(3) WHERE id = ${id} AND churchId = ${churchId}`);
    else await prisma.$executeRaw(Prisma.sql`UPDATE ScopedDocument SET description = ${data.description ?? null}, updatedAt = NOW(3) WHERE id = ${id} AND churchId = ${churchId}`);
    return (await this.findFile(churchId, id))!;
  }
  archiveFile(churchId: string, id: string, userId: string) {
    return prisma.$executeRaw(Prisma.sql`UPDATE ScopedDocument SET archivedAt = NOW(3), archivedBy = ${userId}, updatedAt = NOW(3) WHERE churchId = ${churchId} AND id = ${id} AND archivedAt IS NULL`).then((count) => ({ count }));
  }
}

export const documentRepository = new DocumentRepository();
