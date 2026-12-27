import { BufferGeometry, Float32BufferAttribute } from '@iwsdk/core';

// A board plus up to three glyphs from the same canvas. During play only
// these vertices change. No per-pop canvas repaint, texture upload or draw.
export function boardGeometry(w, h, width, height, atlasHeight) {
  const geometry = new BufferGeometry();
  const positions = new Float32BufferAttribute(new Float32Array(4 * 4 * 3), 3);
  const uvs = new Float32BufferAttribute(new Float32Array(4 * 4 * 2), 2);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('uv', uvs);
  const indices = [];
  for (let i = 0; i < 16; i += 4) indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
  geometry.setIndex(indices);
  let count = 0;
  function quad(x, y, dw, dh, sx, sy, sw, sh) {
    for (let j = 0; j < 4; j++) {
      const col = j % 2,
        row = j >> 1;
      positions.setXYZ(
        4 * count + j,
        ((x + dw * col) / width - 0.5) * w,
        (0.5 - (y + dh * row) / height) * h,
        count ? 0.0005 : 0,
      );
      uvs.setXY(4 * count + j, (sx + sw * col) / width, 1 - (sy + sh * row) / atlasHeight);
    }
    count++;
  }
  return {
    geometry,
    begin() {
      count = 0;
      quad(0, 0, width, height, 0, 0, width, height);
    },
    quad,
    end() {
      positions.needsUpdate = uvs.needsUpdate = true;
      geometry.setDrawRange(0, count * 6);
    },
  };
}
