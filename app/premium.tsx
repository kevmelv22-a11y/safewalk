import { useTranslation } from 'react-i18next';
import { i18n } from '../src/i18n';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import type { PurchasesPackage } from 'react-native-purchases';
import { api } from '../convex/_generated/api';
import { Screen, P, Button, Card, Notice } from '../src/components/ui';
import { useTheme } from '../src/lib/theme';
import { useProfile } from '../src/lib/queries';
import type { PremiumOfferingResult } from '../src/lib/purchases';
import { buy, loadPremiumOffering, purchaseBlockReason, purchasesEnabled, restore, testStoreActive } from '../src/lib/purchases';
import { annualSavingsPct, ctaLabel, defaultPlan, freeTrialDays, renewalNote, trialLabel, type Plan } from '../src/lib/paywall';
import { offeringCopy } from '../src/lib/offeringCopy';
import { subscriptionNotices } from '../src/lib/subscriptionAccess';
import { manageSubscriptionsUrl } from '../src/lib/storefront';

const FREE_KEYS = ['ui.premFree1', 'ui.premFree2', 'ui.premFree3', 'ui.premFree4', 'ui.premFree5'] as const;
const BENEFITS = ['ui.premP2', 'ui.premP3', 'ui.premP4', 'ui.premP5', 'ui.premP6', 'ui.premP1'] as const;
const CTA_BG = '#0F766E';

