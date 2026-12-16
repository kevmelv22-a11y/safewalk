import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../i18n/provider';
import { useTheme } from '../../lib/theme';
import { tabRouteByName } from './tabRoutes';

type Options = BottomTabBarProps['descriptors'][string]['options'] & { href?: Href | null };

/**
 * Outline icon above a label, on the active theme colours.
 * Web does not mirror `flexDirection: 'row'` from `dir`, so the row is reversed there.
 * Native Yoga already mirrors `row` after an RTL restart, so it stays `row`.
 */
export function AppTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLocale();
  const rtl = language === 'ar';
  const focusedOptions = descriptors[state.routes[state.index]?.key]?.options as Options | undefined;
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (focusedOptions?.tabBarHideOnKeyboard && keyboard) return null;
  const hidden = StyleSheet.flatten(focusedOptions?.tabBarStyle);
  if (hidden && 'display' in hidden && hidden.display === 'none') return null;

  const routes = state.routes.filter((route) => {
    const options = descriptors[route.key]?.options as Options | undefined;
    return options?.href !== null;
  });

  return (
    <View
      testID="app-tab-bar"
      accessibilityRole="tabbar"
      style={[
        styles.bar,
        {
          backgroundColor: theme.bg,
          borderTopColor: theme.border,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          flexDirection: Platform.OS === 'web' && rtl ? 'row-reverse' : 'row',
        },
      ]}
    >
      {routes.map((route) => {
        const focused = state.routes[state.index]?.key === route.key;
        const options = descriptors[route.key].options as Options;
        const known = tabRouteByName(route.name);
        const label = typeof options.tabBarLabel === 'string'
          ? options.tabBarLabel
          : known ? t(known.labelKey) : (options.title ?? route.name);
        const hint = known && 'hintKey' in known ? t(known.hintKey) : undefined;
        const color = focused ? theme.accent : theme.muted;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (event.defaultPrevented) return;
          if (focused && known) router.navigate(known.href as Href);
          else if (!focused) navigateToTab(route.key);
        };
        const onLongPress = () => {
          emitter.emit({ type: 'tabLongPress', target: route.key });
        };
        return (
          <Pressable
            key={route.key}
            testID={options.tabBarButtonTestID ?? known?.testID}
            accessibilityRole="tab"
            accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
            accessibilityHint={hint}
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            onLongPress={onLongPress}
            style={({ pressed }) => [styles.item, { opacity: pressed ? 0.72 : 1 }]}
          >
            {options.tabBarIcon?.({ focused, color, size: 22 })}
            <Text
              numberOfLines={2}
              allowFontScaling
              maxFontSizeMultiplier={1.35}
              style={[styles.label, { color, fontWeight: focused ? '700' : '500' }]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    elevation: 0,
    shadowOpacity: 0,
  },
  item: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    paddingVertical: 4,
    gap: 3,
  },
  label: {
    fontSize: 11,
    lineHeight: 13,
    textAlign: 'center',
  },
});
