import { useTranslation } from 'react-i18next';
import { i18n } from '../src/i18n';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';
import type { PurchasesPackage } from 'react-native-purchases';
import { api } from '../convex/_generated/api';
import { Notice } from '../src/components/ui';
import { ConnectionBanner } from '../src/components/ConnectionBanner';
import PremiumPaywall, { type Plan as PaywallPlan } from '../src/components/PremiumPaywall';
import { useProfile } from '../src/lib/queries';
import type { PremiumOfferingResult } from '../src/lib/purchases';
import { buy, loadPremiumOffering, purchaseBlockReason, purchasesEnabled, restore, testStoreActive } from '../src/lib/purchases';
import { annualSavingsPct, freeTrialDays, trialLabel, yearPerMonthLabel, type Plan } from '../src/lib/paywall';
import { offeringCopy } from '../src/lib/offeringCopy';
import { subscriptionNotices } from '../src/lib/subscriptionAccess';
import { manageSubscriptionsUrl } from '../src/lib/storefront';
import { screenshotMode } from '../src/lib/screenshotMode';
import { PREVIEW_ANNUAL, PREVIEW_MONTHLY } from '../src/lib/premiumPreview';

const BG = '#130e2b';

function storePlan(plan: PaywallPlan): Plan {
  return plan === 'month' ? 'monthly' : 'annual';
}