export default function Premium() {
  useTranslation();
  const t = useTheme();
  const { width } = useWindowDimensions();
  const stackedPlans = width < 380;
  const status = useQuery(api.billing.status);
  const referral = useQuery(api.referrals.mine);
  const profile = useProfile();
  const adult = profile?.ageStatus === 'adult';
  const [attempt, setAttempt] = useState(0);
  const [msg, setMsg] = useState<{ k: 'ok' | 'warn' | 'danger'; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);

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
    // Onder 16 geen winkelmodule en geen aanbod laden. Wie al Premium heeft, hoeft geen aanbod.
    if (!purchasesEnabled || !userId || !adult || alreadyPremium) return;
    let cancel = false;
    loadPremiumOffering(userId, { refresh: attempt > 0 }).then((result) => {
      if (!cancel) setFetched({ key: `${userId}:${attempt}`, result });
    });
    return () => { cancel = true; };
  }, [userId, attempt, adult, alreadyPremium]);
  const load = purchaseBlockReason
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
  const chosen = plan ?? defaultPlan(!!annual, !!monthly);
  const pkg = chosen === 'annual' ? annual : chosen === 'monthly' ? monthly : null;
  const savings = annualSavingsPct(monthly?.product, annual?.product);
  const loadCopy = offeringCopy(load?.state === 'ready' && !ready && !alreadyPremium ? { state: 'loading' } : load);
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
  const canRetry = !alreadyPremium && (load?.state === 'empty' || load?.state === 'error');
  const loadingPlans = !alreadyPremium && (load == null || load.state === 'loading');
  const date = (ms: number) => new Date(ms).toLocaleDateString(i18n.language);
  const manageUrl = manageSubscriptionsUrl(Platform.OS);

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

  const planCard = (kind: Plan, p: PurchasesPackage) => {
    const on = chosen === kind;
    const trial = trialLabel(freeTrialDays(p.product));
    const per = kind === 'annual' ? i18n.t('ui.perYear') : i18n.t('ui.perMonth');
    return (
      <Pressable
        key={kind}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        accessibilityLabel={kind === 'annual' ? i18n.t('paywall.planYear') : i18n.t('paywall.planMonth')}
        onPress={() => setPlan(kind)}
        style={{
          flex: stackedPlans ? undefined : 1,
          borderWidth: 2,
          borderColor: on ? CTA_BG : t.border,
          backgroundColor: on ? t.field : t.card,
          borderRadius: 18,
          padding: 14,
          gap: 6,
          minHeight: 132,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: t.text, fontSize: 16, fontWeight: '800', flexShrink: 1, textAlign: align }}>
            {kind === 'annual' ? i18n.t('paywall.planYear') : i18n.t('paywall.planMonth')}
          </Text>
          {kind === 'annual' ? (
            <Text style={{ backgroundColor: CTA_BG, color: '#fff', fontWeight: '800', fontSize: 11, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden' }}>
              {i18n.t('paywall.bestChoice')}
            </Text>
          ) : null}
        </View>
        {kind === 'annual' && savings ? (
          <Text style={{ color: CTA_BG, fontWeight: '800', fontSize: 13, textAlign: align }}>{i18n.t('paywall.savePct', { pct: savings })}</Text>
        ) : null}
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '800', textAlign: align }}>
          {i18n.t('paywall.pricePer', { price: p.product.priceString, per })}
        </Text>
        {kind === 'annual' && p.product.pricePerMonthString ? (
          <Text style={{ color: t.muted, fontSize: 13, textAlign: align }}>{i18n.t('paywall.monthEq', { price: p.product.pricePerMonthString })}</Text>
        ) : null}
        {trial ? <Text style={{ color: t.green, fontWeight: '700', textAlign: align }}>{trial}</Text> : null}
      </Pressable>
    );
  };

  return (
    <Screen>
      <View style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: t.card, borderWidth: 1, borderColor: t.border, padding: 20, gap: 10 }}>
        <View pointerEvents="none" style={{ position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(20,184,166,0.18)', top: -70, right: -40 }} />
        <View pointerEvents="none" style={{ position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(16,185,129,0.12)', bottom: -50, left: -30 }} />
        <View style={{ alignSelf: 'flex-start', backgroundColor: CTA_BG, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12, letterSpacing: 0.4 }}>{i18n.t('paywall.badge')}</Text>
        </View>
        <Text accessibilityRole="header" style={{ color: t.text, fontSize: 30, fontWeight: '800', textAlign: align }}>{i18n.t('paywall.heroTitle')}</Text>
        <Text style={{ color: t.muted, fontSize: 16, lineHeight: 23, textAlign: align }}>{i18n.t('paywall.heroSubtitle')}</Text>
      </View>

      {testStoreActive && <Notice kind="warn">{i18n.t('ui.premTest')}</Notice>}

      {alreadyPremium ? (
        <Card style={{ borderColor: CTA_BG, borderWidth: 2, gap: 10 }}>
          <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', textAlign: align }}>{i18n.t('paywall.activeTitle')}</Text>
          {subscriptionNotices(status).map((notice) => {
            if (notice.kind === 'store') {
              return <P key="store">{i18n.t('paywall.activeStore', { until: notice.expiresAt ? i18n.t('ui.premUntil', { date: date(notice.expiresAt) }) : '' })}</P>;
            }
            if (notice.kind === 'staff') {
              return <P key="staff">{notice.lifetime ? i18n.t('ui.premStaffLifetime') : i18n.t('ui.premStaff', { date: date(notice.expiresAt) })}</P>;
            }
            return <P key="referral">{i18n.t('ui.premGrant', { date: date(notice.expiresAt) })}</P>;
          })}
          {status?.storePremium && manageUrl ? (
            <Button title={i18n.t('paywall.manage')} variant="secondary" onPress={() => { void Linking.openURL(manageUrl); }} />
          ) : null}
        </Card>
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

      <Card>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '800', textAlign: align }}>{i18n.t('paywall.benefitsHead')}</Text>
        {BENEFITS.map((key) => (
          <View key={key} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(15,118,110,0.18)', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
              <Text style={{ color: CTA_BG, fontWeight: '800', fontSize: 13 }}>✓</Text>
            </View>
            <Text style={{ color: t.text, fontSize: 15, lineHeight: 21, flex: 1, textAlign: align }}>{i18n.t(key)}</Text>
          </View>
        ))}
      </Card>

      {profileLoading ? (
        <Notice kind="info">{i18n.t('ui.premLoading')}</Notice>
      ) : signedOut ? (
        <>
          {shown && <Notice kind={shown.k}>{shown.t}</Notice>}
          <Button title={i18n.t('ui.premRestore')} variant="secondary" disabled onPress={() => undefined} />
        </>
      ) : !adult ? (
        <Notice kind="info">{i18n.t('ui.premAge')}</Notice>
      ) : alreadyPremium ? (
        <>
          {shown && <Notice kind={shown.k}>{shown.t}</Notice>}
          <Button title={i18n.t('ui.premRestore')} variant="secondary" disabled={!purchasesEnabled || !status?.userId} onPress={() => run(restore)} />
        </>
      ) : (
        <>
          {(loadingPlans || annual || monthly) ? (
            <Text style={{ color: t.text, fontSize: 16, fontWeight: '800', textAlign: align }}>{i18n.t('paywall.choosePlan')}</Text>
          ) : null}
          {loadingPlans ? (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: stackedPlans ? 'column' : 'row', gap: 10 }}>
                {[0, 1].map((n) => (
                  <View key={n} style={{ flex: stackedPlans ? undefined : 1, minHeight: 132, borderRadius: 18, backgroundColor: t.field, borderWidth: 1, borderColor: t.border, padding: 14, gap: 10, justifyContent: 'center' }}>
                    <View style={{ height: 14, width: '62%', borderRadius: 7, backgroundColor: t.border }} />
                    <View style={{ height: 18, width: '44%', borderRadius: 7, backgroundColor: t.border }} />
                    <ActivityIndicator color={CTA_BG} />
                  </View>
                ))}
              </View>
              <Text style={{ color: t.muted, fontSize: 13, textAlign: align }}>{i18n.t('paywall.loadingPlans')}</Text>
            </View>
          ) : null}
          {(annual || monthly) ? (
            <View style={{ flexDirection: stackedPlans ? 'column' : 'row', gap: 10 }}>
              {annual ? planCard('annual', annual) : null}
              {monthly ? planCard('monthly', monthly) : null}
            </View>
          ) : null}
          {shown && <Notice kind={shown.k}>{shown.t}</Notice>}
          {canRetry ? <Button title={i18n.t('paywall.retry')} variant="secondary" onPress={() => setAttempt((n) => n + 1)} /> : null}
          {!status?.storePremium && pkg && chosen ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={ctaLabel(chosen, pkg.product)}
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              onPress={() => run(() => buy(pkg))}
              style={({ pressed }) => ({
                minHeight: 58,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 18,
                backgroundColor: CTA_BG,
                opacity: busy ? 1 : pressed ? 0.88 : 1,
              })}
            >
              {busy || pending ? <ActivityIndicator color="#FFFFFF" /> : (
                <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '800', textAlign: 'center' }}>{ctaLabel(chosen, pkg.product)}</Text>
              )}
            </Pressable>
          ) : null}
          {pending && !pkg ? <P muted>{i18n.t('paywall.activating')}</P> : null}
          {pkg && chosen ? <P muted style={{ fontSize: 13 }}>{renewalNote(chosen, pkg.product, Platform.OS)}</P> : (
            <P muted style={{ fontSize: 13 }}>{i18n.t('paywall.legalRenew')}</P>
          )}
          <Button title={i18n.t('ui.premRestore')} variant="secondary" disabled={!purchasesEnabled || !status?.userId} onPress={() => run(restore)} />
        </>
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
        <Text accessibilityRole="link" onPress={() => router.push('/terms')} style={{ color: t.muted, textDecorationLine: 'underline', textAlign: align }}>{i18n.t('paywall.terms')}</Text>
        <Text accessibilityRole="link" onPress={() => router.push('/privacy')} style={{ color: t.muted, textDecorationLine: 'underline', textAlign: align }}>{i18n.t('paywall.privacy')}</Text>
      </View>

      {adult ? (
        <Card style={{ borderColor: CTA_BG, borderWidth: 2 }}>
          <P style={{ fontWeight: '800' }}>{i18n.t('ui.referralTitle')}</P>
          <P muted style={{ fontSize: 14 }}>{i18n.t('ui.referralExplain')}</P>
          {referral ? <P muted style={{ fontSize: 13 }}>{referral.remaining > 0 ? i18n.t('ui.premLeft', { count: referral.remaining }) : i18n.t('ui.premMax')}</P> : null}
          <Button title={i18n.t('ui.premInvite')} variant="secondary" onPress={() => router.push('/contacts')} />
        </Card>
      ) : null}

      <Card>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '800', textAlign: align }}>{i18n.t('ui.premFreeHead')}</Text>
        {FREE_KEYS.map((key) => (
          <View key={key} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
            <Text style={{ color: t.muted, fontWeight: '800', fontSize: 14, marginTop: 2 }}>✓</Text>
            <Text style={{ color: t.muted, fontSize: 15, lineHeight: 21, flex: 1, textAlign: align }}>{i18n.t(key)}</Text>
          </View>
        ))}
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19, textAlign: align }}>{i18n.t('ui.premFreeBody')}</Text>
      </Card>
    </Screen>
  );
}
