import { i18n } from '../i18n';
import { Linking, Platform } from 'react-native';

export const BATTERY_HINT_ANDROID_NL =
  i18n.t('ui.batteryAndroid');

export const BATTERY_HINT_IOS_NL =
  i18n.t('ui.batteryIos');

export const BATTERY_HINT_NL = Platform.OS === 'ios' ? BATTERY_HINT_IOS_NL : BATTERY_HINT_ANDROID_NL;

export type BatterySettingsDeps = {
  platform?: string;
  sendIntent?: (action: string) => Promise<unknown>;
  openSettings?: () => Promise<unknown>;
};

/** Opent de accu-instellingen (Android: lijst accu-optimalisatie). De gebruiker moet zelf SafeWalk uitzonderen. */
export async function openBatteryOptimizationSettings(deps?: BatterySettingsDeps): Promise<boolean> {
  const platform = deps?.platform ?? Platform.OS;
  const openSettings = deps?.openSettings ?? (() => Linking.openSettings());
  const sendIntent = deps?.sendIntent ?? ((action: string) => Linking.sendIntent(action));
  try {
    if (platform === 'android') {
      try {
        await sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS');
        return true;
      } catch {
        await openSettings();
        return true;
      }
    }
    await openSettings();
    return true;
  } catch {
    return false;
  }
}
