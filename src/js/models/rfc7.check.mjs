// node src/js/models/rfc7.check.mjs  (reads the examples from tiago.bio.br/rfc7-example)
import assert from "node:assert";
import { isRfc8Multiscale, fromRfc8, locatorPath, dtypeRange, locate, collectionImages } from "./rfc7.js";

const B = "https://tiago.bio.br/rfc7-example/data/";
const ome = async (n) => (await (await fetch(B + n + "/zarr.json")).json()).attributes.ome;

assert.equal(locatorPath({steps: [{type: "relative", path: "../rfc8_image.zarr/0"}, {type: "zarr"}]}), "../rfc8_image.zarr/0");
assert.equal(locatorPath({steps: [{type: "zarr", path: "./0"}]}), "0");
assert.equal(locatorPath({steps: [{type: "relative", path: "./"}, {type: "zarr", path: "0"}]}), "0");
assert.equal(locatorPath({steps: [{type: "relative", path: "../x.zarr/"}, {type: "zarr", path: "0"}]}), "../x.zarr/0");
// legacy_omero without channel elements: no empty omero block (it would skip the min/max read)
assert.equal(fromRfc8({type: "multiscale", coordinate_systems: [{axes: [{name: "y"}, {name: "x"}]}], data: [{ref: {steps: [{type: "zarr", path: "0"}]}}],
  traits: [{type: "https://example.org/legacy-omero#legacy_omero", channels: []}]}).omero, undefined);
// RFC-8 v3: the multiscale's own transformation, not just the first one
const ms = (cts) => fromRfc8({type: "multiscale", id: "m", coordinate_systems: [{axes: [{name: "y"}, {name: "x"}]}],
  data: [{ref: {steps: [{type: "zarr", path: "0"}]}}], coordinate_transformations: cts}).multiscale.datasets[0].coordinateTransformations[0].scale;
const idRef = (id) => ({steps: [{type: "id", id}]});
assert.deepEqual(ms([{type: "scale", scale: [9, 9], input: idRef("cs"), output: idRef("o")}, {type: "scale", scale: [2, 3], input: idRef("m"), output: idRef("cs")}]), [2, 3]);

// collections: locators, nesting, standalone JSON, cycles, unsupported nodes skipped
const B8 = "https://h.org/c.zarr/";
assert.deepEqual(locate({steps: [{type: "zarr", path: "./raw"}]}, B8), {url: "https://h.org/c.zarr/raw", json: false});
assert.deepEqual(locate({steps: [{type: "relative", path: "../g.json"}, {type: "json"}]}, B8), {url: "https://h.org/g.json", json: true});
assert.deepEqual(locate({steps: [{type: "relative", path: "../x.zarr"}, {type: "zarr", path: "s"}]}, B8), {url: "https://h.org/x.zarr/s", json: false});
assert.throws(() => locate(idRef("1"), B8));
const docs = {
  "https://h.org/g.json": {ome: {content: {type: "collection", id: "1", nodes: [
    {type: "multiscale", id: "2", ref: {steps: [{type: "relative", path: "./far.zarr"}, {type: "zarr"}]}},
    {type: "collection", id: "3", ref: {steps: [{type: "relative", path: "./c.zarr"}, {type: "zarr"}]}}]}}},   // cycle
};
const fetchJson = async (u) => { if (!docs[u]) throw new Error("404 " + u); return docs[u]; };
const root = {type: "collection", id: "1", nodes: [
  {type: "multiscale", id: "2", ref: {steps: [{type: "zarr", path: "raw"}]}},
  {type: "collection", id: "3", nodes: [{type: "multiscale", id: "4", ref: {steps: [{type: "zarr", path: "seg/nuclei"}]}}]},
  {type: "multiscale", id: "5", data: []},                                   // inline: skipped
  {type: "https://ex.org/x#table", id: "6"},                                 // custom: skipped
  {type: "collection", id: "7", ref: {steps: [{type: "relative", path: "../g.json"}, {type: "json"}]}},
]};
assert.deepEqual(await collectionImages(root, B8, fetchJson, ["https://h.org/c.zarr"]),
  ["https://h.org/c.zarr/raw", "https://h.org/c.zarr/seg/nuclei", "https://h.org/far.zarr"]);

assert.deepEqual(dtypeRange("uint8"), [0, 255]);
assert.deepEqual(dtypeRange("int16"), [-32768, 32767]);
assert.deepEqual(dtypeRange("float32"), [0, 1]);

const bio = await ome("rfc7_2_bio.zarr");
assert.ok(isRfc8Multiscale(bio));
const b = fromRfc8(bio.content);
assert.deepEqual(b.multiscale.datasets.map((d) => d.path), ["../rfc8_image.zarr/0", "../rfc8_image.zarr/1", "../rfc8_image.zarr/2"]);
assert.equal(b.multiscale.datasets[1].coordinateTransformations[0].scale[3], 0.3603981534640209 * 2);
assert.deepEqual(b.rfc7.channels.map((c) => c.name), ["LaminB1", "Dapi"]);
assert.equal(b.rfc7.channels[1].bio.entities[0].name, "DAPI");
assert.equal(b.rfc7.channels[1].bio.channel, undefined);
assert.equal(b.omero, undefined);

const rgb = fromRfc8((await ome("rfc7_cmu1_srgb.zarr")).content);
assert.deepEqual(rgb.rfc7.color, {components: [0, 1, 2], color_space: "srgb"});
assert.deepEqual(rgb.omero.channels.map((c) => c.color), ["FF0000", "00FF00", "0000FF"]);

const mock = fromRfc8((await ome("mock_ablation.zarr")).content);
assert.deepEqual(mock.omero.channels.map((c) => c.label), ["GCaMP3", "Transmitted light"]);

const halo = fromRfc8((await ome("rfc7_halotag.zarr")).content);   // implicit unary axis: referenced_axes []
assert.equal(halo.rfc7.channels.length, 1);
assert.deepEqual(halo.rfc7.channels[0].bio.labeling, ["genetically-encoded", "dye"]);
assert.equal(isRfc8Multiscale({multiscales: []}), false);
console.log("ok");
