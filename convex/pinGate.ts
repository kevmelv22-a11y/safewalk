import type { MutationCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { audit, displayName, fail, rateLimit } from './lib';
import { queuePush, mapsLink } from './notify';
import { derivePinHash, timingSafeEqualHex } from './pinCrypto';
import { isValidSafetyCode } from './safetyCode';
import { emitSos } from './sos';
import { wrongPinPush } from './pushText';

export type SessionPinResult = 'none' | 'ok' | 'duress';

/**
 * Als er een veiligheidscode is: PIN verplicht bij aankomst of einde reis.
 * Dwangcode lijkt succes, stuurt stil SOS en laat de reis open (cloak).
 * Foute code: stil alarm, daarna PIN_WRONG. Geen PIN ingesteld: geen check.
 */
export async function requireSessionPin(
  ctx: MutationCtx,
  uid: Id<'users'>,
  pin: string | undefined,
  sessionId: Id<'sessions'>,
  loc?: { lat?: number; lng?: number; accuracyM?: number; locationAt?: number; locationConsent?: boolean },
): Promise<SessionPinResult> {
  const profile = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', uid)).first();
  if (!profile?.pinHash || !profile.pinSalt) return 'none';
  if (!pin) fail('PIN_REQUIRED');
  await rateLimit(ctx, `pin-verify:${uid}`, 12, 15 * 60_000);
  if (!isValidSafetyCode(pin!)) fail('PIN_WRONG');
  const hash = await derivePinHash(pin!, profile.pinSalt);
  const match = timingSafeEqualHex(hash, profile.pinHash);
  let duressMatch = false;
  if (profile.duressHash && profile.duressSalt) {
    const duressHash = await derivePinHash(pin!, profile.duressSalt);
    duressMatch = timingSafeEqualHex(duressHash, profile.duressHash);
  }
  const fresh = loc?.locationConsent === true
    && loc.lat !== undefined && loc.lng !== undefined
    && loc.locationAt !== undefined
    && Date.now() - loc.locationAt < 5 * 60_000;
  if (!match && duressMatch) {
    const rand = new Uint8Array(6);
    crypto.getRandomValues(rand);
    const ref = `d:${uid}:${Date.now()}:${[...rand].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
    try {
      await emitSos(ctx, uid, {
        clientRef: ref,
        sessionId,
        lat: fresh ? loc?.lat : undefined,
        lng: fresh ? loc?.lng : undefined,
        accuracyM: fresh ? loc?.accuracyM : undefined,
        locationAt: fresh ? loc?.locationAt : undefined,
      }, { skipRateLimit: true, auditAction: 'security.duress_used' });
    } catch { /* SOS best effort; de UI moet nog steeds "gestopt" lijken */ }
    await ctx.db.patch(profile._id, { duressCloakAt: Date.now() });
    return 'duress';
  }
  if (!match) {
    const alertId = await ctx.db.insert('alerts', {
      userId: uid, kind: 'wrong_pin', sessionId,
      lat: fresh ? loc?.lat : undefined, lng: fresh ? loc?.lng : undefined,
      accuracyM: fresh ? loc?.accuracyM : undefined, locationAt: fresh ? loc?.locationAt : undefined,
      status: 'open',
    });
    const contacts = await ctx.db.query('trustedContacts').withIndex('by_owner', (q) => q.eq('ownerId', uid).eq('status', 'accepted')).collect();
    const name = await displayName(ctx, uid);
    const link = fresh ? mapsLink(loc?.lat, loc?.lng) : null;
    if (contacts.length) {
      await queuePush(ctx, {
        kind: 'wrong_pin', alertId, sessionId, recipients: contacts.map((c) => c.contactId),
        title: `⚠️ Melding van ${name}`,
        body: link
          ? `Er is een melding verstuurd met een fout wachtwoord. Locatie: ${link}`
          : 'Er is een melding verstuurd met een fout wachtwoord.',
        localize: (lang) => wrongPinPush(lang, name, link),
      });
    }
    await audit(ctx, uid, 'security.pin_wrong', alertId, { purpose: 'session_end', hadLocation: !!fresh, recipients: contacts.length });
    fail('PIN_WRONG');
  }
  return 'ok';
}
