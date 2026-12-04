// node src/js/models/brightness.check.mjs
import assert from "node:assert";
import { scaleWindow } from "./brightness.js";

const w = {min: 0, max: 255, start: 3, end: 255};
assert.equal(scaleWindow(w, 0.8).end, 205);                       // brighter
assert.equal(scaleWindow(scaleWindow(w, 0.8), 1.25).end, 255);    // and back
assert.equal(scaleWindow(w, 1.25).end, 255);                      // clamped to max
assert.equal(scaleWindow({...w, end: 4}, 0.8).end, 4);            // width >= 1
assert.equal(scaleWindow({min: 0, max: 1, start: 0.1, end: 0.5}, 0.8).end.toFixed(2), "0.42");  // floats
console.log("ok");
