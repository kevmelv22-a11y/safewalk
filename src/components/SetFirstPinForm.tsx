import { useTranslation } from 'react-i18next';
import { H1, P } from './ui';
import { PinPad } from './PinPad';

/** Eerste veiligheidscode: setPin zonder currentPin, want er is nog geen hash. */
export function SetFirstPinForm({
  step, err, busy, onNew, onConfirm, onCancel,
}: {
  step: 'new' | 'confirm';
  err: string | null;
  busy: boolean;
  onNew: (pin: string) => void;
  onConfirm: (pin: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <H1>{t('flow.pin.setTitle')}</H1>
      <P muted>{t('flow.pin.setBody')}</P>
      {step === 'new' ? (
        <PinPad title={t('flow.pin.newCode')} error={err} busy={busy} onSubmit={onNew} />
      ) : (
        <PinPad title={t('flow.pin.confirm')} hint={t('flow.pin.same')} error={err} busy={busy} onSubmit={onConfirm} onCancel={onCancel} />
      )}
    </>
  );
}
