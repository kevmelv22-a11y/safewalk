export const FENCE_COOLDOWN_MS = 5 * 60_000;

/** Cooldown geldt alleen als er een echte overgang is én het vorige event nog te recent is. */
export function fenceCooldownBlocks(lastEventAt: number | undefined, now: number, cooldownMs = FENCE_COOLDOWN_MS): boolean {
  return lastEventAt !== undefined && now - lastEventAt < cooldownMs;
}
