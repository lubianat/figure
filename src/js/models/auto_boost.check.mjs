// node src/js/models/auto_boost.check.mjs
import assert from "node:assert";
import { autoBoost } from "./auto_boost.js";
const dim = new Uint8ClampedArray([10, 20, 30, 255, 100, 0, 0, 255]);
assert.deepEqual([...autoBoost(dim)], [20, 40, 60, 255, 200, 0, 0, 255]);
const bright = new Uint8ClampedArray([210, 0, 0, 255, 10, 10, 10, 255]);
assert.deepEqual([...autoBoost(bright)], [210, 0, 0, 255, 10, 10, 10, 255]);
assert.equal(autoBoost(new Uint8ClampedArray([150, 0, 0, 255]))[0], 255);  // clamps
console.log("ok");
