// node src/js/views/figure_export.check.mjs
import assert from "node:assert";
import { layoutText } from "./figure_export.js";

const segs = [{text: "ab"}, {text: "c"}], measure = s => s.text.length * 10;  // 10pt per char
const at = (align, rot) => layoutText({segs, x: 100, y: 50, size: 10, align, rot}, measure)
    .map(s => [Math.round(s.x), Math.round(s.y)]);
assert.deepStrictEqual(at("left", 0), [[100, 58], [120, 58]]);      // baseline 0.8 * size below the top
assert.deepStrictEqual(at("right", 0), [[70, 58], [90, 58]]);
assert.deepStrictEqual(at("center", 0), [[85, 58], [105, 58]]);
assert.deepStrictEqual(at("center", -90), [[108, 65], [108, 45]]);  // leftvert: reads upwards, top faces left
assert.deepStrictEqual(at("center", 90), [[92, 35], [92, 55]]);     // rightvert: reads downwards
console.log("ok");
