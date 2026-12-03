/**
 * Read-only comparison for two protected rehearsal snapshots. It intentionally
 * fails closed: any changed count, financial total, or integrity finding must
 * be reviewed as an explicitly approved migration transformation.
 *
 *   npx tsx scripts/migration-rehearsal-compare.ts before.json after.json
 */
import { readFile } from 'node:fs/promises';

type Snapshot = { counts: Record<string, number>; totals: Record<string, unknown>; integrity: Record<string, unknown> };
const [beforePath, afterPath] = process.argv.slice(2);
if (!beforePath || !afterPath) throw new Error('Usage: migration-rehearsal-compare <before.json> <after.json>');
const parse = async (path: string) => JSON.parse(await readFile(path, 'utf8')) as Snapshot;
const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonical).sort().join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
};

const [before, after] = await Promise.all([parse(beforePath), parse(afterPath)]);
const differences: string[] = [];
for (const key of new Set([...Object.keys(before.counts), ...Object.keys(after.counts)])) {
  if ((before.counts[key] ?? 0) !== (after.counts[key] ?? 0)) differences.push(`count ${key}: ${before.counts[key] ?? 0} -> ${after.counts[key] ?? 0}`);
}
for (const key of new Set([...Object.keys(before.totals), ...Object.keys(after.totals)])) {
  if (canonical(before.totals[key]) !== canonical(after.totals[key])) differences.push(`financial total changed: ${key}`);
}
for (const key of new Set([...Object.keys(before.integrity), ...Object.keys(after.integrity)])) {
  if (canonical(before.integrity[key]) !== canonical(after.integrity[key])) differences.push(`integrity changed: ${key}`);
}
if (differences.length) {
  process.stderr.write(`${differences.join('\n')}\n`);
  process.exitCode = 1;
} else process.stdout.write('Snapshots match: counts, financial totals, and integrity checks are unchanged.\n');
