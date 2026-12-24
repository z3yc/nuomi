export interface PhotoMotion {
  scaleX: number;
  scaleY: number;
  /** Vertical bob in CSS pixels; negative is up. */
  offsetY: number;
}

const BREATH_PERIOD_SECONDS = 3.8;
const BOB_PERIOD_SECONDS = 5.2;

/**
 * A deliberately tiny idle motion for static photo-test skins. It gives the
 * cutout a hint of breathing without pretending to be a rigged Live2D model.
 */
export function computePhotoMotion(elapsedSeconds: number): PhotoMotion {
  const t = Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0;
  const breath = Math.sin((2 * Math.PI * t) / BREATH_PERIOD_SECONDS);
  const bob = Math.sin((2 * Math.PI * t) / BOB_PERIOD_SECONDS);
  return {
    scaleX: 1 + 0.004 * breath,
    scaleY: 1 + 0.008 * breath,
    offsetY: 1.2 * bob
  };
}

