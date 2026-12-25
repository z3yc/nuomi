import { describe, expect, it } from 'vitest';

import {
  DEFAULT_HYDRATION_SETTINGS,
  HYDRATION_VISIBLE_MS,
  formatClock,
  formatDailyGoal,
  hydrationReminderText,
  inHydrationWindow,
  nextReminderAfter,
  normalizeHydration,
  parseClock
} from '../hydration';

const at = (day: number, hour: number, minute: number, second = 0) =>
  new Date(2026, 11, day, hour, minute, second, 0).getTime();

describe('hydration reminder schedule', () => {
  it('defaults to 2 L/day, every 90 minutes, 08:00–22:00', () => {
    expect(normalizeHydration(undefined)).toEqual({
      enabled: true,
      dailyMl: 2000,
      intervalMinutes: 90,
      start: '08:00',
      end: '22:00'
    });
  });

  it('sanitizes custom amounts, intervals and clock windows', () => {
    const fixed = normalizeHydration({
      enabled: false,
      dailyMl: 99999,
      intervalMinutes: 1,
      start: '20:00',
      end: '08:00'
    });
    expect(fixed.enabled).toBe(false);
    expect(fixed.dailyMl).toBe(6000);
    expect(fixed.intervalMinutes).toBe(15);
    expect(fixed.start).toBe(DEFAULT_HYDRATION_SETTINGS.start);
    expect(fixed.end).toBe(DEFAULT_HYDRATION_SETTINGS.end);
    expect(normalizeHydration({ dailyMl: 1750, intervalMinutes: 45, start: '7:30', end: '21:05' })).toMatchObject({
      dailyMl: 1750,
      intervalMinutes: 45,
      start: '07:30',
      end: '21:05'
    });
  });

  it('parses and formats a 24-hour clock', () => {
    expect(parseClock('08:00')).toBe(480);
    expect(parseClock('21:05')).toBe(1265);
    expect(parseClock('24:00')).toBeNull();
    expect(parseClock('tomorrow')).toBeNull();
    expect(formatClock(1265)).toBe('21:05');
    expect(formatClock(480)).toBe('08:00');
  });

  it('checks the active window and adds the interval inside it', () => {
    const h = DEFAULT_HYDRATION_SETTINGS;
    expect(inHydrationWindow(at(25, 7, 59), h)).toBe(false);
    expect(inHydrationWindow(at(25, 8, 0), h)).toBe(true);
    expect(inHydrationWindow(at(25, 21, 59), h)).toBe(true);
    expect(inHydrationWindow(at(25, 22, 0), h)).toBe(false);
    expect(nextReminderAfter(at(25, 8, 0), h)).toBe(at(25, 9, 30));
    expect(nextReminderAfter(at(25, 10, 15), h)).toBe(at(25, 11, 45));
  });

  it('rolls over to the next active window start', () => {
    const h = DEFAULT_HYDRATION_SETTINGS;
    // 21:30 + 90m = 23:00 -> next day 08:00
    expect(nextReminderAfter(at(25, 21, 30), h)).toBe(at(26, 8, 0));
    // 05:00 + 90m = 06:30 -> today 08:00
    expect(nextReminderAfter(at(25, 5, 0), h)).toBe(at(25, 8, 0));
    // Custom window and interval
    expect(nextReminderAfter(at(25, 20, 30), { ...h, intervalMinutes: 45, start: '09:00', end: '21:00' })).toBe(
      at(26, 9, 0)
    );
  });

  it('builds a clear Chinese reminder with the daily target', () => {
    expect(formatDailyGoal(2000)).toBe('2 L（2000 ml）');
    expect(formatDailyGoal(1500)).toBe('1.5 L（1500 ml）');
    expect(hydrationReminderText(2000)).toBe('该喝水啦～今天目标 2 L（2000 ml）');
    expect(HYDRATION_VISIBLE_MS).toBe(5 * 60 * 1000);
  });
});
