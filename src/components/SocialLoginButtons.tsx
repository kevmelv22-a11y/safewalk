import { View } from 'react-native';
import { AppleButton, useAppleSignInAvailable } from './AppleButton';
import { GoogleButton } from './GoogleButton';
import { P } from './ui';
import { socialDividerVisible } from '../lib/socialLogin';

/**
 * Apple (alleen iOS) en Google (alleen als de server Google meldt). Apple staat bovenaan en is minstens
 * zo prominent als Google (App Store-richtlijn 4.8). Toont "of met e-mail" alleen als er een knop staat.
 */
export function SocialLoginButtons({ google, mode = 'continue' }: { google?: boolean; mode?: 'signIn' | 'signUp' | 'continue' }) {
  const apple = useAppleSignInAvailable();
  if (!socialDividerVisible({ apple, google: !!google })) return null;
  return (
    <View style={{ gap: 10 }}>
      <AppleButton mode={mode} />
      <GoogleButton />
      <P muted style={{ fontSize: 13, textAlign: 'center' }}>Nog geen account? Dan maak je er zo een aan en ga je akkoord met de gebruiksvoorwaarden en het privacybeleid.</P>
      <P muted style={{ textAlign: 'center' }}>of met e-mail</P>
    </View>
  );
}
