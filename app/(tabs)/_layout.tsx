import { Redirect, Tabs } from 'expo-router';
import { useConvexAuth } from 'convex/react';
import { ActivityIndicator, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconGear, IconHome, IconInfo, IconPeople, IconPin } from '../../src/components/dashboard/icons';
import { AppTabBar } from '../../src/components/navigation/AppTabBar';
import { TabBarInsetProvider } from '../../src/components/navigation/tabBarInset';
import { TAB_ROUTES, type TabIconName } from '../../src/components/navigation/tabRoutes';
import { useTheme } from '../../src/lib/theme';
import { useProfile } from '../../src/lib/queries';
import { tabGate, tabGateHref } from '../../src/lib/tabGate';

function TabIcon({ name, color, size }: { name: TabIconName; color: string; size: number }) {
  if (name === 'home') return <IconHome color={color} size={size} />;
  if (name === 'trip') return <IconPin color={color} size={size} />;
  if (name === 'people') return <IconPeople color={color} size={size} />;
  if (name === 'ice') return <IconInfo color={color} size={size} />;
  return <IconGear color={color} size={size} />;
}

export default function TabLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const profile = useProfile();
  const gate = tabGate({
    authLoading: isLoading,
    isAuthenticated,
    profileLoading: isAuthenticated && profile === undefined,
    ageStatus: profile?.ageStatus,
    onboardingDone: profile?.onboardingDone,
  });
  if (gate === 'wait') return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator /></View>;
  const href = tabGateHref(gate);
  if (href) return <Redirect href={href} />;
  const titleFor = (name: (typeof TAB_ROUTES)[number]['name']) => {
    if (name === 'dashboard') return t('screens.dashboard');
    if (name === 'nieuwe-reis') return t('screens.newTrip');
    if (name === 'contacts') return t('screens.contacts');
    if (name === 'noodinfo') return t('screens.ice');
    return t('screens.settings');
  };
  return (
    <TabBarInsetProvider>
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: theme.bg },
          headerTintColor: theme.text,
          headerTitleStyle: { color: theme.text, fontWeight: '700' },
          headerShadowVisible: false,
          sceneStyle: { backgroundColor: theme.bg },
          tabBarHideOnKeyboard: true,
          tabBarActiveTintColor: theme.accent,
          tabBarInactiveTintColor: theme.muted,
        }}
        tabBar={(props) => <AppTabBar {...props} />}
      >
        {TAB_ROUTES.map((route) => (
          <Tabs.Screen
            key={route.name}
            name={route.name}
            options={{
              title: titleFor(route.name),
              headerShown: route.name !== 'settings',
              tabBarLabel: t(route.labelKey),
              tabBarAccessibilityLabel: t(route.labelKey),
              tabBarButtonTestID: route.testID,
              tabBarIcon: ({ color, size }) => <TabIcon name={route.icon} color={String(color)} size={size} />,
            }}
          />
        ))}
      </Tabs>
    </TabBarInsetProvider>
  );
}
