import { useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { i18n } from '../i18n';

export type Plan = 'year' | 'month';

type Props = {
  onPurchase: (plan: Plan) => void;
  onRestore: () => void;
  onInvite: () => void;
  onTerms: () => void;
  onPrivacy: () => void;
  invitesLeft: number;
  yearPrice?: string;
  monthPrice?: string;
  yearPerMonth?: string;
  savingPercent?: number;
  showYear?: boolean;
  showMonth?: boolean;
  showPurchase?: boolean;
  showInvite?: boolean;
  loadingPlans?: boolean;
  busy?: boolean;
  purchaseDisabled?: boolean;
  restoreDisabled?: boolean;
  trialNote?: string | null;
};

const PERK_KEYS = [
  'paywall.designPerk1',
  'paywall.designPerk2',
  'paywall.designPerk3',
  'paywall.designPerk4',
  'paywall.designPerk5',
  'paywall.designPerk6',
] as const;

function useLoop(duration: number, enabled: boolean, delay = 0) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!enabled) return;
    const loop = Animated.loop(
      Animated.timing(value, { toValue: 1, duration, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    const timer = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
      value.setValue(0);
    };
  }, [enabled, duration, delay, value]);
  return value;
}

function Ring({ delay, enabled }: { delay: number; enabled: boolean }) {
  const t = useLoop(3600, enabled, delay);
  return (
    <Animated.View
      style={[s.ring, {
        opacity: t.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.9, 0] }),
        transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.5] }) }],
      }]}
    />
  );
}

export default function PremiumPaywall({
  onPurchase, onRestore, onInvite, onTerms, onPrivacy, invitesLeft,
  yearPrice = '€24,99', monthPrice = '€2,99', yearPerMonth = '€2,08', savingPercent = 30,
  showYear = true, showMonth = true, showPurchase = true, showInvite = true,
  loadingPlans = false, busy = false, purchaseDisabled = false, restoreDisabled = false,
  trialNote = null,
}: Props) {
  useTranslation();
  const rtl = i18n.language === 'ar' || i18n.dir() === 'rtl';
  const align = rtl ? 'right' as const : 'left' as const;
  const [picked, setPicked] = useState<Plan>('year');
  const plan: Plan = showYear && showMonth ? picked : showYear ? 'year' : 'month';
  const [motion, setMotion] = useState(false);
  const [width, setWidth] = useState(0);
  const shine = useLoop(3200, motion);
  const store = Platform.OS === 'ios'
    ? i18n.t('paywall.designStoreIos')
    : Platform.OS === 'android'
      ? i18n.t('paywall.designStoreAndroid')
      : i18n.t('ui.renewStoreFallback');

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => setMotion(!reduce));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduce) => setMotion(!reduce));
    return () => sub.remove();
  }, []);

  const price = plan === 'year' ? i18n.t('paywall.designPriceYear', { price: yearPrice }) : i18n.t('paywall.designPriceMonth', { price: monthPrice });

  const planCard = (id: Plan, title: string, amount: string, sub: string, badge?: string) => (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: plan === id }}
      accessibilityLabel={title}
      onPress={() => setPicked(id)}
      style={[s.plan, plan === id && s.planOn, rtl && s.rowRtl]}
    >
      <View style={s.flex}>
        <Text style={[s.planTitle, { textAlign: align }]}>{title}</Text>
        {badge && <Text style={[s.badge, rtl && s.badgeRtl]}>{badge}</Text>}
      </View>
      <View style={rtl ? s.left : s.right}>
        <Text style={s.amount}>{amount}</Text>
        <Text style={[s.small, { textAlign: align }]}>{sub}</Text>
      </View>
    </Pressable>
  );

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} testID="premium-paywall">
      <View style={s.hero}>
        {[0, 1200, 2400].map((d) => <Ring key={d} delay={d} enabled={motion} />)}
        <View style={s.shield}><Text style={s.shieldCheck}>✓</Text></View>
      </View>
      <Text accessibilityRole="header" style={s.h1}>{i18n.t('paywall.heroTitle')}</Text>
      <Text style={s.intro}>{i18n.t('paywall.designIntro')}</Text>

      <View style={s.perks}>
        {PERK_KEYS.map((key) => (
          <View key={key} style={[s.perk, rtl && s.rowRtl]}>
            <Text style={s.tick}>✓</Text>
            <Text style={[s.perkText, s.flex, { textAlign: align }]}>{i18n.t(key)}</Text>
          </View>
        ))}
      </View>

      {showPurchase && loadingPlans ? (
        <View style={s.loading} testID="premium-plans-loading">
          <ActivityIndicator color={mint} />
          <Text style={s.small}>{i18n.t('paywall.loadingPlans')}</Text>
        </View>
      ) : null}

      {showPurchase && !loadingPlans && showYear ? planCard('year', i18n.t('paywall.planYear'), yearPrice, i18n.t('paywall.designYearSub', { price: yearPerMonth }), savingPercent > 0 ? i18n.t('paywall.savePct', { pct: savingPercent }) : undefined) : null}
      {showPurchase && !loadingPlans && showMonth ? planCard('month', i18n.t('paywall.planMonth'), monthPrice, i18n.t('paywall.designMonthSub')) : null}

      {showPurchase && !loadingPlans && (showYear || showMonth) ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: purchaseDisabled || busy, busy }}
          disabled={purchaseDisabled || busy}
          onPress={() => onPurchase(plan)}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={({ pressed }) => [s.cta, pressed && s.pressed, (purchaseDisabled || busy) && s.disabled]}
        >
          {motion && !busy && (
            <Animated.View
              pointerEvents="none"
              style={[s.shine, {
                transform: [
                  { translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-90, width + 90] }) },
                  { skewX: '-20deg' },
                ],
              }]}
            />
          )}
          {busy ? <ActivityIndicator color="#06201c" /> : <Text style={s.ctaText}>{i18n.t('paywall.designCta', { price })}</Text>}
        </Pressable>
      ) : null}
      {showPurchase && !loadingPlans && (showYear || showMonth) ? (
        <Text style={s.fine}>
          {plan === 'year'
            ? i18n.t('paywall.designFineYear', { price: yearPrice, store })
            : i18n.t('paywall.designFineMonth', { price: monthPrice, store })}
        </Text>
      ) : null}
      {trialNote ? <Text style={s.fine}>{trialNote}</Text> : null}
      <Pressable accessibilityRole="button" disabled={restoreDisabled || busy} onPress={onRestore} style={s.restore}>
        <Text style={s.link}>{i18n.t('paywall.restore')}</Text>
      </Pressable>

      {showInvite ? (
        <View style={s.referral}>
          <Text style={[s.planTitle, { textAlign: align }]}>{i18n.t('paywall.designReferralTitle')}</Text>
          <Text style={[s.small, { textAlign: align }]}>
            {i18n.t('paywall.designReferralBody', { count: invitesLeft })}
          </Text>
          <Pressable accessibilityRole="button" onPress={onInvite} style={s.invite}>
            <Text style={s.planTitle}>{i18n.t('paywall.designInvite')}</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={s.fine}>{i18n.t('paywall.designFreeAlways')}</Text>
      <Text style={s.fine}>{i18n.t('paywall.designNotifyNote')}</Text>
      <View style={s.links}>
        <Pressable accessibilityRole="link" onPress={onTerms} style={s.restore}><Text style={s.link}>{i18n.t('paywall.terms')}</Text></Pressable>
        <Pressable accessibilityRole="link" onPress={onPrivacy} style={s.restore}><Text style={s.link}>{i18n.t('paywall.privacy')}</Text></Pressable>
      </View>
    </ScrollView>
  );
}

