import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { i18n } from '../../../src/i18n';
import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../../../convex/_generated/api';
import { Screen, H1, P, Notice, Button, Card } from '../../../src/components/ui';
import { PinPad } from '../../../src/components/PinPad';
import { errorNl } from '../../../src/lib/convex';
import { confirmAction } from '../../../src/lib/confirm';

/**
 * Dwangcode: tweede code. In de app ziet het eruit alsof het alarm of de reis stopt.
 * Contacten en kijkers krijgen stil een SOS. De UI zegt dat nooit hardop op dit scherm
 * ná gebruik; hier alleen uitleg bij het instellen.
 */
export default function DuressCode() {
  useTranslation();
  const status = useQuery(api.security.pinStatus);
  const setDuress = useMutation(api.security.setDuress);
  const clearDuress = useMutation(api.security.clearDuress);
  const [step, setStep] = useState<'current' | 'new' | 'confirm'>('current');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<'set' | 'cleared' | null>(null);
  const [busy, setBusy] = useState(false);

  if (status && !status.pinSet) {
    return <Screen><H1>{i18n.t('ui.duressNeedTitle')}</H1><P muted>{i18n.t('ui.duressNeedBody')}</P></Screen>;
  }

  const submit = async (confirm: string) => {
    setBusy(true); setErr(null);
    try {
      await setDuress({ currentPin: current, duressPin: next, confirmPin: confirm });
      setOk('set');
    } catch (e) {
      setErr(errorNl(e));
      setStep('current'); setCurrent(''); setNext('');
    } finally { setBusy(false); }
  };

  const onClear = () => confirmAction(
    i18n.t('ui.duressRemove'),
    i18n.t('ui.duressRemoveBody'),
    i18n.t('ui.remove'),
    async () => {
      setBusy(true); setErr(null);
      try {
        // We vragen de huidige code opnieuw via de pad als die nog niet is ingevuld.
        if (!current) { setStep('current'); setErr(i18n.t('ui.duressNeedPin')); setBusy(false); return; }
        await clearDuress({ currentPin: current });
        setOk('cleared');
      } catch (e) { setErr(errorNl(e)); }
      finally { setBusy(false); }
    },
  );

  if (ok === 'set') return <Screen><H1>{i18n.t('ui.duressOnTitle')}</H1><Notice kind="ok">{i18n.t('ui.duressOnBody')}</Notice></Screen>;
  if (ok === 'cleared') return <Screen><H1>{i18n.t('ui.duressOffTitle')}</H1><Notice kind="ok">{i18n.t('ui.duressOffBody')}</Notice></Screen>;

  return (
    <Screen>
      <H1>{i18n.t('ui.duressTitle')}</H1>
      <Notice kind="warn">
        Een dwangcode is een tweede code, anders dan je veiligheidscode. Als je die invoert waar je anders het alarm stopt of “veilig aangekomen” bevestigt, lijkt de app gestopt. Tegelijk gaat er stil een SOS naar je vertrouwde contacten en naar kijkers van een meekijklink, met je laatst bekende locatie als die bekend is.
      </Notice>
      <P muted>
        Het alarmgeluid stopt, en bij “veilig aangekomen” verdwijnt de reis van jouw dashboard (inclusief de melding “SafeWalk deelt je locatie”). Live updates kunnen daardoor stoppen, zodat je telefoon er gewoon uitziet. Kijkers houden de SOS en de laatst bekende locatie. SafeWalk is geen hulpdienst en garandeert niet dat meldingen aankomen.
      </P>
      {status?.duressSet && <Notice kind="info">{i18n.t('ui.duressExists')}</Notice>}
      {step === 'current' && (
        <PinPad title={i18n.t('ui.duressCurrent')} error={err} busy={busy} onForgot={() => router.push('/settings/pin-herstel')}
          onSubmit={(p) => { setCurrent(p); setErr(null); setStep('new'); }} />
      )}
      {step === 'new' && (
        <PinPad title={i18n.t('ui.duressPick')} hint={i18n.t('ui.duressPickHint')} error={err} busy={busy} onForgot={() => router.push('/settings/pin-herstel')}
          onSubmit={(p) => { setNext(p); setStep('confirm'); }} onCancel={() => setStep('current')} />
      )}
      {step === 'confirm' && (
        <PinPad title={i18n.t('ui.duressConfirm')} hint={i18n.t('ui.duressSame')} error={err} busy={busy} onForgot={() => router.push('/settings/pin-herstel')}
          onSubmit={submit} onCancel={() => setStep('new')} />
      )}
      {status?.duressSet && current.length > 0 && (
        <Card>
          <Button title={i18n.t('ui.duressRemove')} variant="danger" loading={busy} onPress={onClear} />
        </Card>
      )}
    </Screen>
  );
}
