// node src/js/models/collections.check.mjs
import assert from "node:assert";
import { sceneImages, fromV06, isTableUrl, tableCsvUrl, parseCsv, tableImages } from "./collections.js";

// 0.6 scene (shape of idr0050/4995115_scene.zarr): images from input/output paths, each once
const B = "https://h.org/s.zarr/";
assert.deepEqual(sceneImages({coordinateTransformations: [
  {input: {path: "a.zarr", name: "physical"}, output: {name: "stitched"}},
  {input: {path: "b.zarr/", name: "rotated"}, output: {name: "stitched"}},
  {input: {path: "a.zarr", name: "physical"}, output: {path: "../c.zarr", name: "x"}},
]}, B), ["https://h.org/s.zarr/a.zarr", "https://h.org/s.zarr/b.zarr", "https://h.org/c.zarr"]);

// 0.6 multiscale: axes from the datasets' output system, scale out of the sequence
const ax = [{name: "c"}, {name: "y"}, {name: "x"}];
const ms = fromV06({
  coordinateSystems: [{name: "rotated", axes: []}, {name: "physical", axes: ax}],
  coordinateTransformations: [{type: "rotation", input: {name: "physical"}, output: {name: "rotated"}}],
  datasets: [{path: "s0", coordinateTransformations: [{type: "sequence", input: {path: "s0"}, output: {name: "physical"},
    transformations: [{type: "scale", scale: [1, 0.5, 0.5]}, {type: "translation", translation: [0, 0, 0]}]}]}],
});
assert.deepEqual(ms.axes, ax);
assert.equal(ms.coordinateTransformations, undefined);
assert.deepEqual(ms.datasets[0].coordinateTransformations.find((t) => t.type === "scale").scale, [1, 0.5, 0.5]);
const v05 = {axes: ax, datasets: []};
assert.equal(fromV06(v05), v05);

// tables
assert.ok(isTableUrl("https://x.org/table.csv"));
assert.ok(isTableUrl("https://docs.google.com/spreadsheets/d/ID/edit?gid=0"));
assert.ok(!isTableUrl("https://x.org/img.zarr"));
assert.equal(tableCsvUrl("https://docs.google.com/spreadsheets/d/ID/edit?gid=12#gid=12"), "https://docs.google.com/spreadsheets/d/ID/export?format=csv&gid=12");
assert.equal(tableCsvUrl("https://x.org/t.csv"), "https://x.org/t.csv");
assert.deepEqual(parseCsv('a,b\r\n1,"x, ""y""\nz"\n\n'), [["a", "b"], ["1", 'x, "y"\nz']]);
assert.deepEqual(tableImages("OME-NGFF version,File Path,SizeX\n0.4,https://h/a.zarr,5\n0.4,https://h/b.zarr/,5\n0.4,,5\n"),
  ["https://h/a.zarr", "https://h/b.zarr"]);
assert.deepEqual(tableImages('uri,name,Description\nhttps://h/c.zarr/,c,"one, two"\nhttps://h/c.zarr/,c2,again\n'), ["https://h/c.zarr"]);
assert.throws(() => tableImages("name\nx\n"));

// live samples (network)
const live = async (u) => (await fetch(u)).text();
assert.ok(tableImages(await live("https://raw.githubusercontent.com/IDR/ome-ngff-samples/refs/heads/main/_data/table.csv")).length > 50);
assert.ok(tableImages(await live(tableCsvUrl("https://docs.google.com/spreadsheets/d/1trSQFm_4Nc42C_Fum8N_ZzEmPuML6ACKVmLlc862Rp8/edit?gid=0"))).length > 1);
const S = "https://livingobjects.ebi.ac.uk/idr/zarr/v0.6/idr0050/4995115_scene.zarr/";
assert.equal(sceneImages(JSON.parse(await live(S + "zarr.json")).attributes.ome.scene, S).length, 3);
console.log("ok");
