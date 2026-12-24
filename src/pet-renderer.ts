export type TapArea = 'head' | 'body' | null;

/** Common surface consumed by main.ts; implemented by Live2D and photo stages. */
export interface PetRenderer {
  readonly fps: number;
  setGaze(x: number, y: number): void;
  setScale(scale: number): void;
  setAfterRender(callback: (frame: { fps: number; deltaSeconds: number }) => void): void;
  getCanvas(): HTMLCanvasElement | null;
  tapAt(clientX: number, clientY: number, dpr?: number): TapArea;
  dispose(): void;
}

