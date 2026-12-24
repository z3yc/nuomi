import { describe, expect, it } from 'vitest';
import { computeBlinkOpenness, computePuppetPose, smoothGaze } from '../puppet-motion';

describe('smoothGaze', () => {
  it('does not move without elapsed time', () => {
    expect(smoothGaze({ x: 0, y: 0 }, { x: 1, y: -1 }, 0)).toEqual({ x: 0, y: 0 });
  });

  it('approaches a clamped finite target smoothly', () => {
    const partial = smoothGaze({ x: 0, y: 0 }, { x: 4, y: -3 }, 0.05);
    expect(partial.x).toBeGreaterThan(0);
    expect(partial.x).toBeLessThan(1);
    expect(partial.y).toBeLessThan(0);
    expect(partial.y).toBeGreaterThan(-1);
    const settled = smoothGaze({ x: 0, y: 0 }, { x: 4, y: -3 }, 2);
    expect(settled.x).toBeCloseTo(1, 6);
    expect(settled.y).toBeCloseTo(-1, 6);
  });

  it('ignores non-finite targets and time', () => {
    const current = { x: 0.2, y: -0.1 };
    const partial = smoothGaze(current, { x: Number.NaN, y: 0 }, 0.1);
    expect(partial.x).toBe(0.2);
    expect(partial.y).toBeGreaterThan(-0.1);
    expect(partial.y).toBeLessThan(0);
    expect(smoothGaze(current, { x: 1, y: 0 }, Number.NaN)).toEqual(current);
  });
});

describe('computeBlinkOpenness', () => {
  it('stays open outside a blink', () => {
    expect(computeBlinkOpenness(-1)).toBe(1);
    expect(computeBlinkOpenness(180)).toBe(1);
    expect(computeBlinkOpenness(500)).toBe(1);
  });

  it('closes fully at mid-blink and is partially open at the quarter point', () => {
    expect(computeBlinkOpenness(45, 180)).toBeGreaterThan(0);
    expect(computeBlinkOpenness(45, 180)).toBeLessThan(1);
    expect(computeBlinkOpenness(90, 180)).toBe(0);
  });
});

describe('computePuppetPose', () => {
  it('is neutral at time zero without gaze or reaction', () => {
    expect(computePuppetPose(0, { x: 0, y: 0 }, null)).toMatchObject({
      headAngleDeg: 0,
      headOffsetX: 0,
      headOffsetY: 0,
      eyeOffsetX: 0,
      eyeOffsetY: 0,
      breathScaleX: 1,
      breathScaleY: 1,
      swayAngleDeg: 0,
      hopY: 0
    });
  });

  it('moves eyes, head and body toward a right/up gaze', () => {
    const pose = computePuppetPose(0, { x: 1, y: 1 }, null);
    expect(pose.eyeOffsetX).toBeGreaterThan(0);
    expect(pose.eyeOffsetY).toBeLessThan(0);
    expect(pose.headAngleDeg).toBeGreaterThan(0);
    expect(pose.headOffsetX).toBeGreaterThan(0);
    expect(pose.headOffsetY).toBeLessThan(0);
  });

  it('adds a hop and wiggle only during a click reaction', () => {
    const middle = computePuppetPose(0, { x: 0, y: 0 }, 0.5);
    expect(middle.hopY).toBeLessThan(0);
    expect(Math.abs(middle.headAngleDeg)).toBeGreaterThan(0);
    expect(computePuppetPose(0, { x: 0, y: 0 }, 0).hopY).toBe(0);
    expect(computePuppetPose(0, { x: 0, y: 0 }, 1).hopY).toBe(0);
    const clamped = computePuppetPose(0, { x: 0, y: 0 }, 9);
    expect(clamped.hopY).toBe(0);
  });

  it('keeps breathing scales finite at large times', () => {
    const pose = computePuppetPose(50000, { x: 0, y: 0 }, null);
    expect(Number.isFinite(pose.breathScaleX)).toBe(true);
    expect(Number.isFinite(pose.breathScaleY)).toBe(true);
    expect(Math.abs(pose.breathScaleX - 1)).toBeLessThanOrEqual(0.006);
    expect(Math.abs(pose.breathScaleY - 1)).toBeLessThanOrEqual(0.01);
  });
});
