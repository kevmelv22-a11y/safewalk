/** Puur aanbod-resultaat. Geen prijzen verzinnen, geen entitlement toekennen. */

export const OFFERING_TIMEOUT_MS = 12_000;

/** Na de eerste configure blijft de SDK klaar. Uitloggen mag geen tweede configure worden. */
export function purchaseConfigureAction(
  state: { sdkReady: boolean; userId: string | null },
  userId: string,
): 'ready' | 'configure' | 'login' {
  if (state.userId === userId) return 'ready';
  return state.sdkReady ? 'login' : 'configure';
}

export type PackageLike = {
  identifier?: string;
  packageType?: string;
  product?: { identifier?: string; subscriptionPeriod?: string | null } | null;
};

export type OfferingCurrent<P> = {
  monthly: P | null;
  annual?: P | null;
  availablePackages: readonly P[];
};

export type OfferingShape<P> = {
  current: null | OfferingCurrent<P>;
  all?: Record<string, OfferingCurrent<P>> | null;
};

function offeringHasPackages<P>(offering: OfferingCurrent<P> | null | undefined): offering is OfferingCurrent<P> {
  if (!offering) return false;
  return !!(offering.monthly || offering.annual || offering.availablePackages.length);
}

/**
 * Huidig aanbod, anders `default`, anders het eerste aanbod met pakketten.
 * Een leeg `current` mag een gevuld `default` niet blokkeren.
 */
export function resolveOffering<P>(offerings: OfferingShape<P>): OfferingCurrent<P> | null {
  if (offeringHasPackages(offerings.current)) return offerings.current;
  const all = offerings.all ?? {};
  if (offeringHasPackages(all.default)) return all.default;
  for (const offering of Object.values(all)) {
    if (offeringHasPackages(offering)) return offering;
  }
  return offerings.current ?? all.default ?? null;
}

function asPackage(pkg: unknown): PackageLike {
  return pkg && typeof pkg === 'object' ? pkg as PackageLike : {};
}

function matchesPlan(pkg: unknown, plan: 'monthly' | 'annual'): boolean {
  const p = asPackage(pkg);
  const id = (p.identifier ?? '').toLowerCase();
  const type = (p.packageType ?? '').toUpperCase();
  const product = (p.product?.identifier ?? '').toLowerCase();
  const period = (p.product?.subscriptionPeriod ?? '').toUpperCase();
  if (plan === 'monthly') {
    return id === '$rc_monthly' || type === 'MONTHLY' || /(?:^|[._:-])monthly$/.test(product) || period === 'P1M';
  }
  return id === '$rc_annual' || type === 'ANNUAL' || /(?:^|[._:-])(yearly|annual)$/.test(product) || period === 'P1Y';
}

function findPlan<P>(packages: readonly P[], plan: 'monthly' | 'annual'): P | null {
  return packages.find((pkg) => matchesPlan(pkg, plan)) ?? null;
}

/**
 * Maand- en jaarpakket uit het huidige aanbod.
 * Eerst `$rc_monthly` / `$rc_annual` (convenience-velden), daarna dezelfde identifiers,
 * packageType en product-id in `availablePackages`. Ontbreekt het jaarpakket, dan is annual null.
 */
export function selectPlans<P>(offerings: OfferingShape<P>): { monthly: P | null; annual: P | null } {
  const c = resolveOffering(offerings);
  if (!c) return { monthly: null, annual: null };
  const monthly = c.monthly ?? findPlan(c.availablePackages, 'monthly');
  const annual = c.annual ?? findPlan(c.availablePackages, 'annual');
  if (!monthly && !annual && c.availablePackages.length === 1) {
    return { monthly: c.availablePackages[0] ?? null, annual: null };
  }
  return { monthly: monthly ?? null, annual: annual ?? null };
}

export type OfferingLoad<P> =
  | { state: 'ready'; pkg: P }
  | { state: 'empty'; reason: 'no_current_offering' | 'no_packages' }
  | { state: 'error'; reason: 'timeout' | 'not_configured' | 'unavailable' | 'failed'; detail: string };

export function selectCurrentPackage<P>(offerings: OfferingShape<P>): P | null {
  const current = resolveOffering(offerings);
  if (!current) return null;
  if (current.monthly) return current.monthly;
  const monthly = findPlan(current.availablePackages, 'monthly');
  if (monthly) return monthly;
  if (current.annual) return current.annual;
  const annual = findPlan(current.availablePackages, 'annual');
  if (annual) return annual;
  return current.availablePackages[0] ?? null;
}

export function classifyOfferings<P>(offerings: OfferingShape<P>): OfferingLoad<P> {
  const current = resolveOffering(offerings);
  if (!current) return { state: 'empty', reason: 'no_current_offering' };
  const pkg = selectCurrentPackage(offerings);
  if (!pkg) return { state: 'empty', reason: 'no_packages' };
  return { state: 'ready', pkg };
}

export function sanitizeStoreError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  return raw.replace(/\b(?:test|goog|appl)_[A-Za-z0-9]+\b/g, '…').replace(/\s+/g, ' ').trim().slice(0, 160);
}

/**
 * RevenueCat CONFIGURATION_ERROR (code 23): de winkel levert (nog) geen producten, bijv. omdat de
 * abonnementen in App Store Connect / Play nog niet klaar of goedgekeurd zijn. Geen fout van de gebruiker.
 */
export function isStoreConfigurationError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { code?: unknown; readableErrorCode?: unknown; userInfo?: { readableErrorCode?: unknown }; message?: unknown };
  const readable = String(e.readableErrorCode ?? e.userInfo?.readableErrorCode ?? '');
  if (/CONFIGURATION[_-]ERROR/i.test(readable)) return true;
  if (String(e.code ?? '') === '23') return true;
  return /issue with your configuration|None of the products registered/i.test(String(e.message ?? ''));
}

export function classifyStoreError(error: unknown): Extract<OfferingLoad<never>, { state: 'error' }> {
  if (isStoreConfigurationError(error)) {
    return { state: 'error', reason: 'unavailable', detail: 'De winkel levert nog geen abonnementen.' };
  }
  const msg = error instanceof Error ? error.message : String((error as { message?: unknown } | null)?.message ?? error ?? '');
  if (msg === 'OFFERING_TIMEOUT' || /timeout|timed out/i.test(msg)) {
    return { state: 'error', reason: 'timeout', detail: 'Het laden duurde te lang.' };
  }
  if (/configure|singleton|not been called|Uninitialized/i.test(msg)) {
    return { state: 'error', reason: 'not_configured', detail: 'De winkelmodule was nog niet gestart.' };
  }
  const detail = sanitizeStoreError(error);
  return { state: 'error', reason: 'failed', detail: detail || 'Onbekende fout' };
}

export function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('OFFERING_TIMEOUT')), ms);
    work.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}
