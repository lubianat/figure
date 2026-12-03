// ome-zarr.js's autoBoost rule, without its "render took < 100ms" gate (which silently skips
// big renders): if under 1% of pixels reach the top fifth of brightness, double the contrast.
export function autoBoost(rgba) {
  const n = rgba.length / 4;
  let bright = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (Math.max(rgba[i], rgba[i + 1], rgba[i + 2]) >= 256 * 4 / 5) bright++;
  }
  if (bright * 100 / n >= 1) return rgba;
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] *= 2; rgba[i + 1] *= 2; rgba[i + 2] *= 2;  // Uint8ClampedArray clamps at 255
  }
  return rgba;
}
