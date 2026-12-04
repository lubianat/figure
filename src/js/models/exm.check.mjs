// node src/js/models/exm.check.mjs
import assert from "node:assert";
import { scalebarsOf, niceLength } from "./exm.js";

const sb = { show: true, length: 10, position: "bottomright", color: "FFFFFF", margin: 10, height: 3, font_size: 10, show_label: true };
assert.deepEqual(scalebarsOf({ scalebar: sb, pixel_size_x: 0.5 }), [{ sb: { ...sb, suffix: "" }, pixel_size_x: 0.5 }]);
assert.deepEqual(scalebarsOf({ scalebar: { ...sb, show: false }, pixel_size_x: 0.5, expansion_factor: 4 }), []);
assert.deepEqual(scalebarsOf({ pixel_size_x: 0.5 }), []);
assert.equal(scalebarsOf({ scalebar: sb, pixel_size_x: 0.5, expansion_factor: 1 }).length, 1);   // 1 = not expanded
// ExM: measured bar + pre-expansion bar, same corner, stacked; 2.5 µm pre-expansion = 10 µm measured at factor 4
const [m, pre] = scalebarsOf({ scalebar: sb, pixel_size_x: 0.5, expansion_factor: 4 });
assert.equal(m.sb.suffix, " (expanded)");
assert.deepEqual(pre, { sb: { ...sb, length: 2.5, stack: 21, suffix: "", edge: true }, pixel_size_x: 0.125 });
assert.equal(pre.sb.length / pre.pixel_size_x, m.sb.length / m.pixel_size_x);   // same on-screen width here
assert.equal(scalebarsOf({ scalebar: { ...sb, show_label: false }, pixel_size_x: 0.5, expansion_factor: 4 })[1].sb.stack, 7);
assert.deepEqual([10 / 4.5, 1 / 4, 50 / 4, 7, 0.3].map(niceLength), [2, 0.25, 10, 5, 0.25]);
console.log("ok");
