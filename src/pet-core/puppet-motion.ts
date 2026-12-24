export interface GazeVector {
  /** -1 = look left, +1 = look right. */
  x: number;
  /** -1 = look down, +1 = look up. */
  y: number;
}

export interface PuppetPose {
  /** Rotation of the head layer in degrees, around the neck pivot. */
  headAngleDeg: number;
  /** Translation of the head layer in 760x1080 puppet canvas pixels. */
  headOffsetX: number;
  headOffsetY: number;
  /** Eye patch translation in 760x1080 puppet canvas pixels. */
  eyeOffsetX: number;
  eyeOffsetY: number;
  /** Whole-body breathing, anchored at the bottom centre. */
  breathScaleX: number;
  breathScaleY: number;
  /** Very small whole-body sway angle in degrees. */
  swayAngleDeg: number;
  /** Upward hop in puppet pixels during a click reaction (negative = up). */
  hopY: number;
}

const TAU = Math.PI * 2;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const finiteOr = (value: number, fallback: number): number =>
  Number.isFinite(value) ? value : fallback;

const cleanZero = (value: number): number => (value === 0 ? 0 : value);

/**
 * Exponential smoothing of the target gaze. The pet moves toward the cursor
 * rather than snapping, matching the smooth feel of the Live2D look updater.
 */
export function smoothGaze(
  current: GazeVector,
  target: GazeVector,
  deltaSeconds: number,
  responsiveness = 9
): GazeVector {
  if (!Number.isFinite(deltaSeconds)) {
    return { x: current.x, y: current.y };
  }
  const dt = Math.max(0, deltaSeconds);
  const response = Number.isFinite(responsiveness) ? Math.max(0, responsiveness) : 9;
  const factor = 1 - Math.exp(-response * dt);
  const targetX = Number.isFinite(target.x) ? clamp(target.x, -1, 1) : current.x;
  const targetY = Number.isFinite(target.y) ? clamp(target.y, -1, 1) : current.y;
  return {
    x: current.x + (targetX - current.x) * factor,
    y: current.y + (targetY - current.y) * factor
  };
}

/**
 * 1 = eyes fully open, 0 = fully closed. A blink occupies one short interval
 * and is open again before/after it. Mid-blink is the only fully closed frame.
 */
export function computeBlinkOpenness(elapsedMs: number, durationMs = 180): number {
  if (!(durationMs > 0) || elapsedMs < 0 || elapsedMs >= durationMs) return 1;
  const t = elapsedMs / durationMs;
  return clamp(1 - Math.pow(Math.sin(Math.PI * t), 0.72), 0, 1);
}

/**
 * Converts time, smoothed gaze and optional click reaction progress into the
 * affine transforms for the photo puppet layers. All outputs are finite.
 */
export function computePuppetPose(
  elapsedSeconds: number,
  gaze: GazeVector,
  reactionProgress: number | null
): PuppetPose {
  const t = finiteOr(elapsedSeconds, 0);
  const gx = Number.isFinite(gaze.x) ? clamp(gaze.x, -1, 1) : 0;
  const gy = Number.isFinite(gaze.y) ? clamp(gaze.y, -1, 1) : 0;

  const breath = Math.sin((TAU * t) / 3.8);
  const sway = Math.sin((TAU * t) / 5.6);
  const idleTilt = Math.sin((TAU * t) / 6.7) * 0.55;

  let hopY = 0;
  let reactionTilt = 0;
  let reactionLiftHead = 0;
  if (reactionProgress !== null && Number.isFinite(reactionProgress)) {
    const p = clamp(reactionProgress, 0, 1);
    if (p > 0 && p < 1) {
      const bell = Math.sin(Math.PI * p);
      hopY = -10 * bell;
      reactionTilt = Math.sin(Math.PI * 3 * p) * 2.6 * (1 - p);
      reactionLiftHead = -2 * bell;
    }
  }

  return {
    headAngleDeg: cleanZero(idleTilt + gx * 1.6 + reactionTilt),
    headOffsetX: cleanZero(gx * 4.0 + sway * 1.2),
    headOffsetY: cleanZero(-gy * 2.2 + reactionLiftHead),
    eyeOffsetX: cleanZero(gx * 6.0),
    eyeOffsetY: cleanZero(-gy * 4.0),
    breathScaleX: cleanZero(1 + 0.006 * breath),
    breathScaleY: cleanZero(1 + 0.01 * breath),
    swayAngleDeg: cleanZero(sway * 0.35),
    hopY: cleanZero(hopY)
  };
}
