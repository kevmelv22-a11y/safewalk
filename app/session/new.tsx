import { Redirect } from 'expo-router';

/** Deep link and older in-app links. The form itself lives on the Nieuwe reis tab. */
export default function LegacyNewSession() {
  return <Redirect href="/nieuwe-reis" />;
}
