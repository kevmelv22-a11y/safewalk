import { readFileSync } from 'fs';
import { classifyOfferings, classifyStoreError, purchaseConfigureAction, sanitizeStoreError, selectCurrentPackage, selectPlans, withTimeout } from '../src/lib/offeringLoad';
import { resolvePurchaseKey } from '../src/lib/purchaseKey';
import { uiByLang } from '../src/i18n/messages/ui';

const monthly = { id: 'monthly', product: { priceString: '€4,99' } };
const other = { id: 'other', product: { priceString: '€9,99' } };

describe('aanbod laden', () => {
  test('huidig maandpakket wint; leeg aanbod is geen prijs', () => {
    expect(selectCurrentPackage({ current: { monthly, availablePackages: [other, monthly] } })).toBe(monthly);
    expect(selectCurrentPackage({ current: { monthly: null, availablePackages: [other] } })).toBe(other);
    expect(classifyOfferings({ current: null })).toEqual({ state: 'empty', reason: 'no_current_offering' });
    expect(classifyOfferings({ current: { monthly: null, availablePackages: [] } })).toEqual({ state: 'empty', reason: 'no_packages' });
    expect(classifyOfferings({ current: { monthly, availablePackages: [monthly] } })).toEqual({ state: 'ready', pkg: monthly });
  });

  test('pakt $rc_annual/$rc_monthly uit availablePackages en valt terug op default-aanbod', () => {
    const monthPkg = { identifier: '$rc_monthly', packageType: 'MONTHLY', product: { identifier: 'safewalk_premium_monthly' } };
    const yearPkg = { identifier: '$rc_annual', packageType: 'ANNUAL', product: { identifier: 'safewalk_premium_yearly' } };
    expect(selectPlans({
      current: { monthly: null, annual: null, availablePackages: [monthPkg, yearPkg] },
    })).toEqual({ monthly: monthPkg, annual: yearPkg });
    expect(selectPlans({
      current: { monthly: null, annual: null, availablePackages: [{ identifier: 'custom', packageType: 'CUSTOM', product: { identifier: 'safewalk_premium:yearly' } }] },
    }).annual?.product?.identifier).toBe('safewalk_premium:yearly');
    expect(classifyOfferings({
      current: null,
      all: { default: { monthly: monthPkg, annual: yearPkg, availablePackages: [monthPkg, yearPkg] } },
    })).toEqual({ state: 'ready', pkg: monthPkg });
    expect(selectCurrentPackage({
      current: { monthly: null, annual: null, availablePackages: [] },
      all: { default: { monthly: monthPkg, annual: yearPkg, availablePackages: [monthPkg, yearPkg] } },
    })).toBe(monthPkg);
  });

  test('timeout en niet-gestarte module zijn eindige fouten; sleutels gaan uit de tekst', async () => {
    const timeout = classifyStoreError(new Error('OFFERING_TIMEOUT'));
    const unconfigured = classifyStoreError(new Error('There is no singleton instance. configure has not been called'));
    expect(timeout.state === 'error' && timeout.reason).toBe('timeout');
    expect(unconfigured.state === 'error' && unconfigured.reason).toBe('not_configured');
    expect(sanitizeStoreError(new Error('bad key goog_abc123 appl_zzz test_secret'))).not.toMatch(/goog_|appl_|test_/);
    await expect(withTimeout(new Promise(() => {}), 5)).rejects.toThrow('OFFERING_TIMEOUT');
  });

  test('na uitloggen blijft de SDK geconfigureerd en volgt logIn', () => {
    expect(purchaseConfigureAction({ sdkReady: false, userId: null }, 'user-a')).toBe('configure');
    expect(purchaseConfigureAction({ sdkReady: true, userId: null }, 'user-b')).toBe('login');
    expect(purchaseConfigureAction({ sdkReady: true, userId: 'user-b' }, 'user-b')).toBe('ready');
  });

  test('premiumscherm toont geen verzonnen prijs', () => {
    const src = readFileSync('app/premium.tsx', 'utf8');
    expect(src).not.toContain('€2,99');
    expect(src).toContain('priceString');
    expect(src).toContain('annualSavingsPct');
    expect(src).toContain('yearPerMonthLabel');
    expect(src).toContain('referral?.remaining');
    expect(src).toContain("i18n.t('paywall.retry')");
    expect(src).toContain("i18n.t('ui.premTest')");
    expect(src).toContain('loadPremiumOffering(userId, { refresh: attempt > 0 })');
    const paywall = readFileSync('src/components/PremiumPaywall.tsx', 'utf8');
    expect(paywall).toContain("i18n.t('paywall.designCta'");
    expect(paywall).not.toContain('Bespaar ');
    expect(uiByLang.nl.premReload.toLowerCase()).toContain('opnieuw laden');
    expect(uiByLang.nl.premTest).toBe('Testabonnement — geen echte betaling.');
  });
});

describe('sleutelkeuze', () => {
  const base = {
    platform: 'android',
    iosKey: 'appl_storekey',
    androidKey: 'goog_storekey',
    testStoreOptIn: undefined as string | undefined,
    testStoreKey: undefined as string | undefined,
  };

  test('productie houdt de winkelsleutel en weigert Test Store', () => {
    expect(resolvePurchaseKey({ ...base, variant: 'production' })).toEqual({ mode: 'store', apiKey: 'goog_storekey' });
    expect(resolvePurchaseKey({ ...base, variant: 'production', testStoreOptIn: '1', testStoreKey: 'test_public' }).mode).toBe('store');
    expect(resolvePurchaseKey({ ...base, variant: 'production', androidKey: 'test_public' })).toEqual({ mode: 'disabled', reason: 'test_key_rejected' });
    expect(resolvePurchaseKey({ ...base, platform: 'ios', variant: 'production' })).toEqual({ mode: 'store', apiKey: 'appl_storekey' });
  });

  test('testabonnement alleen met opt-in en test_-sleutel, niet globaal', () => {
    expect(resolvePurchaseKey({ ...base, variant: 'preview' })).toEqual({ mode: 'store', apiKey: 'goog_storekey' });
    expect(resolvePurchaseKey({ ...base, variant: 'preview', testStoreOptIn: '1', testStoreKey: 'test_public' })).toEqual({ mode: 'test_store', apiKey: 'test_public' });
    expect(resolvePurchaseKey({ ...base, variant: 'development', testStoreOptIn: '1' })).toEqual({ mode: 'disabled', reason: 'test_opt_in_without_key' });
    expect(resolvePurchaseKey({ ...base, variant: 'preview', androidKey: 'test_public' })).toEqual({ mode: 'disabled', reason: 'test_key_rejected' });
    expect(resolvePurchaseKey({ ...base, platform: 'web', variant: 'preview' })).toEqual({ mode: 'disabled', reason: 'web' });
    expect(resolvePurchaseKey({ ...base, variant: 'preview', androidKey: '' })).toEqual({ mode: 'disabled', reason: 'no_key' });
  });
});
