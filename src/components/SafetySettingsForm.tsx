import { useTranslation } from 'react-i18next';
import { i18n } from '../i18n';
import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { Button, Card, Field, Notice, P } from './ui';
import { errorNl } from '../lib/convex';
import { useProfile } from '../lib/queries';
import { palette } from '../lib/theme';

const Choice = ({ options, value, onChange, unit, locked }: { options: number[]; value: number; onChange: (n: number) => void; unit: string; locked?: (n: number) => boolean }) => (
  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
    {options.map((o) => <View key={o} style={{ flexGrow: 1 }}><Button title={`${o} ${unit}${locked?.(o) ? ' 🔒' : ''}`} variant={o === value ? 'primary' : 'secondary'} disabled={locked?.(o)} onPress={() => onChange(o)} /></View>)}
  </View>
);

export function SafetySettingsForm() {
  useTranslation();
  const data = useProfile(); const update = useMutation(api.profiles.update);
  const [grace, setGrace] = useState(5); const [countdown, setCountdown] = useState(5); const [motion, setMotion] = useState(false);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  const premium = !!data?.premium;
  // eslint-disable-next-line react-hooks/set-state-in-effect -- formulier vullen zodra het profiel van de server binnen is
  useEffect(() => { if (data) { setGrace(data.defaultGraceMinutes); setCountdown(data.sosCountdownSeconds); setMotion(!!data.motionDetection); setName(data.displayName ?? ''); } }, [data]);
  const save = async () => {
    const displayName = name.trim().slice(0, 80);
    try { await update({ ...(displayName ? { displayName } : {}), defaultGraceMinutes: grace, sosCountdownSeconds: countdown, ...(premium ? { motionDetection: motion } : {}) }); setSaved(i18n.t('ui.phoneSavedHead')); }
    catch (e) { setSaved(errorNl(e)); }
  };
  return (
    <Card>
      <P>{i18n.t('ui.name')}</P>
      <P muted>{i18n.t('ui.setNameHint')}</P>
      <Field label={i18n.t('ui.name')} value={name} onChangeText={setName} autoComplete="name" placeholder={i18n.t('ui.firstName')} maxLength={80} />
      <P>{i18n.t('ui.graceTitle')}</P>
      <P muted>{i18n.t('ui.graceBody')}</P>
      <Choice options={[2, 5, 10, 15]} value={grace} onChange={setGrace} unit="min" locked={(o) => !premium && o !== 5} />
      <P>{i18n.t('ui.sosCountTitle')}</P>
      <P muted>{i18n.t('ui.sosCountBody')}</P>
      <Choice options={[3, 5, 10]} value={countdown} onChange={setCountdown} unit="s" />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <P>Bewegingsdetectie {premium ? '' : '🔒'}</P>
          <P muted>{i18n.t('ui.motionBody')}</P>
        </View>
        <Switch accessibilityLabel={i18n.t('ui.motionToggle')} value={motion} disabled={!premium} onValueChange={setMotion} trackColor={{ true: palette.purple, false: '#555' }} />
      </View>
      {!premium && <Button title={i18n.t('ui.seePremium')} variant="secondary" onPress={() => router.push('/premium')} />}
      <Button title={i18n.t('common.save')} variant="success" onPress={save} disabled={!data} />
      {saved && <Notice kind="ok">{saved}</Notice>}
    </Card>
  );
}