export default function Premium() {
  useTranslation();
  const params = useLocalSearchParams<{ preview?: string | string[] }>();
  const previewFlag = Array.isArray(params.preview) ? params.preview[0] : params.preview;
  const storePreview = screenshotMode && previewFlag !== '0';
  const status = useQuery(api.billing.status);
  const referral = useQuery(api.referrals.mine);
  const profile = useProfile();
  const adult = profile?.ageStatus === 'adult';
  const [attempt, setAttempt] = useState(0);
  const [msg, setMsg] = useState<{ k: 'ok' | 'warn' | 'danger'; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);

  const userId = status?.userId;
  const accountKnown = status !== undefined;
  const signedOut = accountKnown && !userId;
  const profileLoading = !!userId && profile === undefined;
  const alreadyPremium = !!status?.premium;
  const rtl = i18n.language === 'ar' || i18n.dir() === 'rtl';
  const align = rtl ? 'right' as const : 'left' as const;
  const requestKey = userId ? `${userId}:${attempt}` : '';
  const [fetched, setFetched] = useState<{ key: string; result: PremiumOfferingResult } | null>(null);
  useEffect(() => {
    if (storePreview) return;
    // Onder 16 geen winkelmodule en geen aanbod laden. Wie al Premium heeft, hoeft geen aanbod.
    if (!purchasesEnabled || !userId || !adult || alreadyPremium) return;
    let cancel = false;
    loadPremiumOffering(userId, { refresh: attempt > 0 }).then((result) => {
      if (!cancel) setFetched({ key: `${userId}:${attempt}`, result });
    });
    return () => { cancel = true; };
  }, [userId, attempt, adult, alreadyPremium, storePreview]);
  const load = storePreview
    ? { state: 'ready' as const }
    : purchaseBlockReason
      ? { state: 'disabled' as const, reason: purchaseBlockReason }
      : !accountKnown
        ? null
        : !userId
          ? { state: 'signed_out' as const }
          : alreadyPremium
            ? { state: 'ready' as const }
            : !fetched || fetched.key !== requestKey
              ? { state: 'loading' as const }
              : fetched.result;

  const ready = load?.state === 'ready' && fetched?.result.state === 'ready' ? fetched.result : null;
  const monthly: PurchasesPackage | null = ready ? ready.monthly ?? (ready.annual ? null : ready.pkg) : null;
  const annual: PurchasesPackage | null = ready?.annual ?? null;
  const monthlyProduct = storePreview ? PREVIEW_MONTHLY : monthly?.product ?? null;
  const annualProduct = storePreview ? PREVIEW_ANNUAL : annual?.product ?? null;
  const savings = annualSavingsPct(monthlyProduct, annualProduct);
  const yearPerMonth = yearPerMonthLabel(annualProduct, i18n.language) ?? annualProduct?.pricePerMonthString ?? undefined;
  const loadCopy = offeringCopy(load?.state === 'ready' && !ready && !alreadyPremium && !storePreview ? { state: 'loading' } : load);
  const shown = pending && status?.premium
    ? { k: 'ok' as const, t: i18n.t('ui.premThanks') }
    : pending && !status?.premium
      ? { k: 'warn' as const, t: msg?.t ?? i18n.t('ui.premBought') }
      : msg ?? (alreadyPremium ? null : loadCopy);
  useEffect(() => {
    if (!pending || status?.premium) return;
    const timer = setTimeout(() => setMsg({ k: 'warn', t: i18n.t('fix.premActivateSlow') }), 20_000);
    return () => clearTimeout(timer);
  }, [pending, status?.premium]);
  const canRetry = !alreadyPremium && !storePreview && (load?.state === 'empty' || load?.state === 'error');
  const loadingPlans = !alreadyPremium && !storePreview && (load == null || load.state === 'loading');
  const date = (ms: number) => new Date(ms).toLocaleDateString(i18n.language);
  const manageUrl = manageSubscriptionsUrl(Platform.OS);
  const chosenPackage = (plan: PaywallPlan) => (storePlan(plan) === 'annual' ? annual : monthly);
  const trial = trialLabel(freeTrialDays(annualProduct) ?? freeTrialDays(monthlyProduct));
  const showPurchase = storePreview || (!alreadyPremium && adult && !signedOut && !profileLoading);
  const invitesLeft = referral?.remaining ?? 0;

  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true); setMsg(null);
    try {
      const active = await fn();
      if (active) { setPending(true); setMsg({ k: 'ok', t: i18n.t('ui.premBought') }); }
      else setMsg({ k: 'warn', t: i18n.t('ui.premNone') });
    } catch (e) {
      if (!(e as { userCancelled?: boolean }).userCancelled) setMsg({ k: 'danger', t: i18n.t('ui.premBuyFail') });
    } finally { setBusy(false); }
  };

  const onPurchase = (plan: PaywallPlan) => {
    if (storePreview) return;
    const pkg = chosenPackage(plan);
    if (!pkg) return;
    void run(() => buy(pkg));
  };

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <Stack.Screen options={{ title: i18n.t('screens.premium'), headerStyle: { backgroundColor: BG }, headerTintColor: '#fff', contentStyle: { backgroundColor: BG } }} />
      {!storePreview ? <View style={{ paddingHorizontal: 20, paddingTop: 12 }}><ConnectionBanner /></View> : null}
      <View style={{ paddingHorizontal: 20, gap: 10, paddingTop: storePreview ? 0 : 10 }}>
        {testStoreActive && <Notice kind="warn">{i18n.t('ui.premTest')}</Notice>}
        {alreadyPremium ? (
          <View style={{ borderColor: '#5eead4', borderWidth: 2, borderRadius: 18, padding: 14, gap: 8 }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', textAlign: align }}>{i18n.t('paywall.activeTitle')}</Text>
            {subscriptionNotices(status).map((notice) => {
              if (notice.kind === 'store') {
                return <Text key="store" style={{ color: '#c9c5de', textAlign: align }}>{i18n.t('paywall.activeStore', { until: notice.expiresAt ? i18n.t('ui.premUntil', { date: date(notice.expiresAt) }) : '' })}</Text>;
              }
              if (notice.kind === 'staff') {
                return <Text key="staff" style={{ color: '#c9c5de', textAlign: align }}>{notice.lifetime ? i18n.t('ui.premStaffLifetime') : i18n.t('ui.premStaff', { date: date(notice.expiresAt) })}</Text>;
              }
              return <Text key="referral" style={{ color: '#c9c5de', textAlign: align }}>{i18n.t('ui.premGrant', { date: date(notice.expiresAt) })}</Text>;
            })}
            {status?.storePremium && manageUrl ? (
              <Pressable accessibilityRole="button" onPress={() => { void Linking.openURL(manageUrl); }} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: '#5eead4', fontWeight: '700', textAlign: align }}>{i18n.t('paywall.manage')}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          subscriptionNotices(status).map((notice) => {
            if (notice.kind === 'store') {
              return <Notice key="store" kind="ok">{i18n.t('ui.premActive', { until: notice.expiresAt ? i18n.t('ui.premUntil', { date: date(notice.expiresAt) }) : '' })}</Notice>;
            }
            if (notice.kind === 'staff') {
              return <Notice key="staff" kind="ok">{notice.lifetime ? i18n.t('ui.premStaffLifetime') : i18n.t('ui.premStaff', { date: date(notice.expiresAt) })}</Notice>;
            }
            return <Notice key="referral" kind="ok">{i18n.t('ui.premGrant', { date: date(notice.expiresAt) })}</Notice>;
          })
        )}
        {profileLoading ? <Notice kind="info">{i18n.t('ui.premLoading')}</Notice> : null}
        {!storePreview && !adult && !profileLoading && !signedOut && accountKnown ? <Notice kind="info">{i18n.t('ui.premAge')}</Notice> : null}
        {shown && !storePreview ? <Notice kind={shown.k}>{shown.t}</Notice> : null}
        {canRetry ? (
          <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: '#5eead4', fontWeight: '700', textAlign: align }}>{i18n.t('paywall.retry')}</Text>
          </Pressable>
        ) : null}
        {pending && !annual && !monthly && !storePreview ? <Text style={{ color: '#c9c5de', textAlign: align }}>{i18n.t('paywall.activating')}</Text> : null}
      </View>
      <PremiumPaywall
        onPurchase={onPurchase}
        onRestore={() => { if (!storePreview) void run(restore); }}
        onInvite={() => router.push('/contacts')}
        onTerms={() => router.push('/terms')}
        onPrivacy={() => router.push('/privacy')}
        invitesLeft={invitesLeft}
        yearPrice={annualProduct?.priceString}
        monthPrice={monthlyProduct?.priceString}
        yearPerMonth={yearPerMonth}
        savingPercent={savings ?? (annualProduct && monthlyProduct ? 0 : undefined)}
        showYear={storePreview || !!annualProduct}
        showMonth={storePreview || !!monthlyProduct}
        showPurchase={showPurchase}
        showInvite={storePreview || adult}
        loadingPlans={loadingPlans}
        busy={busy || pending}
        purchaseDisabled={!storePreview && (!purchasesEnabled || !!status?.storePremium)}
        restoreDisabled={!storePreview && (!purchasesEnabled || !status?.userId)}
        trialNote={trial}
      />
    </View>
  );
}
