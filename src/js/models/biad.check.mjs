import assert from "node:assert";
import { parseBiadUrl, fetchBiadMetadata } from "./biad.js";
const u = "https://livingobjects.ebi.ac.uk/bioimaging-integrator-data/S-BIAD4319/08f204b0-e150-48bc-a00d-f3c4df588484/e6c6dc32-cffd-45da-9647-8b07fb21b3f6.ome.zarr";
assert.deepEqual(parseBiadUrl(u), {accession:"S-BIAD4319", imageUuid:"08f204b0-e150-48bc-a00d-f3c4df588484", repUuid:"e6c6dc32-cffd-45da-9647-8b07fb21b3f6"});
assert.equal(parseBiadUrl("https://example.org/x.ome.zarr"), null);
const m = await fetchBiadMetadata(u);
console.log(JSON.stringify(m, null, 1).slice(0, 1500));
assert.equal(m.license.label, "CC0");
