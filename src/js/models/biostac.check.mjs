// node src/js/models/biostac.check.mjs  (reads the published index over HTTP)
import assert from "node:assert";
import { urlKey, lookupBiostac } from "./biostac.js";

assert.equal(urlKey("https://x/idr0054/Tonsil%201.zarr/"), "https://x/idr0054/Tonsil 1.zarr");
assert.equal(urlKey("https://x/a.zarr/0"), "https://x/a.zarr");

let requests = 0;
const f = globalThis.fetch;
globalThis.fetch = (...a) => (requests++, f(...a));
const t = await lookupBiostac("https://livingobjects.ebi.ac.uk/idr/share/ome2024-ngff-challenge/idr0054/Tonsil%201.zarr");
assert.equal(t.study, "idr0054");
assert.equal(t.organism, "Homo sapiens");
assert.deepEqual(t.license, { label: "CC-BY-4.0", uri: "https://creativecommons.org/licenses/by/4.0/" });
console.log("requests for first lookup:", requests);
const m = await lookupBiostac("https://livingobjects.ebi.ac.uk/bioimaging-01-pub/ebi-ngff-challenge-2024/9d53468d-2b49-4a43-98dd-c1838485fddd.zarr");
assert.equal(m.title, "Mouse CNS, mesoSPIM");
assert.equal(m.imaging_method, "selective plane illumination fluorescence microscopy");
assert.equal(await lookupBiostac("https://example.org/nope.zarr"), null);
console.log("requests total:", requests, "ok");
