import { i18n } from '../../src/i18n';
import { screenshotMode } from '../../src/lib/screenshotMode';
import { DashboardPreview } from '../../src/components/dashboard/DashboardPreview';
import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { Card, Notice, Disclaimer, Button } from '../../src/components/ui';
import { ActionButtons } from '../../src/components/ActionButtons';
import { PinPad } from '../../src/components/PinPad';
import { DashboardShell } from '../../src/components/dashboard/DashboardShell';
import { DashboardHeader } from '../../src/components/dashboard/DashboardHeader';
import { StatusPanel } from '../../src/components/dashboard/StatusPanel';
import { TripPanel } from '../../src/components/dashboard/TripPanel';
import { OfflineSmsPrompt } from '../../src/components/OfflineSmsPrompt';
import { NavGrid } from '../../src/components/dashboard/NavGrid';
import { HomeCheckInDash } from '../../src/components/HomeCheckInViews';
import { HomeCheckInBoundary } from '../../src/lib/homeCheckInKeeper';
import { useContacts, useSessions } from '../../src/lib/queries';
import { formatCountdown, pinErrorNl } from '../../src/lib/safety';
import { useNow } from '../../src/lib/useLiveLocations';
import { readConsentedFix } from '../../src/lib/locationOnce';
import { LocationAccessCard } from '../../src/components/LocationAccessCard';
import { errorCode, errorNl } from '../../src/lib/convex';
import { useTranslation } from 'react-i18next';
import { onPressOpenEmergency } from '../../src/lib/dial112';
import { useLocale } from '../../src/i18n/provider';
import { stopSharing } from '../../src/lib/location';

