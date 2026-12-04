import { convexAuth, createAccount } from '@convex-dev/auth/server';
import { Password } from '@convex-dev/auth/providers/Password';
import { ConvexCredentials } from '@convex-dev/auth/providers/ConvexCredentials';
import Google from '@auth/core/providers/google';
import { ConvexError } from 'convex/values';
import { query, type MutationCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { ResendOTPReset, ResendOTPVerify } from './authEmail';
import { appleProfile, cleanDisplayName, verifyAppleIdentityToken } from './socialAuth';
import { exchangeAppleCode, siwaConfig } from './appleSiwa';
import { makeFunctionReference } from 'convex/server';

const storeAppleRefreshToken = makeFunctionReference<'mutation', { userId: Id<'users'>; refreshToken: string }>('appleSiwa:storeRefreshToken');

export const googleConfigured = () => Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

/** Alleen terugsturen naar de eigen app (scheme), Expo-dev-URL's of de geconfigureerde SITE_URL. */
export function isAllowedRedirect(redirectTo: string, siteUrl = process.env.SITE_URL ?? '') {
  if (siteUrl && (redirectTo === siteUrl || redirectTo.startsWith(siteUrl.replace(/\/$/, '') + '/'))) return true;
  return /^safewalk:\/\//.test(redirectTo) || /^exp(s)?:\/\/[^\s]+$/.test(redirectTo);
}

/** Profiel + gratis abonnement voor ELKE nieuwe gebruiker (wachtwoord, Google én Apple). Idempotent. */
export async function ensureProfile(ctx: MutationCtx, userId: Id<'users'>, name: unknown) {
  if (!(await ctx.db.query('profiles').withIndex('by_user', (q) => q.eq('userId', userId)).first())) {
    const given = String(name ?? '').trim().slice(0, 80);
    await ctx.db.insert('profiles', { userId, displayName: given || 'SafeWalk-gebruiker', defaultGraceMinutes: 5, sosCountdownSeconds: 5, onboardingDone: false, restricted: false });
  }
  if (!(await ctx.db.query('subscriptions').withIndex('by_user', (q) => q.eq('userId', userId)).first()))
    await ctx.db.insert('subscriptions', { userId, tier: 'free' });
}

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      profile(params) {
        return { email: String(params.email).trim().toLowerCase(), name: String(params.name ?? '').slice(0, 80) };
      },
      // E-mailverificatie (OTP) bij registratie/inloggen en wachtwoordherstel (OTP)
      verify: ResendOTPVerify,
      reset: ResendOTPReset,
      validatePasswordRequirements(pw: string) {
        if (pw.length < 10) throw new ConvexError('WEAK_PASSWORD');
      },
    }),
    // Google alleen actief als AUTH_GOOGLE_ID/AUTH_GOOGLE_SECRET op de deployment staan
    ...(googleConfigured()
      ? [Google({
          // Alleen koppelen aan een bestaand account met hetzelfde e-mailadres als Google het adres als geverifieerd meldt.
          profile: (p) => ({ id: p.sub, name: p.name, email: typeof p.email === 'string' ? p.email.toLowerCase() : p.email, emailVerified: p.email_verified === true }) as never,
        })]
      : []),
    // Inloggen met Apple (native iOS): identity token wordt hier gecontroleerd; geen Apple-geheim nodig.
    ConvexCredentials({
      id: 'apple',
      authorize: async (credentials, ctx) => {
        const identity = await verifyAppleIdentityToken(String(credentials.idToken ?? ''), String(credentials.nonce ?? ''));
        // Naam stuurt Apple alleen bij de eerste toestemming; bij een bestaand account wordt niets overschreven.
        const name = cleanDisplayName(credentials.givenName, credentials.familyName);
        const { user } = await createAccount(ctx, {
          provider: 'apple',
          account: { id: identity.sub },
          profile: appleProfile(identity, name) as never,
          // Koppelen via e-mail alleen bij een door Apple geverifieerd, niet-afgeschermd adres.
          shouldLinkViaEmail: identity.emailVerified && !identity.isPrivateEmail,
        });
        // Refresh token ophalen zodat we het bij accountverwijdering bij Apple kunnen intrekken. Mislukt dit, dan gaat inloggen door.
        const code = credentials.authorizationCode;
        const cfg = siwaConfig();
        if (cfg && typeof code === 'string' && code) {
          try {
            const refreshToken = await exchangeAppleCode(code, identity.sub, cfg);
            if (refreshToken) await ctx.runMutation(storeAppleRefreshToken, { userId: user._id, refreshToken });
          } catch (e) {
            console.warn('Apple code-inwisseling fout:', e instanceof Error ? e.name : 'onbekend');
          }
        }
        return { userId: user._id };
      },
    }),
  ],
  callbacks: {
    async redirect({ redirectTo }) {
      if (!isAllowedRedirect(redirectTo)) throw new Error(`Ongeldige redirectTo: ${redirectTo}`);
      return redirectTo;
    },
    async afterUserCreatedOrUpdated(ctx, { userId, profile }) {
      await ensureProfile(ctx as unknown as MutationCtx, userId, profile.name);
    },
  },
});

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY) || process.env.AUTH_EMAIL_DEV_LOG === 'true';

/** Publieke auth-capaciteit (geen geheimen). */
export const providers = query({
  args: {},
  handler: async () => ({
    google: googleConfigured(),
    // Native Apple-login (alleen iOS-app); vereist geen geheimen op de server.
    apple: true,
    email: emailConfigured(),
    emailDelivery: Boolean(process.env.RESEND_API_KEY),
    emailDevLog: process.env.AUTH_EMAIL_DEV_LOG === 'true',
  }),
});
