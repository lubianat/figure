// Moving [h, w] tiles in and out of row-major region buffers (progressive Zarr rendering).

// Copy a [h, w] tile into a region buffer of width dstW at (x, y)
export function copyTile(dst, dstW, src, w, h, x, y) {
  for (let r = 0; r < h; r++) dst.set(src.subarray(r * w, r * w + w), (y + r) * dstW + x);
}

// Cut the [h, w] tile at (x, y) out of a region chunk {data, shape: [H, W]}
export function cutTile(chunk, x, y, w, h) {
  const W = chunk.shape.at(-1), out = new chunk.data.constructor(w * h);
  for (let r = 0; r < h; r++) out.set(chunk.data.subarray((y + r) * W + x, (y + r) * W + x + w), r * w);
  return {data: out, shape: [h, w], stride: [w, 1]};
}
