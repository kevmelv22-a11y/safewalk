import { mutation } from './_generated/server';
import { v } from 'convex/values';
import { fail, requireUser } from './lib';
import { ageStatus, isEarlierBirth, type AgeStatus } from './age';

const MIN_YEAR = 1900;

/** Bewaart geboortejaar en, als die is meegegeven, geboortemaand. Een latere claim van een eerdere geboorte wordt geweigerd. */
export const declareBirth = mutation({
  args: { year: v.number(), month: v.optional(v.number()) },
  handler: async (ctx, { year, month }): Promise<{ status: AgeStatus }> => {
    const uid = await requireUser(ctx);
    const nowYear = new Date().getUTCFullYear();
    if (!Number.isInteger(year) || year < MIN_YEAR || year > nowYear) fail('AGE_INVALID');
    if (month !== undefined && (!Number.isInteger(month) || month < 1 || month > 12)) fail('AGE_INVALID');
    const found = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', uid)).first();
    if (found === null) fail('NOT_FOUND');
    const row = found as NonNullable<typeof found>;
    const effectiveMonth = month ?? row.birthMonth;
    if (row.birthYear !== undefined && isEarlierBirth(row.birthYear, row.birthMonth, year, effectiveMonth)) fail('AGE_LOCKED');
    const status = ageStatus(year, effectiveMonth);
    if (status === 'unknown') fail('AGE_INVALID');
    await ctx.db.patch(row._id, { birthYear: year, ...(month !== undefined ? { birthMonth: month } : {}) });
    return { status };
  },
});
