import { mutation, query } from './_generated/server';
import { internal } from './_generated/api';
import { v } from 'convex/values';
import { getAuthSessionId, getAuthUserId } from '@convex-dev/auth/server';
import { Scrypt } from 'lucia';
import { audit, displayName, fail, rateLimit, requireAdult, requireUser, sha256Hex } from './lib';
import { queuePush, mapsLink } from './notify';
import { pinResetPush } from './pushText';
import { isValidSafetyCode } from './safetyCode';
import { emitSos } from './sos';
import { closeSession } from './sessions';

const PBKDF2_ITERS = 210_000;

/** Zelfde regels als de client. Geen trim of case-fold: de hash is van de exacte string. */
function isValidPin(pin: string) {
  return isValidSafetyCode(pin);
}

function timingSafeEqualHex(a: string, b: string) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

async function derivePinHash(pin: string, saltHex: string) {
  const enc = new TextEncoder();
  const salt = new Uint8Array(saltHex.match(/.{1,2}/g)!.map((h) => parseInt(h, 16)));
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: PBKDF2_ITERS, hash: 'SHA-256' }, keyMaterial, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function newSaltHex() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Publiek statusveld: of er een PIN is, nooit de hash. */
export const pinStatus = query({
  args: {},
  handler: async (ctx) => {
    const uid = await getAuthUserId(ctx);
    if (!uid) return null;
    const p = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', uid)).first();
    if (!p) return null;
    return {
      pinSet: Boolean(p.pinHash && p.pinSalt),
      duressSet: Boolean(p.duressHash && p.duressSalt),
      torchStrobeOptIn: !!p.torchStrobeOptIn,
      pinSetAt: p.pinSetAt ?? null,
    };
  },
});

/**
 * Stelt of wijzigt de veiligheidscode. Alleen server-side hashing (PBKDF2-SHA256 + random salt).
 * Cijfers en letters, 4–8, hoofdlettergevoelig. De code wordt niet gelogd en niet opgeslagen.
 */
export const setPin = mutation({
  args: { pin: v.string(), confirmPin: v.string(), currentPin: v.optional(v.string()) },
  handler: async (ctx, a) => {
    const uid = await requireUser(ctx);
    await requireAdult(ctx, uid);
    await rateLimit(ctx, `pin-set:${uid}`, 5, 60 * 60_000);
    if (!isValidPin(a.pin) || a.pin !== a.confirmPin) fail('PIN_INVALID');
    const p = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', uid)).first();
    if (!p || p.restricted) fail('FORBIDDEN');
    const profile = p!;
    if (profile.pinHash && profile.pinSalt) {
      if (!a.currentPin || !isValidPin(a.currentPin)) fail('PIN_REQUIRED');
      const cur = await derivePinHash(a.currentPin!, profile.pinSalt);
      if (!timingSafeEqualHex(cur, profile.pinHash)) fail('PIN_WRONG');
    }
    if (profile.duressHash && profile.duressSalt) {
      const asDuress = await derivePinHash(a.pin, profile.duressSalt);
      if (timingSafeEqualHex(asDuress, profile.duressHash)) fail('PIN_SAME_AS_DURESS');
    }
    const salt = newSaltHex();
    const hash = await derivePinHash(a.pin, salt);
    await ctx.db.patch(profile._id, { pinHash: hash, pinSalt: salt, pinSetAt: Date.now(), pinReauthAt: undefined });
    await audit(ctx, uid, 'security.pin_set');
    return { ok: true as const };
  },
});

export const setTorchOptIn = mutation({
  args: { optIn: v.boolean() },
  handler: async (ctx, { optIn }) => {
    const uid = await requireUser(ctx);
    const p = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', uid)).first();
    if (!p) fail('NOT_FOUND');
    await ctx.db.patch(p!._id, { torchStrobeOptIn: optIn });
    return { ok: true as const };
  },
});


/**
 * Stelt of wijzigt de dwangcode. Vereist de echte veiligheidscode.
 * Mag niet gelijk zijn aan de veiligheidscode. Alleen hash+salt op de server.
 */
