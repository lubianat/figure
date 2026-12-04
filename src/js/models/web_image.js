// Panels from ordinary web images (JPG/PNG/…): Wikimedia Commons files with their metadata, or any CORS-enabled URL.
// The panel keeps `web: {src, source, page, title, description, author, credit, license: {label, uri}, date, attribution}`.
const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const MAX_SIZE = 3000;  // ponytail: panel src is an in-memory data URL; raise for print-size exports

const COMMONS_PAGE_RE = /\/\/commons\.(?:m\.)?wikimedia\.org\/wiki\/(File:[^?#]+)/;
const COMMONS_UPLOAD_RE = /\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)/;
const IMAGE_EXT_RE = /\.(jpe?g|png|gif|webp|tiff?)$/i;

// "File:X" for a Commons file page, original or thumbnail URL; else null.
export function parseCommonsTitle(url) {
  const page = COMMONS_PAGE_RE.exec(url || "");
  if (page) return decodeURIComponent(page[1]).replace(/_/g, " ");
  const up = COMMONS_UPLOAD_RE.exec(url || "");
  return up ? "File:" + decodeURIComponent(up[1]).replace(/_/g, " ") : null;
}

export function isWebImageUrl(url) {
  if (parseCommonsTitle(url)) return true;
  try {
    return IMAGE_EXT_RE.test(new URL(url).pathname);
  } catch (e) {
    return false;
  }
}

// ponytail: regex strip is enough for Commons' simple extmetadata HTML; DOMParser if it isn't
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
export function stripHtml(s) {
  return String(s ?? "").replace(/<[^>]*>/g, "").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENTITIES[e])
    .replace(/\s+/g, " ").trim();
}

// imageinfo (with extmetadata) from the Commons API → the panel's `web` metadata (src is set by the caller).
export function commonsMeta(ii) {
  const m = (k) => stripHtml(ii.extmetadata?.[k]?.value);
  const author = m("Artist") || m("Credit");
  const license = m("LicenseShortName") ? { label: m("LicenseShortName"), uri: m("LicenseUrl") || null } : null;
  return {
    source: "Wikimedia Commons",
    page: ii.descriptionurl,
    title: m("ObjectName"),
    description: m("ImageDescription"),
    author,
    credit: m("Credit"),
    license,
    date: m("DateTimeOriginal"),
    // the usual Commons credit line
    attribution: [author, license?.label, "via Wikimedia Commons"].filter(Boolean).join(", "),
  };
}

async function fetchCommons(title) {
  const q = (params) => fetch(COMMONS_API + "?" + new URLSearchParams({
    action: "query", titles: title, prop: "imageinfo", format: "json", formatversion: 2, origin: "*", ...params,
  })).then((r) => r.json()).then((d) => d.query?.pages?.[0]);
  let p = await q({ iiprop: "size" });
  const ii0 = p?.imageinfo?.[0];
  if (!ii0) throw new Error(`${title} was not found on Wikimedia Commons.`);
  // A thumbnail is a JPEG/PNG even for TIFF, and at most MAX_SIZE wide (no larger than the original)
  p = await q({ iiprop: "url|mime|extmetadata", iiurlwidth: Math.min(ii0.width, MAX_SIZE) });
  const ii = p.imageinfo[0];
  return { src: ii.thumburl || ii.url, ...commonsMeta(ii) };
}

// `web` metadata for a URL: Commons files get theirs from the API; other URLs are used as they are.
export async function fetchWebImage(url) {
  const title = parseCommonsTitle(url);
  if (title) return fetchCommons(title);
  const u = new URL(url);
  return { src: url, source: u.hostname, page: url, title: decodeURIComponent(u.pathname.split("/").pop()) };
}

// Loads the image the way the exports need it (cross-origin, drawable to a canvas).
export function loadWebImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(/\.tiff?$/i.test(new URL(src).pathname)
      ? `Browsers can't display TIFF files. TIFFs on Wikimedia Commons work (Commons converts them); for other hosts, use a JPG or PNG.<br>${src}`
      : `Could not load <br>${src}<p>The server may not allow its images to be used by other sites (CORS), or the URL is not an image.
         Images on Wikimedia Commons always work.</p>`));
    img.src = src;
  });
}
