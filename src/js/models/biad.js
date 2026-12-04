// BioImage Archive (BIA) metadata for panels loaded from BIA OME-Zarr URLs.
// ponytail: alpha API may change; endpoints kept here in one place.
const BIA_IMAGE_SEARCH = "https://alpha.bioimagearchive.org/search/v1/website/browse/image";
const BIOSTUDIES_STUDY = "https://www.ebi.ac.uk/biostudies/api/v1/studies/";
const BIOSTUDIES_PAGE = "https://www.ebi.ac.uk/biostudies/BioImages/studies/";

const BIAD_RE = /bioimaging-integrator-data\/(S-[A-Z]+\d+)\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.ome\.zarr/;

export function parseBiadUrl(url) {
  const m = BIAD_RE.exec(url || "");
  return m ? { accession: m[1], imageUuid: m[2], repUuid: m[3] } : null;
}

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

function studyOnly(accession) {
  return {
    accession,
    doi: `10.6019/${accession}`,
    links: { study: BIOSTUDIES_PAGE + accession },
  };
}

async function fromBioStudies(accession) {
  const s = await getJson(BIOSTUDIES_STUDY + accession);
  const attr = (list, name) => (list || []).find((a) => a.name === name);
  const lic = attr(s.section?.attributes, "License");
  return {
    ...studyOnly(accession),
    study_title: attr(s.attributes, "Title")?.value,
    release_date: attr(s.attributes, "ReleaseDate")?.value,
    license: lic && { label: lic.value, uri: lic.valqual?.find((q) => q.name === "URL")?.value },
  };
}

// "First Last, First Last, First Last, ''et al.''" from the study's author list (names only).
export async function fetchStudyAuthors(accession) {
  const s = await getJson(BIOSTUDIES_STUDY + accession);
  const names = [];
  const walk = (x) => (x || []).forEach((e) => {
    if (Array.isArray(e)) return walk(e);
    if ((e.type || "").toLowerCase() === "author") {
      const n = e.attributes?.find((a) => a.name === "Name")?.value;
      if (n) names.push(n);
    }
    walk(e.subsections);
  });
  walk(s.section?.subsections);
  return names.length > 3 ? names.slice(0, 3).join(", ") + ", ''et al.''" : names.join(", ");
}

// File-list columns of the image's source file(s). Newer entries are named
// "attributes_from_file_reference_<file uuid>", one per file reference: merge them.
export function fileListRow(hit) {
  const rows = (hit.additional_metadata || [])
    .filter((a) => a.name?.startsWith("attributes_from_file_reference") && a.value?.attributes)
    .map((a) => a.value.attributes);
  return rows.length ? Object.assign({}, ...rows) : null;
}

// Returns a plain object (stored on the panel JSON) or null for non-BIA URLs.
export async function fetchBiadMetadata(url) {
  const ids = parseBiadUrl(url);
  if (!ids) return null;
  try {
    const q = `${BIA_IMAGE_SEARCH}?query=${ids.imageUuid}&pagination.page_size=1`;
    const hit = (await getJson(q)).hits?.hits?.[0]?._source;
    if (!hit || hit.uuid !== ids.imageUuid) throw new Error("image not found");
    const extra = (name) => hit.additional_metadata?.find((a) => a.name === name)?.value;
    const rep = (hit.representation || []).find((r) => r.file_uri?.length && r.image_format !== ".ome.zarr");
    return {
      ...studyOnly(hit.accession_id || ids.accession),
      study_title: hit.study_title,
      dataset_title: hit.dataset_title,
      release_date: hit.study_release_date,
      license: hit.licence_details && { label: hit.licence_details.label, uri: hit.licence_details.uri },
      image_label: hit.label,
      file_path: hit.file_path,
      organism: (hit.organism_classification || []).map((o) => o.scientific_name).join(", "),
      imaging_method: (hit.imaging_method || []).join(", "),
      file_list_row: fileListRow(hit),
      links: { study: BIOSTUDIES_PAGE + ids.accession, download: rep?.file_uri?.[0] },
    };
  } catch (e) {
    console.warn("BIA image lookup failed, falling back to study metadata", e);
    try {
      return await fromBioStudies(ids.accession);
    } catch (e2) {
      console.warn("BioStudies lookup failed", e2);
      return studyOnly(ids.accession);
    }
  }
}
