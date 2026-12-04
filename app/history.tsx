import { useTranslation } from 'react-i18next';
import { i18n } from '../src/i18n';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import { Screen, H1, P, Card, Button } from '../src/components/ui';

const statusKey: Record<string, string> = { active: 'ui.underway', alert: 'ui.alertWord', ended: 'ui.endedWord', expired: 'ui.expiredWord' };
export default function History() {
  useTranslation();
  const h = useQuery(api.sessions.history);
  return (
    <Screen>
      <H1>{i18n.t('ui.historyTitle')}</H1>
      <P muted>{i18n.t('ui.historyOnly', { days: h?.days ?? 7 })}</P>
      {h === undefined && <P muted>{i18n.t('ui.loading')}</P>}
      {h?.sessions.length === 0 && <P muted>{i18n.t('ui.historyEmpty')}</P>}
      {h?.sessions.map((s) => (
        <Card key={s.id}><P>{s.destination}</P>
          <P muted>{new Date(s.startedAt).toLocaleString(i18n.language)} · {statusKey[s.status] ? i18n.t(statusKey[s.status]) : s.status}{s.endedAt ? i18n.t('ui.historyUntil', { time: new Date(s.endedAt).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }) }) : ''}</P></Card>
      ))}
      {h && !h.premium && <Button title={i18n.t('ui.historyPremium')} variant="secondary" onPress={() => router.push('/premium')} />}
    </Screen>
  );
}
