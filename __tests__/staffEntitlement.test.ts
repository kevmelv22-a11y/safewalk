import { resources } from '../src/i18n';
import { APP_LANGS } from '../src/i18n/languages';
import { premiumFromAccess, staffGiftActive, subscriptionNotices, type BillingAccess } from '../src/lib/subscriptionAccess';

const NOW = 1_700_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

function access(patch: BillingAccess): BillingAccess {
  return { premium: false, storePremium: false, expiresAt: null, grantUntil: null, staffGranted: false, staffGrantLifetime: false, staffGrantUntil: null, ...patch };
}

describe('staff-gift entitlement', () => {
  it('geeft Premium bij een lopende gift en niet na afloop of intrekken', () => {
    const dated = access({ staffGranted: true, staffGrantUntil: NOW + 7 * DAY, premium: true });
    expect(staffGiftActive(dated, NOW)).toBe(true);
    expect(premiumFromAccess(dated, NOW)).toBe(true);
    expect(subscriptionNotices(dated, NOW)).toEqual([{ kind: 'staff', lifetime: false, expiresAt: NOW + 7 * DAY }]);

    const lifetime = access({ staffGranted: true, staffGrantLifetime: true, premium: true });
    expect(subscriptionNotices(lifetime, NOW)).toEqual([{ kind: 'staff', lifetime: true }]);

    const expired = access({ staffGranted: true, staffGrantUntil: NOW - 1 });
    expect(staffGiftActive(expired, NOW)).toBe(false);
    expect(premiumFromAccess(expired, NOW)).toBe(false);
    expect(subscriptionNotices(expired, NOW)).toEqual([]);

    const revoked = access({ staffGranted: false, staffGrantUntil: NOW + DAY });
    expect(premiumFromAccess(revoked, NOW)).toBe(false);
  });

  it('laat een betaald abonnement naast de gift staan', () => {
    const both = access({
      storePremium: true,
      expiresAt: NOW + 30 * DAY,
      staffGranted: true,
      staffGrantUntil: NOW + 7 * DAY,
      premium: true,
    });
    expect(premiumFromAccess(both, NOW)).toBe(true);
    expect(subscriptionNotices(both, NOW).map((n) => n.kind)).toEqual(['store', 'staff']);

    const paidOnly = access({ storePremium: true, expiresAt: NOW + 30 * DAY, premium: true });
    expect(premiumFromAccess(paidOnly, NOW)).toBe(true);
    expect(subscriptionNotices(paidOnly, NOW)).toEqual([{ kind: 'store', expiresAt: NOW + 30 * DAY }]);
  });

  it('valt terug op een uitnodiging of gratis', () => {
    const referral = access({ grantUntil: NOW + DAY });
    expect(premiumFromAccess(referral, NOW)).toBe(true);
    expect(subscriptionNotices(referral, NOW)).toEqual([{ kind: 'referral', expiresAt: NOW + DAY }]);
    expect(premiumFromAccess(access({}), NOW)).toBe(false);
    expect(subscriptionNotices(null)).toEqual([]);
  });
});

describe('staff-gift copy', () => {
  it('heeft in alle talen een ander label dan het Nederlandse bronlabel', () => {
    const nl = resources.nl.translation.ui;
    expect(nl.premStaff).toContain('{{date}}');
    expect(nl.premStaffLifetime.length).toBeGreaterThan(20);
    for (const lang of APP_LANGS) {
      const ui = resources[lang].translation.ui;
      expect(ui.premStaff).toEqual(expect.any(String));
      expect(ui.premStaffLifetime).toEqual(expect.any(String));
      expect(ui.premStaff).not.toBe(ui.premGrant);
      if (lang === 'nl') continue;
      expect(ui.premStaff).not.toBe(nl.premStaff);
      expect(ui.premStaffLifetime).not.toBe(nl.premStaffLifetime);
    }
  });
});
