import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { useAuthActions } from '@convex-dev/auth/react';
import { router } from 'expo-router';
import { useTheme } from '../lib/theme';
import { appleErrorMessage, appleSignInParams } from '../lib/appleSignIn';
import { Notice } from './ui';

/** True op iOS-toestellen waar Inloggen met Apple beschikbaar is (iOS 13+). Elders false. */
export function useAppleSignInAvailable(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let alive = true;
    AppleAuthentication.isAvailableAsync().then((v) => { if (alive) setOk(v); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return ok;
}

/** Officiële Apple-knop (HIG). Native flow: identity token + nonce gaan naar de server ter controle. */
export function AppleButton({ mode = 'signIn', after }: { mode?: 'signIn' | 'signUp' | 'continue'; after?: () => void }) {
  const { signIn } = useAuthActions();
  const available = useAppleSignInAvailable();
  const { isDark: dark } = useTheme();
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  if (!available) return null;

  const press = async () => {
    if (busy) return;
    setMsg(null); setBusy(true);
    try {
      const rawNonce = `${Crypto.randomUUID()}${Crypto.randomUUID()}`;
      const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      const cred = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
        nonce: hashedNonce,
      });
      await signIn('apple', appleSignInParams(cred, rawNonce));
      if (after) after();
      else router.replace('/');
    } catch (e) {
      setMsg(appleErrorMessage(e));
    } finally { setBusy(false); }
  };

  const type = mode === 'signIn' ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
    : mode === 'signUp' ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP
    : AppleAuthentication.AppleAuthenticationButtonType.CONTINUE;
  return (
    <View style={{ gap: 8, opacity: busy ? 0.75 : 1 }} pointerEvents={busy ? 'none' : 'auto'}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={type}
        buttonStyle={dark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={14}
        style={{ width: '100%', height: 54 }}
        onPress={press}
      />
      {msg && <Notice kind="info">{msg}</Notice>}
    </View>
  );
}