export const setDuress = mutation({
  args: { currentPin: v.string(), duressPin: v.string(), confirmPin: v.string() },
  handler: async (ctx, a) => {
    const uid = await requireUser(ctx);
    await requireAdult(ctx, uid);
    await rateLimit(ctx, `duress-set:${uid}`, 5, 60 * 60_000);
    if (!isValidPin(a.duressPin) || a.duressPin !== a.confirmPin) fail('PIN_INVALID');
    if (!isValidPin(a.currentPin)) fail('PIN_REQUIRED');
    if (a.duressPin === a.currentPin) fail('DURESS_SAME_AS_PIN');
    const p = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', uid)).first();
    if (!p || p.restricted) fail('FORBIDDEN');
    const profile = p!;
    if (!profile.pinHash || !profile.pinSalt) fail('PIN_NOT_SET');
    const cur = await derivePinHash(a.currentPin, profile.pinSalt!);
    if (!timingSafeEqualHex(cur, profile.pinHash!)) fail('PIN_WRONG');
    const salt = newSaltHex();
    const hash = await derivePinHash(a.duressPin, salt);
    await ctx.db.patch(profile._id, { duressHash: hash, duressSalt: salt, duressSetAt: Date.now() });
    await audit(ctx, uid, 'security.duress_set');
    return { ok: true as const };
  },
});

export const clearDuress = mutation({
  args: { currentPin: v.string() },
  handler: async (ctx, a) => {
    const uid = await requireUser(ctx);
    await requireAdult(ctx, uid);
    await rateLimit(ctx, `duress-set:${uid}`, 5, 60 * 60_000);
    if (!isValidPin(a.currentPin)) fail('PIN_REQUIRED');
    const p = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', uid)).first();
    if (!p || p.restricted) fail('FORBIDDEN');
    const profile = p!;
    if (!profile.pinHash || !profile.pinSalt) fail('PIN_NOT_SET');
    const cur = await derivePinHash(a.currentPin, profile.pinSalt!);
    if (!timingSafeEqualHex(cur, profile.pinHash!)) fail('PIN_WRONG');
    await ctx.db.patch(profile._id, { duressHash: undefined, duressSalt: undefined, duressSetAt: undefined });
    await audit(ctx, uid, 'security.duress_cleared');
    return { ok: true as const };
  },
});

/**
 * Verifieert de PIN server-side. Bij fout: generieke clientfout + stil alarm naar contacten
 * (alleen als verse, toestemming-gedekte locatie is meegestuurd).
 * Succes wordt NOOIT client-autoritatief bepaald.
 */
