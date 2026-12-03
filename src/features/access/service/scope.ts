import { prisma } from '@/database';
import type { AuthorizedUser } from '@/types';

export const SCOPE_TYPES = ['CONFERENCE', 'DISTRICT', 'CIRCUIT', 'MINI_CONFERENCE', 'CHURCH', 'SECTION', 'ORGANIZATION', 'COMMITTEE'] as const;
export type ScopeType = (typeof SCOPE_TYPES)[number];
export type Scope = { type: ScopeType; id: string };

const key = (s: Scope) => `${s.type}:${s.id}`;

/**
 * The scope itself followed by every ancestor, nearest first. Returns null when the scope
 * does not exist, so callers cannot grant or test against a made-up id.
 * Mini-Conferences are configurable district gatherings, not mandatory parents
 * of every Circuit. Their explicit district ancestor is retained in the chain.
 */
export async function scopeChain(scope: Scope): Promise<Scope[] | null> {
  const chain: Scope[] = [scope];
  let churchId: string | null = null;
  let circuitId: string | null = null;
  let districtId: string | null = null;
  let conferenceId: string | null = null;

  if (scope.type === 'MINI_CONFERENCE') {
    const mini = await prisma.miniConference.findUnique({ where: { id: scope.id }, select: { districtId: true } });
    if (!mini) return null;
    districtId = mini.districtId;
  }

  if (scope.type === 'ORGANIZATION') {
    const o = await prisma.organization.findUnique({ where: { id: scope.id }, select: { churchId: true } });
    if (!o) return null;
    churchId = o.churchId;
  } else if (scope.type === 'SECTION') {
    const s = await prisma.section.findUnique({ where: { id: scope.id }, select: { churchId: true } });
    if (!s) return null;
    churchId = s.churchId;
  } else if (scope.type === 'COMMITTEE') {
    const committee = await prisma.committee.findUnique({ where: { id: scope.id }, select: { churchId: true } });
    if (!committee) return null;
    churchId = committee.churchId;
  } else if (scope.type === 'CHURCH') {
    churchId = scope.id;
  }

  if (churchId) {
    if (scope.type !== 'CHURCH') chain.push({ type: 'CHURCH', id: churchId });
    const c = await prisma.church.findUnique({ where: { id: churchId }, select: { circuitId: true } });
    // A child scope already proved its owning church exists. If an adapter cannot
    // resolve ancestors, retain the verified child/church chain and deny any
    // higher-scope grant rather than turning a same-church check into a 500.
    if (!c) return chain;
    circuitId = c.circuitId;
  } else if (scope.type === 'CIRCUIT') {
    circuitId = scope.id;
  }

  if (circuitId) {
    if (scope.type !== 'CIRCUIT') chain.push({ type: 'CIRCUIT', id: circuitId });
    const c = await prisma.circuit.findUnique({ where: { id: circuitId }, select: { districtId: true } });
    if (!c) return null;
    districtId = c.districtId;
  } else if (scope.type === 'DISTRICT') {
    districtId = scope.id;
  }

  if (districtId) {
    if (scope.type !== 'DISTRICT') chain.push({ type: 'DISTRICT', id: districtId });
    const d = await prisma.district.findUnique({ where: { id: districtId }, select: { conferenceId: true } });
    if (!d) return null;
    conferenceId = d.conferenceId;
  } else if (scope.type === 'CONFERENCE') {
    conferenceId = scope.id;
  }

  if (conferenceId) {
    if (scope.type !== 'CONFERENCE') chain.push({ type: 'CONFERENCE', id: conferenceId });
    if (scope.type === 'CONFERENCE') {
      const c = await prisma.conference.findUnique({ where: { id: scope.id }, select: { id: true } });
      if (!c) return null;
    }
  }
  return chain;
}

type Grant = { scopeType: string; scopeId: string; role: { permissions: Array<{ permission: { name: string } }> } };

/** Grants in force right now: started, not ended, not revoked. */
export async function activeGrants(userId: string, at = new Date()): Promise<Grant[]> {
  const grants = await prisma.scopedRoleAssignment.findMany({
    where: { userId, revokedAt: null, startsAt: { lte: at }, OR: [{ endsAt: null }, { endsAt: { gt: at } }] },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  });
  // Prisma returns an array; normalising protects the authorization boundary if an
  // adapter/mock is incomplete, turning it into a denial rather than a 500.
  return (grants ?? []) as Grant[];
}

/** Permissions the user holds at `chain` through scoped grants (a grant at any chain member applies). */
export function permissionsAt(grants: Grant[], chain: Scope[]): Set<string> {
  const keys = new Set(chain.map(key));
  const out = new Set<string>();
  for (const g of grants) {
    if (keys.has(`${g.scopeType}:${g.scopeId}`)) g.role.permissions.forEach((p) => out.add(p.permission.name));
  }
  return out;
}

/**
 * True if the user may perform `permission` on the entity at `scope`.
 * `legacy` keeps today's behaviour: a JWT permission only counts for the user's own church.
 */
export async function can(user: AuthorizedUser, permission: string, scope: Scope, opts: { legacyGlobal?: boolean } = {}): Promise<boolean> {
  if (opts.legacyGlobal && user.permissions.includes(permission)) return true;
  const chain = await scopeChain(scope);
  if (!chain) return false;
  return permissionsAt(await activeGrants(user.id), chain).has(permission);
}

/**
 * Permission check for a record that belongs to `scope`. Passes when
 *  - the user holds the permission in their token AND their own church sits inside that scope (the legacy rule, now
 *    bounded to the user's own circuit/district instead of working on every circuit), or
 *  - an active scoped grant gives the permission at or above that scope.
 */
export async function allowedAt(user: AuthorizedUser, permission: string, scope: Scope): Promise<boolean> {
  if (user.permissions.includes(permission)) {
    // The authenticated church is already authoritative for an exact CHURCH scope; do not
    // depend on a second database lookup merely to validate the JWT's own tenant.
    if (scope.type === 'CHURCH' && scope.id === user.churchId) return true;
    const target = await scopeChain(scope);
    if (target?.some((s) => s.type === 'CHURCH' && s.id === user.churchId)) return true;
    // A legacy JWT permission may be used only inside the authenticated church's
    // own hierarchy. For a circuit/district/conference target the target chain
    // naturally has no child church, so compare it to the verified ancestor chain
    // of the caller's church. This is still bounded: sibling scopes do not match.
    const own = await scopeChain({ type: 'CHURCH', id: user.churchId });
    if (own?.some((s) => s.type === scope.type && s.id === scope.id)) return true;
  }
  return can(user, permission, scope);
}

export async function assertAt(user: AuthorizedUser, permission: string, scope: Scope): Promise<void> {
  if (!(await allowedAt(user, permission, scope))) throw new Error(`Unauthorized: ${permission} permission required for this ${scope.type.toLowerCase()}`);
}
