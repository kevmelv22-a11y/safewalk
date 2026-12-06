import { router } from 'expo-router';
import { countryName } from '../i18n/countries';
import { useTranslation } from 'react-i18next';
import { Button } from './ui';
import { onPressOpenEmergency } from '../lib/dial112';
import { useLocale } from '../i18n/provider';

/** Opens the phone dialer with the regional emergency number. Never calls by itself. */
export function EmergencyButton() {
  const { t } = useTranslation();
  const { dialDigits, region, language } = useLocale();
  const choose = () => router.push('/settings/land');
  if (!dialDigits || !region) return <Button title={t('region.choose')} variant="secondary" onPress={choose} />;
  return (
    <>
      <Button
        title={t('dial.title', { number: dialDigits }) + ' · ' + countryName(region, language)}
        hint={t('dial.hint')}
        variant="danger"
        onPress={() => { void onPressOpenEmergency(dialDigits); }}
      />
      <Button title={t('region.choose')} variant="secondary" onPress={choose} />
    </>
  );
}
