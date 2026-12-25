import type { HydrationSettings } from '../pet-settings';

export const HYDRATION_VISIBLE_MS = 5 * 60 * 1000;
export const HYDRATION_NEXT_AT_KEY = 'nuomi.hydration.nextAt';

export const DEFAULT_HYDRATION_SETTINGS: HydrationSettings = {
  enabled: true,
  dailyMl: 2000,
  intervalMinutes: 90,
  start: '08:00',
  end: '22:00'
};

const clampInt = (value: unknown, fallback: number, min: number, max: number): number => {
  const number = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(min, Math.min(max, number));
};

/** Parses strict 24-hour HH:MM clock input (one or two hour digits accepted). */
export function parseClock(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatClock(minutes: number): string {
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`;
}

/** Mirrors the Rust sanitizer so old settings.json files without hydration still work. */
export function normalizeHydration(input?: Partial<HydrationSettings> | null): HydrationSettings {
  const start = parseClock(typeof input?.start === 'string' ? input.start : '');
  const end = parseClock(typeof input?.end === 'string' ? input.end : '');
  const validWindow = start !== null && end !== null && end > start;
  return {
    enabled: typeof input?.enabled === 'boolean' ? input.enabled : true,
    dailyMl: clampInt(input?.dailyMl, DEFAULT_HYDRATION_SETTINGS.dailyMl, 500, 6000),
    intervalMinutes: clampInt(input?.intervalMinutes, DEFAULT_HYDRATION_SETTINGS.intervalMinutes, 15, 360),
    start: validWindow ? formatClock(start) : DEFAULT_HYDRATION_SETTINGS.start,
    end: validWindow ? formatClock(end) : DEFAULT_HYDRATION_SETTINGS.end
  };
}

export function minutesOfDay(timestampMs: number): number {
  const date = new Date(timestampMs);
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}

export function inHydrationWindow(timestampMs: number, hydration: HydrationSettings): boolean {
  const normalized = normalizeHydration(hydration);
  if (!normalized.enabled) return false;
  const start = parseClock(normalized.start)!;
  const end = parseClock(normalized.end)!;
  const now = minutesOfDay(timestampMs);
  return now >= start && now < end;
}

/**
 * Next reminder strictly after `fromMs + interval`.
 * When that would fall outside the active window, it moves to the next
 * window start (or today's start when the candidate is before it).
 */
export function nextReminderAfter(fromMs: number, hydration: HydrationSettings): number {
  const normalized = normalizeHydration(hydration);
  const intervalMs = normalized.intervalMinutes * 60_000;
  let candidate = fromMs + intervalMs;
  if (!normalized.enabled) return candidate;
  const start = parseClock(normalized.start)!;
  const end = parseClock(normalized.end)!;
  const date = new Date(candidate);
  const minute = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
  if (minute < start) {
    candidate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      Math.floor(start / 60),
      start % 60,
      0,
      0
    ).getTime();
  } else if (minute >= end) {
    candidate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
      Math.floor(start / 60),
      start % 60,
      0,
      0
    ).getTime();
  }
  return candidate;
}

export function formatDailyGoal(dailyMl: number): string {
  const ml = clampInt(dailyMl, DEFAULT_HYDRATION_SETTINGS.dailyMl, 500, 6000);
  const litres = ml / 1000;
  const litreText = Number.isInteger(litres) ? String(litres) : litres.toFixed(1);
  return `${litreText} L（${ml} ml）`;
}

export function hydrationReminderText(dailyMl: number): string {
  return `该喝水啦～今天目标 ${formatDailyGoal(dailyMl)}`;
}
