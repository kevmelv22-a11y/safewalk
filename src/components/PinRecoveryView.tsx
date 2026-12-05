import { Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Toggle } from './Choice';
import { AppleButton } from './AppleButton';
import { GoogleButton } from './GoogleButton';
import { PinPad } from './PinPad';
import { SetFirstPinForm } from './SetFirstPinForm';
import { LocalSafetyCodeCard } from './LocalSafetyCodeCard';
import { Button, Field, H1, Notice, P, Screen } from './ui';

export type RecoveryStep = 'blocked' | 'nopin' | 'password' | 'social' | 'device' | 'new' | 'confirm' | 'done';

type BodyProps = {
  step: RecoveryStep;
  blocked: 'incident' | 'trip' | null;
  password: string;
  onPassword: (value: string) => void;
  notify: boolean;
  onNotify: (value: boolean) => void;
  err: string | null;
  busy: boolean;
  duressCleared?: boolean;
  notified?: boolean;
  onCheckPassword: () => void;
  onCheckSocial: () => void;
  onDevice: () => void;
  onNewPin: (pin: string) => void;
  onConfirmPin: (pin: string) => void;
  onCancelPin: () => void;
  onSetPin: () => void;
};

/** Uitleg en stappen voor 'code vergeten'. De code zelf wordt nergens getoond. */
export function PinRecoveryBody(props: BodyProps) {
  const { t } = useTranslation();
  const {
    step, blocked, password, onPassword, notify, onNotify, err, busy,
    duressCleared, notified, onCheckPassword, onCheckSocial, onDevice,
    onNewPin, onConfirmPin, onCancelPin, onSetPin,
  } = props;
  if (step === 'done') {
    return (
      <>
        <H1>{t('flow.pinReset.doneTitle')}</H1>
        <Notice kind="ok">{t('flow.pinReset.doneBody')}</Notice>
        {duressCleared ? <P muted>{t('flow.pinReset.doneDuress')}</P> : null}
        <P muted>{notified ? t('flow.pinReset.doneNotify') : t('flow.pinReset.doneQuiet')}</P>
      </>
    );
  }
  return (
    <>
      <H1>{t('flow.pinReset.title')}</H1>
      <P muted>{t('flow.pinReset.explain')}</P>
      {step !== 'blocked' ? <P muted>{t('flow.pinReset.steps')}</P> : null}
      {step === 'blocked' && (
        <Notice kind="warn">{t(blocked === 'trip' ? 'flow.pinReset.blockedTrip' : 'flow.pinReset.blockedIncident')}</Notice>
      )}
      {step === 'nopin' && (
        <>
          <Notice kind="info">{t('flow.pinReset.noPin')}</Notice>
          <Button title={t('flow.pinReset.setLink')} onPress={onSetPin} />
        </>
      )}
      {step === 'password' && (
        <>
          <P>{t('flow.pinReset.passwordTitle')}</P>
          <P muted>{t('flow.pinReset.passwordBody')}</P>
          <Field label={t('flow.pinReset.passwordField')} value={password} onChangeText={onPassword} secureTextEntry autoComplete="current-password" autoCapitalize="none" />
          <Button title={t('flow.pinReset.passwordButton')} onPress={onCheckPassword} loading={busy} />
          <P muted>{t('flow.pinReset.deviceBody')}</P>
        </>
      )}
      {step === 'social' && (
        <>
          <P>{t('flow.pinReset.socialTitle')}</P>
          <P muted>{t('flow.pinReset.socialBody')}</P>
          <GoogleButton after={onCheckSocial} />
          <AppleButton after={onCheckSocial} />
          <Button title={t('flow.pinReset.socialCheck')} onPress={onCheckSocial} loading={busy} />
        </>
      )}
      {step === 'device' && (
        <>
          <P>{t('flow.pinReset.deviceTitle')}</P>
          <P muted>{t('flow.pinReset.deviceBody')}</P>
          {Platform.OS === 'web' ? <Notice kind="info">{t('flow.pinReset.deviceWeb')}</Notice> : null}
          <Button title={t('flow.pinReset.deviceButton')} onPress={onDevice} loading={busy} />
        </>
      )}
      {(step === 'new' || step === 'confirm') && (
        <>
          <Toggle value={notify} onChange={onNotify} title={t('flow.pinReset.notifyTitle')} hint={t('flow.pinReset.notifyHint')} />
          {step === 'new' ? (
            <PinPad title={t('flow.pinReset.newTitle')} error={err} busy={busy} onSubmit={onNewPin} />
          ) : (
            <PinPad title={t('flow.pinReset.confirmTitle')} hint={t('flow.pinReset.same')} error={err} busy={busy} onSubmit={onConfirmPin} onCancel={onCancelPin} />
          )}
        </>
      )}
      {err && step !== 'new' && step !== 'confirm' ? <Notice kind="danger">{err}</Notice> : null}
    </>
  );
}

/** Statisch scherm voor schermfoto's. Geen mutatie, geen alarm, geen bericht. */
export function PinRecoveryPreview({ variant }: { variant: string }) {
  const noop = () => undefined;
  if (variant === 'local') {
    return (
      <Screen>
        <View testID="pin-recovery">
          <LocalSafetyCodeCard previewOn />
        </View>
      </Screen>
    );
  }
  if (variant === 'first') {
    return (
      <Screen>
        <View testID="pin-recovery">
          <SetFirstPinForm step="new" err={null} busy={false} onNew={noop} onConfirm={noop} onCancel={noop} />
        </View>
      </Screen>
    );
  }
  const step: RecoveryStep = variant === 'code' ? 'new' : variant === 'blocked' ? 'blocked' : variant === 'device' ? 'device' : 'password';
  return (
    <Screen>
      <View testID="pin-recovery">
        <PinRecoveryBody
          step={step}
          blocked={variant === 'blocked' ? 'incident' : null}
          password=""
          onPassword={noop}
          notify
          onNotify={noop}
          err={null}
          busy={false}
          onCheckPassword={noop}
          onCheckSocial={noop}
          onDevice={noop}
          onNewPin={noop}
          onConfirmPin={noop}
          onCancelPin={noop}
          onSetPin={noop}
        />
      </View>
    </Screen>
  );
}
