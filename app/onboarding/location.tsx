import { Platform } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Screen, H1, P, Button, Notice } from '../../src/components/ui';
import { locationStatusKey } from '../../src/lib/locationAccess';
import { useLocationAccess } from '../../src/lib/useLocationAccess';
import { useProfile } from '../../src/lib/queries';

export default function LocationPermission() {
  const { t } = useTranslation();
  const profile = useProfile();
  const { access, upgradeBlocked, note, busy, allowWhileUsing, allowAlways, openSettings } = useLocationAccess();
  const adult = profile?.ageStatus === 'adult';
  const granted = access === 'when_in_use' || access === 'always';
  const needsSettings = access === 'blocked' || access === 'restricted' || access === 'services_off' || upgradeBlocked;
  const goNext = () => router.push('/onboarding/notifications');
  return (
    <Screen>
      <H1>{t('flow.onboard.locTitle')}</H1>
      <P>{t('flow.onboard.locBody')}</P>
      <P muted>{t('flow.onboard.locBullets')}</P>
      <Notice kind="info">{t('flow.onboard.locInfo')}</Notice>
      {!adult && <Notice kind="warn">{t('flow.onboard.locAge')}</Notice>}
      {adult && access !== 'unknown' && (
        <Notice kind={granted ? 'ok' : 'warn'}>{t(locationStatusKey(access))}</Notice>
      )}
      {note === 'settings_fail' && <Notice kind="warn">{t('flow.location.settingsFail')}</Notice>}
      {note === 'background_missing' && <Notice kind="info">{t('flow.location.statusBackgroundMissing')}</Notice>}
      {adult && !granted && !needsSettings && (
        <Button title={t('flow.location.allowWhileUsing')} disabled={busy} loading={busy} onPress={() => { void allowWhileUsing(); }} />
      )}
      {adult && Platform.OS !== 'web' && granted && access !== 'always' && !upgradeBlocked && (
        <Button title={t('flow.location.allowAlways')} variant="secondary" disabled={busy} loading={busy} onPress={() => { void allowAlways(); }} />
      )}
      {adult && needsSettings && Platform.OS !== 'web' && (
        <Button title={t('flow.location.openSettings')} variant="secondary" onPress={() => { void openSettings(); }} />
      )}
      {adult && granted && <Button title={t('flow.location.next')} onPress={goNext} />}
      <Button title={t('flow.onboard.later')} variant="secondary" onPress={goNext} />
    </Screen>
  );
}
