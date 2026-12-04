import { useMutation, useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import { Screen, H1, P, Button, Card } from '../src/components/ui';
import { PhoneContactAdder } from '../src/components/PhoneContactAdder';

/** Eén contact kiezen of zelf invullen. Geen kopie van het adresboek. */
export default function DeviceContactsScreen() {
  const saved = useQuery(api.deviceContacts.list) ?? [];
  const remove = useMutation(api.deviceContacts.remove);
  return (
    <Screen>
      <H1>Telefooncontacten</H1>
      <P muted>Kies één persoon uit je telefoon, of vul naam en nummer zelf in. SafeWalk verstuurt zelf geen sms of WhatsApp. In gevaarmodus kun je een bericht klaarzetten; jij drukt zelf op versturen.</P>
      <PhoneContactAdder />
      <H1>Opgeslagen</H1>
      {saved.length === 0 && <P muted>Nog geen opgeslagen telefoonnummers.</P>}
      {saved.map((s) => (
        <Card key={s._id}>
          <P>{s.displayName}</P>
          <P muted>{s.phoneE164}</P>
          <Button title="Verwijderen" variant="secondary" onPress={() => { void remove({ id: s._id }); }} />
        </Card>
      ))}
    </Screen>
  );
}
