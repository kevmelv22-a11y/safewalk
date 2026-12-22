import { useTranslation } from 'react-i18next';
import { i18n } from '../../src/i18n';
import { useState } from 'react';
import { Linking } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { Screen, H1, P, Button, Card, Notice } from '../../src/components/ui';
import { useContacts } from '../../src/lib/queries';
import { getConsentedLocation } from '../../src/lib/locationOnce';
import { mapsQueryUrl, validCoords } from '../../src/lib/coords';
import { errorNl } from '../../src/lib/convex';

function when(ts: number | null) {
  if (!ts) return i18n.t('fix.parentUnknown');
  return new Date(ts).toLocaleString(i18n.language, { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function OuderKind() {
  useTranslation();
  const { linkId } = useLocalSearchParams<{ linkId: string }>();
  const id = linkId as Id<'childLinks'>;
  const status = useQuery(api.childLinks.parentChildStatus, linkId ? { linkId: id } : 'skip');
  const contacts = useContacts();
  const setContacts = useMutation(api.childLinks.setContacts);
  const setGeofence = useMutation(api.childLinks.setGeofence);
  const clearGeofence = useMutation(api.childLinks.clearGeofence);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const mine = contacts?.mine ?? [];

  if (status === undefined) return <Screen><P>{i18n.t('ui.loading')}</P></Screen>;
  if (status === null) return <Screen><Notice kind="danger">{i18n.t('ui.parentGone')}</Notice></Screen>;

  const toggleContact = async (userId: Id<'users'>) => {
    const have = new Set((status.contacts ?? []).map((c) => c.userId));
    if (have.has(userId)) have.delete(userId); else have.add(userId);
    setBusy('contacts'); setErr(null);
    try { await setContacts({ linkId: id, contactIds: [...have] }); setMsg(i18n.t('ui.parentUpdated')); }
    catch (e) { setErr(errorNl(e)); }
    finally { setBusy(null); }
  };

  const here = async (kind: 'home' | 'school') => {
    setBusy(kind); setErr(null); setMsg(null);
    try {
      const loc = await getConsentedLocation();
      if (!loc.locationConsent || loc.lat === undefined || loc.lng === undefined) {
        setErr(i18n.t('ui.parentNeedLoc'));
        return;
      }
      await setGeofence({ linkId: id, kind, lat: loc.lat, lng: loc.lng, radiusM: 150 });
      setMsg(kind === 'home' ? i18n.t('ui.parentHome') : i18n.t('ui.parentSchool'));
    } catch (e) { setErr(errorNl(e)); }
    finally { setBusy(null); }
  };

  const last = status.last;
  const maps = last && validCoords(last.lat, last.lng) ? mapsQueryUrl(last.lat, last.lng) : null;

  return (
    <Screen>
      <H1>{status.childName ?? 'Kind'}</H1>
      {status.disconnected ? (
        <Notice kind="warn">
          {status.sharing
            ? i18n.t('ui.parentLost', { time: when(status.lastSeenAt) })
            : i18n.t('ui.parentIdle', { time: when(status.lastSeenAt) })}
        </Notice>
      ) : (
        <Notice kind="ok">{i18n.t('ui.parentLive', { time: when(status.lastSeenAt ?? last?.recordedAt ?? null) })}</Notice>
      )}
      {status.batteryPct != null && <P muted>{i18n.t('ui.parentBattery', { pct: status.batteryPct })}</P>}
      {last && <P muted>{i18n.t('ui.parentAcc', { meters: last.accuracyM != null ? Math.round(last.accuracyM) : i18n.t('ui.unknownMeters'), time: when(last.recordedAt) })}</P>}
      {maps && <Button title={i18n.t('ui.parentOpen')} variant="secondary" onPress={() => { void Linking.openURL(maps); }} />}
      <Card>
        <P>{i18n.t('ui.parentZones')}</P>
        {(status.fences ?? []).map((f) => (
          <P key={f.kind} muted>{i18n.t('ui.parentZone', { label: f.label, kind: i18n.t(f.kind === 'home' ? 'ui.zoneHome' : 'ui.zoneSchool'), meters: f.radiusM, inside: f.lastInside ? i18n.t('ui.parentInside') : '' })}</P>
        ))}
        <Button title={i18n.t('ui.parentSetHome')} variant="secondary" onPress={() => { void here('home'); }} loading={busy === 'home'} />
        <Button title={i18n.t('ui.parentSetSchool')} variant="secondary" onPress={() => { void here('school'); }} loading={busy === 'school'} />
        <Button title={i18n.t('ui.parentClearHome')} variant="secondary" onPress={() => { void clearGeofence({ linkId: id, kind: 'home' }); }} />
        <Button title={i18n.t('ui.parentClearSchool')} variant="secondary" onPress={() => { void clearGeofence({ linkId: id, kind: 'school' }); }} />
      </Card>
      <Card>
        <P>{i18n.t('ui.parentSos')}</P>
        <P muted>{i18n.t('ui.parentSosBody')}</P>
        {mine.length === 0 && <P muted>{i18n.t('ui.parentNoContacts')}</P>}
        {mine.map((c) => {
          const on = (status.contacts ?? []).some((x) => x.userId === c.userId);
          return (
            <Button key={c.userId} title={`${on ? '✓ ' : ''}${c.name}`} variant="secondary"
              onPress={() => { void toggleContact(c.userId); }} disabled={busy === 'contacts'} />
          );
        })}
      </Card>
      {msg && <Notice kind="ok">{msg}</Notice>}
      {err && <Notice kind="danger">{err}</Notice>}
    </Screen>
  );
}
