/**
 * Lokale schermfoto-prijzen. Alleen gebruikt als EXPO_PUBLIC_SCREENSHOTS=1
 * en de echte winkel op dit platform geen aanbod kan laden.
 */
import type { ProductLike } from './paywall';

const PREVIEW_LOCALE = 'nl-NL';

function euro(amount: number): string {
  return new Intl.NumberFormat(PREVIEW_LOCALE, { style: 'currency', currency: 'EUR' }).format(amount);
}

export const PREVIEW_MONTHLY: ProductLike = {
  price: 2.99,
  priceString: euro(2.99),
  currencyCode: 'EUR',
};

export const PREVIEW_ANNUAL: ProductLike = {
  price: 24.99,
  priceString: euro(24.99),
  currencyCode: 'EUR',
  pricePerMonthString: euro(24.99 / 12),
};
