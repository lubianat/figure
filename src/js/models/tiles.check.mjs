// node src/js/models/tiles.check.mjs
import assert from "node:assert";
import { copyTile, cutTile } from "./tiles.js";

// a 5x3 region, filled from 4 uneven tiles, equals the original; cutting gives the tiles back
const W = 5, H = 3, region = Uint16Array.from({length: W * H}, (_, i) => i);
const chunk = {data: region, shape: [H, W]};
const tiles = [[0, 0, 3, 2], [3, 0, 2, 2], [0, 2, 3, 1], [3, 2, 2, 1]];
const out = new Uint16Array(W * H);
for (const [x, y, w, h] of tiles) copyTile(out, W, cutTile(chunk, x, y, w, h).data, w, h, x, y);
assert.deepEqual(out, region);
assert.deepEqual([...cutTile(chunk, 3, 1, 2, 2).data], [8, 9, 13, 14]);
assert.deepEqual(cutTile(chunk, 1, 1, 2, 1).shape, [1, 2]);
console.log("ok");
