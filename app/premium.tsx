import { useTranslation } from 'react-i18next';
import { i18n } from '../src/i18n';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import type { PurchasesPackage } from 'react-native-purchases';
import { api } from '../convex/_generated/api';
import { Screen, H1, P, Button, Card, Notice } from '../src/components/ui';
import { useTheme } from '../src/lib/theme';
import { useProfile } from '../src/lib/queries';
import type { PremiumOfferingResult } from '../src/lib/purchases';
import { buy, loadPremiumOffering, purchaseBlockReason, purchasesEnabled, restore, testStoreActive } from '../src/lib/purchases';
import { annualSavingsPct, ctaLabel, defaultPlan, freeTrialDays, renewalNote, trialLabel, type Plan } from '../src/lib/paywall';

const FREE_KEYS = ['ui.premFree1', 'ui.premFree2', 'ui.premFree3', 'ui.premFree4', 'ui.premFree5'] as const;
const PREMIUM: [string, string][] = [
  ['📞', 'ui.premP1'],
  ['👥', 'ui.premP2'],
  ['⏱️', 'ui.premP3'],
  ['🚶', 'ui.premP4'],
  ['🗂️', 'ui.premP5'],
  ['💬', 'ui.premP6'],
];

function blockReasonCopy(reason: 'web' | 'no_key' | 'test_opt_in_without_key' | 'test_key_rejected'): string {
  if (reason === 'web') return i18n.t('ui.premWeb');
  if (reason === 'test_opt_in_without_key') return i18n.t('ui.premTestNoKey');
  if (reason === 'test_key_rejected') return i18n.t('ui.premTestRejected');
  return i18n.t('ui.premNoKey');
}

function offeringCopy(result: PremiumOfferingResult | { state: 'loading' } | { state: 'signed_out' } | null): { k: 'info' | 'warn' | 'danger'; t: string } | null {
  if (!result || result.state === 'ready') return null;
  if (result.state === 'loading') return { k: 'info', t: i18n.t('ui.premLoading') };
  if (result.state === 'signed_out') return { k: 'info', t: i18n.t('ui.premSignedOut') };
  if (result.state === 'disabled') {
    return { k: result.reason === 'test_key_rejected' ? 'danger' : 'warn', t: blockReasonCopy(result.reason) };
  }
  if (result.state === 'empty' && result.reason === 'no_packages') {
    return { k: 'warn', t: i18n.t('ui.premNoPack') };
  }
  if (result.state === 'empty') {
    return { k: 'warn', t: i18n.t('ui.premNoOffer') };
  }
  if (result.reason === 'timeout') return { k: 'warn', t: i18n.t('ui.premTimeout') };
  if (result.reason === 'not_configured') return { k: 'warn', t: i18n.t('ui.premNotReady') };
  return { k: 'danger', t: result.detail ? `Abonnementen konden niet worden geladen. ${result.detail}` : i18n.t('ui.premFail') };
}

