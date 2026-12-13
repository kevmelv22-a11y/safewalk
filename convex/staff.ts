import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { ConvexError, v } from 'convex/values';
import type { Doc, Id } from './_generated/dataModel';
import { getAuthUserId } from '@convex-dev/auth/server';
import { activeGrant, activeStaffGrant, audit, fail, isAdmin, isPremium, isStaffMember, isStaffOrAdmin, rateLimit, requireUser } from './lib';
import { cleanNote, extendWindow, grantWindow, staffGrantActive, type StaffDuration } from './staffDuration';

const durationV = v.union(
  v.literal('7d'), v.literal('1m'), v.literal('3m'), v.literal('1y'), v.literal('lifetime'), v.literal('custom'),
);

async function requireStaff(ctx: QueryCtx) {
  const uid = await requireUser(ctx);
  if (!(await isStaffOrAdmin(ctx, uid))) fail('FORBIDDEN');
  return uid;
}

async function identityOf(ctx: QueryCtx, userId: Id<'users'>) {
  const profile = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', userId)).first();
  const user = await ctx.db.get(userId);
  return { name: profile?.displayName ?? '', email: user?.email ?? null };
}

async function roleOf(ctx: QueryCtx, userId: Id<'users'>): Promise<'admin' | 'staff' | 'user'> {
  if (await isAdmin(ctx, userId)) return 'admin';
  if (await isStaffMember(ctx, userId)) return 'staff';
  return 'user';
}

function publicGrant(g: Doc<'staffGrants'>, now: number) {
  return {
    id: g._id,
    userId: g.userId,
    tier: g.tier,
    lifetime: g.lifetime,
    expiresAt: g.lifetime ? null : g.expiresAt ?? null,
    grantedAt: g.grantedAt,
    grantedBy: g.grantedBy,
    revokedAt: g.revokedAt ?? null,
    note: g.note ?? null,
    active: staffGrantActive(g, now),
  };
}

async function record(
  ctx: MutationCtx,
  actorId: Id<'users'>,
  action: 'grant' | 'extend' | 'revoke',
  grant: Doc<'staffGrants'>,
  duration: string,
  reason?: 'manual' | 'replaced',
) {
  await ctx.db.insert('staffAudit', {
    actorId,
    action,
    targetUserId: grant.userId,
    grantId: grant._id,
    tier: 'premium',
    lifetime: grant.lifetime,
    expiresAt: grant.expiresAt,
    duration,
    note: grant.note,
    reason,
    at: Date.now(),
  });
  await audit(ctx, actorId, `staff.${action}`, grant.userId, {
    grantId: grant._id,
    tier: 'premium',
    lifetime: grant.lifetime,
    expiresAt: grant.expiresAt ?? null,
    duration,
    note: grant.note ?? null,
    reason: reason ?? null,
  });
}

/** Staff of beheerder. Geen locaties, codes of tokens. */
export const whoami = query({ args: {}, handler: async (ctx) => {
  const uid = await getAuthUserId(ctx);
  if (!uid) return null;
  const admin = await isAdmin(ctx, uid);
  return { admin, staff: admin || await isStaffMember(ctx, uid) };
} });

export const users = query({
  args: { search: v.optional(v.string()) },
  handler: async (ctx, { search }) => {
    await requireStaff(ctx);
    const now = Date.now();
    const rows = await ctx.db.query('profiles').order('desc').take(500);
    const q = search?.trim().toLowerCase() ?? '';
    const matched: { profile: Doc<'profiles'>; email: string | null }[] = [];
    for (const profile of rows) {
      const user = await ctx.db.get(profile.userId);
      const email = user?.email ?? null;
      const hit = !q || profile.displayName.toLowerCase().includes(q) || (email ?? '').toLowerCase().includes(q);
      if (!hit) continue;
      matched.push({ profile, email });
      if ((!q && matched.length >= 40) || (q && matched.length >= 50)) break;
    }
    return Promise.all(matched.map(async ({ profile, email }) => {
      const sub = await ctx.db.query('subscriptions').withIndex('by_user', (x) => x.eq('userId', profile.userId)).first();
      const storeActive = !!sub && sub.tier === 'premium' && (sub.expiresAt === undefined || sub.expiresAt > now);
      const referral = await activeGrant(ctx, profile.userId, now);
      const gift = await activeStaffGrant(ctx, profile.userId, now);
      return {
        userId: profile.userId,
        displayName: profile.displayName,
        email,
        role: await roleOf(ctx, profile.userId),
        createdAt: profile._creationTime,
        restricted: profile.restricted,
        premium: await isPremium(ctx, profile.userId),
        storeActive,
        storeExpiresAt: storeActive ? sub?.expiresAt ?? null : null,
        storeProvider: storeActive ? sub?.provider ?? null : null,
        referralUntil: referral?.expiresAt ?? null,
        staffActive: !!gift,
        staffLifetime: gift?.lifetime ?? false,
        staffExpiresAt: gift && !gift.lifetime ? gift.expiresAt ?? null : null,
        staffNote: gift?.note ?? null,
      };
    }));
  },
});

