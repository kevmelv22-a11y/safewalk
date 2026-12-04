import { useTranslation } from 'react-i18next';
import { i18n } from '../i18n';
import { useState } from 'react';
import { Linking, Platform } from 'react-native';
import { useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { Button, Card, Notice, P } from './ui';
import { MAX_SMS_RECIPIENTS, smsUrl, whatsappUrl } from '../lib/composer';

/**
 * Sends ONE prepared message to phone contacts the user ticks here. Opens the SMS/WhatsApp composer;
 * the user confirms Send in that app. SafeWalk never sends SMS/WhatsApp itself.
 */
export function ContactComposer({ message }: { message: string }) {
  useTranslation();
  const contacts = useQuery(api.deviceContacts.list) ?? [];
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState<string | null>(null);
  const picked = contacts.filter((c) => chosen[c._id]);
  const open = async (url: string) => {
    setErr(null);
    try {
      if (!(await Linking.canOpenURL(url)) && !url.startsWith('https://')) throw new Error('NO_APP');
      await Linking.openURL(url);
    } catch { setErr(i18n.t('ui.composerFail')); }
  };
  if (contacts.length === 0) {
    return <P muted>{i18n.t('ui.composerEmpty')}</P>;
  }
  return (
    <Card>
      <P>{i18n.t('ui.composerSend')}</P>
      <P muted>{message}</P>
      {contacts.map((c) => (
        <Button key={c._id} variant="secondary"
          title={`${chosen[c._id] ? '☑' : '☐'} ${c.displayName} (${c.phoneE164})`}
          onPress={() => setChosen((s) => ({ ...s, [c._id]: !s[c._id] }))} />
      ))}
      <Button title={i18n.t('ui.smsOpen', { count: picked.length })} disabled={picked.length === 0 || picked.length > MAX_SMS_RECIPIENTS}
        onPress={() => open(smsUrl(Platform.OS, picked.map((c) => c.phoneE164), message))} />
      {picked.map((c) => (
        <Button key={`wa-${c._id}`} variant="secondary" title={i18n.t('ui.whatsappTo', { name: c.displayName })} onPress={() => open(whatsappUrl(c.phoneE164, message))} />
      ))}
      {picked.length > MAX_SMS_RECIPIENTS && <Notice kind="warn">{i18n.t('ui.smsMax', { count: MAX_SMS_RECIPIENTS })}</Notice>}
      {err && <Notice kind="danger">{err}</Notice>}
    </Card>
  );
}
