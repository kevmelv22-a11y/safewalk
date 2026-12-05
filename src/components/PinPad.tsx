import { useTranslation } from 'react-i18next';
import { i18n } from '../i18n';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { keyboardDoneAccessoryProps } from './KeyboardDoneBar';
import { SAFETY_CODE_MAX, safetyCodeIssue } from '../../convex/safetyCode';
import { useTheme } from '../lib/theme';
import { Notice } from './ui';

type Props = {
  title: string;
  hint?: string;
  error?: string | null;
  busy?: boolean;
  onSubmit: (pin: string) => void;
  onCancel?: () => void;
  onForgot?: () => void;
};

function issueNl(issue: ReturnType<typeof safetyCodeIssue>): string | null {
  if (issue === null || issue === 'empty') return null;
  if (issue === 'short') return i18n.t('ui.pinShort') + ' ' + i18n.t('ui.pinHint');
  if (issue === 'long') return i18n.t('ui.pinLong') + ' ' + i18n.t('ui.pinHint');
  return i18n.t('ui.pinHint');
}

/**
 * Veiligheidscode: cijfers én letters, exact zoals getypt (geen trim, geen lowercase).
 * De code gaat alleen naar onSubmit als hij geldig is; hij wordt nergens gelogd.
 */
export function PinPad({ title, hint, error, busy, onSubmit, onCancel, onForgot }: Props) {
  useTranslation();
  const t = useTheme();
  const [value, setValue] = useState('');
  const [shown, setShown] = useState(false);
  const [localErr, setLocalErr] = useState<string | null>(null);

  const onChange = (next: string) => {
    if (busy) return;
    if (next.length > SAFETY_CODE_MAX) {
      setLocalErr(i18n.t('ui.pinLong') + ' ' + i18n.t('ui.pinHint'));
      return;
    }
    setLocalErr(null);
    setValue(next);
  };

  const submit = () => {
    if (busy) return;
    const issue = safetyCodeIssue(value);
    if (issue) {
      setLocalErr(issueNl(issue) ?? i18n.t('ui.pinHint'));
      return;
    }
    onSubmit(value);
  };

  const shownError = localErr || error;

  return (
    <View style={{ gap: 14 }}>
      <Text accessibilityRole="header" style={{ color: t.text, fontSize: 24, fontWeight: '800' }}>{title}</Text>
      <Text style={{ color: t.muted, fontSize: 15, lineHeight: 21 }}>{hint ?? i18n.t('ui.pinHint')}</Text>
      {onForgot ? (
        <Pressable accessibilityRole="button" accessibilityLabel={i18n.t('flow.pinReset.link')} onPress={onForgot} testID="code-vergeten" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: t.purple, fontSize: 17, fontWeight: '800' }}>{i18n.t('flow.pinReset.link')}</Text>
        </Pressable>
      ) : null}
      <TextInput
        accessibilityLabel={i18n.t('ui.pinTitle')}
        value={value}
        onChangeText={onChange}
        editable={!busy}
        secureTextEntry={!shown}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        textContentType="none"
        importantForAutofill="no"
        keyboardType="default"
        returnKeyType="done"
        {...keyboardDoneAccessoryProps()}
        maxLength={SAFETY_CODE_MAX + 1}
        placeholder={i18n.t('ui.digitsLetters')}
        placeholderTextColor={t.placeholder}
        onSubmitEditing={submit}
        style={{
          color: t.text,
          backgroundColor: t.field,
          borderColor: t.border,
          borderWidth: 1.5,
          borderRadius: 14,
          paddingHorizontal: 16,
          paddingVertical: 14,
          fontSize: 22,
          fontWeight: '700',
          letterSpacing: shown ? 1 : 4,
        }}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: t.muted, fontSize: 13 }}>{value.length}/{SAFETY_CODE_MAX}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={shown ? i18n.t('ui.hideCode') : i18n.t('ui.showCode')} onPress={() => setShown((s) => !s)}>
          <Text style={{ color: t.purple, fontSize: 15, fontWeight: '700' }}>{shown ? i18n.t('ui.hideCode') : i18n.t('ui.showCode')}</Text>
        </Pressable>
      </View>
      {shownError ? <Notice kind="danger">{shownError}</Notice> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={i18n.t('ui.confirm')}
        disabled={busy}
        onPress={submit}
        style={({ pressed }) => ({
          minHeight: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
          backgroundColor: t.purple, opacity: pressed || busy ? 0.75 : 1,
        })}>
        <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>{i18n.t('ui.confirm')}</Text>
      </Pressable>
      {onCancel ? (
        <Pressable accessibilityRole="button" accessibilityLabel={i18n.t('common.cancel')} onPress={onCancel}>
          <Text style={{ color: t.muted, textAlign: 'center', fontSize: 16, padding: 8 }}>{i18n.t('common.cancel')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
