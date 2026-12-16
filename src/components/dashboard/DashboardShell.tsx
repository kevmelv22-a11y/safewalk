import React from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../lib/theme';
import { ThemeBackdrop } from '../ThemeBackdrop';
import { dash } from './tokens';
import { ConnectionBanner } from '../ConnectionBanner';
import { useTabBarInset } from '../navigation/tabBarInset';

/** Centered phone-width shell; surfaces follow active app theme skin. */
export function DashboardShell({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const tabBar = useTabBarInset();
  const { width } = useWindowDimensions();
  const pad = width >= 900 ? 28 : 18;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={tabBar ? ['top', 'left', 'right'] : undefined}>
      <ThemeBackdrop />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentContainerStyle={[styles.scroll, { paddingHorizontal: pad, paddingBottom: 36 }]}
          showsVerticalScrollIndicator={false}
        >
          <Pressable accessible={false} onPress={Keyboard.dismiss} style={styles.column}>
            <ConnectionBanner />{children}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { alignItems: 'center', flexGrow: 1 },
  column: { width: '100%', maxWidth: dash.maxWidth, gap: 14 },
});
