import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useAuthActions } from '@convex-dev/auth/react';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import { Logo } from '../src/components/Logo';
import { SocialLoginButtons } from '../src/components/SocialLoginButtons';
import { AuthPanel } from '../src/components/AuthPanel';
import { AuthCapabilityNotice, mapAuthEmailError } from '../src/components/AuthCapabilityNotice';
import { Screen, H1, P, Button, Field, Notice } from '../src/components/ui';
import { errorCode } from '../src/lib/convex';
import { mapErrorNl } from '../src/lib/safety';
import { validBirthYear } from '../src/lib/birthYear';
import { clearPendingBirthYear, setPendingBirthYear } from '../src/lib/pendingBirth';

export default function SignUp() {
  const { signIn } = useAuthActions();
  const declareBirth = useMutation(api.ageGate.declareBirth);
  const providers = useQuery(api.auth.providers);
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [year, setYear] = useState('');
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const emailBlocked = providers && !providers.emailDelivery && !providers.emailDevLog;
  const birth = validBirthYear(year);
  useEffect(() => {
    if (birth) setPendingBirthYear(birth);
    else clearPendingBirthYear();
  }, [birth]);
  const submit = async () => {
    setErr(null);
    if (!birth) return setErr('Vul je geboortejaar in (4 cijfers). SafeWalk is vanaf 13 jaar.');
    if (pw.length < 10) return setErr('Gebruik een wachtwoord van minstens 10 tekens.');
    setBusy(true);
    try {
      const e = email.trim().toLowerCase();
      const res = await signIn('password', { flow: 'signUp', email: e, password: pw });
      if (res.signingIn) {
        try { await declareBirth({ year: birth }); clearPendingBirthYear(); } catch { /* index probeert het jaar nog een keer */ }
        router.replace('/');
      } else router.push({ pathname: '/verify-email', params: { email: e } });
    } catch (e) {
      const c = errorCode(e);
      setErr(mapAuthEmailError(c) ?? (c.includes('WEAK_PASSWORD') ? 'Wachtwoord te zwak.' : /EMAIL_/.test(c) ? mapErrorNl(c) : 'Account aanmaken mislukt. Bestaat dit e-mailadres al?'));
    }
    finally { setBusy(false); }
  };
  return (
    <Screen>
      <Logo size="small" />
      <AuthPanel>
        <H1>Account aanmaken</H1>
        <AuthCapabilityNotice providers={providers} />
        <SocialLoginButtons google={providers?.google} mode="signUp" />
        <Field label="E-mailadres" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="naam@voorbeeld.nl" />
        <Field label="Wachtwoord (min. 10 tekens)" value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" placeholder="••••••••••" />
        <Field label="Geboortejaar" value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4} placeholder="1998" />
        <P muted>Alleen het jaar, voor de leeftijdsgrens van 13+. Zonder maand telt je verjaardag dit jaar nog niet mee, zodat iemand onder 16 niet te vroeg alles open krijgt. Je naam kun je later in Instellingen zetten.</P>
        {err && <Notice kind="danger">{err}</Notice>}
        <Button title="Account aanmaken" onPress={submit} loading={busy} disabled={!email || !pw || !birth || !!emailBlocked} />
        <P muted style={{ fontSize: 13 }}>Door een account aan te maken ga je akkoord met de gebruiksvoorwaarden en het privacybeleid.</P>
        <Button title="Privacy & voorwaarden" variant="secondary" onPress={() => router.push('/privacy')} />
        <Button title="Ik heb al een account" variant="secondary" onPress={() => router.replace('/login')} />
      </AuthPanel>
    </Screen>
  );
}
