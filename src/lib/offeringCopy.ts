/** Teksten voor de Premium-pagina bij laden van het aanbod. Nooit ruwe winkelfouten of verzonnen prijzen. */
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
  if (reason === 'web') return 'Aankopen werken niet in de webversie. Er is geen prijs beschikbaar.';
  if (reason === 'test_opt_in_without_key') return 'Testabonnement is aangezet, maar er is geen testsleutel. Er wordt niets geladen en er is geen betaling.';
  if (reason === 'test_key_rejected') return 'Een testsleutel is hier geweigerd. Productie gebruikt alleen de winkelsleutel. Er is geen abonnement geladen.';
  return 'Aankopen zijn in deze build niet geconfigureerd (geen winkelsleutel). Er is geen prijs beschikbaar.';
}

export function offeringCopy(result: OfferingCopyInput): { k: 'info' | 'warn' | 'danger'; t: string } | null {
  if (!result || result.state === 'ready') return null;
  if (result.state === 'loading') return { k: 'info', t: 'Abonnementen laden…' };
  if (result.state === 'signed_out') return { k: 'info', t: 'Log in om abonnementen te laden. Er is nog geen prijs.' };
  if (result.state === 'disabled') {
    return { k: result.reason === 'test_key_rejected' ? 'danger' : 'warn', t: blockReasonCopy(result.reason) };
  }
  // Geen aanbod of geen pakket: voor de gebruiker hetzelfde als 'nog niet beschikbaar'.
  if (result.state === 'empty') return { k: 'info', t: STORE_UNAVAILABLE_COPY };
  if (result.reason === 'timeout') return { k: 'warn', t: 'Abonnementen laden stopte na 12 seconden. Probeer opnieuw.' };
  if (result.reason === 'not_configured') return { k: 'warn', t: 'De winkelmodule was nog niet gestart. Probeer opnieuw.' };
  if (result.reason === 'unavailable') return { k: 'info', t: STORE_UNAVAILABLE_COPY };
  // Nooit de ruwe (Engelse) winkelfout tonen.
  return { k: 'warn', t: 'Abonnementen konden nu niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.' };
}

