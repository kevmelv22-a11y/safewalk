import { useTranslation } from 'react-i18next';
import { i18n } from '../../src/i18n';
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useConvexAuth, useMutation } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { Screen, H1, P, Button, Notice } from '../../src/components/ui';
import { errorNl } from '../../src/lib/convex';
import { referralResultCopy } from '../../src/lib/referralCopy';

export default function Invite() {
  useTranslation();
  const { token } = useLocalSearchParams<{ token: string }>(); const { isAuthenticated } = useConvexAuth();
  const respondInvitation = useMutation(api.contacts.respondInvitation);
  const [msg, setMsg] = useState<{ k: 'ok' | 'danger'; t: string } | null>(null);
  if (!isAuthenticated) return <Screen><H1>{i18n.t('ui.inviteTitle')}</H1><P>{i18n.t('ui.inviteNeed')}</P><Button title={i18n.t('ui.inviteLogin')} onPress={() => router.push('/login')} /></Screen>;
  const respond = async (accept: boolean) => {
    try {
      const r = await respondInvitation({ token, accept });
      const gift = accept ? referralResultCopy(r?.referral) : null;
      setMsg({ k: 'ok', t: accept ? `Geaccepteerd. Je kunt nu per reis worden uitgenodigd om mee te kijken.${gift ? ` ${gift}` : ''}` : 'Uitnodiging geweigerd.' });
    }
    catch (e) { setMsg({ k: 'danger', t: errorNl(e) }); }
  };
  return (
    <Screen>
      <H1>{i18n.t('ui.inviteTrust')}</H1>
      <P>{i18n.t('ui.inviteAcceptBody')}</P>
      <P muted>{i18n.t('ui.inviteNever')}</P>
      {msg ? <Notice kind={msg.k}>{msg.t}</Notice> : (<>
        <Button title={i18n.t('ui.inviteAccept')} variant="success" onPress={() => respond(true)} />
        <Button title={i18n.t('ui.fakeDecline')} variant="secondary" onPress={() => respond(false)} />
      </>)}
      <Button title={i18n.t('ui.inviteDash')} variant="secondary" onPress={() => router.replace('/')} />
    </Screen>
  );
}
