// Expansion microscopy: a panel's `expansion_factor` (e.g. 4) relates sizes measured in the expanded
// sample (as imaged) to pre-expansion (biological) sizes: pre-expansion = measured / factor.
// With a factor set, the usual scalebar is labelled "measured", and an optional second bar
// (`scalebar_exm`: show, length, position; style from the main bar) shows pre-expansion size.

export const isExpanded = (p) => p.expansion_factor > 0 && p.expansion_factor !== 1;

// The scalebars a panel draws: [{sb, pixel_size_x}], each with `sb.suffix` for its label ("" if not ExM).
export function scalebarsOf(p) {
  const sb = p.scalebar, out = [];
  if (!sb) return out;
  if (!isExpanded(p)) return sb.show ? [{ sb: { ...sb, suffix: "" }, pixel_size_x: p.pixel_size_x }] : [];
  if (sb.show) out.push({ sb: { ...sb, suffix: " (measured)" }, pixel_size_x: p.pixel_size_x });
  if (p.scalebar_exm?.show) {
    out.push({ sb: { ...sb, ...p.scalebar_exm, show: true, suffix: " (pre-expansion)" },
      pixel_size_x: p.pixel_size_x / p.expansion_factor });
  }
  return out;
}

// Default pre-expansion bar: about the main bar's length / factor, rounded to 1, 2 or 5 x 10^n,
// in the horizontally opposite corner so the two bars don't overlap.
export function defaultExmScalebar(sb, factor) {
  const target = (sb?.length || 10) / factor,
    p = 10 ** Math.floor(Math.log10(target)),
    length = [5, 2, 1].map((m) => m * p).find((v) => v <= target);
  const pos = sb?.position || "bottomright",
    position = pos.endsWith("right") ? pos.replace("right", "left") : pos.replace("left", "right");
  return { show: true, length: +length.toPrecision(3), position };
}
