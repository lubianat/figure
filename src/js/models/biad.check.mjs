import assert from "node:assert";
import { parseBiadUrl, fetchBiadMetadata, fileListRow } from "./biad.js";
const u = "https://livingobjects.ebi.ac.uk/bioimaging-integrator-data/S-BIAD4319/08f204b0-e150-48bc-a00d-f3c4df588484/e6c6dc32-cffd-45da-9647-8b07fb21b3f6.ome.zarr";
assert.deepEqual(parseBiadUrl(u), {accession:"S-BIAD4319", imageUuid:"08f204b0-e150-48bc-a00d-f3c4df588484", repUuid:"e6c6dc32-cffd-45da-9647-8b07fb21b3f6"});
assert.equal(parseBiadUrl("https://example.org/x.ome.zarr"), null);
// both naming styles of the file-list entry
assert.deepEqual(fileListRow({additional_metadata: [{name: "attributes_from_file_reference", value: {attributes: {A: "1"}}}]}), {A: "1"});
assert.deepEqual(fileListRow({additional_metadata: [{name: "attributes_from_file_reference_00dccbe5", value: {attributes: {Views: "v", Series: "0"}}},
  {name: "file_pattern", value: {}}]}), {Views: "v", Series: "0"});
assert.equal(fileListRow({}), null);
const u2 = "https://livingobjects.ebi.ac.uk/bioimaging-integrator-data/S-BIAD2095/7c83bb58-76a0-4f8c-9a39-9a7d77e82d10/c52a865a-0c45-448c-8696-b981b1792b6c.ome.zarr/0";
assert.deepEqual((await fetchBiadMetadata(u2)).file_list_row, {Views: "rcc6324_pfa_nhs-tub-npc-dna_20231121_fm_04", Series: "0"});
const m = await fetchBiadMetadata(u);
console.log(JSON.stringify(m, null, 1).slice(0, 1500));
assert.equal(m.license.label, "CC0");
