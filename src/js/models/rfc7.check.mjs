// node src/js/models/rfc7.check.mjs  (reads the examples from tiago.bio.br/rfc7-example)
import assert from "node:assert";
import { isRfc8Multiscale, fromRfc8, locatorPath, dtypeRange } from "./rfc7.js";

const B = "https://tiago.bio.br/rfc7-example/data/";
const ome = async (n) => (await (await fetch(B + n + "/zarr.json")).json()).attributes.ome;

assert.equal(locatorPath({steps: [{type: "relative", path: "../rfc8_image.zarr/0"}, {type: "zarr"}]}), "../rfc8_image.zarr/0");
assert.equal(locatorPath({steps: [{type: "zarr", path: "./0"}]}), "0");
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
