// Image metadata from the BioSTAC catalog (github.com/lubianat/BioSTAC): one Parquet index of every
// catalogued OME-Zarr, sorted by URL. A lookup reads the footer and the one row group whose url_key
// range covers the URL: 2-3 HTTP range requests, whatever the catalog size.
import { asyncBufferFromUrl, cachedAsyncBuffer, parquetReadObjects } from "hyparquet";
import { compressors } from "hyparquet-compressors";

// ponytail: fixed catalog; make it configurable when there is a second one
export const BIOSTAC_INDEX = "https://huggingface.co/buckets/tiagolubiana/RO-BioSTAC_demo/resolve/challenge/items-by-url.parquet";
const COLUMNS = ["url_key", "title", "description", "study", "license", "license_url", "bioimage:source",
  "bioimage:organism", "bioimage:imaging_method", "date_published", "origin_url"];

// The index's url_key: percent-decoded, no trailing "/". A resolution level ("/0") is not part of it.
export function urlKey(url) {
  let u = url.replace(/\/+$/, "").replace(/\/\d+$/, "");
  try { u = decodeURI(u); } catch (e) { /* keep as is */ }
  return u;
}

// A row as the panel's `biostac` attribute (plain JSON, saved with the figure)
export function fromRow(r) {
  const term = (t) => t?.term_label || null;
  return {
    title: r.title, description: r.description, study: r.study, source: r["bioimage:source"],
    license: r.license && { label: r.license, uri: r.license_url },
    organism: term(r["bioimage:organism"]), imaging_method: term(r["bioimage:imaging_method"]),
    date: r.date_published ? new Date(r.date_published).toISOString().slice(0, 10) : null,
    page: r.origin_url,
  };
}

let file;
export async function lookupBiostac(url, index = BIOSTAC_INDEX) {
  try {
    file ||= cachedAsyncBuffer(await asyncBufferFromUrl({ url: index }));
    const [row] = await parquetReadObjects({ file, compressors, columns: COLUMNS,
      filter: { url_key: { $eq: urlKey(url) } } });
    return row ? fromRow(row) : null;
  } catch (e) {
    file = null;
    console.warn("BioSTAC lookup failed", e);
    return null;
  }
}
