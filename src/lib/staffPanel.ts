/**
 * In-app Staffpanel helpers. Access still comes from `staff.whoami` on the server.
 * These functions only decide what the screen may show, and how to label it.
 */
import type { StaffDuration } from '../../convex/staffDuration';

const DAY = 24 * 60 * 60 * 1000;
/** Matches `STAFF_MAX_MS` in convex/staffDuration.ts. */
export const STAFF_PANEL_MAX_MS = 10 * 365 * DAY;

export const STAFF_DURATION_IDS = ['7d', '1m', '3m', '1y', 'lifetime', 'custom'] as const satisfies readonly StaffDuration[];

export type StaffIdentity = { staff: boolean; admin: boolean } | null;
export type StaffGate = 'loading' | 'denied' | 'staff' | 'admin';
export type StaffRoleName = 'user' | 'staff' | 'admin';
export type PlanTone = 'free' | 'paid' | 'gift' | 'referral';

export type StaffPlanUser = {
  storeActive: boolean;
  staffActive: boolean;
  referralUntil: number | null;
};

const DURATION_KEY: Record<string, string> = {
  '7d': 'staff.duration7d',
  '1m': 'staff.duration1m',
  '3m': 'staff.duration3m',
  '1y': 'staff.duration1y',
  lifetime: 'staff.durationLife',
  custom: 'staff.durationCustom',
  replaced: 'staff.durationReplaced',
  revoke: 'staff.durationRevoke',
};

/** Settings shows the entry only after the server says this account is staff or admin. */
export function showStaffEntry(who: StaffIdentity | undefined): boolean {
  return who?.staff === true;
}

export function staffGate(who: StaffIdentity | undefined): StaffGate {
  if (who === undefined) return 'loading';
  if (!who?.staff) return 'denied';
  return who.admin ? 'admin' : 'staff';
}

/** User lists, gifts and the log stay unsubscribed until the gate is staff or admin. */
export function staffDataEnabled(gate: StaffGate): boolean {
  return gate === 'staff' || gate === 'admin';
}

/** Admins can mark or unmark staff. An admin account itself stays on the CLI. */
export function staffRoleAction(isAdmin: boolean, role: StaffRoleName): 'grant' | 'revoke' | null {
  if (!isAdmin || role === 'admin') return null;
  return role === 'staff' ? 'revoke' : 'grant';
}

export function planKey(user: StaffPlanUser): string {
  if (user.storeActive && user.staffActive) return 'staff.planPaidGift';
  if (user.storeActive) return 'staff.planPaid';
  if (user.staffActive) return 'staff.planGift';
  if (user.referralUntil) return 'staff.planReferral';
  return 'staff.planFree';
}

export function roleKey(role: StaffRoleName): string {
  if (role === 'admin') return 'staff.roleAdmin';
  if (role === 'staff') return 'staff.roleStaff';
  return 'staff.roleUser';
}

export function planTone(user: StaffPlanUser): PlanTone {
  if (user.storeActive) return 'paid';
  if (user.staffActive) return 'gift';
  if (user.referralUntil) return 'referral';
  return 'free';
}

export function grantStatusKey(row: { active: boolean; revokedAt: number | null }): string {
  if (row.active) return 'staff.statusActive';
  if (row.revokedAt) return 'staff.statusRevoked';
  return 'staff.statusExpired';
}

export function logActionKey(row: { action: 'grant' | 'extend' | 'revoke'; reason: string | null }): string {
  if (row.action === 'revoke' && row.reason === 'replaced') return 'staff.actionReplaced';
  if (row.action === 'grant') return 'staff.actionGrant';
  if (row.action === 'extend') return 'staff.actionExtend';
  return 'staff.actionRevoke';
}

export function durationLabelKey(id: string): string | null {
  return DURATION_KEY[id] ?? null;
}

export function visibleGrants<T extends { active: boolean }>(rows: T[], onlyActive: boolean): T[] {
  return onlyActive ? rows.filter((row) => row.active) : rows;
}

