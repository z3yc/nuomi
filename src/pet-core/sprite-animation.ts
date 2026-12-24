/**
 * Frame lookup for authored sprite/APNG animations.
 *
 * Frame delays come straight from the upstream APNG metadata (they differ per
 * frame in click/jump/look-around animations), so an even `elapsed/frameCount`
 * mapping would be visibly wrong. Loop mode wraps; one-shot mode holds the
 * final frame until the stage transitions back to idle.
 */
export function frameAt(
  elapsedMs: number,
  durations: readonly number[],
  loop: boolean
): number {
  if (!Array.isArray(durations) || durations.length === 0) return 0;
  const safeDurations = durations.map(duration =>
    Number.isFinite(duration) && duration > 0 ? duration : 0
  );
  const total = safeDurations.reduce((sum, duration) => sum + duration, 0);
  if (!(total > 0)) return 0;
  const safeElapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const time = loop ? safeElapsed % total : Math.min(safeElapsed, total - 1e-6);
  let elapsed = 0;
  for (let index = 0; index < safeDurations.length; index += 1) {
    elapsed += safeDurations[index];
    if (time < elapsed) return index;
  }
  return safeDurations.length - 1;
}