function clientRef(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function DashboardLive() {
  const { t } = useTranslation();
  const { dialDigits } = useLocale();
  const sessions = useSessions();
  const contacts = useContacts();
  const now = useNow(1000);
  const pinStatus = useQuery(api.security.pinStatus);
  const activeIncident = useQuery(api.incidents.active);
  const startUnsafe = useMutation(api.incidents.startUnsafe);
  const comeQuick = useMutation(api.incidents.comeQuick);
  const verifyPin = useMutation(api.security.verifyPin);
  const sendLiveNow = useMutation(api.incidents.sendLiveLocationNow);
  const mine = sessions?.mine;
  const watching = sessions?.watching ?? [];
  const myContacts = contacts?.mine ?? [];
  const [busy, setBusy] = useState<'unsafe' | 'silent' | 'come' | 'safe' | 'live' | null>(null);
  const [safeOpen, setSafeOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (activeIncident?._id) router.replace({ pathname: '/danger', params: { incidentId: activeIncident._id } });
  }, [activeIncident?._id]);

  useEffect(() => {
    if (pinStatus && !pinStatus.pinSet) {
      // Bestaande users zonder PIN: zet eerst PIN (geen auth-blokkerende cloud rollout)
      router.push('/onboarding/pin');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- alleen doorsturen wanneer pinSet van undefined→false gaat
  }, [pinStatus?.pinSet]);

  const locationProblemText = (problem: 'permission' | 'blocked' | 'services' | 'timeout' | 'unavailable') => {
    if (problem === 'timeout') return t('flow.location.gpsTimeout');
    if (problem === 'services') return t('flow.location.statusServices');
    if (problem === 'blocked') return t('flow.location.statusBlocked');
    if (problem === 'permission') return t('dashboard.needLocation');
    return t('flow.location.gpsUnavailable');
  };
  const withLoc = async (report: boolean) => {
    const read = await readConsentedFix();
    if (report && read.stale) setMsg(t('flow.location.gpsStale'));
    if (report && read.problem) setErr(locationProblemText(read.problem));
    return read.fix;
  };

  const startDanger = async (opts: { silent: boolean; busy: 'unsafe' | 'silent' }) => {
    if (!pinStatus?.pinSet) return router.push('/onboarding/pin');
    setBusy(opts.busy); setErr(null); setMsg(null);
    try {
      const loc = await withLoc(false);
      const r = await startUnsafe({
        clientRef: clientRef(opts.silent ? 'silent' : 'unsafe'),
        sessionId: mine?._id,
        torchRequested: opts.silent ? false : !!pinStatus.torchStrobeOptIn,
        createTrackingLink: !!loc.locationConsent,
        shareRecordingScope: opts.silent ? false : true,
        ...loc,
      });
      router.push({
        pathname: '/danger',
        params: {
          incidentId: r.incidentId ?? '',
          ...(r.sharePath ? { sharePath: r.sharePath } : {}),
          ...(opts.silent ? { silent: '1' } : {}),
        },
      });
    } catch (e) {
      setErr(errorNl(e));
    } finally { setBusy(null); }
  };
  const onUnsafe = () => startDanger({ silent: false, busy: 'unsafe' });
  const onSilent = () => startDanger({ silent: true, busy: 'silent' });

  const onCome = async () => {
    setBusy('come'); setErr(null); setMsg(null);
    try {
      const loc = await withLoc(false);
      await comeQuick({ clientRef: clientRef('come'), sessionId: mine?._id, ...loc });
      setMsg(myContacts.length ? t('dashboard.comeSent') : t('dashboard.comeNone'));
    } catch (e) { setErr(errorNl(e)); }
    finally { setBusy(null); }
  };

  const onSafe = () => {
    if (!pinStatus?.pinSet) return router.push('/onboarding/pin');
    setSafeOpen(true); setErr(null);
  };

  const onLiveNow = async () => {
    setBusy('live'); setErr(null); setMsg(null);
    try {
      const loc = await withLoc(true);
      if (!loc.locationConsent) return;
      const r = await sendLiveNow({ ...loc, sessionId: mine?._id });
      setMsg(r.recipients
        ? t(r.recipients === 1 ? 'dashboard.liveSentOne' : 'dashboard.liveSentOther', { count: r.recipients })
        : t('dashboard.liveNone'));
    } catch (e) { setErr(errorNl(e)); }
    finally { setBusy(null); }
  };

  const submitSafe = async (pin: string) => {
    setBusy('safe'); setErr(null);
    try {
      const loc = await withLoc(false);
      const res = await verifyPin({ pin, purpose: 'arrived_safe', sessionId: mine?._id, ...loc });
      if (!res.ok) { setErr(t('dashboard.pinWrong')); return; }
      await stopSharing().catch(() => {});
      setSafeOpen(false);
      setMsg(t('dashboard.safeConfirmed'));
    } catch (e) {
      setErr(pinErrorNl(errorCode(e)));
    } finally { setBusy(null); }
  };

  const sharing = !!mine;
  const countdown = mine
    ? formatCountdown(new Date(mine.expectedArrival).getTime() - now)
    : '';

  return (
    <DashboardShell>
      <DashboardHeader />
      <LocationAccessCard variant="dash" />
      <StatusPanel
        sharing={sharing}
        destinationLabel={mine?.destinationLabel}
        alert={mine?.status === 'alert'}
        contactCount={myContacts.length}
      />

      {mine && (
        <View style={{ gap: 8 }}>
          <ActionButtons onUnsafe={onUnsafe} onComeQuick={onCome} onSafe={onSafe} busy={busy === 'live' || busy === 'silent' ? null : busy} disabled={!!busy} />
          <Button title={t('dashboard.silent')} variant="secondary" onPress={onSilent} loading={busy === 'silent'} disabled={!!busy} />
        </View>
      )}

      {safeOpen && (
        <Card>
          <PinPad title={i18n.t('ui.safeConfirm')} hint={i18n.t('ui.safeHint')} error={err} busy={busy === 'safe'}
            onSubmit={submitSafe} onCancel={() => { setSafeOpen(false); setErr(null); }}
            onForgot={() => router.push('/settings/pin-herstel')} />
        </Card>
      )}
      {err && !safeOpen && <Notice kind="danger">{err}</Notice>}
      {msg && <Notice kind="ok">{msg}</Notice>}

      <HomeCheckInBoundary>
        <HomeCheckInDash now={now} />
      </HomeCheckInBoundary>
      <OfflineSmsPrompt />
      <TripPanel
        mine={mine ? {
          _id: mine._id,
          status: mine.status,
          destinationLabel: mine.destinationLabel,
          expectedArrival: mine.expectedArrival,
          kind: mine.kind,
          shareUntilStop: mine.shareUntilStop,
        } : null}
        watching={watching.map((s) => ({
          _id: s._id,
          ownerName: s.ownerName,
          destinationLabel: s.destinationLabel,
        }))}
        contactCount={myContacts.length}
        countdown={countdown}
        onOpenMine={() => router.push(`/session/${mine!._id}`)}
        onStartTrip={() => router.push('/nieuwe-reis')}
        onStartShare={() => router.push('/session/delen')}
        onOpenWatch={(id) => router.push(`/watch/${id}`)}
      />

      {!mine && (
        <Button
          title={t('tripTools.practice')}
          hint={t('tripTools.simulation')}
          variant="secondary"
          onPress={() => router.push('/oefenen')}
          disabled={!!busy}
        />
      )}

      <NavGrid
        disabled={!!busy}
        onLiveNow={onLiveNow}
        onCall112={() => { if (dialDigits) void onPressOpenEmergency(dialDigits); else router.push('/settings/land'); }}
        onContacts={() => router.push('/contacts')}
        onHistory={() => router.push('/history')}
        onPremium={() => router.push('/premium')}
        onSettings={() => router.push('/settings')}
        onFakeCall={() => router.push('/fake-call')}
        onCheckIn={() => router.push('/check-in')}
        onHulplijnen={() => router.push('/hulplijnen')}
        onSafePlaces={() => router.push('/veilige-plekken')}
      />

      <Disclaimer />
    </DashboardShell>
  );
}

function DashboardGate() {
  const params = useLocalSearchParams<{ preview?: string | string[] }>();
  const flag = Array.isArray(params.preview) ? params.preview[0] : params.preview;
  if (flag === '1') return <DashboardPreview />;
  return <DashboardLive />;
}

export default function Dashboard() {
  if (!screenshotMode) return <DashboardLive />;
  return <DashboardGate />;
}
