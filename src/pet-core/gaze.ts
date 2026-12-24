export interface CursorUv {
  /** Cursor position relative to the pet window, with 0 at the left edge and 1 at the right. */
  u: number;
  /** Cursor position relative to the pet window, with 0 at the top and 1 at the bottom. */
  v: number;
}

export interface GazeCalibration {
  /** Face anchor in window-normalized coordinates. */
  anchorU: number;
  anchorV: number;
  /** Distance from the anchor that reaches full gaze deflection. */
  rangeX: number;
  rangeY: number;
}

export interface GazeTarget {
  /** -1 is screen-left and +1 is screen-right. */
  x: number;
  /** -1 is screen-down and +1 is screen-up, matching Cubism's look parameters. */
  y: number;
}

export const HARU_GAZE: GazeCalibration = {
  anchorU: 0.5,
  anchorV: 0.36,
  rangeX: 0.8,
  rangeY: 0.62
};

const clamp = (value: number): number => Math.max(-1, Math.min(1, value));
const normalizeZero = (value: number): number => (value === 0 ? 0 : value);

/**
 * Maps a desktop cursor to the normalized look target consumed by Cubism's
 * CubismTargetPoint. Smoothing stays in Cubism's own Look updater.
 */
export function computeGaze(
  cursor: CursorUv,
  calibration: GazeCalibration
): GazeTarget {
  if (!Number.isFinite(cursor.u) || !Number.isFinite(cursor.v)) {
    return { x: 0, y: 0 };
  }

  const rangeX = Number.isFinite(calibration.rangeX)
    ? calibration.rangeX
    : 0;
  const rangeY = Number.isFinite(calibration.rangeY)
    ? calibration.rangeY
    : 0;

  const x =
    rangeX > 0 ? clamp((cursor.u - calibration.anchorU) / rangeX) : 0;
  const y =
    rangeY > 0 ? clamp(-(cursor.v - calibration.anchorV) / rangeY) : 0;

  return {
    x: normalizeZero(Number.isFinite(x) ? x : 0),
    y: normalizeZero(Number.isFinite(y) ? y : 0)
  };
}
