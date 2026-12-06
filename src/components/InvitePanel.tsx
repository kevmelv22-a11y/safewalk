import { useTranslation } from 'react-i18next';
import { i18n } from '../i18n';
import { useState } from 'react';
import { Platform, Share } from 'react-native';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { Button, Card, Field, Notice, P } from './ui';
import { errorNl } from '../lib/convex';
import { parseInviteToken } from '../lib/safety';
import { inviteMessage } from '../lib/referralCopy';
import { useProfile } from '../lib/queries';

export function InvitePanel() {
  useTranslation();
  const createInvitation = useMutation(api.contacts.createInvitation);
  const referral = useQuery(api.referrals.mine);
  const adult = useProfile()?.ageStatus === 'adult';
  const reward = adult && (referral?.remaining ?? 0) > 0;
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [code, setCode] = useState('');
  const create = async () => {
    setBusy(true); setErr(null);
    try {
      const token = await createInvitation();
      await Share.share({ message: inviteMessage(Linking.createURL(`/invite/${token}`), reward, Platform.OS) });
    } catch (e) { setErr(errorNl(e)); } finally { setBusy(false); }
  };
  return (
    <Card>
      <P>{i18n.t('ui.inviteHead')}</P>
      <P muted>{i18n.t('ui.inviteBody')}</P>
      {reward && <Notice kind="ok">🎁 {i18n.t('ui.referralTitle')}. {i18n.t('ui.referralExplain')}</Notice>}
      <Button title={i18n.t('ui.inviteShare')} onPress={create} loading={busy} />
      <Field label={i18n.t('ui.invitePaste')} value={code} onChangeText={setCode} autoCapitalize="none" />
      <Button title={i18n.t('ui.inviteOpen')} variant="secondary" disabled={!code} onPress={() => {
        const tok = parseInviteToken(code); if (!tok) return setErr(i18n.t('ui.eINVITATION_INVALID')); router.push(`/invite/${tok}`);
      }} />
      {err && <Notice kind="danger">{err}</Notice>}
    </Card>
  );
}
