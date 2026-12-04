import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useConvexAuth, useMutation } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '../convex/_generated/api';
import { useProfile } from '../src/lib/queries';
import { isConfigured } from '../src/lib/convex';
import { Screen, H1, P } from '../src/components/ui';
import { takePendingBirthYear } from '../src/lib/pendingBirth';

export default function Index() {
  const { t } = useTranslation();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const profile = useProfile();
  const declareBirth = useMutation(api.ageGate.declareBirth);
  const [birthGate, setBirthGate] = useState<'wait' | 'done'>('wait');
  const unknown = isAuthenticated && profile?.ageStatus === 'unknown';
  const profileMissing = isAuthenticated && profile === undefined;
  useEffect(() => {
    if (isLoading || profileMissing || !unknown) return;
    let cancel = false;
    void (async () => {
      const year = await takePendingBirthYear();
      if (year != null) {
        try { await declareBirth({ year }); } catch { /* age screen handles a failed save */ }
      }
      if (!cancel) setBirthGate('done');
    })();
    return () => { cancel = true; };
  }, [isLoading, profileMissing, unknown, declareBirth]);
  if (!isConfigured) return <Screen><H1>{t('welcome.missingConfigTitle')}</H1><P>{t('welcome.missingConfigBody')}</P></Screen>;
  if (isLoading || profileMissing || (unknown && birthGate !== 'done')) {
    return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator /></View>;
  }
  if (!isAuthenticated) return <Redirect href="/welcome" />;
  if (profile?.ageStatus === 'minor') return <Redirect href="/kind" />;
  if (profile?.ageStatus !== 'adult') return <Redirect href="/age" />;
  return <Redirect href={profile?.onboardingDone ? '/dashboard' : '/onboarding/location'} />;
}
