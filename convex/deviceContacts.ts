import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { getAuthUserId } from '@convex-dev/auth/server';
import { audit, fail, rateLimit, requireAdult, requireUser } from './lib';
import { normalizePhone } from './phone';

export { normalizePhone };

export const list = query({
  args: {},
  handler: async (ctx) => {
    const uid = await getAuthUserId(ctx);
    if (!uid) return [];
    return await ctx.db.query('deviceContacts').withIndex('by_user', (q) => q.eq('userId', uid)).collect();
  },
});

/** Sla alleen aangevinkte contacten op (naam + genormaliseerd nummer). Geen volledige sync. */
export const replaceSelection = mutation({
  args: {
    contacts: v.array(v.object({ displayName: v.string(), phone: v.string() })),
  },
  handler: async (ctx, { contacts }) => {
    const uid = await requireUser(ctx);
    await requireAdult(ctx, uid);
    await rateLimit(ctx, `devcontacts:${uid}`, 20, 60 * 60_000);
    if (contacts.length > 30) fail('BAD_REQUEST');
    const existing = await ctx.db.query('deviceContacts').withIndex('by_user', (q) => q.eq('userId', uid)).collect();
    for (const e of existing) await ctx.db.delete(e._id);
    let n = 0;
    for (const c of contacts) {
      const phoneE164 = normalizePhone(c.phone);
      if (!phoneE164) continue;
      const displayName = c.displayName.trim().slice(0, 80) || phoneE164;
      await ctx.db.insert('deviceContacts', { userId: uid, displayName, phoneE164, createdAt: Date.now() });
      n++;
    }
    await audit(ctx, uid, 'deviceContacts.replace', undefined, { count: n });
    return { saved: n };
  },
});

/** Eén gekozen contact (naam + nummer). Vervangt geen andere nummers en leest geen adresboek. */
export const add = mutation({
  args: { displayName: v.string(), phone: v.string() },
  handler: async (ctx, { displayName, phone }) => {
    const uid = await requireUser(ctx);
    await requireAdult(ctx, uid);
    await rateLimit(ctx, `devcontacts:${uid}`, 60, 60 * 60_000);
    const phoneE164 = normalizePhone(phone) ?? fail('BAD_REQUEST');
    const name = displayName.trim().slice(0, 80) || phoneE164;
    const existing = await ctx.db.query('deviceContacts').withIndex('by_user_phone', (q) => q.eq('userId', uid).eq('phoneE164', phoneE164)).first();
    if (existing) {
      await ctx.db.patch(existing._id, { displayName: name });
      return { id: existing._id, phoneE164, updated: true as const };
    }
    const count = (await ctx.db.query('deviceContacts').withIndex('by_user', (q) => q.eq('userId', uid)).collect()).length;
    if (count >= 30) fail('BAD_REQUEST');
    const id = await ctx.db.insert('deviceContacts', { userId: uid, displayName: name, phoneE164, createdAt: Date.now() });
    await audit(ctx, uid, 'deviceContacts.add', id);
    return { id, phoneE164, updated: false as const };
  },
});

export const remove = mutation({
  args: { id: v.id('deviceContacts') },
  handler: async (ctx, { id }) => {
    const uid = await requireUser(ctx);
    const row = await ctx.db.get(id);
    if (!row || row.userId !== uid) fail('NOT_FOUND');
    await ctx.db.delete(id);
  },
});
