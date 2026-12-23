/**
 * Pure hulpfuncties voor het Premium-scherm. Alle prijzen komen uit de winkel (RevenueCat-product); hier wordt
 * nooit een prijs of proefperiode verzonnen. Geen gegevens → niets tonen.
 */
import { i18n } from '../i18n';
import { storeForPlatform } from './storefront';

type Period = { unit: string; value: number };
export type ProductLike = {
  price: number;
  priceString: string;
  currencyCode?: string | null;
  pricePerMonthString?: string | null;
  introPrice?: { price: number; periodUnit: string; periodNumberOfUnits: number; cycles: number } | null;
  defaultOption?: { freePhase?: { billingPeriod?: Period | null } | null } | null;
};

const DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

/** Gratis proefperiode in dagen zoals de winkel hem meldt (Android: freePhase, iOS: introPrice met prijs 0). */
export function freeTrialDays(p: ProductLike | null | undefined): number | null {
  if (!p) return null;
  const fp = p.defaultOption?.freePhase?.billingPeriod;
  if (fp && DAYS[fp.unit] && fp.value > 0) return fp.value * DAYS[fp.unit];
  const ip = p.introPrice;
  if (ip && ip.price === 0 && DAYS[ip.periodUnit] && ip.periodNumberOfUnits > 0) return ip.periodNumberOfUnits * Math.max(1, ip.cycles) * DAYS[ip.periodUnit];
  return null;
}

export function trialLabel(days: number | null): string | null {
  if (!days) return null;
  if (days === 7) return i18n.t('ui.trialWeek');
  if (days % 30 === 0) return days === 30 ? i18n.t('ui.trialMonth') : i18n.t('ui.trialMonths', { n: days / 30 });
  return i18n.t('ui.trialDays', { n: days });
}

/** Besparing van jaar t.o.v. 12× maand, afgerond op hele procenten. Alleen als beide winkelprijzen bekend zijn. */
export function annualSavingsPct(monthly: ProductLike | null | undefined, annual: ProductLike | null | undefined): number | null {
  if (!monthly || !annual || !(monthly.price > 0) || !(annual.price > 0)) return null;
  const pct = Math.round((1 - annual.price / (monthly.price * 12)) * 100);
  return pct >= 1 && pct < 100 ? pct : null;
}

const PRICE_LOCALES: Record<string, string> = {
  nl: 'nl-NL', en: 'en-US', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', tr: 'tr-TR', ar: 'ar-SA', pl: 'pl-PL',
};

/** Maandbedrag bij het jaarabonnement: winkeltekst als die er is, anders jaarprijs / 12 in de valuta van de winkel. */
export function yearPerMonthLabel(annual: ProductLike | null | undefined, lang: string): string | null {
  if (!annual) return null;
  if (annual.pricePerMonthString) return annual.pricePerMonthString;
  if (!(annual.price > 0) || !annual.currencyCode) return null;
  const locale = PRICE_LOCALES[lang] ?? lang;
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: annual.currencyCode }).format(annual.price / 12);
  } catch {
    return null;
  }
}

export type Plan = 'annual' | 'monthly';

/** Standaard het jaarpakket voorselecteren als het bestaat; anders maand. */
export function defaultPlan(hasAnnual: boolean, hasMonthly: boolean): Plan | null {
  if (hasAnnual) return 'annual';
  if (hasMonthly) return 'monthly';
  return null;
}

/** Knoptekst, bv. "Start 7 dagen gratis" of "Start SafeWalk Premium · €24,99/jaar". */
export function ctaLabel(plan: Plan, p: ProductLike): string {
  const days = freeTrialDays(p);
  const per = i18n.t(plan === 'annual' ? 'ui.perYear' : 'ui.perMonth');
  if (days) return i18n.t('ui.ctaTrial', { n: days });
  return i18n.t('paywall.ctaStartPrice', { price: p.priceString, per });
}

/** Kleine lettertjes onder de knop: wat je na de proefperiode betaalt en hoe je opzegt. */
export function renewalNote(plan: Plan, p: ProductLike, os: string = 'web'): string {
  const store = storeForPlatform(os)?.name ?? i18n.t('ui.renewStoreFallback');
  const days = freeTrialDays(p);
  const per = i18n.t(plan === 'annual' ? 'ui.perYear' : 'ui.perMonth');
  return days
    ? i18n.t('ui.renewTrial', { n: days, price: p.priceString, per, store })
    : i18n.t('ui.renewPaid', { price: p.priceString, per, store });
}