export const grants = query({ args: {}, handler: async (ctx) => {
  await requireStaff(ctx);
  const now = Date.now();
  const rows = await ctx.db.query('staffGrants').order('desc').take(150);
  return Promise.all(rows.map(async (g) => {
    const target = await identityOf(ctx, g.userId);
    const granter = await identityOf(ctx, g.grantedBy);
    return {
      ...publicGrant(g, now),
      displayName: target.name,
      email: target.email,
      grantedByName: granter.name,
      grantedByEmail: granter.email,
    };
  }));
} });

export const log = query({ args: {}, handler: async (ctx) => {
  await requireStaff(ctx);
  const rows = await ctx.db.query('staffAudit').order('desc').take(200);
  return Promise.all(rows.map(async (row) => {
    const actor = await identityOf(ctx, row.actorId);
    const target = await identityOf(ctx, row.targetUserId);
    return {
      id: row._id,
      at: row.at,
      action: row.action,
      actorName: actor.name,
      actorEmail: actor.email,
      targetUserId: row.targetUserId,
      targetName: target.name,
      targetEmail: target.email,
      tier: row.tier,
      lifetime: row.lifetime,
      expiresAt: row.lifetime ? null : row.expiresAt ?? null,
      duration: row.duration,
      note: row.note ?? null,
      reason: row.reason ?? null,
    };
  }));
} });

async function applyWindow(
  ctx: MutationCtx,
  actor: Id<'users'>,
  userId: Id<'users'>,
  duration: StaffDuration,
  customExpiresAt: number | undefined,
  note: string | undefined,
) {
  const user = await ctx.db.get(userId);
  if (!user) fail('NOT_FOUND');
  const window = grantWindow(Date.now(), duration, customExpiresAt);
  if ('error' in window) throw new ConvexError(window.error);
  const now = Date.now();
  const existing = await ctx.db.query('staffGrants').withIndex('by_user', (q) => q.eq('userId', userId)).collect();
  for (const prev of existing) {
    if (!staffGrantActive(prev, now)) continue;
    await ctx.db.patch(prev._id, { revokedAt: now, revokedBy: actor });
    const revoked = await ctx.db.get(prev._id);
    if (revoked) await record(ctx, actor, 'revoke', revoked, 'replaced', 'replaced');
  }
  const grantId = await ctx.db.insert('staffGrants', {
    userId,
    tier: 'premium',
    lifetime: window.lifetime,
    expiresAt: window.lifetime ? undefined : window.expiresAt,
    grantedBy: actor,
    grantedAt: now,
    note: cleanNote(note),
  });
  const grant = await ctx.db.get(grantId);
  if (!grant) throw new ConvexError('NOT_FOUND');
  await record(ctx, actor, 'grant', grant, duration);
  return { grantId, lifetime: grant.lifetime, expiresAt: grant.lifetime ? null : grant.expiresAt ?? null };
}

export const grant = mutation({
  args: {
    userId: v.id('users'),
    tier: v.literal('premium'),
    duration: durationV,
    customExpiresAt: v.optional(v.number()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    const actor = await requireStaff(ctx);
    await rateLimit(ctx, `staffgrant:${actor}`, 40, 3600_000);
    return await applyWindow(ctx, actor, a.userId, a.duration, a.customExpiresAt, a.note);
  },
});

export const extend = mutation({
  args: { grantId: v.id('staffGrants'), duration: durationV, customExpiresAt: v.optional(v.number()) },
  handler: async (ctx, a) => {
    const actor = await requireStaff(ctx);
    await rateLimit(ctx, `staffgrant:${actor}`, 40, 3600_000);
    const grant = await ctx.db.get(a.grantId);
    if (!grant || !staffGrantActive(grant)) throw new ConvexError('GRANT_INACTIVE');
    const window = extendWindow(Date.now(), grant, a.duration, a.customExpiresAt);
    if ('error' in window) throw new ConvexError(window.error);
    await ctx.db.patch(grant._id, {
      lifetime: window.lifetime,
      ...(window.lifetime ? {} : { expiresAt: window.expiresAt }),
    });
    const next = await ctx.db.get(grant._id);
    if (!next) throw new ConvexError('NOT_FOUND');
    await record(ctx, actor, 'extend', next, a.duration);
    return { grantId: next._id, lifetime: next.lifetime, expiresAt: next.lifetime ? null : next.expiresAt ?? null };
  },
});

export const revoke = mutation({
  args: { grantId: v.id('staffGrants') },
  handler: async (ctx, a) => {
    const actor = await requireStaff(ctx);
    await rateLimit(ctx, `staffgrant:${actor}`, 40, 3600_000);
    const grant = await ctx.db.get(a.grantId);
    if (!grant || grant.revokedAt !== undefined) throw new ConvexError('GRANT_INACTIVE');
    await ctx.db.patch(grant._id, { revokedAt: Date.now(), revokedBy: actor });
    const next = await ctx.db.get(grant._id);
    if (!next) throw new ConvexError('NOT_FOUND');
    await record(ctx, actor, 'revoke', next, 'revoke', 'manual');
    return { grantId: next._id };
  },
});
