// node src/js/models/brightness.check.mjs
import assert from "node:assert";
import { scaleWindow, percentileWindow } from "./brightness.js";

const w = {min: 0, max: 255, start: 3, end: 255};
assert.equal(scaleWindow(w, 0.8).end, 205);                       // brighter
assert.equal(scaleWindow(scaleWindow(w, 0.8), 1.25).end, 255);    // and back
assert.equal(scaleWindow(w, 1.25).end, 255);                      // clamped to max
assert.equal(scaleWindow({...w, end: 4}, 0.8).end, 4);            // width >= 1
assert.equal(scaleWindow({min: 0, max: 1, start: 0.1, end: 0.5}, 0.8).end.toFixed(2), "0.42");  // floats
// auto contrast: 1000 values 0..999 -> 0.1% / 99.8% percentiles
const ramp = Uint16Array.from({length: 1000}, (_, i) => i);
assert.deepEqual(percentileWindow({min: 0, max: 65535, start: 0, end: 65535}, ramp), {min: 0, max: 65535, start: 0, end: 998});
const sparse = new Uint8Array(10000).fill(10); sparse.fill(200, 0, 5);   // 0.05% bright pixels: ignored
assert.deepEqual(percentileWindow({min: 0, max: 255, start: 0, end: 255}, sparse), {min: 0, max: 255, start: 10, end: 11});
assert.equal(percentileWindow({start: 0.5, end: 1}, Float32Array.from([0.2, NaN, 0.4])).start, Math.fround(0.2));
console.log("ok");
