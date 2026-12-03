import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { createMockPrisma } from './helpers/mockPrisma';
const mocked = vi.hoisted(() => ({ prisma: undefined as unknown }));
vi.mock('@/database', async () => { const { createMockPrisma: create } = await import('./helpers/mockPrisma'); mocked.prisma = create(); return { prisma: mocked.prisma, default: mocked.prisma }; });
import { documentService } from '@/features/documents/service';
const prisma = mocked.prisma as ReturnType<typeof createMockPrisma>;
const user = { id: 'u1', churchId: 'church-1', permissions: [] } as any;
beforeEach(() => { vi.resetAllMocks(); prisma.scopedRoleAssignment.findMany.mockResolvedValue([]); });
describe('document Church scope', () => {
  test('accepts an active Church-scoped document view grant', async () => {
    prisma.scopedRoleAssignment.findMany.mockResolvedValue([{ scopeType: 'CHURCH', scopeId: 'church-1', role: { permissions: [{ permission: { name: 'document:view' } }] } }]);
    prisma.church.findUnique.mockResolvedValue(null); prisma.documentTemplate.findMany.mockResolvedValue([]);
    await expect(documentService.templates(user)).resolves.toEqual([]);
  });
  test('does not query documents with a flat-less caller', async () => {
    await expect(documentService.templates(user)).rejects.toThrow('Unauthorized');
    expect(prisma.documentTemplate.findMany).not.toHaveBeenCalled();
  });

  test('uploads, lists and archives a file only through its exact scoped permissions', async () => {
    const manager = { ...user, permissions: ['document:view', 'document:manage'] };
    const row = { id: 'file-1', churchId: 'church-1', scopeType: 'CHURCH', scopeId: 'church-1', name: 'minutes.pdf', description: null, mimeType: 'application/pdf', size: 3, content: Buffer.from('pdf').toString('base64'), createdBy: 'u1', archivedAt: null, archivedBy: null, createdAt: new Date(), updatedAt: new Date() };
    prisma.$executeRaw.mockResolvedValue(1);
    prisma.$queryRaw.mockResolvedValueOnce([row]);
    const uploaded = await documentService.uploadFile(manager, { scopeType: 'CHURCH', scopeId: 'church-1', name: row.name, mimeType: row.mimeType, size: 3, content: row.content });
    expect(uploaded).not.toHaveProperty('content');
    expect(prisma.auditLog.create.mock.calls[0][0].data.action).toBe('SCOPED_DOCUMENT_UPLOADED');

    prisma.$queryRaw.mockResolvedValueOnce([{ ...row, content: undefined }]).mockResolvedValueOnce([{ total: 1n }]);
    await expect(documentService.files(manager, { scopeType: 'CHURCH', scopeId: 'church-1', includeArchived: false, skip: 0, take: 25 })).resolves.toMatchObject({ total: 1 });

    prisma.$queryRaw.mockResolvedValueOnce([row]);
    await expect(documentService.archiveFile(manager, row.id)).resolves.toBeUndefined();
  });

  test('refuses malformed base64 size before storing a scoped file', async () => {
    const manager = { ...user, permissions: ['document:manage'] };
    await expect(documentService.uploadFile(manager, { scopeType: 'CHURCH', scopeId: 'church-1', name: 'x.txt', mimeType: 'text/plain', size: 4, content: Buffer.from('x').toString('base64') })).rejects.toThrow('size does not match');
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });
});
