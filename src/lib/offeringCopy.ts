/** Premium offering messages. Never show a raw store error or an invented price. */
import { i18n } from '../i18n';

type OfferingCopyInput =
  | { state: 'ready' }
  | { state: 'loading' }
  | { state: 'signed_out' }
  | { state: 'disabled'; reason: 'web' | 'no_key' | 'test_opt_in_without_key' | 'test_key_rejected' }
  | { state: 'empty'; reason: 'no_current_offering' | 'no_packages' }
  | { state: 'error'; reason: 'timeout' | 'not_configured' | 'unavailable' | 'failed'; detail?: string }
  | null;

export const STORE_UNAVAILABLE_COPY = 'Abonnementen zijn op dit toestel nog niet beschikbaar. De gratis veiligheidsfuncties werken gewoon. Probeer het later opnieuw.';

export function blockReasonCopy(reason: 'web' | 'no_key' | 'test_opt_in_without_key' | 'test_key_rejected'): string {
  if (reason === 'web') return i18n.t('ui.premWeb');
  if (reason === 'test_opt_in_without_key') return i18n.t('ui.premTestNoKey');
  if (reason === 'test_key_rejected') return i18n.t('ui.premTestRejected');
  return i18n.t('ui.premNoKey');
}

export function offeringCopy(result: OfferingCopyInput): { k: 'info' | 'warn' | 'danger'; t: string } | null {
  if (!result || result.state === 'ready') return null;
  if (result.state === 'loading') return { k: 'info', t: i18n.t('ui.premLoading') };
  if (result.state === 'signed_out') return { k: 'info', t: i18n.t('ui.premSignedOut') };
  if (result.state === 'disabled') {
    return { k: result.reason === 'test_key_rejected' ? 'danger' : 'warn', t: blockReasonCopy(result.reason) };
  }
  if (result.state === 'empty') return { k: 'info', t: i18n.t('ui.storeUnavailable') };
  if (result.reason === 'timeout') return { k: 'warn', t: i18n.t('ui.premTimeout') };
  if (result.reason === 'not_configured') return { k: 'warn', t: i18n.t('ui.premNotReady') };
  if (result.reason === 'unavailable') return { k: 'info', t: i18n.t('ui.storeUnavailable') };
  return { k: 'warn', t: i18n.t('ui.premFailRetry') };
}
