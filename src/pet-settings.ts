export interface HydrationSettings {
  enabled: boolean;
  dailyMl: number;
  intervalMinutes: number;
  start: string;
  end: string;
}

export interface PetSettings {
  scale: number;
  alwaysOnTop: boolean;
  autoStart: boolean;
  debug: boolean;
  skinId: string;
  windowX: number | null;
  windowY: number | null;
  hydration: HydrationSettings;
}

export interface CursorEvent {
  u: number;
  v: number;
  relX: number;
  relY: number;
  cursorX: number;
  cursorY: number;
  windowWidth: number;
  windowHeight: number;
}
