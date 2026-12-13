/**
 * Hoe de app een abonnement toont. De server (`billing.status.premium` / `isPremium`) blijft de poort:
 * een actieve staff-gift geeft daar Premium, naast een RevenueCat-aankoop. Dit bestand bepaalt alleen
 * welk label daarbij hoort, en negeert een gift die al verlopen is ook als een oud antwoord nog `staffGranted` zegt.
 */
export type BillingAccess = {
  premium?: boolean;
  storePremium?: boolean;
  expiresAt?: number | null;
  grantUntil?: number | null;
  staffGranted?: boolean;
  staffGrantLifetime?: boolean;
  staffGrantUntil?: number | null;
};

export type SubscriptionNotice =
  | { kind: 'store'; expiresAt: number | null }
  | { kind: 'staff'; lifetime: true }
  | { kind: 'staff'; lifetime: false; expiresAt: number }
  | { kind: 'referral'; expiresAt: number };

export function staffGiftActive(status: BillingAccess | null | undefined, now = Date.now()): boolean {
  if (!status?.staffGranted) return false;
  if (status.staffGrantLifetime) return true;
  return typeof status.staffGrantUntil === 'number' && status.staffGrantUntil > now;
}

export function subscriptionNotices(status: BillingAccess | null | undefined, now = Date.now()): SubscriptionNotice[] {
  if (!status) return [];
  const out: SubscriptionNotice[] = [];
  if (status.storePremium) out.push({ kind: 'store', expiresAt: status.expiresAt ?? null });
  if (staffGiftActive(status, now)) {
    if (status.staffGrantLifetime) out.push({ kind: 'staff', lifetime: true });
    else if (typeof status.staffGrantUntil === 'number') out.push({ kind: 'staff', lifetime: false, expiresAt: status.staffGrantUntil });
  }
  if (!status.storePremium && typeof status.grantUntil === 'number' && status.grantUntil > now) {
    out.push({ kind: 'referral', expiresAt: status.grantUntil });
  }
  return out;
}

/** Zelfde volgorde als de server: winkel, uitnodiging, staff-gift. Een verlopen gift telt niet. */
export function premiumFromAccess(status: BillingAccess | null | undefined, now = Date.now()): boolean {
  if (!status) return false;
  if (status.storePremium) return true;
  if (typeof status.grantUntil === 'number' && status.grantUntil > now) return true;
  return staffGiftActive(status, now);
}
