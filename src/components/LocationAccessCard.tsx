import { Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Card, Notice, P } from './ui';
import { locationStatusKey, type LocationAccess } from '../lib/locationAccess';
import { useLocationAccess, type LocationNote } from '../lib/useLocationAccess';

type Variant = 'settings' | 'dash' | 'trip';

type BodyProps = {
  variant: Variant;
  access: LocationAccess | 'unknown';
  note: LocationNote;
  busy: boolean;
  showAlways: boolean;
  showSettings: boolean;
  onWhileUsing: () => void;
  onAlways: () => void;
  onOpenSettings: () => void;
};

/** Presentational status. Screenshots pass a fixed access so they do not prompt the browser. */
export function LocationAccessBody({ variant, access, note, busy, showAlways, showSettings, onWhileUsing, onAlways, onOpenSettings }: BodyProps) {
  const { t } = useTranslation();
  const granted = access === 'when_in_use' || access === 'always';
  const needsSettings = access === 'blocked' || access === 'restricted' || access === 'services_off';
  const status = access === 'unknown' ? t('flow.location.statusChecking') : t(locationStatusKey(access));

  if (variant === 'trip' && (access === 'always' || access === 'unknown')) return null;

  return (
    <Card>
      {variant === 'settings' && <P>{t('flow.onboard.locTitle')}</P>}
      {variant === 'settings' && <P muted>{t('flow.onboard.locBody')}</P>}
      <Notice kind={granted ? 'ok' : needsSettings ? 'warn' : 'info'}>{status}</Notice>
      {note === 'settings_fail' && <Notice kind="warn">{t('flow.location.settingsFail')}</Notice>}
      {note === 'background_missing' && <Notice kind="info">{t('flow.location.statusBackgroundMissing')}</Notice>}
      {!granted && !needsSettings && access !== 'unknown' && (
        <Button title={t('flow.location.allowWhileUsing')} onPress={onWhileUsing} loading={busy} disabled={busy} />
      )}
      {showAlways && (variant !== 'dash' || granted) && (
        <Button title={t('flow.location.allowAlways')} variant="secondary" onPress={onAlways} loading={busy} disabled={busy} />
      )}
      {showSettings && (
        <Button title={t('flow.location.openSettings')} variant="secondary" onPress={onOpenSettings} />
      )}
    </Card>
  );
}

/** Visible location status, with one tap to allow While Using, optional Always, or open Settings. */
export function LocationAccessCard({ variant = 'settings' }: { variant?: Variant }) {
  const { access, upgradeBlocked, note, busy, allowWhileUsing, allowAlways, openSettings } = useLocationAccess();
  const needsSettings = access === 'blocked' || access === 'restricted' || access === 'services_off';
  const showAlways = Platform.OS !== 'web' && !upgradeBlocked && access !== 'always' && !needsSettings && access !== 'unknown';
  const showSettings = (needsSettings || upgradeBlocked) && Platform.OS !== 'web';
  return (
    <LocationAccessBody
      variant={variant}
      access={access}
      note={note}
      busy={busy}
      showAlways={showAlways}
      showSettings={showSettings}
      onWhileUsing={() => { void allowWhileUsing(); }}
      onAlways={() => { void allowAlways(); }}
      onOpenSettings={() => { void openSettings(); }}
    />
  );
}
