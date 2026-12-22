// Image collections that aren't RFC-8 (see rfc7.js for those): OME-Zarr 0.6 scenes (RFC-5) and image tables
// (BioFile Finder, MoBIE). Each gives a list of image URLs; figure opens one panel per image.
// Scene transformations are not applied yet: images are laid out in a grid.

// 0.6 scene: the images are the `path`s in its transformations' inputs and outputs. base: the scene's URL, ending in "/"
export const sceneImages = (scene, base) =>
  [...new Set((scene.coordinateTransformations ?? []).flatMap((t) => [t.input?.path, t.output?.path]).filter(Boolean))]
    .map((p) => new URL(p, base).href.replace(/\/$/, ""));

// OME-Zarr 0.6 (RFC-5) multiscale -> the 0.4/0.5 shape the loader reads: axes from the coordinate system the
// datasets map to, each dataset's transformations out of their sequence. Its other transformations are dropped.
export function fromV06(ms) {
  if (ms.axes || !ms.coordinateSystems) return ms;
  const flat = (cts = []) => cts.flatMap((t) => (t.type === "sequence" ? t.transformations : [t]));
  const out = ms.datasets[0].coordinateTransformations?.[0]?.output?.name;
  const cs = ms.coordinateSystems.find((c) => c.name === out) ?? ms.coordinateSystems[0];
  return {
    ...ms,
    axes: cs.axes,
    coordinateTransformations: undefined,
    datasets: ms.datasets.map((d) => ({ ...d, coordinateTransformations: flat(d.coordinateTransformations) })),
  };
}

export const isTableUrl = (url) => /\.csv([?#]|$)/i.test(url) || url.startsWith("https://docs.google.com/spreadsheets/");

// A Google Sheets page -> its CSV export (same sheet tab); anything else unchanged
export function tableCsvUrl(url) {
  if (!url.startsWith("https://docs.google.com/spreadsheets/") || url.includes("/export")) return url;
  const gid = /[#?&]gid=(\d+)/.exec(url)?.[1];
  return url.replace(/\/(edit|view|htmlview).*$/, "") + "/export?format=csv" + (gid ? `&gid=${gid}` : "");
}

// RFC 4180 CSV -> rows of fields (quoted fields may hold commas, quotes and newlines)
export function parseCsv(text) {
  const rows = [[]];
  let f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { f += '"'; i++; }
      else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { rows.at(-1).push(f); f = ""; }
    else if (c === "\n") { rows.at(-1).push(f.replace(/\r$/, "")); f = ""; rows.push([]); }
    else f += c;
  }
  rows.at(-1).push(f);
  return rows.filter((r) => r.some((x) => x.trim()));
}

// Image URLs of a table: the BioFile Finder "File Path" or MoBIE "uri" column, each once
export function tableImages(text) {
  const [head = [], ...rows] = parseCsv(text);
  const col = ["File Path", "uri"].map((h) => head.indexOf(h)).find((i) => i >= 0);
  if (col === undefined) throw new Error('No "File Path" (BioFile Finder) or "uri" (MoBIE) column in the table');
  return [...new Set(rows.map((r) => r[col]?.trim().replace(/\/$/, "")).filter(Boolean))];
}
