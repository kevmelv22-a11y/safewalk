import { useState } from 'react';
import { Platform } from 'react-native';
import { useMutation } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { normalizePhone } from '../../convex/phone';
import { Button, Field, Notice, P } from './ui';
import { CONTACTS_PURPOSE_NL } from '../content/contactsPermission';
import { contactName, phoneChoices, type PhoneChoice } from '../lib/deviceContactPick';
import { errorNl } from '../lib/convex';
import { useProfile } from '../lib/queries';

type PickedDetails = {
  fullName?: string | null;
  givenName?: string | null;
  familyName?: string | null;
  phones?: { label?: string | null; number?: string | null }[] | null;
};

/** Eén contact uit de telefoon, of zelf invullen. Nooit het hele adresboek. */
export function PhoneContactAdder() {
  const profile = useProfile();
  const add = useMutation(api.deviceContacts.add);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [choices, setChoices] = useState<PhoneChoice[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (profile && profile.ageStatus !== 'adult') {
    return <Notice kind="warn">Een telefoonnummer toevoegen kan pas vanaf 16 jaar.</Notice>;
  }

  const pick = async () => {
    setErr(null); setMsg(null); setChoices(null);
    if (Platform.OS === 'web') {
      setErr('Op deze browser kun je geen telefooncontacten openen. Vul naam en nummer hieronder zelf in.');
      return;
    }
    try {
      const { Contact, ContactField, requestPermissionsAsync } = await import('expo-contacts');
      const perm = await requestPermissionsAsync();
      if (!perm.granted) {
        setErr('Geen toegang tot contacten. Vul naam en nummer zelf in. We lezen je adresboek niet.');
        return;
      }
      const contact = await Contact.presentPicker();
      if (!contact) return;
      const details = await contact.getDetails([
        ContactField.FULL_NAME, ContactField.GIVEN_NAME, ContactField.FAMILY_NAME, ContactField.PHONES,
      ]) as PickedDetails;
      const pickedName = contactName(details);
      const nums = phoneChoices(details.phones);
      if (pickedName) setName(pickedName);
      setPhone(nums.length === 1 ? nums[0].e164 : '');
      setChoices(nums.length > 1 ? nums : null);
      if (nums.length === 0) setMsg('Dit contact heeft geen telefoonnummer. Vul er zelf een in.');
    } catch {
      setErr('Contacten openen lukte niet. Vul naam en nummer zelf in. We lezen je adresboek niet.');
    }
  };

  const save = async () => {
    setErr(null); setMsg(null);
    const e164 = normalizePhone(phone);
    if (!name.trim() || !e164) { setErr('Vul een naam en een geldig telefoonnummer in.'); return; }
    setBusy(true);
    try {
      const r = await add({ displayName: name.trim(), phone: e164 });
      setMsg(r.updated ? `${name.trim()} is bijgewerkt (${r.phoneE164}).` : `${name.trim()} is opgeslagen (${r.phoneE164}).`);
      setName(''); setPhone(''); setChoices(null);
    } catch (e) { setErr(errorNl(e)); }
    finally { setBusy(false); }
  };

  return (
    <>
      <P muted>{CONTACTS_PURPOSE_NL}</P>
      <Button title="Kies uit telefooncontacten" variant="secondary" onPress={() => { void pick(); }} />
      {choices?.map((c) => (
        <Button key={c.e164} title={`${phone === c.e164 ? '✓ ' : ''}${c.label}: ${c.e164}`}
          variant={phone === c.e164 ? 'success' : 'secondary'} onPress={() => setPhone(c.e164)} />
      ))}
      <Field label="Naam" value={name} onChangeText={setName} autoComplete="name" placeholder="Voornaam" />
      <Field label="Telefoonnummer" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="06 12345678" />
      {err && <Notice kind="danger">{err}</Notice>}
      {msg && <Notice kind="ok">{msg}</Notice>}
      <Button title="Nummer opslaan" onPress={() => { void save(); }} loading={busy} disabled={!name.trim() || !phone.trim()} />
    </>
  );
}
