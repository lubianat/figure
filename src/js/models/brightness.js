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
