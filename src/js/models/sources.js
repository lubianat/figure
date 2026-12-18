// "Image sources" of a figure: one markdown line per distinct image, with its credit and licence where known.
export const SOURCES_HEADING = "**Image sources**";

const esc = (s) => String(s ?? "").replace(/([\[\]])/g, "\\$1");
const link = (text, url) => url ? `[${esc(text)}](${url})` : esc(text);

// One line for a panel's JSON (panel.toJSON() or a saved figure's panel)
export function sourceLine(p) {
  const w = p.web, b = p.biad, s = p.biostac;
  if (w) return `${link(w.title || w.page, w.page)}, ${esc(w.attribution || w.source)}`;
  if (b) {
    return [link(b.image_label || p.name, b.links?.study), `BioImage Archive ${b.accession}`, b.license?.label,
      b.doi && link("doi:" + b.doi, "https://doi.org/" + b.doi)].filter(Boolean).join(", ");
  }
  if (s) return [link(s.title || p.name, s.page || p.imageId), s.study, s.license?.label].filter(Boolean).join(", ");
  if (typeof p.imageId === "string" && p.imageId.startsWith("http")) return link(p.name || p.imageId, p.imageId);
  return `${esc(p.name)}, OMERO Image ID ${p.imageId}`;
}

// Distinct lines, in panel order
export function figureSources(panels) {
  return [...new Set(panels.map(sourceLine))];
}

export function sourcesMarkdown(panels) {
  return SOURCES_HEADING + "\n\n" + figureSources(panels).map((l) => "- " + l).join("\n");
}

// Legend with its sources section (assumed to be last) added or replaced
export function legendWithSources(legend, panels) {
  const kept = (legend || "").split(SOURCES_HEADING)[0].trimEnd();
  return (kept ? kept + "\n\n" : "") + sourcesMarkdown(panels);
}
