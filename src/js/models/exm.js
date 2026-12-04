// Expansion microscopy: a panel's `expansion_factor` (e.g. 4) relates sizes measured in the expanded
// sample (as imaged) to pre-expansion (biological) sizes: pre-expansion = measured / factor.
// The factor is the only setting: with it, the scalebar (as imaged) is labelled "(expanded)" and a
// second, plainly labelled bar for the biological size is derived from it (length ~ main length / factor,
// same corner, stacked inside).

export const isExpanded = (p) => p.expansion_factor > 0 && p.expansion_factor !== 1;

// Round down to 1, 2, 2.5 or 5 x 10^n, for a readable bar length.
export function niceLength(v) {
  const p = 10 ** Math.floor(Math.log10(v));
  return +([5, 2.5, 2, 1].map((m) => m * p).find((x) => x <= v * (1 + 1e-9))).toPrecision(3);
}

// The scalebars a panel draws: [{sb, pixel_size_x}], each with `sb.suffix` for its label,
// `sb.edge` (ExM: label anchored at the corner end, so the stacked labels line up)
// and `sb.stack`: extra vertical offset from the corner, beyond `margin` (0 if absent).
export function scalebarsOf(p) {
  const sb = p.scalebar;
  if (!sb?.show) return [];
  if (!isExpanded(p)) return [{ sb: { ...sb, suffix: "" }, pixel_size_x: p.pixel_size_x }];
  const height = sb.height ?? 3, font = parseInt(sb.font_size) || 10;
  return [
    { sb: { ...sb, suffix: " (expanded)", edge: true }, pixel_size_x: p.pixel_size_x },
    // biological size: stacked just inside the expanded bar and its label
    { sb: { ...sb, suffix: "", edge: true, length: niceLength(sb.length / p.expansion_factor),
        stack: height + (sb.show_label ? font + 8 : 4) },
      pixel_size_x: p.pixel_size_x / p.expansion_factor },
  ];
}
