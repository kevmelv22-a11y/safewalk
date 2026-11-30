import React from 'react';
import { InputAccessoryView, Keyboard, Platform, Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/theme';

/** Gedeelde nativeID: alle TextInputs koppelen hieraan, één balk boven het iOS-toetsenbord. */
export const KEYBOARD_DONE_NATIVE_ID = 'safewalk.keyboardDone';

/** Geen i18n op deze branch; UI is Nederlands. */
export const KEYBOARD_DONE_LABEL = 'Gereed';

/** Koppel een TextInput aan de Gereed-balk. Alleen op iOS (InputAccessoryView bestaat niet op Android). */
export function keyboardDoneAccessoryProps(os: typeof Platform.OS = Platform.OS): { inputAccessoryViewID?: string } {
  return os === 'ios' ? { inputAccessoryViewID: KEYBOARD_DONE_NATIVE_ID } : {};
}

/** Eenmaal in de root-layout renderen, niet per veld. */
export function KeyboardDoneBar() {
  const t = useTheme();
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={KEYBOARD_DONE_NATIVE_ID}>
      <View
        style={{
          backgroundColor: t.card,
          borderTopWidth: 1,
          borderTopColor: t.border,
          paddingHorizontal: 16,
          paddingVertical: 10,
          alignItems: 'flex-end',
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={KEYBOARD_DONE_LABEL}
          onPress={() => Keyboard.dismiss()}
          hitSlop={8}
        >
          <Text style={{ color: t.purple, fontSize: 17, fontWeight: '700' }}>{KEYBOARD_DONE_LABEL}</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}
