import { useTranslation } from 'react-i18next';
import { i18n } from '../../src/i18n';
import { useState, useEffect, useRef } from 'react';
import { useNow } from '../../src/lib/useLiveLocations';
import { router } from 'expo-router';
import { Linking, Platform, Share } from 'react-native';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { Screen, H1, P, Button, Field, Notice, Card } from '../../src/components/ui';
import { Choice, Toggle } from '../../src/components/Choice';
import { LiveDisclosure } from '../../src/components/LiveDisclosure';
import { useContacts, useProfile } from '../../src/lib/queries';
import { errorNl } from '../../src/lib/convex';
import { etaLabel, roughEtaMs, suggestMinutes, validateStartInput } from '../../src/lib/safety';
import { useTripDraft } from '../../src/store/trip';
import { useLinkCodes } from '../../src/store/linkCodes';
import * as Location from 'expo-location';
import { sharingMode, startSharing, untilFor } from '../../src/lib/location';
import { LocationAccessCard } from '../../src/components/LocationAccessCard';
import { localNotify, scheduleCheckInReminder } from '../../src/lib/notifications';
import { acceptDisclosure, disclosureAccepted } from '../../src/lib/liveDisclosure';
import { MAX_SMS_RECIPIENTS, reserveSmsMessage, smsUrl, tripLinkMessage } from '../../src/lib/composer';
import { TIMER_MINUTES } from '../../src/content/liveSharing';
import { parseRideShare } from '../../src/lib/rideShare';
import { openBatteryOptimizationSettings } from '../../src/lib/batteryOptimization';
import { LINK_DURATIONS, type LinkDuration } from '../../convex/liveShare';

import { loadTravelMinutes, saveTravelMinutes } from '../../src/lib/travelMinutes';
import { DEFAULT_TRAVEL_MINUTES, parseTravelMinutes, TRAVEL_MINUTES, type TravelMinutes } from '../../src/lib/tripTools';

type Kind = 'trip' | 'timer';

/** Buiten de component: tijd pas bepalen op het moment van tikken. */
const arrivalIn = (mins: number) => new Date(Date.now() + mins * 60_000);

