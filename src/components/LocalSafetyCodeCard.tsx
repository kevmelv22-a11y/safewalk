import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Field, Notice, P } from './ui';
import { Toggle } from './Choice';
import {
  disableLocalSafetyCode, localSafetyEnabled, recoverWithDeviceAuth, safetyCodeShapeOk, setLocalSafetyCode, verifyLocalSafetyCode,
} from '../lib/localSafetyCode';

/** Optional device code. Only a salted hash is stored. The phone passcode is never read. */
export function LocalSafetyCodeCard({ previewOn = false }: { previewOn?: boolean }) {
  const { t } = useTranslation();
  const [on, setOn] = useState(previewOn);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deviceUnlocked, setDeviceUnlocked] = useState(false);

  useEffect(() => {
    if (previewOn) return;
    void localSafetyEnabled().then(setOn);
  }, [previewOn]);

  const save = async () => {
    setErr(null); setMsg(null);
    if (!safetyCodeShapeOk(code)) { setErr(t('ui.localBad')); return; }
    if (on && !deviceUnlocked) {
      const ok = await verifyLocalSafetyCode(code);
      if (!ok) { setErr(t('ui.localWrong')); return; }
    }
    await setLocalSafetyCode(code);
    setOn(true); setCode(''); setDeviceUnlocked(false); setMsg(t('ui.localSaved'));
  };

  const turnOff = async () => {
    setErr(null); setMsg(null);
    const known = code ? await verifyLocalSafetyCode(code) : false;
    const device = known ? false : await recoverWithDeviceAuth({ message: t('flow.pinReset.localPrompt'), cancel: t('common.cancel') });
    if (!known && !device) { setErr(t('ui.localWrong')); return; }
    await disableLocalSafetyCode();
    setOn(false); setCode(''); setDeviceUnlocked(false); setMsg(t('ui.localOff'));
  };

  const forgot = async () => {
    setErr(null); setMsg(null);
    const ok = await recoverWithDeviceAuth({ message: t('flow.pinReset.localPrompt'), cancel: t('common.cancel') });
    if (!ok) { setErr(t('flow.pinReset.localFail')); return; }
    setDeviceUnlocked(true);
    setMsg(t('flow.pinReset.localOk'));
  };

  return (
    <Card>
      <P>{t('ui.localTitle')}</P>
      <P muted>{t('ui.localBody')}</P>
      {on && (
        <>
          <P muted>{t('flow.pinReset.localBody')}</P>
          <Button title={t('flow.pinReset.link')} variant="secondary" onPress={() => { if (!previewOn) void forgot(); }} />
        </>
      )}
      <Toggle value={on} onChange={(v) => { if (!v && !previewOn) void turnOff(); else setOn(true); }} title={t('ui.localToggle')} />
      <Field label={t('ui.localField')} value={code} onChangeText={setCode} secureTextEntry autoComplete="off" maxLength={8} />
      <Button title={t('common.save')} onPress={() => { if (!previewOn) void save(); }} />
      {on && <Button title={t('ui.localDisable')} variant="secondary" onPress={() => { if (!previewOn) void turnOff(); }} />}
      {msg && <Notice kind="ok">{msg}</Notice>}
      {err && <Notice kind="danger">{err}</Notice>}
    </Card>
  );
}
