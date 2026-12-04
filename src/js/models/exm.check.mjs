// node src/js/models/exm.check.mjs
import assert from "node:assert";
import { scalebarsOf, defaultExmScalebar } from "./exm.js";

const sb = { show: true, length: 10, position: "bottomright", color: "FFFFFF" };
assert.deepEqual(scalebarsOf({ scalebar: sb, pixel_size_x: 0.5 }), [{ sb: { ...sb, suffix: "" }, pixel_size_x: 0.5 }]);
assert.deepEqual(scalebarsOf({ scalebar: { ...sb, show: false }, pixel_size_x: 0.5 }), []);
assert.deepEqual(scalebarsOf({ pixel_size_x: 0.5 }), []);
// factor 1 = not expanded
assert.equal(scalebarsOf({ scalebar: sb, pixel_size_x: 0.5, expansion_factor: 1, scalebar_exm: { show: true } }).length, 1);
// ExM: measured bar + pre-expansion bar; 2 µm pre-expansion = 8 µm measured at factor 4 -> pixel size / 4
const bars = scalebarsOf({ scalebar: sb, pixel_size_x: 0.5, expansion_factor: 4,
  scalebar_exm: { show: true, length: 2, position: "bottomleft" } });
assert.equal(bars.length, 2);
assert.equal(bars[0].sb.suffix, " (measured)");
assert.deepEqual(bars[1], { sb: { ...sb, length: 2, position: "bottomleft", show: true, suffix: " (pre-expansion)" }, pixel_size_x: 0.125 });
assert.equal(bars[1].sb.length / bars[1].pixel_size_x, 16);   // 2 µm pre-expansion = 16 px (= 8 µm measured)
// only the pre-expansion bar
assert.equal(scalebarsOf({ scalebar: { ...sb, show: false }, pixel_size_x: 0.5, expansion_factor: 4, scalebar_exm: { show: true, length: 2 } })[0].sb.suffix, " (pre-expansion)");
assert.deepEqual(defaultExmScalebar({ length: 10, position: "bottomright" }, 4), { show: true, length: 2, position: "bottomleft" });
assert.deepEqual(defaultExmScalebar({ length: 1, position: "topleft" }, 4.5), { show: true, length: 0.2, position: "topright" });
assert.equal(defaultExmScalebar(undefined, 4).length, 2);
console.log("ok");
