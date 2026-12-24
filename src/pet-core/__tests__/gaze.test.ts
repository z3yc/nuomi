import { describe, expect, it } from 'vitest';
import { computeGaze, type GazeCalibration } from '../gaze';

const calibration: GazeCalibration = {
  anchorU: 0.5,
  anchorV: 0.35,
  rangeX: 0.5,
  rangeY: 0.35
};

describe('computeGaze', () => {
  it('returns a neutral target when the cursor is at the model face anchor', () => {
    expect(computeGaze({ u: 0.5, v: 0.35 }, calibration)).toEqual({ x: 0, y: 0 });
  });

  it('uses rightward and upward cursor movement as positive target values', () => {
    expect(computeGaze({ u: 0.75, v: 0.175 }, calibration)).toEqual({ x: 0.5, y: 0.5 });
  });

  it('clamps cursors far outside the pet window to the full [-1, 1] range', () => {
    expect(computeGaze({ u: 10, v: -10 }, calibration)).toEqual({ x: 1, y: 1 });
    expect(computeGaze({ u: -10, v: 10 }, calibration)).toEqual({ x: -1, y: -1 });
  });

  it('returns a finite neutral target for non-finite cursor coordinates', () => {
    expect(computeGaze({ u: Number.NaN, v: Infinity }, calibration)).toEqual({ x: 0, y: 0 });
  });

  it('does not divide by zero for a degenerate calibration range', () => {
    const result = computeGaze(
      { u: 0.9, v: 0.1 },
      { anchorU: 0.5, anchorV: 0.5, rangeX: 0, rangeY: 0 }
    );
    expect(Number.isFinite(result.x)).toBe(true);
    expect(Number.isFinite(result.y)).toBe(true);
  });
});

