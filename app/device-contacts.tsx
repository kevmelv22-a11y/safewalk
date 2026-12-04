import { useTranslation } from 'react-i18next';
import { i18n } from '../src/i18n';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import { Screen, H1, P, Button, Card } from '../src/components/ui';
import { PhoneContactAdder } from '../src/components/PhoneContactAdder';

/** Eén contact kiezen of zelf invullen. Geen kopie van het adresboek. */
export default function DeviceContactsScreen() {
  useTranslation();
  const saved = useQuery(api.deviceContacts.list) ?? [];
  const remove = useMutation(api.deviceContacts.remove);
  return (
    <Screen>
      <H1>{i18n.t('ui.phoneTitle')}</H1>
      <P muted>{i18n.t('ui.phoneIntro')}</P>
      <PhoneContactAdder />
      <H1>{i18n.t('ui.phoneSavedHead')}</H1>
      {saved.length === 0 && <P muted>{i18n.t('ui.phoneEmpty')}</P>}
      {saved.map((s) => (
        <Card key={s._id}>
          <P>{s.displayName}</P>
          <P muted>{s.phoneE164}</P>
          <Button title={i18n.t('ui.remove')} variant="secondary" onPress={() => { void remove({ id: s._id }); }} />
        </Card>
      ))}
    </Screen>
  );
}
