import { useTranslation } from 'react-i18next';
import { i18n } from '../src/i18n';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { getVolumeSendOptIn, setVolumeSendOptIn } from '../src/lib/recordingPrefs';
import { useMutation } from 'convex/react';
import { api } from '../convex/_generated/api';
import { Screen, H1, P, Button, Notice, Card } from '../src/components/ui';
import { volumeSentNote } from '../src/content/quickLocation';
import { getConsentedLocation } from '../src/lib/locationOnce';
import { useContacts, useSessions } from '../src/lib/queries';
import { errorNl } from '../src/lib/convex';

/**
 * safewalk://quick-ping (tegel, snelkoppeling, volume-omhoog 2×).
 * Stuurt één locatie-push; links en snelkoppelingen versturen nooit automatisch.
 */
export default function QuickPing() {
  useTranslation();
  const send = useMutation(api.incidents.sendLiveLocationNow);
  const sessions = useSessions();
  const contacts = useContacts()?.mine;
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { sent } = useLocalSearchParams<{ sent?: string }>();
  const [volOpt, setVolOpt] = useState(false);
  useEffect(() => { getVolumeSendOptIn().then(setVolOpt); }, []);
  const note = volumeSentNote(sent);
  return (
    <Screen>
      <H1>{i18n.t('ui.quickTitle')}</H1>
      <P muted>{i18n.t('ui.quickIntro')}</P>
      {note && <Notice kind={note.kind}>{note.text}</Notice>}
      {contacts !== undefined && contacts.length === 0 && (
        <Notice kind="warn">{i18n.t('ui.quickEmpty')}</Notice>
      )}
      <Button title={i18n.t('ui.quickSend')} loading={busy} onPress={async () => {
        setBusy(true); setErr(null); setMsg(null);
        try {
          const loc = await getConsentedLocation();
          if (!loc.locationConsent) { setErr(i18n.t('ui.quickNoPerm')); return; }
          const r = await send({ ...loc, sessionId: sessions?.mine?._id });
          setMsg(r.recipients
            ? i18n.t('ui.quickSent', { count: r.recipients, who: r.recipients === 1 ? i18n.t('ui.quickOne') : i18n.t('ui.quickMany') })
            : i18n.t('ui.quickNobody'));
        } catch (e) { setErr(errorNl(e)); }
        finally { setBusy(false); }
      }} />
      {msg && <Notice kind="ok">{msg}</Notice>}
      {err && <Notice kind="danger">{err}</Notice>}
      {Platform.OS === 'android' && (
        <Card>
          <P muted>{i18n.t('ui.quickAndroid')}</P>
          <Button variant="secondary"
            title={i18n.t(volOpt ? 'ui.quickVolOn' : 'ui.quickVolOff')}
            hint={i18n.t('ui.quickVolHint')}
            onPress={async () => { const v = !volOpt; await setVolumeSendOptIn(v); setVolOpt(v); }} />
        </Card>
      )}
      <P muted>{i18n.t('ui.quickShortcuts')}</P>
    </Screen>
  );
}
