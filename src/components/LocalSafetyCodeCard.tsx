import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Field, Notice, P } from './ui';
import { Toggle } from './Choice';
import {
  disableLocalSafetyCode, localSafetyEnabled, recoverWithDeviceAuth, safetyCodeShapeOk, setLocalSafetyCode, verifyLocalSafetyCode,
} from '../lib/localSafetyCode';

/** Optional device code. Only a salted hash is stored. The phone passcode is never read. */
export function LocalSafetyCodeCard() {
  const { t } = useTranslation();
  const [on, setOn] = useState(false);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { void localSafetyEnabled().then(setOn); }, []);

  const save = async () => {
    setErr(null); setMsg(null);
    if (!safetyCodeShapeOk(code)) { setErr(t('ui.localBad')); return; }
    if (on) {
      const ok = await verifyLocalSafetyCode(code);
      if (!ok) { setErr(t('ui.localWrong')); return; }
    }
    await setLocalSafetyCode(code);
    setOn(true); setCode(''); setMsg(t('ui.localSaved'));
  };

  const turnOff = async () => {
    setErr(null); setMsg(null);
    const known = code ? await verifyLocalSafetyCode(code) : false;
    const device = known ? false : await recoverWithDeviceAuth();
    if (!known && !device) { setErr(t('ui.localWrong')); return; }
    await disableLocalSafetyCode();
    setOn(false); setCode(''); setMsg(t('ui.localOff'));
  };

  return (
    <Card>
      <P>{t('ui.localTitle')}</P>
      <P muted>{t('ui.localBody')}</P>
      <Toggle value={on} onChange={(v) => { if (!v) void turnOff(); else setOn(true); }} title={t('ui.localToggle')} />
      <Field label={t('ui.localField')} value={code} onChangeText={setCode} secureTextEntry autoComplete="off" maxLength={8} />
      <Button title={t('common.save')} onPress={() => { void save(); }} />
      {on && <Button title={t('ui.localDisable')} variant="secondary" onPress={() => { void turnOff(); }} />}
      {msg && <Notice kind="ok">{msg}</Notice>}
      {err && <Notice kind="danger">{err}</Notice>}
    </Card>
  );
}
