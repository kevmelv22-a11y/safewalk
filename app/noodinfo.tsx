import { useTranslation } from 'react-i18next';
import { i18n } from '../src/i18n';
import { useEffect, useState } from 'react';
import { Screen, H1, P, Button, Field, Notice, Card } from '../src/components/ui';
import {
  EMERGENCY_INFO_HINT_NL, EMPTY_EMERGENCY_INFO, loadEmergencyInfo, saveEmergencyInfo, clearEmergencyInfo,
  type EmergencyInfo,
} from '../src/lib/emergencyInfo';
import { confirmAction } from '../src/lib/confirm';

export default function Noodinfo() {
  useTranslation();
  const [info, setInfo] = useState<EmergencyInfo>(EMPTY_EMERGENCY_INFO);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void loadEmergencyInfo().then(setInfo); }, []);
  const set = (k: keyof EmergencyInfo) => (v: string) => setInfo((s) => ({ ...s, [k]: v }));
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      setInfo(await saveEmergencyInfo(info));
      setMsg(i18n.t('ui.iceSaved'));
    } catch { setMsg(i18n.t('ui.iceSaveFail')); }
    finally { setBusy(false); }
  };
  const clear = () => confirmAction(i18n.t('ui.iceClearTitle'), i18n.t('ui.iceClearBody'), i18n.t('ui.iceClearBtn'), async () => {
    await clearEmergencyInfo();
    setInfo({ ...EMPTY_EMERGENCY_INFO });
    setMsg(i18n.t('ui.iceCleared'));
  });
  return (
    <Screen>
      <H1>{i18n.t('ui.iceTitle')}</H1>
      <Notice kind="info">{i18n.t('ui.iceHint')}</Notice>
      <Field label={i18n.t('ui.iceMedical')} value={info.medicalNotes} onChangeText={set('medicalNotes')} multiline placeholder={i18n.t('ui.iceMedicalPh')} />
      <Field label={i18n.t('ui.iceAllergy')} value={info.allergies} onChangeText={set('allergies')} placeholder={i18n.t('ui.iceAllergyPh')} />
      <Field label={i18n.t('ui.iceBlood')} value={info.bloodType} onChangeText={set('bloodType')} placeholder={i18n.t('ui.iceBloodPh')} />
      <Card>
        <P>{i18n.t('ui.iceHead')}</P>
        <P muted>{i18n.t('ui.iceBody')}</P>
        <Field label={i18n.t('ui.name')} value={info.iceName} onChangeText={set('iceName')} />
        <Field label={i18n.t('ui.phone')} value={info.icePhone} onChangeText={set('icePhone')} keyboardType="phone-pad" />
      </Card>
      <Button title={i18n.t('ui.iceSave')} variant="success" loading={busy} onPress={save} />
      <Button title={i18n.t('ui.iceWipe')} variant="secondary" onPress={clear} />
      {msg && <Notice kind="ok">{msg}</Notice>}
    </Screen>
  );
}
