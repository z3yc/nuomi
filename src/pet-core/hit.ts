/**
 * Tests the current alpha mask at a point in window-normalized coordinates.
 * The mask is row-major, top-left origin, with one alpha byte per cell.
 */
export function isHit(
  mask: Uint8Array,
  maskWidth: number,
  maskHeight: number,
  u: number,
  v: number,
  threshold: number
): boolean {
  if (
    !Number.isInteger(maskWidth) ||
    !Number.isInteger(maskHeight) ||
    maskWidth <= 0 ||
    maskHeight <= 0 ||
    mask.length !== maskWidth * maskHeight ||
    !Number.isFinite(u) ||
    !Number.isFinite(v) ||
    u < 0 ||
    u > 1 ||
    v < 0 ||
    v > 1
  ) {
    return false;
  }

  const column = Math.min(maskWidth - 1, Math.floor(u * maskWidth));
  const row = Math.min(maskHeight - 1, Math.floor(v * maskHeight));
  return mask[row * maskWidth + column] >= threshold;
}

