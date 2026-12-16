import { useState } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../convex/_generated/api';
import { Screen, P } from '../../../src/components/ui';
import { PinRecoveryBody, type RecoveryStep } from '../../../src/components/PinRecoveryView';
import { errorCode } from '../../../src/lib/convex';
import { recoverWithDeviceAuth } from '../../../src/lib/localSafetyCode';

function resetMessage(t: (key: string) => string, code: string): string {
  if (code.includes('RATE_LIMITED')) return t('flow.pinReset.rate');
  if (code.includes('REAUTH_PASSWORD')) return t('flow.pinReset.reauthPassword');
  if (code.includes('REAUTH_METHOD')) return t('flow.pinReset.reauthMethod');
  if (code.includes('REAUTH_STALE') || code.includes('REAUTH_REQUIRED')) return t('flow.pinReset.reauthStale');
  if (code.includes('PIN_RESET_BLOCKED')) return t('flow.pinReset.blockedIncident');
  if (code.includes('PIN_NOT_SET')) return t('flow.pinReset.noPin');
  if (code.includes('PIN_INVALID')) return t('ui.ePIN_INVALID');
  return t('errors.fallback');
}

/**
 * Vergeten servercode. De hash wordt nooit getoond.
 * Account opnieuw (wachtwoord of verse Google/Apple-aanmelding) én het toestel, via het besturingssysteem.
 */
export default function PinHerstel() {
  const { t } = useTranslation();
  const gate = useQuery(api.security.pinResetGate);
  const confirmPassword = useMutation(api.security.confirmPasswordReauth);
  const confirmSocial = useMutation(api.security.confirmSocialReauth);
  const resetPin = useMutation(api.security.resetForgottenPin);
  const [password, setPassword] = useState('');
  const [deviceOk, setDeviceOk] = useState(false);
  const [notify, setNotify] = useState(true);
  const [pinStep, setPinStep] = useState<'new' | 'confirm'>('new');
  const [next, setNext] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ duressCleared: boolean; notified: boolean } | null>(null);

  if (gate === undefined) return <Screen><P muted>{t('ui.loading')}</P></Screen>;
  if (gate === null) {
    return (
      <Screen>
        <P>{t('flow.auth.loginTitle')}</P>
        <P muted>{t('flow.pinReset.reauthStale')}</P>
      </Screen>
    );
  }

  const step: RecoveryStep = done
    ? 'done'
    : gate.blocked
      ? 'blocked'
      : !gate.pinSet
        ? 'nopin'
        : !gate.reauthFresh
          ? (gate.method === 'google' || gate.method === 'apple' ? 'social' : 'password')
          : !deviceOk
            ? 'device'
            : pinStep;

  const checkPassword = async () => {
    setBusy(true); setErr(null);
    try {
      const res = await confirmPassword({ password });
      setPassword('');
      if (!res.ok) setErr(t('flow.pinReset.reauthFail'));
    } catch (e) {
      setPassword('');
      setErr(resetMessage(t, errorCode(e)));
    } finally { setBusy(false); }
  };

  const checkSocial = async () => {
    setBusy(true); setErr(null);
    try {
      await confirmSocial({});
    } catch (e) {
      setErr(resetMessage(t, errorCode(e)));
    } finally { setBusy(false); }
  };

  const onDevice = async () => {
    setBusy(true); setErr(null);
    const ok = await recoverWithDeviceAuth({ message: t('flow.pinReset.localPrompt'), cancel: t('common.cancel') });
    setBusy(false);
    if (!ok) {
      setErr(Platform.OS === 'web' ? t('flow.pinReset.deviceWeb') : t('flow.pinReset.deviceFail'));
      return;
    }
    setDeviceOk(true);
  };

  const submit = async (confirm: string) => {
    setBusy(true); setErr(null);
    try {
      const res = await resetPin({ pin: next, confirmPin: confirm, notifyContacts: notify });
      setNext('');
      setDone({ duressCleared: res.duressCleared, notified: res.notified });
    } catch (e) {
      setErr(resetMessage(t, errorCode(e)));
      setPinStep('new');
      setNext('');
    } finally { setBusy(false); }
  };

  return (
    <Screen>
      <PinRecoveryBody
        step={step}
        blocked={gate.blocked}
        password={password}
        onPassword={setPassword}
        notify={notify}
        onNotify={setNotify}
        err={err}
        busy={busy}
        duressCleared={done?.duressCleared}
        notified={done?.notified}
        onCheckPassword={() => { void checkPassword(); }}
        onCheckSocial={() => { void checkSocial(); }}
        onDevice={() => { void onDevice(); }}
        onNewPin={(p) => { setNext(p); setErr(null); setPinStep('confirm'); }}
        onConfirmPin={(p) => { void submit(p); }}
        onCancelPin={() => { setPinStep('new'); setErr(null); }}
        onSetPin={() => router.push('/settings/pin')}
      />
    </Screen>
  );
}
