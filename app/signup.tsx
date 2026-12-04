import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useAuthActions } from '@convex-dev/auth/react';
import { useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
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
    if (!birth) return setErr(t('flow.auth.yearRequired'));
    if (pw.length < 10) return setErr(t('flow.auth.pwShort'));
    setBusy(true);
    try {
      const e = email.trim().toLowerCase();
      const res = await signIn('password', { flow: 'signUp', email: e, password: pw });
      if (res.signingIn) {
        try { await declareBirth({ year: birth }); clearPendingBirthYear(); } catch { /* index retries the year */ }
        router.replace('/');
      } else router.push({ pathname: '/verify-email', params: { email: e } });
    } catch (e) {
      const c = errorCode(e);
      setErr(mapAuthEmailError(c) ?? (c.includes('WEAK_PASSWORD') ? t('flow.auth.pwWeak') : /EMAIL_/.test(c) ? mapErrorNl(c) : t('flow.auth.signupFail')));
    }
    finally { setBusy(false); }
  };
  return (
    <Screen>
      <Logo size="small" />
      <AuthPanel>
        <H1>{t('flow.auth.signupTitle')}</H1>
        <AuthCapabilityNotice providers={providers} />
        <SocialLoginButtons google={providers?.google} mode="signUp" />
        <Field label={t('flow.auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder={t('flow.auth.emailPh')} />
        <Field label={t('flow.auth.pwMin')} value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" placeholder="••••••••••" />
        <Field label={t('age.year')} value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4} placeholder="1998" />
        <P muted>{t('flow.auth.yearHint')}</P>
        {err && <Notice kind="danger">{err}</Notice>}
        <Button title={t('flow.auth.signupTitle')} onPress={submit} loading={busy} disabled={!email || !pw || !birth || !!emailBlocked} />
        <P muted style={{ fontSize: 13 }}>{t('flow.auth.agree')}</P>
        <Button title={t('flow.auth.privacyBtn')} variant="secondary" onPress={() => router.push('/privacy')} />
        <Button title={t('flow.auth.haveAccount')} variant="secondary" onPress={() => router.replace('/login')} />
      </AuthPanel>
    </Screen>
  );
}
