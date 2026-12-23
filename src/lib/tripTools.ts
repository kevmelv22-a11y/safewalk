import type { LinkDuration } from '../../convex/liveShare';
import { shareExpiry, type ShareDuration } from '../../convex/longShare';

export const TRAVEL_MINUTES = [10, 20, 30, 45, 60, 90] as const;
export type TravelMinutes = typeof TRAVEL_MINUTES[number];
export const DEFAULT_TRAVEL_MINUTES = 20;
export const TRAVEL_MINUTES_KEY = 'safewalk:travel-minutes:v1';

export function parseTravelMinutes(value: unknown): TravelMinutes | null {
  const match = TRAVEL_MINUTES.find((minutes) => value === minutes || value === String(minutes));
  return match ?? null;
}

type Viewer<T extends string> = { userId: T; name: string };
export type ShareReview<T extends string> = {
  viewers: Viewer<T>[];
  endsAt: number;
  untilStop: boolean;
  link: { duration: LinkDuration; withCode: boolean } | null;
};

/** A review snapshot keeps what the user saw and what is later submitted consistent. */
export function createShareReview<T extends string>(input: {
  contacts: readonly Viewer<T>[];
  selectedIds: readonly T[];
  duration: ShareDuration;
  link: ShareReview<T>['link'];
  now: number;
}): ShareReview<T> | null {
  const viewers: Viewer<T>[] = [];
  for (const id of new Set(input.selectedIds)) {
    const contact = input.contacts.find((c) => c.userId === id);
    if (!contact) return null;
    viewers.push({ userId: contact.userId, name: contact.name });
  }
  if (!viewers.length && !input.link) return null;
  return { viewers, ...shareExpiry(input.duration, input.now), link: input.link ? { ...input.link } : null };
}

export type PracticeStep = 'intro' | 'walking' | 'sampleNotice' | 'arrived';
export type PracticeAction = 'start' | 'tryHelp' | 'continue' | 'arrive' | 'reset';

/**
 * Practice stays a root stack screen (`/oefenen`), outside the tab group.
 * Expo Router omits group names, so the pathname is still `/oefenen`.
 */
export function practiceBlocksRealActions(path: string | null | undefined): boolean {
  const value = (path ?? '').split('?')[0] ?? '';
  return /(?:^|\/)oefenen(?:\/|$)/.test(value);
}

/** The entire simulation is a local state machine: no device, server, or delivery effects. */
export function nextPracticeStep(step: PracticeStep, action: PracticeAction): PracticeStep {
  if (action === 'reset') return 'intro';
  if (step === 'intro' && action === 'start') return 'walking';
  if (step === 'walking' && action === 'tryHelp') return 'sampleNotice';
  if (step === 'sampleNotice' && action === 'continue') return 'walking';
  if (step === 'walking' && action === 'arrive') return 'arrived';
  return step;
}
