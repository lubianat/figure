// Prefilled Wikimedia Commons upload page (classic Special:Upload) for BIA panels.
// The file itself can't be prefilled (browsers forbid scripting file inputs):
// the user attaches the PNG from the Export tab, which uses the same filename.
import { fetchStudyAuthors } from "./biad.js";

const UPLOAD = "https://commons.wikimedia.org/wiki/Special:Upload";

// Commons-compatible CC licenses only; NC/ND (and anything unknown) → null.
export function licenseTemplate(uri) {
  const m = /creativecommons\.org\/(?:publicdomain\/zero|licenses\/(by|by-sa)\/(\d\.\d))\//.exec(uri || "");
  if (!m) return null;
  return m[1] ? `{{Cc-${m[1]}-${m[2]}}}` : "{{Cc-zero}}";
}

export function commonsFileName(biad, fallback) {
  const label = biad?.image_label || fallback || "image";
  const name = biad ? `${label} (${biad.accession})` : label;
  return name.replace(/[#<>\[\]|{}:\/\\*?"]/g, "_") + ".png";
}

export function commonsWikitext(biad, authors) {
  const what = [biad.organism, biad.imaging_method].filter(Boolean).join(", ");
  const desc = `${biad.image_label || "Image"}${what ? " (" + what + ")" : ""}. ` +
    `From the BioImage Archive study ${biad.accession}` +
    `${biad.study_title ? ": ''" + biad.study_title + "''" : ""}. Rendered with OME-Figure.`;
  const file = biad.file_path?.length ? `, source file ${biad.file_path.join(", ")}` : "";
  return "=={{int:filedesc}}==\n" +
    "{{Information\n" +
    `|description={{en|1=${desc}}}\n` +
    `|date=${biad.release_date || ""}\n` +
    `|source=[${biad.links.study} ${biad.accession}] (BioImage Archive)${file}. [https://doi.org/${biad.doi} doi:${biad.doi}]\n` +
    `|author=${authors || "Authors of BioImage Archive study " + biad.accession}\n` +
    `|permission=Released under ${biad.license.label} in BioImage Archive study ${biad.accession}.\n` +
    "|other versions=\n" +
    "}}\n" + fileListTable(biad.file_list_row) + "\n" +
    "=={{int:license-header}}==\n" +
    `${licenseTemplate(biad.license.uri)}\n\n` +
    "[[Category:Images from BioImage Archive]]\n";
}

// The image's BIA file list row as a wikitable; values in <nowiki> so [[, {{, | and '' stay literal.
export function fileListTable(row) {
  const rows = Object.entries(row || {}).filter(([, v]) => v !== "" && v != null);
  if (!rows.length) return "";
  const cell = (v) => `<nowiki>${String(v).replace(/<\/nowiki>/gi, "")}</nowiki>`;
  return "\n=== BioImage Archive file list ===\n{| class=\"wikitable\"\n! Field !! Value\n" +
    rows.map(([k, v]) => `|-\n| ${cell(k)} || ${cell(v)}\n`).join("") + "|}\n";
}

export function commonsUploadUrl(biad, authors, fallbackName) {
  const q = new URLSearchParams({
    wpDestFile: commonsFileName(biad, fallbackName),
    wpUploadDescription: commonsWikitext(biad, authors),
  });
  // Commons answers 414 past ~8 KB of URL: drop the file list table rather than fail
  if (q.toString().length > 7800 && biad.file_list_row) {
    return commonsUploadUrl({...biad, file_list_row: null}, authors, fallbackName);
  }
  return `${UPLOAD}?${q}`;
}

// Opens the window synchronously (popup blockers), then fills in the URL once authors load.
export async function openCommonsUpload(biad, fallbackName) {
  const w = window.open("about:blank", "_blank");
  const authors = await fetchStudyAuthors(biad.accession).catch(() => null);
  const url = commonsUploadUrl(biad, authors, fallbackName);
  if (w) w.location = url; else window.location = url;
}
