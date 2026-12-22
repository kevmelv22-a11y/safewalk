/** Pure poort voor de tabbladen: login, leeftijd en onboarding. Deep links mogen die niet overslaan. */
export type TabGateInput = {
  authLoading: boolean;
  isAuthenticated: boolean;
  profileLoading: boolean;
  ageStatus: 'adult' | 'minor' | 'under13' | 'unknown' | undefined;
  onboardingDone: boolean | undefined;
};

export type TabGate = 'wait' | 'welcome' | 'kind' | 'age' | 'onboarding' | 'ok';

export function tabGate(input: TabGateInput): TabGate {
  if (input.authLoading || (input.isAuthenticated && input.profileLoading)) return 'wait';
  if (!input.isAuthenticated) return 'welcome';
  if (input.ageStatus === 'minor') return 'kind';
  if (input.ageStatus !== 'adult') return 'age';
  if (!input.onboardingDone) return 'onboarding';
  return 'ok';
}

export function tabGateHref(gate: TabGate): '/welcome' | '/kind' | '/age' | '/onboarding/location' | null {
  if (gate === 'welcome') return '/welcome';
  if (gate === 'kind') return '/kind';
  if (gate === 'age') return '/age';
  if (gate === 'onboarding') return '/onboarding/location';
  return null;
}
