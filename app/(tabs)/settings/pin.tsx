import { useState } from 'react';
import { router } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../convex/_generated/api';
import { Screen, H1, P, Notice, Button } from '../../../src/components/ui';
import { PinPad } from '../../../src/components/PinPad';
import { SetFirstPinForm } from '../../../src/components/SetFirstPinForm';
import { errorCode } from '../../../src/lib/convex';

/** Eerste code of wijzigen. Zonder hash mag setPin zonder currentPin. Met hash is de huidige code verplicht. */
export default function ChangePin() {
  const { t } = useTranslation();
  const status = useQuery(api.security.pinStatus);
  const setPin = useMutation(api.security.setPin);
  const [step, setStep] = useState<'current' | 'new' | 'confirm'>('current');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const forgot = () => router.push('/settings/pin-herstel');

  if (status === undefined) return <Screen><P muted>{t('ui.loading')}</P></Screen>;
  if (status === null) {
    return (
      <Screen>
        <H1>{t('flow.auth.loginTitle')}</H1>
        <Button title={t('flow.auth.loginTitle')} onPress={() => router.push('/login')} />
      </Screen>
    );
  }

  const creating = !status.pinSet;
  const submit = async (confirm: string) => {
    setBusy(true); setErr(null);
    try {
      if (creating) await setPin({ pin: next, confirmPin: confirm });
      else await setPin({ pin: next, confirmPin: confirm, currentPin: current });
      setOk(true);
    } catch (e) {
      const c = errorCode(e);
      if (c.includes('RATE_LIMITED')) setErr(t('flow.pinReset.rate'));
      else if (c.includes('PIN_WRONG')) setErr(t('flow.pin.wrong'));
      else if (c.includes('PIN_SAME') || c.includes('DURESS_SAME')) setErr(t('ui.ePIN_SAME'));
      else if (c.includes('PIN_INVALID')) setErr(t('ui.ePIN_INVALID'));
      else setErr(t('errors.fallback'));
      setStep(creating ? 'new' : 'current');
      setCurrent(''); setNext('');
    } finally { setBusy(false); }
  };

  if (ok) {
    return (
      <Screen>
        <H1>{t(creating ? 'flow.pin.setDone' : 'flow.pin.changed')}</H1>
        <Notice kind="ok">{t(creating ? 'flow.pin.setDoneBody' : 'flow.pin.changedBody')}</Notice>
      </Screen>
    );
  }

  if (creating) {
    const phase = step === 'confirm' ? 'confirm' : 'new';
    return (
      <Screen>
        <SetFirstPinForm
          step={phase}
          err={err}
          busy={busy}
          onNew={(p) => { setNext(p); setErr(null); setStep('confirm'); }}
          onConfirm={(p) => { void submit(p); }}
          onCancel={() => { setStep('new'); setErr(null); }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <H1>{t('flow.pin.changeTitle')}</H1>
      <P muted>{t('flow.pin.changeBody')}</P>
      {step === 'current' && (
        <PinPad title={t('flow.pin.current')} error={err} busy={busy} onForgot={forgot}
          onSubmit={(p) => { setCurrent(p); setErr(null); setStep('new'); }} />
      )}
      {step === 'new' && (
        <PinPad title={t('flow.pin.newCode')} error={err} busy={busy} onForgot={forgot}
          onSubmit={(p) => { setNext(p); setStep('confirm'); }} onCancel={() => setStep('current')} />
      )}
      {step === 'confirm' && (
        <PinPad title={t('flow.pin.confirm')} hint={t('flow.pin.same')} error={err} busy={busy} onForgot={forgot}
          onSubmit={submit} onCancel={() => setStep('new')} />
      )}
    </Screen>
  );
}
