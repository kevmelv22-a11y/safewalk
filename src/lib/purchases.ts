import { Platform } from 'react-native';
import Purchases, { LOG_LEVEL, PurchasesOfferings, PurchasesPackage } from 'react-native-purchases';
import { classifyOfferings, classifyStoreError, OFFERING_TIMEOUT_MS, purchaseConfigureAction, selectPlans, withTimeout } from './offeringLoad';
import { resolvePurchaseKey } from './purchaseKey';

const decision = resolvePurchaseKey({
  platform: Platform.OS,
  variant: process.env.APP_VARIANT,
  iosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  androidKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
  testStoreOptIn: process.env.EXPO_PUBLIC_REVENUECAT_TEST_STORE,
  testStoreKey: process.env.EXPO_PUBLIC_REVENUECAT_TEST_STORE_KEY,
});

const apiKey = decision.mode === 'disabled' ? '' : decision.apiKey;
/** Store- of expliciete Test Store-sleutel. Zonder sleutel geen aankoop en geen verzonnen prijs. */
export const purchasesEnabled = decision.mode === 'store' || decision.mode === 'test_store';
export const testStoreActive = decision.mode === 'test_store';
export const purchaseBlockReason = decision.mode === 'disabled' ? decision.reason : null;
export const ENTITLEMENT = 'premium';

let configuredFor: string | null = null;
/** RevenueCat mag maar één keer per proces `configure` zien. Na logOut blijft de SDK klaar en volgt `logIn`. */
let sdkReady = false;
let inflight: Promise<void> | null = null;

/** appUserID = Convex user-id. Configure vóór getOfferings; fouten blijven bij de aanroeper. */
export function configurePurchases(userId: string): Promise<void> {
  if (!purchasesEnabled || !apiKey) return Promise.resolve();
  if (purchaseConfigureAction({ sdkReady, userId: configuredFor }, userId) === 'ready') return Promise.resolve();
  if (inflight) return inflight.then(() => configurePurchases(userId));
  inflight = (async () => {
    if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.WARN);
    const action = purchaseConfigureAction({ sdkReady, userId: configuredFor }, userId);
    if (action === 'configure') {
      Purchases.configure({ apiKey, appUserID: userId });
      sdkReady = true;
    } else if (action === 'login') await Purchases.logIn(userId);
    configuredFor = userId;
  })().finally(() => { inflight = null; });
  return inflight;
}

export async function resetPurchases() {
  if (purchasesEnabled && configuredFor) {
    await Purchases.logOut().catch(() => {});
    configuredFor = null;
  }
}

export type PremiumOfferingResult =
  | { state: 'disabled'; reason: 'web' | 'no_key' | 'test_opt_in_without_key' | 'test_key_rejected' }
  | { state: 'ready'; pkg: PurchasesPackage; monthly: PurchasesPackage | null; annual: PurchasesPackage | null; testStore: boolean }
  | { state: 'empty'; reason: 'no_current_offering' | 'no_packages'; testStore: boolean }
  | { state: 'error'; reason: 'timeout' | 'not_configured' | 'unavailable' | 'failed'; detail: string; testStore: boolean };

async function fetchOfferings(refresh: boolean): Promise<PurchasesOfferings> {
  if (!refresh) return Purchases.getOfferings();
  // Opnieuw proberen: cache van klantinfo legen en aanbod opnieuw laten ophalen.
  await Purchases.invalidateCustomerInfoCache().catch(() => {});
  try {
    return await Purchases.syncAttributesAndOfferingsIfNeeded();
  } catch {
    return Purchases.getOfferings();
  }
}

/** Wacht op configure, daarna maximaal 12s op het huidige aanbod. Geen fallback-prijs. */
export async function loadPremiumOffering(userId: string, opts?: { refresh?: boolean }): Promise<PremiumOfferingResult> {
  if (!purchasesEnabled || decision.mode === 'disabled') {
    return { state: 'disabled', reason: decision.mode === 'disabled' ? decision.reason : 'no_key' };
  }
  const testStore = decision.mode === 'test_store';
  try {
    await configurePurchases(userId);
    const offerings = await withTimeout(fetchOfferings(!!opts?.refresh), OFFERING_TIMEOUT_MS);
    const classified = classifyOfferings<PurchasesPackage>(offerings);
    if (classified.state !== 'ready') return { ...classified, testStore };
    const plans = selectPlans<PurchasesPackage>(offerings);
    const monthly = plans.monthly;
    const annual = plans.annual;
    const pkg = monthly ?? annual ?? classified.pkg;
    return { state: 'ready', pkg, monthly, annual, testStore };
  } catch (error) {
    return { ...classifyStoreError(error), testStore };
  }
}

export async function buy(pkg: PurchasesPackage) {
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return !!customerInfo.entitlements.active[ENTITLEMENT];
}
export async function restore() {
  const info = await Purchases.restorePurchases();
  return !!info.entitlements.active[ENTITLEMENT];
}
