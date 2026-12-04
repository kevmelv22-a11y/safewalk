import { useTranslation } from 'react-i18next';
import { i18n } from '../i18n';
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
  useTranslation();
  const profile = useProfile();
  const add = useMutation(api.deviceContacts.add);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [choices, setChoices] = useState<PhoneChoice[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (profile && profile.ageStatus !== 'adult') {
    return <Notice kind="warn">{i18n.t('ui.phoneAge')}</Notice>;
  }

  const pick = async () => {
    setErr(null); setMsg(null); setChoices(null);
    if (Platform.OS === 'web') {
      setErr(i18n.t('ui.phoneWeb'));
      return;
    }
    try {
      const { Contact, ContactField, requestPermissionsAsync } = await import('expo-contacts');
      const perm = await requestPermissionsAsync();
      if (!perm.granted) {
        setErr(i18n.t('ui.phoneDenied'));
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
      if (nums.length === 0) setMsg(i18n.t('ui.phoneNone'));
    } catch {
      setErr(i18n.t('ui.phoneFail'));
    }
  };

  const save = async () => {
    setErr(null); setMsg(null);
    const e164 = normalizePhone(phone);
    if (!name.trim() || !e164) { setErr(i18n.t('ui.phoneNeed')); return; }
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
      <Button title={i18n.t('ui.phonePick')} variant="secondary" onPress={() => { void pick(); }} />
      {choices?.map((c) => (
        <Button key={c.e164} title={`${phone === c.e164 ? '✓ ' : ''}${c.label}: ${c.e164}`}
          variant={phone === c.e164 ? 'success' : 'secondary'} onPress={() => setPhone(c.e164)} />
      ))}
      <Field label={i18n.t('ui.name')} value={name} onChangeText={setName} autoComplete="name" placeholder={i18n.t('ui.firstName')} />
      <Field label={i18n.t('ui.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="06 12345678" />
      {err && <Notice kind="danger">{err}</Notice>}
      {msg && <Notice kind="ok">{msg}</Notice>}
      <Button title={i18n.t('ui.phoneSave')} onPress={() => { void save(); }} loading={busy} disabled={!name.trim() || !phone.trim()} />
    </>
  );
}
