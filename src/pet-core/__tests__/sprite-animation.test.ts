import { describe, expect, it } from 'vitest';
import { frameAt } from '../sprite-animation';

const DURATIONS = [100, 200, 300];

describe('frameAt', () => {
  it('returns the first frame at and before the start', () => {
    expect(frameAt(0, DURATIONS, true)).toBe(0);
    expect(frameAt(-10, DURATIONS, true)).toBe(0);
    expect(frameAt(Number.NaN, DURATIONS, true)).toBe(0);
  });

  it('follows the per-frame delays instead of assuming equal frames', () => {
    expect(frameAt(99, DURATIONS, true)).toBe(0);
    expect(frameAt(100, DURATIONS, true)).toBe(1);
    expect(frameAt(299, DURATIONS, true)).toBe(1);
    expect(frameAt(300, DURATIONS, true)).toBe(2);
    expect(frameAt(599, DURATIONS, true)).toBe(2);
  });

  it('wraps looped animations and clamps one-shot animations at the last frame', () => {
    expect(frameAt(600, DURATIONS, true)).toBe(0);
    expect(frameAt(750, DURATIONS, true)).toBe(1);
    expect(frameAt(5_000, DURATIONS, false)).toBe(2);
    expect(frameAt(5_000, DURATIONS, true)).toBe(1);
  });

  it('is safe for empty or invalid delay lists', () => {
    expect(frameAt(100, [], true)).toBe(0);
    expect(frameAt(100, [0, Number.NaN, 100], false)).toBe(2);
  });
});
