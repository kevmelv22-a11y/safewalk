import { i18n } from '../i18n';

/** Pure helpers voor native Inloggen met Apple (testbaar zonder native module). */
export type AppleCredentialLike = {
  identityToken: string | null;
  authorizationCode?: string | null;
  fullName?: { givenName?: string | null; familyName?: string | null } | null;
};

/**
 * Parameters voor signIn('apple', …). Apple stuurt de naam alleen bij de allereerste toestemming;
 * die geven we dan mee, anders niets (de server overschrijft een bestaand account nooit).
 */
export function appleSignInParams(cred: AppleCredentialLike, rawNonce: string): Record<string, string> {
  if (!cred.identityToken) throw new Error('APPLE_NO_TOKEN');
  const params: Record<string, string> = { idToken: cred.identityToken, nonce: rawNonce };
  // Eenmalige code: de server wisselt hem in zodat Apple-toegang bij accountverwijdering kan worden ingetrokken.
  if (cred.authorizationCode) params.authorizationCode = cred.authorizationCode;
  const given = cred.fullName?.givenName?.trim(); const family = cred.fullName?.familyName?.trim();
  if (given) params.givenName = given.slice(0, 80);
  if (family) params.familyName = family.slice(0, 80);
  return params;
}

/** Gebruiker tikte op Annuleren in het Apple-venster: geen foutmelding tonen. */
export function isAppleCancel(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 'ERR_REQUEST_CANCELED';
}

export function appleErrorMessage(e: unknown): string | null {
  if (isAppleCancel(e)) return null;
  const lang = i18n.resolvedLanguage || i18n.language;
  if (!lang || lang === 'nl') return 'Inloggen met Apple is mislukt. Probeer het opnieuw of log in met e-mail.';
  return String(i18n.t('flow.auth.appleFail'));
}
