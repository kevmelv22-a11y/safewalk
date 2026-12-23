import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../../src/lib/theme';
import { ScreenErrorBoundary } from '../../../src/components/ScreenErrorBoundary';

/** Settings keeps its own stack so staff, PIN and country stay one back-tap away, with the tab bar still visible. */
export default function SettingsLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <ScreenErrorBoundary message={t('fix.settingsLoadFail')}>
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.text,
        headerTitleStyle: { color: theme.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.bg },
        headerBackTitle: t('common.back'),
      }}
    >
      <Stack.Screen name="index" options={{ title: t('screens.settings') }} />
      <Stack.Screen name="staff" options={{ title: t('screens.staff') }} />
      <Stack.Screen name="land" options={{ title: t('screens.country') }} />
      <Stack.Screen name="pin" options={{ title: t('screens.pin') }} />
      <Stack.Screen name="pin-herstel" options={{ title: t('flow.pinReset.screenTitle') }} />
      <Stack.Screen name="auto-sms" options={{ title: t('screens.autoSms') }} />
      <Stack.Screen name="dwangcode" options={{ title: t('screens.duress') }} />
      <Stack.Screen name="kinderen" options={{ title: t('screens.children') }} />
      <Stack.Screen name="reistijd" options={{ title: t('tripTools.favoriteTitle') }} />
    </Stack>
    </ScreenErrorBoundary>
  );
}
