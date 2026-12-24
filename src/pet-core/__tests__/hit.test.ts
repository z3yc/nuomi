import { describe, expect, it } from 'vitest';
import { isHit } from '../hit';

// 3 columns x 2 rows, top-left origin. Values are alpha bytes.
const mask = Uint8Array.from([
  0, 255, 0,
  0, 0, 200
]);

describe('isHit', () => {
  it('passes through fully transparent pixels', () => {
    expect(isHit(mask, 3, 2, 0.1, 0.1, 16)).toBe(false);
  });

  it('hits transparent pixels at or above the alpha threshold', () => {
    expect(isHit(mask, 3, 2, 0.5, 0.25, 16)).toBe(true);
    expect(isHit(mask, 3, 2, 0.9, 0.75, 200)).toBe(true);
    expect(isHit(mask, 3, 2, 0.9, 0.75, 201)).toBe(false);
  });

  it('treats the right and bottom edges as inclusive', () => {
    expect(isHit(mask, 3, 2, 1, 1, 16)).toBe(true);
  });

  it('rejects out-of-window coordinates', () => {
    expect(isHit(mask, 3, 2, -0.01, 0.5, 16)).toBe(false);
    expect(isHit(mask, 3, 2, 0.5, 1.01, 16)).toBe(false);
  });

  it('rejects malformed masks and non-finite input', () => {
    expect(isHit(mask, 2, 2, 0.5, 0.5, 16)).toBe(false);
    expect(isHit(mask, 0, 0, 0.5, 0.5, 16)).toBe(false);
    expect(isHit(mask, 3, 2, Number.NaN, 0.5, 16)).toBe(false);
  });
});

