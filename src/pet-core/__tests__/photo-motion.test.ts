import { describe, expect, it } from 'vitest';
import { computePhotoMotion } from '../photo-motion';

describe('computePhotoMotion', () => {
  it('starts at a neutral scale and vertical offset', () => {
    expect(computePhotoMotion(0)).toEqual({ scaleX: 1, scaleY: 1, offsetY: 0 });
  });

  it('breathes gently with a wider vertical than horizontal change', () => {
    const motion = computePhotoMotion(3.8 / 4);
    expect(motion.scaleX).toBeCloseTo(1.004, 6);
    expect(motion.scaleY).toBeCloseTo(1.008, 6);
    expect(Math.abs(motion.offsetY)).toBeLessThanOrEqual(1.5);
  });

  it('repeats breathing after its period and is finite for large times', () => {
    const repeated = computePhotoMotion(3.8);
    expect(repeated.scaleX).toBeCloseTo(1, 10);
    expect(repeated.scaleY).toBeCloseTo(1, 10);
    const late = computePhotoMotion(50000);
    expect(Number.isFinite(late.scaleX)).toBe(true);
    expect(Number.isFinite(late.offsetY)).toBe(true);
  });
});
