export type TapArea = 'head' | 'body' | null;

export interface PetFrame {
  fps: number;
  deltaSeconds: number;
  /** Physical pixels to move the desktop window this frame while walking. */
  walkDx?: number;
  /** True on the frame where a walk just ended, so the shell can save position. */
  walkEnded?: boolean;
}

/** Common surface consumed by main.ts; implemented by Live2D and photo stages. */
export interface PetRenderer {
  readonly fps: number;
  setGaze(x: number, y: number): void;
  setScale(scale: number): void;
  setAfterRender(callback: (frame: PetFrame) => void): void;
  getCanvas(): HTMLCanvasElement | null;
  tapAt(clientX: number, clientY: number, dpr?: number): TapArea;
  dispose(): void;
  /** Debug/test hooks; implemented by the 2.5D photo puppet. */
  forceBlink?(): void;
  triggerReaction?(): void;
  triggerPetting?(): void;
  startWalk?(direction: number, durationMs: number): boolean;
  stopWalk?(): void;
  isWalking?(): boolean;
  /** Sprite skins play their authored dangle animation while being dragged. */
  setDragging?(dragging: boolean): void;
  getDebugState?(): Record<string, unknown>;
  /** Optional authored extra one-shot actions available on frame-animated skins. */
  getExtraActions?(): { id: string; label: string }[];
  playExtraAction?(id: string): boolean;
}
