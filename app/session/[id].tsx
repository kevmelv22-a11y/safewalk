import { i18n } from '../../src/i18n';
import { useEffect, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { useTranslation } from 'react-i18next';
import { Screen, Button, Card, P, Notice, H1 } from '../../src/components/ui';
import { LiveMap } from '../../src/components/LiveMap';
import { TripActions } from '../../src/components/TripActions';
import { PinPad } from '../../src/components/PinPad';
import { getConsentedLocation } from '../../src/lib/locationOnce';
import { errorCode, errorNl } from '../../src/lib/convex';
import { useLiveLocations, useNow } from '../../src/lib/useLiveLocations';
import { checkInPhase, deliveryIcon, deliveryLabel, formatCountdown, notificationKindLabel, pinErrorNl, sharingStatus, timeAgo } from '../../src/lib/safety';
import { signalText } from '../../convex/motionText';
import { startSharing, stopSharing, untilFor } from '../../src/lib/location';
import { useSharingMode, useSharingSessionId } from '../../src/lib/sharingKeeper';
import { Choice, Toggle } from '../../src/components/Choice';
import { useLinkCodes } from '../../src/store/linkCodes';
import { LINK_DURATIONS, type LinkDuration } from '../../convex/liveShare';
import { cancelReminders, scheduleCheckInReminder } from '../../src/lib/notifications';
import { ARRIVAL_PROMPT_M, arrivalDistance, shouldAskArrived } from '../../src/lib/arrival';
import { recordSafeArrival } from '../../src/lib/reviewPrompt';
import { reserveSmsMessage, tripLinkMessage } from '../../src/lib/composer';
import { shouldPromptRenewal } from '../../convex/longShare';
import { ContactComposer } from '../../src/components/ContactComposer';
import { OfflineSmsPrompt } from '../../src/components/OfflineSmsPrompt';
import { rideShareLine } from '../../src/lib/rideShare';
import { openBatteryOptimizationSettings } from '../../src/lib/batteryOptimization';

export default function MySession() {
  const { t } = useTranslation();
  const id = useLocalSearchParams<{ id: string }>().id as Id<'sessions'>; const now = useNow(1000);
  const trail = useLiveLocations(id);
  const data = useQuery(api.sessions.get, { sessionId: id });
  const respondCheckIn = useMutation(api.sessions.respondCheckIn);
  const endSession = useMutation(api.sessions.end);
  const renewShare = useMutation(api.sessions.renewShare);
  const revokeViewer = useMutation(api.sessions.revokeViewer);
  const acknowledge = useMutation(api.motion.acknowledge);
  const [err, setErr] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [snoozedAt, setSnoozedAt] = useState<number | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkMsg, setLinkMsg] = useState<string | null>(null);
  const [linkText, setLinkText] = useState<string | null>(null);
  const startUnsafe = useMutation(api.incidents.startUnsafe);
  const comeQuick = useMutation(api.incidents.comeQuick);
  const createTripLink = useMutation(api.tracking.createTripLink);
  const pinStatus = useQuery(api.security.pinStatus);
  const verifyPin = useMutation(api.security.verifyPin);
  const [pinFor, setPinFor] = useState<'safe' | 'stop' | 'arrive' | null>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const revokeLink = useMutation(api.tracking.revokeShareLink);
  const allLinks = useQuery(api.tracking.myShareLinks);
  const sharingId = useSharingSessionId();
  const mode = useSharingMode();
  const codes = useLinkCodes((x) => x.codes); const putCode = useLinkCodes((x) => x.put);
  const [duration, setDuration] = useState<LinkDuration>('arrival');
  const [withCode, setWithCode] = useState(false);
  const linkLabel = (d: LinkDuration) => t(d === '15m' ? 'flow.share.l15' : d === '1h' ? 'flow.share.l1' : d === 'arrival' ? 'flow.share.arrival' : 'flow.share.d8');
  const s = data?.session; const ci = data?.checkIn;
  const ended = !!s && s.endedAt !== undefined;
  const isShare = s?.kind === 'share';
  const renewDue = !!(s && shouldPromptRenewal(s, now));
  useEffect(() => { if (ended) { void stopSharing(); void cancelReminders(); } }, [ended]);
  if (data === null) return (
    <Screen>
      <Notice kind="info">{i18n.t('ui.tripGone')}</Notice>
      <Button title={t('flow.sosx.backDash')} variant="secondary" onPress={() => router.replace('/dashboard')} />
    </Screen>
  );
  if (!s) return <Screen><P muted>{t('flow.home.loading')}</P></Screen>;
  const share = data.isOwner && !ended ? sharingStatus(sharingId === id, trail.at(-1)?.recordedAt ?? null, now, mode) : null;
  const phase = ci && ci.status !== 'confirmed' && ci.status !== 'cancelled' ? checkInPhase(ci.dueAt, ci.graceMinutes, now) : null;
  const respond = async (extend: number) => {
    try {
      const due = await respondCheckIn({ sessionId: id, extendMinutes: extend });
      if (due) await scheduleCheckInReminder(new Date(due), id).catch(() => {});
      else {
        await stopSharing(); await cancelReminders();
        // 3e schone veilige aankomst → eenmalig vragen om een beoordeling in de winkel.
        void recordSafeArrival({ clean: s.status !== 'alert' }).catch(() => undefined);
      }
    } catch (e) { setErr(errorNl(e)); }
  };
  const dest = s.destinationLat !== undefined && s.destinationLng !== undefined ? { lat: s.destinationLat, lng: s.destinationLng } : null;
  const last = trail.at(-1) ?? null;
  const askArrived = !!ci && ci.status !== 'confirmed' && ci.status !== 'cancelled'
    && shouldAskArrived({ last, dest, now, snoozedAt, active: data.isOwner && !ended && sharingId === id });
  const distance = arrivalDistance(last, dest);
  const site = process.env.EXPO_PUBLIC_CONVEX_SITE_URL?.replace(/\/$/, '') ?? '';
  const tripLinks = (allLinks ?? []).filter((l) => l.sessionId === id && !l.expired);
  const shareTripLink = async () => {
    setLinkBusy(true); setLinkMsg(null); setErr(null);
    try {
      // Expliciete keuze van de gebruiker (deze knop); locatie wordt al gedeeld met toestemming.
      const r = await createTripLink({ sessionId: id, locationConsent: true, duration, withCode });
      if (r.accessCode) putCode(r.id, r.accessCode);
      const text = tripLinkMessage(`${site}${r.path}`);
      setLinkText(text);
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text).catch(() => undefined);
        setLinkMsg(i18n.t('ui.linkCopied'));
      } else {
        await Share.share({ message: text });
        setLinkMsg(i18n.t('ui.shareOpened'));
      }
    } catch (e) { setErr(errorNl(e)); }
    finally { setLinkBusy(false); }
  };
  const alertContacts = async (kind: 'unsafe' | 'come') => {
    setErr(null);
    try {
      const loc = await getConsentedLocation();
      const clientRef = `${kind}-${Date.now()}`;
      if (kind === 'unsafe') {
        const r = await startUnsafe({
          clientRef, sessionId: id, torchRequested: false, createTrackingLink: !!loc.locationConsent, shareRecordingScope: true, ...loc,
        });
        router.push({ pathname: '/danger', params: { incidentId: r.incidentId ?? '', ...(r.sharePath ? { sharePath: r.sharePath } : {}) } });
      } else {
        await comeQuick({ clientRef, sessionId: id, ...loc });
        setErr(null);
      }
    } catch (e) { setErr(errorNl(e)); }
  };
  const askPin = (purpose: 'safe' | 'stop' | 'arrive') => {
    if (pinStatus && !pinStatus.pinSet) { router.push('/onboarding/pin'); return; }
    setErr(null);
    setPinFor(purpose);
  };
  const finishSafe = async () => {
    if (pinStatus?.pinSet) { askPin('safe'); return; }
    if (ci && ci.status !== 'confirmed' && ci.status !== 'cancelled') await respond(0);
    else await stop();
  };
  const stop = async (pin?: string) => {
    setStopping(true); setErr(null);
    try {
      const loc = await getConsentedLocation();
      await endSession({ sessionId: id, ...(pin ? { pin } : {}), ...loc });
    } catch (e) {
      // Niet lokaal stoppen: de reis loopt op de server nog door (check-in kan je contacten waarschuwen).
      setErr(t('flow.session.stopFail', { error: errorNl(e) }));
      setStopping(false);
      return;
    }
    await stopSharing(); await cancelReminders(); router.replace('/dashboard');
  };
  const submitPin = async (pin: string) => {
    const purpose = pinFor;
    if (!purpose) return;
    setPinBusy(true); setErr(null);
    try {
      const loc = await getConsentedLocation();
      if (purpose === 'stop') {
        setPinFor(null);
        await stop(pin);
        return;
      }
      const res = await verifyPin({ pin, purpose: 'arrived_safe', sessionId: id, ...loc });
      if (!res.ok) { setErr(t('errors.pinWrong')); return; }
      await stopSharing(); await cancelReminders();
      setPinFor(null);
      void recordSafeArrival({ clean: s.status !== 'alert' }).catch(() => undefined);
      router.replace('/dashboard');
    } catch (e) {
      setErr(pinErrorNl(errorCode(e)));
    } finally { setPinBusy(false); }
  };
  const resume = async () => {
    setResuming(true); setErr(null);
    try { await startSharing(id, { until: untilFor(s.expiresAt) }); }
    catch (e) { setErr(t('flow.session.perm', { detail: String((e as Error).message) })); }
    finally { setResuming(false); }
  };
  return (
    <Screen>
      <H1>{isShare ? `📍 ${s.destinationLabel}` : s.kind === 'timer' ? `⏱️ ${s.destinationLabel}` : s.destinationLabel}</H1>
      {data.isOwner && !ended && (
        <TripActions
          onUnsafe={async () => {
            if (pinStatus && !pinStatus.pinSet) { router.push('/onboarding/pin'); return; }
            await alertContacts('unsafe');
          }}
          onCome={() => alertContacts('come')}
          onSafe={() => finishSafe()}
          onError={(e) => setErr(errorNl(e))}
        />
      )}
      {pinFor && (
        <Card>
          <PinPad title={t('fix.sessionPinTitle')} hint={t('fix.sessionPinHint')} error={err} busy={pinBusy}
            onSubmit={submitPin} onCancel={() => { setPinFor(null); setErr(null); }}
            onForgot={() => router.push('/settings/pin-herstel')} />
        </Card>
      )}
      {isShare && !ended && (
        <P muted>{s.shareUntilStop ? t('flow.share.activeUntilStop') : t('flow.share.activeUntil')}{' '}
          {new Date(s.expectedArrival).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
        </P>
      )}
      {!!rideShareLine({ plate: s.ridePlate, driverName: s.rideDriverName, vehicle: s.rideVehicle }) && <Notice kind="info">🚗 {rideShareLine({ plate: s.ridePlate, driverName: s.rideDriverName, vehicle: s.rideVehicle })}</Notice>}
      {s.privacyMode && !ended && <Notice kind="info">{t('ui.privacyOn')} {t('ui.privacyHint')}</Notice>}
      {ended && <Notice kind="info">{isShare ? t('flow.session.shareEnded') : t('flow.session.tripEnded')}</Notice>}
      <OfflineSmsPrompt />
      {share && (
        <Notice kind={share.kind}>{share.text}{share.lastAt ? ` ${t('ui.lastPoint', { time: timeAgo(share.lastAt, now) })}` : ''}</Notice>
      )}
      {share && !share.live && (
        <Button title={t('flow.session.resume')} variant="success" loading={resuming} onPress={resume} />
      )}
      {data.isOwner && !ended && share && !share.live && (
        <Card>
          <P>{t('flow.session.smsTitle')}</P>
          <P muted>{t('flow.session.smsBody')}</P>
          <ContactComposer message={reserveSmsMessage({
            lat: last?.lat, lng: last?.lng, context: isShare ? 'share' : 'trip', what: s.kind === 'timer' || isShare ? s.destinationLabel : t('ui.tripTo', { place: s.destinationLabel }),
            ride: { plate: s.ridePlate, driverName: s.rideDriverName, vehicle: s.rideVehicle },
          })} />
        </Card>
      )}
      {data.isOwner && !ended && <Notice kind="info">{t(Platform.OS === 'ios' ? 'ui.batteryIos' : 'ui.batteryAndroid')}</Notice>}
      {data.isOwner && !ended && isShare && renewDue && (
        <Card>
          <P>{t('flow.share.renewTitle')}</P>
          <P muted>{t('flow.share.renewBody')}</P>
          <Button title={t('flow.share.renew')} variant="success" loading={renewing} onPress={() => {
            setRenewing(true); setErr(null);
            renewShare({ sessionId: id }).catch((e) => setErr(errorNl(e))).finally(() => setRenewing(false));
          }} />
        </Card>
      )}
      {data.isOwner && !ended && Platform.OS === 'android' && <Button title={t('flow.session.battery')} variant="secondary" onPress={() => { void openBatteryOptimizationSettings(); }} />}
      {s.status === 'alert' && !ended && <Notice kind="danger">{t('flow.session.missed')}</Notice>}
      {!ended && data.signals.map((sg) => (
        <Card key={sg._id} style={{ borderColor: '#F59E0B', borderWidth: 2 }}>
          <P>{signalText[sg.kind]}</P>
          <P muted>{t('flow.session.signalNote')}</P>
          <Button title={t('flow.session.allGood')} variant="success" onPress={() => acknowledge({ signalId: sg._id })} />
        </Card>
      ))}
      {askArrived && (
        <Card style={{ borderColor: '#22C55E', borderWidth: 2 }}>
          <P style={{ fontSize: 22, fontWeight: '800' }}>{t('flow.session.thereTitle')}</P>
          <P muted>{t('flow.session.thereBody', { meters: Math.max(5, Math.round((distance ?? ARRIVAL_PROMPT_M) / 5) * 5), place: s.destinationLabel })}</P>
          <Button title={t('flow.session.yesArrived')} variant="success" onPress={() => { if (pinStatus?.pinSet) askPin('arrive'); else void respond(0); }} />
          <Button title={t('flow.session.notYet')} variant="secondary" onPress={() => setSnoozedAt(Date.now())} />
        </Card>
      )}
      {!ended && ci && phase && (
        <Card style={phase !== 'running' ? { borderColor: '#EF4444', borderWidth: 2 } : undefined}>
          {phase === 'running' ? <P>{t('flow.session.checkinIn', { time: formatCountdown(ci.dueAt - now) })}</P> : <P style={{ fontSize: 22, fontWeight: '800' }}>{t('flow.sosx.allGood')}</P>}
          {phase === 'grace' && <P muted>{t('flow.session.confirmWithin', { time: formatCountdown(ci.dueAt + ci.graceMinutes * 60_000 - now) })}</P>}
          <Button title={t('flow.session.arrived')} variant="success" onPress={() => { if (pinStatus?.pinSet) askPin('arrive'); else void respond(0); }} />
          <Button title={t('flow.session.plus10')} variant="secondary" disabled={ci.extensions >= 3} onPress={() => respond(10)} />
          <Button title={t('flow.session.plus20')} variant="secondary" disabled={ci.extensions >= 3} onPress={() => respond(20)} />
        </Card>
      )}
      <LiveMap trail={trail} dest={s.destinationLat !== undefined && s.destinationLng !== undefined ? { lat: s.destinationLat, lng: s.destinationLng, label: s.destinationLabel } : null} now={now} />
      <Card>
        <P>{t('flow.session.viewers')}</P>
        {data.viewers.length === 0 && <P muted>{t('flow.session.viewersNone')}</P>}
        {data.viewers.map((v) => <P key={v.viewerId} muted>{v.revoked ? '⛔' : '👀'} {v.name}{v.revoked ? ` ${t('flow.session.revoked')}` : ''}</P>)}
        {!ended && data.viewers.filter((v) => !v.revoked).map((v) => (
          <Button key={'r' + v.viewerId} title={t('flow.session.revokeName', { name: v.name })} variant="secondary" onPress={() => revokeViewer({ sessionId: id, viewerId: v.viewerId }).catch((e) => setErr(errorNl(e)))} />
        ))}
      </Card>
      {data.isOwner && !ended && (
        <Card>
          <P>{t('flow.session.linkTitle')}</P>
          <P muted style={{ fontSize: 14 }}>{s.privacyMode ? t('flow.session.linkPrivate') : t('flow.session.linkLive')}</P>
          <P muted>{t('flow.session.linkHow')}</P>
          <Choice label={t('flow.share.linkDuration')} value={duration} onChange={setDuration} options={LINK_DURATIONS.map((d) => ({ value: d, label: linkLabel(d) }))} />
          <Toggle value={withCode} onChange={setWithCode} title={t('flow.share.codeToggle')} hint={t('ui.codeHint')} />
          <Notice kind="warn">{t('ui.linkKey')}</Notice>
          <Button title={t('flow.session.shareLink')} onPress={shareTripLink} loading={linkBusy} />
          <P muted style={{ fontSize: 14 }}>{t('ui.viewerAlerts')}</P>
          {linkMsg && <Notice kind="ok">{linkMsg}</Notice>}
          {linkText && <ContactComposer message={linkText} />}
          {tripLinks.length > 0 && <P>{t('flow.session.activeLinks', { count: tripLinks.length })}</P>}
          {tripLinks.map((l) => (
            <View key={l.id} style={{ gap: 6, paddingVertical: 6 }}>
              <P muted style={{ fontSize: 14 }}>
                🔗 {t('flow.session.until', { time: new Date(l.expiresAt).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }) })}{l.duration ? ` (${linkLabel(l.duration)})` : ''}
                {l.hasCode ? (codes[l.id] ? ` · code ${codes[l.id].slice(0, 3)} ${codes[l.id].slice(3)}` : ` · ${t('flow.session.withCode')}`) : ''}
                {l.codeLocked ? ` · ${t('flow.session.locked')}` : ''}
                {l.emailSubscribers ? ` · ${l.emailSubscribers === 1 ? t('flow.session.watchers', { count: l.emailSubscribers }) : t('flow.session.watchersPlural', { count: l.emailSubscribers })}` : ''}
              </P>
              <Button title={t('flow.session.revokeLink')} variant="danger" onPress={() => revokeLink({ id: l.id }).catch((e) => setErr(errorNl(e)))} />
            </View>
          ))}
        </Card>
      )}
      {data.notifications.length > 0 && (
        <Card>
          <P>{t('flow.session.notifs')}</P>
          {data.notifications.map((n) => <P key={n.id} muted>{deliveryIcon(n.status)} {notificationKindLabel[n.kind]} → {n.name}: {deliveryLabel[n.status]}</P>)}
        </Card>
      )}
      {err && <Notice kind="danger">{err}</Notice>}
      {!ended && <Button title={isShare ? t('flow.share.stop') : t('flow.session.stopTrip')} variant="danger" loading={stopping} onPress={() => { if (pinStatus?.pinSet) askPin('stop'); else void stop(); }} />}
    </Screen>
  );
}
