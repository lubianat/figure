// Brightness = channel window width: scale (end - start) by `factor`, start fixed.
// factor < 1 is brighter. End stays in (start, max]; integer windows stay integer, width >= 1.
export function scaleWindow(win, factor) {
  const isInt = Number.isInteger(win.start) && Number.isInteger(win.end);
  let end = win.start + (win.end - win.start) * factor;
  if (isInt) end = Math.max(Math.round(end), win.start + 1);
  else if (!(end > win.start)) end = win.start + (win.end - win.start || 1) * 1e-3;
  if (win.max !== undefined) end = Math.min(end, win.max);
  return {...win, end};
}

// Auto contrast: window from the pixels' low/high percentiles (default 0.1% and 99.8%, about Fiji's "Auto").
// ponytail: fixed percentiles; make them settings if some images need other values.
export function percentileWindow(win, data, lo = 0.001, hi = 0.998) {
  // at most ~1M samples (every step-th pixel), so sorting stays fast on big planes
  const step = Math.ceil(data.length / 1e6),
    v = Float64Array.from({length: Math.ceil(data.length / step)}, (_, i) => data[i * step]).filter((x) => !Number.isNaN(x)).sort();
  if (!v.length) return win;
  const isInt = Number.isInteger(win.start) && Number.isInteger(win.end);
  let start = v[Math.floor(lo * (v.length - 1))], end = v[Math.ceil(hi * (v.length - 1))];
  if (win.min !== undefined) start = Math.max(start, win.min);
  if (win.max !== undefined) end = Math.min(end, win.max);
  if (isInt) [start, end] = [Math.floor(start), Math.ceil(end)];
  if (!(end > start)) end = start + (isInt ? 1 : 1e-3);
  return {...win, start, end};
}
