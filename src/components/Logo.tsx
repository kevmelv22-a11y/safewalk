import { useTranslation } from 'react-i18next';
import { Image, useWindowDimensions } from 'react-native';

const RATIO = 900 / 1150; // breedte / hoogte van assets/logo-full.png (transparant)
/** Officieel SafeWalk-logo; schaalt mee met kleine en grote schermen. */
export function Logo({ size = 'large' }: { size?: 'large' | 'small' }) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const maxH = height * (size === 'large' ? 0.36 : 0.24);
  const w = Math.min(width * (size === 'large' ? 0.6 : 0.42), maxH * RATIO, size === 'large' ? 300 : 210);
  return <Image source={require('../../assets/logo-full.png')} accessibilityRole="image" accessibilityLabel={t('ui.logo')}
    style={{ width: w, height: w / RATIO, alignSelf: 'center', marginTop: size === 'large' ? 8 : 0 }} resizeMode="contain" />;
}
