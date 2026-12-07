// node src/js/models/commons.check.mjs  (hits the BioStudies API for the author list)
import assert from "node:assert";
import { licenseTemplate, commonsFileName, commonsUploadUrl, fileListTable } from "./commons.js";
import { fetchStudyAuthors } from "./biad.js";

assert.equal(licenseTemplate("https://creativecommons.org/publicdomain/zero/1.0/"), "{{Cc-zero}}");
assert.equal(licenseTemplate("https://creativecommons.org/licenses/by/4.0/"), "{{Cc-by-4.0}}");
assert.equal(licenseTemplate("https://creativecommons.org/licenses/by-sa/3.0/"), "{{Cc-by-sa-3.0}}");
assert.equal(licenseTemplate("https://creativecommons.org/licenses/by-nc/4.0/"), null);
assert.equal(licenseTemplate("https://creativecommons.org/licenses/by-nd/4.0/"), null);
assert.equal(licenseTemplate(undefined), null);
assert.equal(commonsFileName(null, 'a/b:c?'), "a_b_c_.png");
assert.equal(fileListTable({}), "");
assert.match(fileListTable({a: "x|y", b: "", c: 0}), /\| <nowiki>a<\/nowiki> \|\| <nowiki>x\|y<\/nowiki>\n\|-\n\| <nowiki>c<\/nowiki> \|\| <nowiki>0<\/nowiki>\n\|\}/);

const biad = {
  accession: "S-BIAD4319", doi: "10.6019/S-BIAD4319", release_date: "2026-10-28",
  study_title: "PollenGEO - The Smithsonian palynology collection",
  image_label: "S-PLE-E2887_Ruellia hankeana_15-1_DIC_SG",
  file_path: ["SG-SPLS-PLE-E2887/S-PLE-E2887_Ruellia hankeana_15-1_DIC_SG.ome.zarr.zip"],
  file_list_row: { species: "Ruellia haenkeana", microscope: "Zeiss_Axioscope" },
  license: { label: "CC0", uri: "https://creativecommons.org/publicdomain/zero/1.0/" },
  links: { study: "https://www.ebi.ac.uk/biostudies/BioImages/studies/S-BIAD4319" },
};
const authors = await fetchStudyAuthors("S-BIAD4319");
assert.match(authors, /^Carlos Jaramillo, .*et al/);
const url = new URL(commonsUploadUrl(biad, authors));
assert.equal(url.searchParams.get("wpDestFile"), "S-PLE-E2887_Ruellia hankeana_15-1_DIC_SG (S-BIAD4319).png");
assert.match(url.searchParams.get("wpUploadDescription"), /\{\{Cc-zero\}\}\n\n\[\[Category:Images from BioImage Archive\]\]\n$/);
assert.match(url.searchParams.get("wpUploadDescription"), /\}\}\n\n=== BioImage Archive file list ===[^]*\|\}\n\n==\{\{int:license-header/);
const huge = commonsUploadUrl({...biad, file_list_row: {big: "x".repeat(9000)}}, authors);
assert.ok(huge.length < 7900 && !huge.includes("file+list"));
console.log(url.href.length, "chars");