/** `YYYY-MM-DD` ends at 23:59 local. Optional `HH:mm` overrides that. */
export function parseStaffEndInput(raw: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/.exec(raw.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] === undefined ? 23 : Number(match[4]);
  const minute = match[5] === undefined ? 59 : Number(match[5]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  const ms = date.getTime();
  return Number.isFinite(ms) ? ms : null;
}

/** `earliest` is now for a new gift, or the current end when extending. */
export function acceptedCustomEnd(raw: string, now: number, earliest: number): number | null {
  const ms = parseStaffEndInput(raw);
  if (ms === null) return null;
  if (ms <= earliest || ms > now + STAFF_PANEL_MAX_MS) return null;
  return ms;
}

const ERROR_KEY: Record<string, string> = {
  NOT_AUTHENTICATED: 'staff.errAuth',
  FORBIDDEN: 'staff.errForbidden',
  NOT_FOUND: 'staff.errNotFound',
  ALREADY_LIFETIME: 'staff.errLifetime',
  GRANT_INACTIVE: 'staff.errInactive',
  RATE_LIMITED: 'staff.errRate',
  BAD_REQUEST: 'staff.errDate',
};

export function staffErrorKey(error: unknown, kind: 'gift' | 'role' = 'gift'): string {
  const data = (error as { data?: unknown } | null)?.data;
  const message = error instanceof Error ? error.message : '';
  const raw = `${typeof data === 'string' ? data : ''} ${message}`;
  if (raw.includes('BAD_REQUEST') && kind === 'role') return 'staff.errRole';
  for (const code of Object.keys(ERROR_KEY)) {
    if (raw.includes(code)) return ERROR_KEY[code]!;
  }
  return 'staff.errGeneric';
}

const SENSITIVE_KEY = /location|latitude|longitude|safety|duress|token|secret|trip|session|destination/i;

export function sensitiveKeys(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object') return [];
  const hits: string[] = [];
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (SENSITIVE_KEY.test(key)) hits.push(path);
    hits.push(...sensitiveKeys(child, path));
  }
  return hits;
}

export type StaffPreviewUser = StaffPlanUser & {
  userId: string;
  displayName: string;
  email: string | null;
  role: StaffRoleName;
  createdAt: number;
  restricted: boolean;
  premium: boolean;
  storeExpiresAt: number | null;
  staffLifetime: boolean;
  staffExpiresAt: number | null;
  staffNote: string | null;
};

export type StaffPreviewGrant = {
  id: string;
  userId: string;
  displayName: string;
  email: string | null;
  lifetime: boolean;
  expiresAt: number | null;
  grantedAt: number;
  grantedByName: string;
  note: string | null;
  active: boolean;
  revokedAt: number | null;
};

export type StaffPreviewLog = {
  id: string;
  at: number;
  action: 'grant' | 'extend' | 'revoke';
  actorName: string;
  targetName: string;
  lifetime: boolean;
  expiresAt: number | null;
  duration: string;
  note: string | null;
  reason: 'manual' | 'replaced' | null;
};

/** Sample rows for local screenshots. No real accounts and no sensitive fields. */
export function staffPreviewModel(now: number): {
  users: StaffPreviewUser[];
  grants: StaffPreviewGrant[];
  log: StaffPreviewLog[];
} {
  const users: StaffPreviewUser[] = [
    {
      userId: 'preview-noor', displayName: 'Noor Bakker', email: 'noor@example.com', role: 'user',
      createdAt: now - 40 * DAY, restricted: false, premium: false, storeActive: false, storeExpiresAt: null,
      referralUntil: null, staffActive: false, staffLifetime: false, staffExpiresAt: null, staffNote: null,
    },
    {
      userId: 'preview-sem', displayName: 'Sem de Vries', email: 'sem@example.com', role: 'user',
      createdAt: now - 12 * DAY, restricted: false, premium: true, storeActive: true, storeExpiresAt: now + 18 * DAY,
      referralUntil: null, staffActive: false, staffLifetime: false, staffExpiresAt: null, staffNote: null,
    },
    {
      userId: 'preview-lina', displayName: 'Lina Costa', email: 'lina@example.com', role: 'staff',
      createdAt: now - 120 * DAY, restricted: false, premium: true, storeActive: false, storeExpiresAt: null,
      referralUntil: null, staffActive: true, staffLifetime: false, staffExpiresAt: now + 12 * DAY, staffNote: 'Tester',
    },
  ];
  const grants: StaffPreviewGrant[] = [
    {
      id: 'preview-gift-lina', userId: 'preview-lina', displayName: 'Lina Costa', email: 'lina@example.com',
      lifetime: false, expiresAt: now + 12 * DAY, grantedAt: now - 2 * DAY, grantedByName: 'Alex',
      note: 'Tester', active: true, revokedAt: null,
    },
    {
      id: 'preview-gift-old', userId: 'preview-noor', displayName: 'Noor Bakker', email: 'noor@example.com',
      lifetime: false, expiresAt: now - DAY, grantedAt: now - 40 * DAY, grantedByName: 'Alex',
      note: null, active: false, revokedAt: now - 20 * DAY,
    },
  ];
  const log: StaffPreviewLog[] = [
    {
      id: 'preview-log-1', at: now - 2 * DAY, action: 'grant', actorName: 'Alex', targetName: 'Lina Costa',
      lifetime: false, expiresAt: now + 12 * DAY, duration: '1m', note: 'Tester', reason: null,
    },
    {
      id: 'preview-log-2', at: now - 20 * DAY, action: 'revoke', actorName: 'Alex', targetName: 'Noor Bakker',
      lifetime: false, expiresAt: now - DAY, duration: 'revoke', note: null, reason: 'manual',
    },
  ];
  return { users, grants, log };
}