const mint = '#5eead4';
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#130e2b' },
  content: { padding: 20, gap: 12 },
  flex: { flex: 1 },
  right: { alignItems: 'flex-end' },
  left: { alignItems: 'flex-start' },
  rowRtl: { flexDirection: 'row-reverse' },
  hero: { width: 104, height: 104, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 104, height: 104, borderRadius: 52, borderWidth: 1.5, borderColor: mint },
  shield: { width: 64, height: 72, backgroundColor: mint, borderTopLeftRadius: 14, borderTopRightRadius: 14, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, alignItems: 'center', justifyContent: 'center' },
  shieldCheck: { fontSize: 34, fontWeight: '800', color: '#0b0918' },
  h1: { color: '#fff', fontSize: 28, fontWeight: '700', textAlign: 'center' },
  intro: { color: '#c9c5de', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  perks: { backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 18, padding: 14, gap: 9 },
  perk: { flexDirection: 'row', gap: 10 },
  tick: { color: mint, fontWeight: '700' },
  perkText: { color: '#fff', fontSize: 14, lineHeight: 19 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, borderWidth: 2, borderColor: '#3a3160' },
  planOn: { borderColor: mint, backgroundColor: 'rgba(94,234,212,0.13)', shadowColor: mint, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  planTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  badge: { alignSelf: 'flex-start', marginTop: 5, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden', backgroundColor: '#fbbf77', color: '#2a1600', fontSize: 11, fontWeight: '700' },
  badgeRtl: { alignSelf: 'flex-end' },
  amount: { color: '#fff', fontSize: 19, fontWeight: '700' },
  small: { color: '#c9c5de', fontSize: 12, lineHeight: 17 },
  cta: { minHeight: 56, borderRadius: 28, backgroundColor: mint, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pressed: { transform: [{ scale: 0.97 }] },
  shine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 60, backgroundColor: 'rgba(255,255,255,0.45)' },
  ctaText: { color: '#06201c', fontSize: 16, fontWeight: '700' },
  fine: { color: '#b9b5d0', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  restore: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  link: { color: '#b9b5d0', fontSize: 13, textDecorationLine: 'underline' },
  referral: { borderWidth: 1, borderColor: '#5b4a9a', borderRadius: 18, padding: 14, gap: 8 },
  invite: { minHeight: 44, borderRadius: 22, backgroundColor: '#3b2d72', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.5 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 28 },
  loading: { minHeight: 88, borderRadius: 18, borderWidth: 2, borderColor: '#3a3160', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14 },
});