export const verifyPin = mutation({
  args: {
    pin: v.string(),
    purpose: v.union(v.literal('unlock_danger'), v.literal('arrived_safe'), v.literal('change_pin')),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    accuracyM: v.optional(v.number()),
    locationAt: v.optional(v.number()),
    locationConsent: v.optional(v.boolean()),
    incidentId: v.optional(v.id('incidents')),
    sessionId: v.optional(v.id('sessions')),
  },
  handler: async (ctx, a) => {
    const uid = await requireUser(ctx);
    await requireAdult(ctx, uid);
    await rateLimit(ctx, `pin-verify:${uid}`, 12, 15 * 60_000);
    if (!isValidPin(a.pin)) return { ok: false as const, reason: 'invalid' as const };
    const p = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', uid)).first();
    if (!p?.pinHash || !p.pinSalt) fail('PIN_NOT_SET');
    const profile = p!;
    const salt = profile.pinSalt!;
    const expected = profile.pinHash!;
    const hash = await derivePinHash(a.pin, salt);
    const match = timingSafeEqualHex(hash, expected);
    let duressMatch = false;
    if (profile.duressHash && profile.duressSalt) {
      const duressHash = await derivePinHash(a.pin, profile.duressSalt);
      duressMatch = timingSafeEqualHex(duressHash, profile.duressHash);
    }
    if (!match && duressMatch) {
      const rand = new Uint8Array(6);
      crypto.getRandomValues(rand);
      const ref = `d:${uid}:${Date.now()}:${[...rand].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
      const fresh = a.locationConsent === true
        && a.lat !== undefined && a.lng !== undefined
        && a.locationAt !== undefined
        && Date.now() - a.locationAt < 5 * 60_000;
      try {
        await emitSos(ctx, uid, {
          clientRef: ref,
          sessionId: a.sessionId,
          lat: fresh ? a.lat : undefined,
          lng: fresh ? a.lng : undefined,
          accuracyM: fresh ? a.accuracyM : undefined,
          locationAt: fresh ? a.locationAt : undefined,
        }, { skipRateLimit: true, auditAction: 'security.duress_used' });
      } catch { /* SOS best effort; de UI moet nog steeds "gestopt" lijken */ }

      if (a.purpose === 'unlock_danger') {
        if (a.incidentId) {
          const raw = await ctx.db.get(a.incidentId);
          if (raw && raw.userId !== uid) fail('FORBIDDEN');
        }
        const open = await ctx.db.query('incidents').withIndex('by_user_status', (q) => q.eq('userId', uid).eq('status', 'active')).collect();
        const clearedIds = open.map((i) => i._id);
        for (const inc of open) {
          await ctx.db.patch(inc._id, { status: 'resolved', resolvedAt: Date.now() });
          if (inc.alertId) {
            const al = await ctx.db.get(inc.alertId);
            if (al && al.status === 'open') await ctx.db.patch(inc.alertId, { status: 'resolved' });
          }
        }
        if (clearedIds.length) {
          await ctx.scheduler.runAfter(0, internal.tracking.revokeForIncidents, { userId: uid, incidentIds: clearedIds });
        }
      }
      if (a.purpose === 'arrived_safe') {
        const openInc = await ctx.db.query('incidents').withIndex('by_user_status', (q) => q.eq('userId', uid).eq('status', 'active')).collect();
        const clearedIds = openInc.map((i) => i._id);
        for (const inc of openInc) await ctx.db.patch(inc._id, { status: 'resolved', resolvedAt: Date.now() });
        if (clearedIds.length) {
          await ctx.scheduler.runAfter(0, internal.tracking.revokeForIncidents, { userId: uid, incidentIds: clearedIds });
        }
        await ctx.db.patch(profile._id, { duressCloakAt: Date.now() });
      }
      return { ok: true as const };
    }
    if (!match) {
      // Stil alarm: push naar contacten, generieke fout voor de gebruiker
      const fresh = a.locationConsent === true
        && a.lat !== undefined && a.lng !== undefined
        && a.locationAt !== undefined
        && Date.now() - a.locationAt < 5 * 60_000;
      const alertId = await ctx.db.insert('alerts', {
        userId: uid, kind: 'wrong_pin', sessionId: a.sessionId,
        lat: fresh ? a.lat : undefined, lng: fresh ? a.lng : undefined,
        accuracyM: fresh ? a.accuracyM : undefined, locationAt: fresh ? a.locationAt : undefined,
        status: 'open',
      });
      const contacts = await ctx.db.query('trustedContacts').withIndex('by_owner', (q) => q.eq('ownerId', uid).eq('status', 'accepted')).collect();
      const name = await displayName(ctx, uid);
      const link = fresh ? mapsLink(a.lat, a.lng) : null;
      if (contacts.length) {
        await queuePush(ctx, {
          kind: 'wrong_pin', alertId, sessionId: a.sessionId, recipients: contacts.map((c) => c.contactId),
          title: `⚠️ Melding van ${name}`,
          // Exacte gevraagde tekst; locatie apart erachter (geen secrets/PIN in push)
          body: link
            ? `Er is een melding verstuurd met een fout wachtwoord. Locatie: ${link}`
            : `Er is een melding verstuurd met een fout wachtwoord.`,
        });
      }
      await audit(ctx, uid, 'security.pin_wrong', alertId, { purpose: a.purpose, hadLocation: !!fresh, recipients: contacts.length });
      return { ok: false as const, reason: 'wrong' as const };
    }
    // Juiste PIN: doel-specifieke acties
    if (a.purpose === 'unlock_danger') {
      // Server-autoriteit: juiste PIN lost ALLE actieve incidenten van deze user op
      // (niet alleen het meegestuurde id — voorkomt bypass door id weg te laten)
      if (a.incidentId) {
        const raw = await ctx.db.get(a.incidentId);
        if (raw && raw.userId !== uid) fail('FORBIDDEN');
      }
      const open = await ctx.db.query('incidents').withIndex('by_user_status', (q) => q.eq('userId', uid).eq('status', 'active')).collect();
      let lastAlert: typeof open[0]['alertId'] | undefined;
      let lastSession: typeof open[0]['sessionId'] | undefined;
      const clearedIds = open.map((i) => i._id);
      for (const inc of open) {
        await ctx.db.patch(inc._id, { status: 'resolved', resolvedAt: Date.now() });
        if (inc.alertId) {
          const al = await ctx.db.get(inc.alertId);
          if (al && al.status === 'open') await ctx.db.patch(inc.alertId, { status: 'resolved' });
        }
        lastAlert = inc.alertId; lastSession = inc.sessionId;
      }
      if (clearedIds.length) {
        await ctx.scheduler.runAfter(0, internal.tracking.revokeForIncidents, { userId: uid, incidentIds: clearedIds });
      }
      if (open.length) {
        const contacts = await ctx.db.query('trustedContacts').withIndex('by_owner', (q) => q.eq('ownerId', uid).eq('status', 'accepted')).collect();
        const name = await displayName(ctx, uid);
        if (contacts.length) {
          await queuePush(ctx, {
            kind: 'arrived_safe', recipients: contacts.map((c) => c.contactId),
            title: `✅ ${name}: alarm gestopt`,
            body: `${name} heeft het alarm met de veiligheidscode gestopt.`,
            alertId: lastAlert, sessionId: a.sessionId ?? lastSession,
          });
        }
        await audit(ctx, uid, 'incident.unlocked', a.incidentId, { cleared: open.length });
      }
    }
    if (a.purpose === 'arrived_safe') {
      const alertId = await ctx.db.insert('alerts', {
        userId: uid, kind: 'arrived_safe', sessionId: a.sessionId, status: 'resolved',
        lat: a.locationConsent && a.lat !== undefined ? a.lat : undefined,
        lng: a.locationConsent && a.lng !== undefined ? a.lng : undefined,
        accuracyM: a.locationConsent ? a.accuracyM : undefined,
        locationAt: a.locationConsent ? a.locationAt : undefined,
      });
      // Beëindig open incidenten
      const open = await ctx.db.query('incidents').withIndex('by_user_status', (q) => q.eq('userId', uid).eq('status', 'active')).collect();
      const clearedIds = open.map((i) => i._id);
      for (const inc of open) await ctx.db.patch(inc._id, { status: 'resolved', resolvedAt: Date.now() });
      if (clearedIds.length) {
        await ctx.scheduler.runAfter(0, internal.tracking.revokeForIncidents, { userId: uid, incidentIds: clearedIds });
      }
      if (a.sessionId) {
        const s = await ctx.db.get(a.sessionId);
        if (s && s.userId === uid && s.endedAt === undefined) {
          const checks = await ctx.db.query('checkIns').withIndex('by_session', (q) => q.eq('sessionId', a.sessionId!)).collect();
          const openCheck = checks.filter((c) => c.status === 'pending' || c.status === 'missed').pop();
          if (openCheck) await ctx.db.patch(openCheck._id, { status: 'confirmed', respondedAt: Date.now() });
          await closeSession(ctx, a.sessionId, 'ended', 'arrived');
        }
      }
      const contacts = await ctx.db.query('trustedContacts').withIndex('by_owner', (q) => q.eq('ownerId', uid).eq('status', 'accepted')).collect();
      const name = await displayName(ctx, uid);
      if (contacts.length) {
        await queuePush(ctx, {
          kind: 'arrived_safe', alertId, sessionId: a.sessionId, recipients: contacts.map((c) => c.contactId),
          title: `✅ ${name} is veilig aangekomen`,
          body: `${name} heeft bevestigd veilig te zijn aangekomen (PIN geverifieerd).`,
        });
      }
      await audit(ctx, uid, 'incident.arrived_safe', alertId);
    }
    await audit(ctx, uid, 'security.pin_ok', undefined, { purpose: a.purpose });
    return { ok: true as const };
  },
});

/** Hoe lang een verse accountbevestiging geldig is voor het kiezen van een nieuwe code. */
export const PIN_REAUTH_MS = 5 * 60 * 1000;

/**
 * `at` is vers als het hooguit een paar minuten oud is.
 * Een paar seconden in de toekomst mag (klokverschil), verder niet.
 */
export function reauthFresh(at: number | undefined, now: number, windowMs = PIN_REAUTH_MS): boolean {
  if (typeof at !== 'number' || !Number.isFinite(at)) return false;
  const age = now - at;
  return age >= -5_000 && age <= windowMs;
}

async function passwordMatches(password: string, hash: string): Promise<boolean> {
  try {
    return await new Scrypt().verify(hash, password);
  } catch {
    return false;
  }
}

async function ownProfile(ctx: Parameters<typeof requireUser>[0], uid: Awaited<ReturnType<typeof requireUser>>) {
  const p = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', uid)).first();
  if (!p || p.restricted) fail('FORBIDDEN');
  return p!;
}

type AccountMethod = 'password' | 'google' | 'apple' | 'none';

async function accountMethod(ctx: Parameters<typeof requireUser>[0], uid: Awaited<ReturnType<typeof requireUser>>): Promise<AccountMethod> {
  const accounts = await ctx.db.query('authAccounts').withIndex('userIdAndProvider', (q) => q.eq('userId', uid)).collect();
  if (accounts.some((a) => a.provider === 'password')) return 'password';
  if (accounts.some((a) => a.provider === 'google')) return 'google';
  if (accounts.some((a) => a.provider === 'apple')) return 'apple';
  return 'none';
}

/** Alarm of lopende reis: reset mag dan niet, zodat niemand een alarm kan laten stoppen door de code te wissen. */
async function resetBlock(ctx: Parameters<typeof requireUser>[0], uid: Awaited<ReturnType<typeof requireUser>>): Promise<'incident' | 'trip' | null> {
  const inc = await ctx.db.query('incidents').withIndex('by_user_status', (q) => q.eq('userId', uid).eq('status', 'active')).first();
  if (inc) return 'incident';
  const sessions = await ctx.db.query('sessions').withIndex('by_user', (q) => q.eq('userId', uid)).collect();
  for (const s of sessions) {
    if (s.endedAt === undefined && (s.status === 'active' || s.status === 'alert')) return 'trip';
  }
  return null;
}

/**
 * Wat de app mag tonen vóór een reset. Geen hash, geen tijdstip, geen account-id.
 * Los van internal admin.resetUserSafety: die wist de code via de CLI. Dit is de weg in de app.
 */
export const pinResetGate = query({
  args: {},
  handler: async (ctx) => {
    const uid = await getAuthUserId(ctx);
    if (!uid) return null;
    const p = await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', uid)).first();
    const method = await accountMethod(ctx, uid);
    const blocked = await resetBlock(ctx, uid);
    return {
      pinSet: Boolean(p?.pinHash && p?.pinSalt),
      method,
      reauthFresh: reauthFresh(p?.pinReauthAt, Date.now()),
      blocked,
    };
  },
});

/**
 * E-mailaccount: wachtwoord opnieuw, gecontroleerd tegen dezelfde Scrypt-hash als inloggen.
 * Het wachtwoord wordt niet opgeslagen en niet gelogd. Een fout telt mee voor de limiet (de mutatie commit).
 */
export const confirmPasswordReauth = mutation({
  args: { password: v.string() },
  handler: async (ctx, { password }) => {
    const uid = await requireUser(ctx);
    await requireAdult(ctx, uid);
    const account = await ctx.db.query('authAccounts').withIndex('userIdAndProvider', (q) => q.eq('userId', uid).eq('provider', 'password')).first();
    const secret = account?.secret;
    if (!secret) fail('REAUTH_METHOD');
    const stored = secret as string;
    await rateLimit(ctx, `pin-reauth:${uid}`, 5, 15 * 60_000);
    const ok = password.length >= 10 && password.length <= 200 && await passwordMatches(password, stored);
    if (!ok) {
      await audit(ctx, uid, 'security.pin_reauth_failed', undefined, { method: 'password' });
      return { ok: false as const };
    }
    const profile = await ownProfile(ctx, uid);
    await ctx.db.patch(profile._id, { pinReauthAt: Date.now() });
    await audit(ctx, uid, 'security.pin_reauth', undefined, { method: 'password' });
    return { ok: true as const };
  },
});

/**
 * Google- of Apple-account: alleen een aanmelding van de laatste paar minuten.
 * Een e-mailaccount met wachtwoord moet het wachtwoord gebruiken, ook als Google eraan hangt.
 */
export const confirmSocialReauth = mutation({
  args: {},
  handler: async (ctx) => {
    const uid = await requireUser(ctx);
    await requireAdult(ctx, uid);
    const method = await accountMethod(ctx, uid);
    if (method === 'password') fail('REAUTH_PASSWORD');
    if (method !== 'google' && method !== 'apple') fail('REAUTH_METHOD');
    const sessionId = await getAuthSessionId(ctx);
    if (!sessionId) fail('REAUTH_REQUIRED');
    let createdAt: number | undefined;
    let sessionUser: typeof uid | null = null;
    try {
      const session = await ctx.db.get(sessionId!);
      if (session) {
        createdAt = session._creationTime;
        sessionUser = session.userId;
      }
    } catch {
      createdAt = undefined;
    }
    if (createdAt === undefined || sessionUser !== uid) fail('REAUTH_REQUIRED');
    if (!reauthFresh(createdAt!, Date.now())) fail('REAUTH_STALE');
    await rateLimit(ctx, `pin-reauth:${uid}`, 5, 15 * 60_000);
    const profile = await ownProfile(ctx, uid);
    await ctx.db.patch(profile._id, { pinReauthAt: Date.now() });
    await audit(ctx, uid, 'security.pin_reauth', undefined, { method });
    return { ok: true as const };
  },
});

/**
 * Nieuwe veiligheidscode nadat het account net opnieuw is bevestigd.
 * Geweigerd tijdens een alarm of een lopende reis. Dwangcode wordt gewist.
 * De code zelf wordt alleen gehasht. Optioneel een in-app melding, nooit sms.
 */
export const resetForgottenPin = mutation({
  args: { pin: v.string(), confirmPin: v.string(), notifyContacts: v.optional(v.boolean()) },
  handler: async (ctx, a) => {
    const uid = await requireUser(ctx);
    await requireAdult(ctx, uid);
    const block = await resetBlock(ctx, uid);
    if (block) fail('PIN_RESET_BLOCKED');
    if (!isValidPin(a.pin) || a.pin !== a.confirmPin) fail('PIN_INVALID');
    const profile = await ownProfile(ctx, uid);
    if (!profile.pinHash || !profile.pinSalt) fail('PIN_NOT_SET');
    if (profile.pinReauthAt === undefined) fail('REAUTH_REQUIRED');
    if (!reauthFresh(profile.pinReauthAt, Date.now())) fail('REAUTH_STALE');
    await rateLimit(ctx, `pin-reset:${uid}`, 3, 60 * 60_000);
    const hadDuress = Boolean(profile.duressHash && profile.duressSalt);
    const salt = newSaltHex();
    const hash = await derivePinHash(a.pin, salt);
    const notify = a.notifyContacts !== false;
    await ctx.db.patch(profile._id, {
      pinHash: hash,
      pinSalt: salt,
      pinSetAt: Date.now(),
      pinReauthAt: undefined,
      duressHash: undefined,
      duressSalt: undefined,
      duressSetAt: undefined,
      duressCloakAt: undefined,
    });
    let notified = false;
    if (notify) {
      const contacts = await ctx.db.query('trustedContacts').withIndex('by_owner', (q) => q.eq('ownerId', uid).eq('status', 'accepted')).collect();
      if (contacts.length) {
        const name = await displayName(ctx, uid);
        const text = pinResetPush('nl', name);
        await queuePush(ctx, {
          kind: 'pin_reset',
          recipients: contacts.map((c) => c.contactId),
          title: text.title,
          body: text.body,
          localize: (lang) => pinResetPush(lang, name),
        });
        notified = true;
      }
    }
    await audit(ctx, uid, 'security.pin_reset', undefined, { notifyContacts: notify, duressCleared: hadDuress });
    return { ok: true as const, duressCleared: hadDuress, notified };
  },
});

// Exporteer helpers voor tests (niet via API)
export const _test = { derivePinHash, timingSafeEqualHex, isValidPin, PBKDF2_ITERS, sha256Hex, reauthFresh, PIN_REAUTH_MS };
