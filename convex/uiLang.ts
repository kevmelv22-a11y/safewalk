import type { MutationCtx, QueryCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';

export const UI_LANGS = ['nl', 'en', 'de', 'fr', 'es', 'tr', 'ar', 'pl'] as const;
export type UiLang = (typeof UI_LANGS)[number];

export function asUiLang(value: string | null | undefined): UiLang {
  return UI_LANGS.includes(value as UiLang) ? (value as UiLang) : 'nl';
}

/** Saved language for this account. Missing or unknown stays Dutch. */
export async function userLang(ctx: QueryCtx | MutationCtx, userId: Id<'users'>): Promise<UiLang> {
  const profile = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', userId)).first();
  return asUiLang(profile?.uiLanguage);
}
