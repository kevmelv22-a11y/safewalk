import { i18n } from '../src/i18n';
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useMutation } from 'convex/react';
import { api } from '../convex/_generated/api';
import type { Id } from '../convex/_generated/dataModel';
import { useTranslation } from 'react-i18next';
import { Screen, H1, P, Button, Field, Notice } from '../src/components/ui';
import { errorNl } from '../src/lib/convex';
import { useLocale } from '../src/i18n/provider';
import { showsDutchHelplines } from '../src/i18n/emergency';

const REASONS = [['stalking', 'ui.reasonStalk'], ['harassment', 'ui.reasonHarass'], ['spam', 'ui.reasonSpam'], ['other', 'ui.reasonOther']] as const;
export default function Report() {
  const { t } = useTranslation();
  const { emergencyDigits, region } = useLocale();
  const { userId, name } = useLocalSearchParams<{ userId: string; name?: string }>();
  const report = useMutation(api.contacts.report); const block = useMutation(api.contacts.block);
  const [reason, setReason] = useState<(typeof REASONS)[number][0]>('stalking');
  const [details, setDetails] = useState(''); const [alsoBlock, setAlsoBlock] = useState(true);
  const [msg, setMsg] = useState<{ k: 'ok' | 'danger'; t: string } | null>(null); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await report({ userId: userId as Id<'users'>, reason, details: details.trim() || undefined });
      if (alsoBlock) await block({ userId: userId as Id<'users'> });
      setMsg({ k: 'ok', t: i18n.t('ui.reportReceived', { extra: alsoBlock ? i18n.t('ui.reportBlocked') : '' }) });
    } catch (e) { setMsg({ k: 'danger', t: errorNl(e) }); } finally { setBusy(false); }
  };
  return (
    <Screen>
      <H1>{name ? t('ui.reportTitleName', { name }) : t('ui.reportTitle')}</H1>
      <Notice kind="warn">{showsDutchHelplines(region)
        ? t('ui.reportDanger', { number: emergencyDigits })
        : t('common.disclaimer', { number: emergencyDigits })}</Notice>
      <P>{i18n.t('ui.reportReason')}</P>
      <View style={{ gap: 8 }}>{REASONS.map(([k, key]) => <Button key={k} title={t(key)} variant={reason === k ? 'primary' : 'secondary'} onPress={() => setReason(k)} />)}</View>
      <Field label={i18n.t('ui.reportNote')} value={details} onChangeText={(t) => setDetails(t.slice(0, 2000))} multiline />
      <Button title={alsoBlock ? '✓ Ook blokkeren' : i18n.t('ui.reportNoBlock')} variant={alsoBlock ? 'success' : 'secondary'} onPress={() => setAlsoBlock(!alsoBlock)} />
      {msg ? <><Notice kind={msg.k}>{msg.t}</Notice><Button title={i18n.t('common.back')} variant="secondary" onPress={() => router.back()} /></>
        : <Button title={i18n.t('ui.reportSend')} variant="danger" onPress={submit} loading={busy} />}
    </Screen>
  );
}
