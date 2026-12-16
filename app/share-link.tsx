import { useTranslation } from 'react-i18next';
import { i18n } from '../src/i18n';
import { useState } from 'react';
import { Share, Platform } from 'react-native';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import { Screen, H1, P, Button, Card, Notice } from '../src/components/ui';
import { useProfile, useSessions } from '../src/lib/queries';
import { errorNl } from '../src/lib/convex';
import { locationStatusKey, openLocationSettings, readLocationAccess, requestWhileUsing } from '../src/lib/locationAccess';
import { ContactComposer } from '../src/components/ContactComposer';
import { locationMessage } from '../src/lib/composer';
import { Choice, Toggle } from '../src/components/Choice';
import { useLinkCodes } from '../src/store/linkCodes';
import { CODE_HINT, LINK_KEY_WARNING } from '../src/content/liveSharing';
import { LINK_DURATIONS, LINK_DURATION_LABEL, type LinkDuration } from '../convex/liveShare';

/**
 * Externe tracking-link voor contacten zonder app.
 * Delen via OS share sheet (sms/WhatsApp) — gebruiker bevestigt Send zelf.
 */
export default function ShareLinkScreen() {
  useTranslation();
  const create = useMutation(api.tracking.createShareLink);
  const revoke = useMutation(api.tracking.revokeShareLink);
  const links = useQuery(api.tracking.myShareLinks) ?? [];
  const sessions = useSessions();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [needSettings, setNeedSettings] = useState(false);
  const [composerText, setComposerText] = useState<string | null>(null);
  const site = process.env.EXPO_PUBLIC_CONVEX_SITE_URL?.replace(/\/$/, '') ?? '';
  const profile = useProfile();
  const [duration, setDuration] = useState<LinkDuration>('1h');
  const [withCode, setWithCode] = useState(false);
  const codes = useLinkCodes((x) => x.codes); const putCode = useLinkCodes((x) => x.put);
  const hasTrip = !!sessions?.mine?._id;

  const make = async () => {
    setBusy(true); setErr(null); setMsg(null); setNeedSettings(false);
    try {
      if (profile?.ageStatus !== 'adult') { setErr(i18n.t('ui.ageShort')); return; }
      let access = await readLocationAccess();
      if (access === 'undetermined' || access === 'denied') access = await requestWhileUsing();
      if (access !== 'when_in_use' && access !== 'always') {
        setNeedSettings(access === 'blocked' || access === 'restricted' || access === 'services_off');
        setErr(i18n.t(locationStatusKey(access)));
        return;
      }
      const locOk = true;
      const r = await create({
        sessionId: sessions?.mine?._id,
        label: i18n.t('ui.shareLive'),
        locationConsent: locOk,
        scopes: ['location'],
        // "Tot aankomst" alleen met een lopende reis; anders valt de server terug op 2 uur.
        duration: duration === 'arrival' && !hasTrip ? '1h' : duration,
        withCode,
      });
      if (r.accessCode) putCode(r.id, r.accessCode);
      const url = `${site}${r.path}`;
      const text = locationMessage(url);
      setComposerText(text);
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setMsg(i18n.t('ui.shareCopied'));
      } else {
        await Share.share({ message: text });
        setMsg(i18n.t('ui.shareOpenedShort'));
      }
    } catch (e) { setErr(errorNl(e)); }
    finally { setBusy(false); }
  };

  return (
    <Screen>
      <H1>{i18n.t('ui.shareTitle')}</H1>
      <P muted>{i18n.t('ui.shareIntro')}</P>
      <P muted>{i18n.t('ui.shareHow')}</P>
      <Choice label={i18n.t('flow.share.linkDuration')} value={duration} onChange={setDuration} options={LINK_DURATIONS.filter((d) => d !== 'arrival' || hasTrip).map((d) => ({ value: d, label: i18n.t(d === '15m' ? 'flow.share.l15' : d === '1h' ? 'flow.share.l1' : d === 'arrival' ? 'flow.share.arrival' : 'flow.share.d8') }))} />
      <Toggle value={withCode} onChange={setWithCode} title={i18n.t('flow.share.codeToggle')} hint={i18n.t('ui.codeHint')} />
      <Notice kind="warn">{i18n.t('ui.linkKey')}</Notice>
      <Button title={i18n.t('ui.shareNew')} onPress={make} loading={busy} />
      {msg && <Notice kind="ok">{msg}</Notice>}
      {composerText && <ContactComposer message={composerText} />}
      {err && <Notice kind="danger">{err}</Notice>}
      {needSettings && Platform.OS !== 'web' && (
        <Button title={i18n.t('flow.location.openSettings')} variant="secondary" onPress={() => { void openLocationSettings().catch(() => setErr(i18n.t('flow.location.settingsFail'))); }} />
      )}
      <H1>{i18n.t('ui.shareActive')}</H1>
      {links.length === 0 && <P muted>{i18n.t('ui.shareNone')}</P>}
      {links.map((l) => (
        <Card key={l.id}>
          <P>{l.label ?? 'Link'} · {l.expired ? i18n.t('ui.expiredWord') : i18n.t('ui.shareUntilWhen', { time: new Date(l.expiresAt).toLocaleString(i18n.language, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) })}</P>
          {l.hasCode && <P muted>{codes[l.id] ? i18n.t('ui.shareCodeLabel', { code: `${codes[l.id].slice(0, 3)} ${codes[l.id].slice(3)}` }) : i18n.t('ui.shareWithCode')}{l.codeLocked ? ` · ${i18n.t('flow.session.locked')}` : ''}</P>}
          {l.emailSubscribers > 0 && <P muted>{l.emailSubscribers} {l.emailSubscribers === 1 ? 'kijker krijgt' : 'kijkers krijgen'} e-mailmeldingen.</P>}
          {!l.expired && <Button title={i18n.t('ui.shareRevoke')} variant="danger" onPress={() => revoke({ id: l.id }).catch((e) => setErr(errorNl(e)))} />}
        </Card>
      ))}
    </Screen>
  );
}