export default function NewSession() {
  useTranslation();
  const begin = useMutation(api.sessions.begin);
  const contacts = useContacts()?.mine ?? [];
  const profile = useProfile();
  const putCode = useLinkCodes((s) => s.put);
  const [kind, setKind] = useState<Kind>('trip');
  const [dest, setDest] = useState(i18n.t('ui.homeDest')); const [minutes, setMinutes] = useState<number>(DEFAULT_TRAVEL_MINUTES);
  const [favorite, setFavorite] = useState<TravelMinutes | null>(null);
  const [savingFavorite, setSavingFavorite] = useState(false);
  const [favoriteError, setFavoriteError] = useState(false);
  const editedMinutes = useRef(false);
  const [timerLabel, setTimerLabel] = useState(() => i18n.t('ui.timerDate')); const [timerMinutes, setTimerMinutes] = useState(60);
  const [sel, setSel] = useState<Id<'users'>[]>([]); const [phoneSel, setPhoneSel] = useState<string[]>([]);
  const phoneBook = useQuery(api.deviceContacts.list) ?? [];
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [withLink, setWithLink] = useState(false); const [linkTouched, setLinkTouched] = useState(false);
  const [duration, setDuration] = useState<LinkDuration>('arrival'); const [withCode, setWithCode] = useState(false);
  const [privacyMode, setPrivacyMode] = useState(false);
  const [plate, setPlate] = useState(''); const [driverName, setDriverName] = useState(''); const [vehicle, setVehicle] = useState('');
  const [disclose, setDisclose] = useState(false);
  const destination = useTripDraft((s) => s.destination); const setDestination = useTripDraft((s) => s.setDestination);
  const [eta, setEta] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    void loadTravelMinutes().then((stored) => {
      if (!live || stored === null) return;
      setFavorite(stored);
      if (!editedMinutes.current && !useTripDraft.getState().destination) setMinutes(stored);
    }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  const now = useNow(15_000);
  // Geen contacten met de app? Dan staat de meekijklink standaard aan (tot je hem zelf uitzet).
  // eslint-disable-next-line react-hooks/set-state-in-effect -- standaardkeuze volgt de (later geladen) contactenlijst
  useEffect(() => { if (!linkTouched) setWithLink(contacts.length === 0); }, [contacts.length, linkTouched]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- formulier volgt de gekozen bestemming
    if (!destination) return setEta(null);
    setDest(destination.label);
    let live = true;
    Location.getLastKnownPositionAsync().then((l) => {
      if (!live || !l) return; const e = roughEtaMs({ lat: l.coords.latitude, lng: l.coords.longitude }, destination);
      setEta(e);
      if (!editedMinutes.current) setMinutes(suggestMinutes(e));
    }).catch(() => {});
    return () => { live = false; };
  }, [destination]);
  const toggle = (id: Id<'users'>) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const mins = kind === 'timer' ? timerMinutes : minutes;
  const label = kind === 'timer' ? timerLabel : dest;
  const timerChoices = (['timerDate', 'timerWalk', 'timerRun', 'timerTaxi', 'timerMeet', 'timerOut'] as const).map((k) => ({ value: i18n.t(`ui.${k}`), label: i18n.t(`ui.${k}`) }));

  const rememberMinutes = async () => {
    const selected = parseTravelMinutes(minutes);
    if (selected === null || savingFavorite) return;
    editedMinutes.current = true;
    setSavingFavorite(true); setFavoriteError(false);
    try { await saveTravelMinutes(selected); setFavorite(selected); }
    catch { setFavoriteError(true); }
    finally { setSavingFavorite(false); }
  };

  const ask = async () => {
    setErr(null);
    if (profile && profile.ageStatus !== 'adult') return setErr(i18n.t('ui.ageShort'));
    const v = validateStartInput({ destination: label, arrival: arrivalIn(mins), viewerIds: sel, withLink }); if (v) return setErr(v);
    if (await disclosureAccepted()) return start();
    setDisclose(true);
  };

  const start = async () => {
    const arrival = arrivalIn(mins);
    setBusy(true); setErr(null);
    let id: Id<'sessions'>; let link: Awaited<ReturnType<typeof begin>>['link'] = null;
    try {
      const ride = kind === 'trip' ? parseRideShare({ plate, driverName, vehicle }) : { ok: true as const };
      if (!ride.ok) { setBusy(false); return setErr(i18n.t(ride.issue === 'plate' ? 'ui.rideIssuePlate' : ride.issue === 'driverName' ? 'ui.rideIssueDriver' : 'ui.rideIssueVehicle')); }
      const r = await begin({
        kind, destination: label.trim(), viewerIds: sel, expectedArrival: arrival.getTime(), privacyMode,
        ...(kind === 'trip' && destination ? { destLat: destination.lat, destLng: destination.lng } : {}),
        ...(ride.ok && ride.value ? { ridePlate: ride.value.plate, rideDriverName: ride.value.driverName, rideVehicle: ride.value.vehicle } : {}),
        ...(withLink ? { link: { duration, withCode, locationConsent: true } } : {}),
      });
      id = r.sessionId; link = r.link; setDestination(null);
    } catch (e) { setBusy(false); return setErr(errorNl(e)); }
    if (link?.accessCode) putCode(link.id, link.accessCode);
    let shared = true;
    try { await startSharing(id, { until: untilFor(arrival.getTime() + 2 * 3600_000) }); }
    catch { shared = false; } // reisscherm toont dan "niet gedeeld" + knop om te hervatten
    await scheduleCheckInReminder(arrival).catch(() => {});
    await localNotify(kind === 'timer' ? i18n.t('ui.notifyTimer') : i18n.t('ui.notifyTrip'), !shared
      ? i18n.t('ui.notifyNoPerm')
      : sharingMode() === 'background'
        ? i18n.t('ui.notifyBg')
        : i18n.t('ui.notifyFg')).catch(() => {});
    const site = process.env.EXPO_PUBLIC_CONVEX_SITE_URL?.replace(/\/$/, '') ?? '';
    if (link) {
      const text = tripLinkMessage(`${site}${link.path}`);
      try {
        if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) await navigator.clipboard.writeText(text);
        else await Share.share({ message: text });
      } catch { /* delen kan ook later vanaf het reisscherm */ }
    }
    const picked = phoneBook.filter((c) => phoneSel.includes(c._id)).slice(0, MAX_SMS_RECIPIENTS);
    if (picked.length) {
      let text = reserveSmsMessage({ context: 'trip', what: label.trim() });
      if (link) {
        try { text = tripLinkMessage(`${site}${link.path}`); } catch { /* reserve-tekst blijft */ }
      }
      try { await Linking.openURL(smsUrl(Platform.OS, picked.map((c) => c.phoneE164), text)); }
      catch { /* de reis is al gestart; het bericht kan ook later */ }
    }
    setBusy(false);
    router.replace(`/session/${id}`);
  };

  return (
    <Screen>
      <H1>{kind === 'timer' ? i18n.t('ui.tripTimer') : i18n.t('ui.tripStart')}</H1>
      <LocationAccessCard variant="trip" />
      <Choice label={i18n.t('ui.tripKind')} value={kind} onChange={setKind} options={[{ value: 'trip', label: i18n.t('ui.tripOpt') }, { value: 'timer', label: i18n.t('ui.timerOpt') }]} />
      {kind === 'trip' ? (<>
        <Field label={i18n.t('ui.dest')} value={dest} onChangeText={setDest} />
        <Button title={destination ? i18n.t('ui.changeDest', { label: destination.label }) : i18n.t('ui.pickDest')} variant="secondary" onPress={() => router.push('/session/destination')} />
        {eta !== null && <P muted>{i18n.t('ui.eta', { eta: etaLabel(eta) })}</P>}
        <P>{i18n.t('ui.expectIn')}</P>
        <Choice<number> label={i18n.t('ui.travelTime')} value={minutes}
          onChange={(value) => { editedMinutes.current = true; setFavoriteError(false); setMinutes(value); }}
          options={TRAVEL_MINUTES.map((m) => ({ value: m, label: i18n.t('ui.minutes', { n: m }) }))} />
        {favorite === minutes && !favoriteError
          ? <P muted>{i18n.t('tripTools.favoriteSaved', { minutes })}</P>
          : <Button title={i18n.t('tripTools.favoriteSave', { minutes })} variant="secondary"
            loading={savingFavorite} onPress={() => { void rememberMinutes(); }} />}
        {favoriteError && <Notice kind="warn">{i18n.t('tripTools.favoriteError')}</Notice>}
      </>) : (<>
        <P muted>{i18n.t('ui.timerBody')}</P>
        <Choice label={i18n.t('ui.purpose')} value={timerChoices.some((c) => c.value === timerLabel) ? timerLabel : ''} onChange={setTimerLabel} options={timerChoices} />
        <Field label={i18n.t('ui.desc')} value={timerLabel} onChangeText={setTimerLabel} maxLength={60} />
        <P>{i18n.t('ui.howLong')}</P>
        <Choice label={i18n.t('ui.timerDur')} value={timerMinutes} onChange={setTimerMinutes} options={TIMER_MINUTES.map((m) => ({ value: m, label: m < 60 ? i18n.t('ui.minutes', { n: m }) : i18n.t('ui.uur', { n: String(m / 60).replace('.5', ',') }) }))} />
      </>)}
      <P muted>{kind === 'timer' ? i18n.t('ui.timerEnds') : i18n.t('ui.arrivalAt')}: {new Date(now + mins * 60_000).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}</P>
      {kind === 'trip' && (
        <Card>
          <P>{i18n.t('ui.rideTitle')}</P>
          <P muted>{i18n.t('ui.rideHint')}</P>
          <Field label={i18n.t('ui.plate')} value={plate} onChangeText={setPlate} autoCapitalize="characters" maxLength={16} placeholder={i18n.t('ui.platePh')} />
          <Field label={i18n.t('ui.driver')} value={driverName} onChangeText={setDriverName} maxLength={80} />
          <Field label={i18n.t('ui.vehicle')} value={vehicle} onChangeText={setVehicle} maxLength={80} />
        </Card>
      )}

      <Card>
        <P>{i18n.t('flow.share.who')}</P>
        {contacts.length === 0 && <P muted>{i18n.t('flow.share.noContacts')} {i18n.t('ui.linkOnly')}</P>}
        {contacts.map((c) => <Button key={c.userId} title={`${sel.includes(c.userId) ? '✓ ' : ''}${c.name}`} variant={sel.includes(c.userId) ? 'success' : 'secondary'} onPress={() => toggle(c.userId)} />)}
        {contacts.length > 0 && <P muted>{i18n.t('ui.onlyThese')}</P>}
      </Card>
      <Card>
        <P>{i18n.t('ui.phonesTitle')}</P>
        <P muted>{i18n.t('ui.phonesBody')}</P>
        {phoneBook.length === 0 && <P muted>{i18n.t('ui.phonesEmpty')}</P>}
        {phoneBook.map((c) => (
          <Button key={c._id} title={`${phoneSel.includes(c._id) ? '✓ ' : ''}${c.displayName}`} variant={phoneSel.includes(c._id) ? 'success' : 'secondary'}
            onPress={() => setPhoneSel((ids) => ids.includes(c._id) ? ids.filter((x) => x !== c._id) : [...ids, c._id])} />
        ))}
        <Button title={i18n.t('ui.manageContacts')} variant="secondary" onPress={() => router.push('/device-contacts')} />
      </Card>

      <Card>
        <Toggle value={withLink} onChange={(v) => { setLinkTouched(true); setWithLink(v); }} title={i18n.t('flow.share.linkToggle')} hint={i18n.t('ui.linkHintLong')} />
        {withLink && (<>
          <P muted>{i18n.t('ui.shareHow')}</P>
          <Choice label={i18n.t('flow.share.linkDuration')} value={duration} onChange={setDuration} options={LINK_DURATIONS.map((d) => ({ value: d, label: i18n.t(d === '15m' ? 'flow.share.l15' : d === '1h' ? 'flow.share.l1' : d === 'arrival' ? 'flow.share.arrival' : 'flow.share.d8') }))} />
          <Toggle value={withCode} onChange={setWithCode} title={i18n.t('flow.share.codeToggle')} hint={i18n.t('ui.codeHint')} />
          <Notice kind="warn">{i18n.t('ui.linkKey')}</Notice>
          <P muted style={{ fontSize: 14 }}>{i18n.t('ui.viewerAlerts')}</P>
        </>)}
      </Card>

      <Card>
        <Toggle value={privacyMode} onChange={setPrivacyMode} title={i18n.t('ui.privacyToggle')} hint={i18n.t('ui.privacyHint')} />
      </Card>

      <Notice kind="info">{i18n.t(kind === 'timer' ? 'ui.locationNoticeTimer' : 'ui.locationNotice')}</Notice>
      <Notice kind="info">{i18n.t(Platform.OS === 'ios' ? 'ui.batteryIos' : 'ui.batteryAndroid')}</Notice>
      {Platform.OS === 'android' && <Button title={i18n.t('flow.session.battery')} variant="secondary" onPress={() => { void openBatteryOptimizationSettings(); }} />}
      {err && <Notice kind="warn">{err}</Notice>}
      <Button title={kind === 'timer' ? i18n.t('ui.startTimer') : i18n.t('ui.startShare')} variant="success" onPress={ask} loading={busy} />
      <LiveDisclosure visible={disclose} privacyMode={privacyMode}
        onAccept={async () => { setDisclose(false); await acceptDisclosure(); await start(); }}
        onCancel={() => setDisclose(false)} />
    </Screen>
  );
}
