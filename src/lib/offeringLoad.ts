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

export type OfferingShape<P> = {
  current: null | {
    monthly: P | null;
    annual?: P | null;
    availablePackages: readonly P[];
  };
};

/**
 * Maand- en jaarpakket uit het huidige aanbod. Ontbreekt het jaarpakket (nog niet aangemaakt in RevenueCat/Play),
 * dan is annual null en toont de app gewoon alleen het maandabonnement.
 */
export function selectPlans<P>(offerings: OfferingShape<P>): { monthly: P | null; annual: P | null } {
  const c = offerings.current;
  if (!c) return { monthly: null, annual: null };
  return { monthly: c.monthly ?? null, annual: c.annual ?? null };
}

export type OfferingLoad<P> =
  | { state: 'ready'; pkg: P }
  | { state: 'empty'; reason: 'no_current_offering' | 'no_packages' }
  | { state: 'error'; reason: 'timeout' | 'not_configured' | 'unavailable' | 'failed'; detail: string };

export function selectCurrentPackage<P>(offerings: OfferingShape<P>): P | null {
  const current = offerings.current;
  if (!current) return null;
  if (current.monthly) return current.monthly;
  return current.availablePackages[0] ?? null;
}

export function classifyOfferings<P>(offerings: OfferingShape<P>): OfferingLoad<P> {
  if (!offerings.current) return { state: 'empty', reason: 'no_current_offering' };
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