export default function Premium() {
  useTranslation();
  const t = useTheme();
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
  const requestKey = userId ? `${userId}:${attempt}` : '';
  const [fetched, setFetched] = useState<{ key: string; result: PremiumOfferingResult } | null>(null);
  useEffect(() => {
    // Onder 16 geen winkelmodule en geen aanbod laden.
    if (!purchasesEnabled || !userId || !adult) return;
    let cancel = false;
    loadPremiumOffering(userId).then((result) => {
      if (!cancel) setFetched({ key: `${userId}:${attempt}`, result });
    });
    return () => { cancel = true; };
  }, [userId, attempt, adult]);
  const load = purchaseBlockReason
    ? { state: 'disabled' as const, reason: purchaseBlockReason }
    : !accountKnown
      ? null
      : !userId
        ? { state: 'signed_out' as const }
        : !fetched || fetched.key !== requestKey
          ? { state: 'loading' as const }
          : fetched.result;

  const ready = load?.state === 'ready' ? load : null;
  // Zonder maandpakket-veld valt het oude gedrag terug op het eerste pakket (pkg).
  const monthly: PurchasesPackage | null = ready ? ready.monthly ?? (ready.annual ? null : ready.pkg) : null;
  const annual: PurchasesPackage | null = ready?.annual ?? null;
  const chosen = plan ?? defaultPlan(!!annual, !!monthly);
  const pkg = chosen === 'annual' ? annual : chosen === 'monthly' ? monthly : null;
  const savings = annualSavingsPct(monthly?.product, annual?.product);
  const loadCopy = offeringCopy(load);
  const shown = pending && status?.premium ? { k: 'ok' as const, t: 'Premium is actief. Bedankt!' } : msg ?? loadCopy;
  const canRetry = load?.state === 'empty' || load?.state === 'error';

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
    return (
      <Pressable key={kind} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setPlan(kind)}
        style={{ borderWidth: 2, borderColor: on ? t.purple : t.border, backgroundColor: t.card, borderRadius: 16, padding: 14, gap: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>{kind === 'annual' ? 'Jaar' : 'Maand'}</Text>
          {kind === 'annual' && savings ? <Text style={{ backgroundColor: t.purple, color: '#fff', fontWeight: '800', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, overflow: 'hidden' }}>Bespaar {savings}%</Text> : null}
        </View>
        <Text style={{ color: t.text, fontSize: 16 }}>{p.product.priceString} per {kind === 'annual' ? i18n.t('ui.perYear') : i18n.t('ui.perMonth')}{kind === 'annual' && p.product.pricePerMonthString ? ` · ${p.product.pricePerMonthString} ${i18n.t('ui.perMonth')}` : ''}</Text>
        {trial ? <Text style={{ color: t.green, fontWeight: '700' }}>{trial}</Text> : null}
      </Pressable>
    );
  };

  return (
    <Screen>
      <H1>{i18n.t('ui.premTitle')}</H1>
      <P muted>{i18n.t('ui.premLead')}</P>
      {testStoreActive && <Notice kind="warn">{i18n.t('ui.premTest')}</Notice>}
      {status?.storePremium && <Notice kind="ok">Premium is actief{status.expiresAt ? ` tot ${new Date(status.expiresAt).toLocaleDateString('nl-NL')}` : ''}.</Notice>}
      {!status?.storePremium && status?.grantUntil ? <Notice kind="ok">{i18n.t('ui.premGrant', { date: new Date(status.grantUntil).toLocaleDateString(i18n.language) })}</Notice> : null}

      <Card>
        {PREMIUM.map(([icon, key]) => <P key={key}>{icon}  {i18n.t(key)}</P>)}
      </Card>

      {!adult ? (
        <Notice kind="info">{i18n.t('ui.premAge')}</Notice>
      ) : (
        <>
          {(annual || monthly) && <View style={{ gap: 10 }}>{annual && planCard('annual', annual)}{monthly && planCard('monthly', monthly)}</View>}
          {!pkg && <P muted style={{ fontSize: 13 }}>{i18n.t('ui.premPrice')}</P>}
          {shown && <Notice kind={shown.k}>{shown.t}</Notice>}
          {canRetry && <Button title={i18n.t('ui.premReload')} variant="secondary" onPress={() => setAttempt((n) => n + 1)} />}
          {!status?.storePremium && (
            <Button title={pkg && chosen ? ctaLabel(chosen, pkg.product) : i18n.t('ui.premTitle')} disabled={!pkg} loading={busy || load?.state === 'loading'} onPress={() => run(() => buy(pkg!))} />
          )}
          {pkg && chosen && <P muted style={{ fontSize: 13 }}>{renewalNote(chosen, pkg.product)}</P>}
          <Button title={i18n.t('ui.premRestore')} variant="secondary" disabled={!purchasesEnabled || !status?.userId} onPress={() => run(restore)} />

          <Card style={{ borderColor: t.purple, borderWidth: 2 }}>
            <P style={{ fontWeight: '800' }}>🎁 {i18n.t('ui.referralTitle')}</P>
            <P muted style={{ fontSize: 14 }}>{i18n.t('ui.referralExplain')}</P>
            {referral && <P muted style={{ fontSize: 13 }}>{referral.remaining > 0 ? i18n.t('ui.premLeft', { count: referral.remaining }) : i18n.t('ui.premMax')}</P>}
            <Button title={i18n.t('ui.premInvite')} variant="secondary" onPress={() => router.push('/contacts')} />
          </Card>
        </>
      )}

      <Card>
        <P>{i18n.t('ui.premFreeHead')}</P>
        {FREE_KEYS.map((key) => <P key={key} muted>✓ {i18n.t(key)}</P>)}
        <P muted style={{ fontSize: 13 }}>{i18n.t('ui.premFreeBody')}</P>
      </Card>
    </Screen>
  );
}
