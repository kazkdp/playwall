import {
  Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion,
  Euler, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex } from '../kit.js';
import { CLAY, GOLD, TWIN } from './stages.js';

// One atlas. Tile UVs address an inset 128px cell; no texture swaps on damage.
function glazeAtlas() {
  return canvasTex(512, 512, g => {
    function path(color, lineWidth, ...points) {
      g.beginPath();
      for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
      g.strokeStyle = color;
      g.lineWidth = lineWidth;
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      g.save();
      g.translate((i % 4) * 128, Math.floor(i / 4) * 128);
      const clay = i === 1 || i === 4;
      const glaze = g.createLinearGradient(0, 0, 38, 128);
      glaze.addColorStop(0, clay ? '#ff8d54' : '#ffffff');
      glaze.addColorStop(.34, clay ? '#dd6231' : '#fcf7ea');
      glaze.addColorStop(1, clay ? '#9f361b' : '#b5c2d5');
      g.fillStyle = i === 2 ? '#194ab4' : i === 3 ? '#06bcae' : glaze;
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#4d160f26';
      for (let j = 0; j < (clay ? 460 : 72); j++) g.fillRect(Math.random() * 126, Math.random() * 126, 2, 2);
      g.lineWidth = 4;
      g.strokeStyle = i === 0 ? '#55516f66' : '#ffe4a5';
      g.strokeRect(12, 12, 104, 104);
      g.strokeStyle = '#ffffff80';
      g.strokeRect(16, 16, 96, 96);
      if (i === 2) {
        const seam = [0, 64, 27, 59, 41, 75, 78, 42, 88, 61, 128, 64];
        path('#ff9d06', 14, ...seam);
        path('#fff48d', 6, ...seam);
        path('#ffd349', 4, 54, 64, 58, 82, 76, 100);
        path('#ffd349', 4, 35, 64, 23, 36);
      } else if (i === 3) {
        for (const x of [46, 82]) {
          g.beginPath(); g.arc(x, 66, 25, 0, 2 * Math.PI);
          g.strokeStyle = '#133979'; g.lineWidth = 14; g.stroke();
          g.strokeStyle = '#fff7cf'; g.lineWidth = 7; g.stroke();
        }
      } else {
        // Hand-painted eight petal rosette / pressed brick stamp.
        g.save();
        g.translate(64, 64);
        for (let k = 0; k < (clay ? 4 : 8); k++) {
          g.rotate(Math.PI / (clay ? 2 : 4));
          g.beginPath(); g.moveTo(0, -6); g.quadraticCurveTo(-18, -20, 0, -42);
          g.quadraticCurveTo(18, -20, 0, -6);
          g.fillStyle = clay ? '#912f19a0' : '#45599066'; g.fill();
          path('#fff9debb', 2, 0, -10, 0, -27);
        }
        g.restore();
        if (i === 4) {
          const crack = [43, 0, 53, 35, 40, 42, 74, 67, 57, 88, 84, 128];
          path('#ffbe7e', 11, ...crack);
          path('#4c1b14', 7, ...crack);
          path('#502115', 5, 72, 67, 90, 59, 97, 36, 128, 30);
          path('#502115', 4, 60, 85, 37, 84, 0, 100);
        }
      }
      g.restore();
    }
  });
}

// Common per-pod scratch. Every batch is also present during shader warmup.
export function batchFactory(root, inside) {
  const pos = new Vector3(), scale = new Vector3(), rot = new Quaternion();
  const matrix = new Matrix4(), tint = new Color(), angles = new Euler();
  const batches = [];
  function batch(geometry, material, capacity, masked = true) {
    if (masked) Object.assign(material, inside);
    const mesh = new InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, tint);
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    root.add(mesh);
    batches.push(mesh);
    return function put(color, x, y, z, w, h = w, d = w, rz = 0, ry = 0, rx = 0, normal = null) {
      pos.set(x, y, z);
      scale.set(w, h, d);
      if (normal) rot.setFromUnitVectors(forward, normal);
      else rot.setFromEuler(angles.set(rx, ry, rz));
      mesh.setMatrixAt(mesh.count, matrix.compose(pos, rot, scale));
      mesh.setColorAt(mesh.count++, tint.setHex(color));
    };
  }
  const forward = new Vector3(0, 0, 1);
  function pair(geo, mat, n) {
    const room = batch(geo, mat, n, false), kiln = batch(geo, mat.clone(), n);
    return z => z < 0 ? kiln : room;
  }
  function frame(begin) {
    for (let i = 0; i < batches.length; i++) {
      const m = batches[i];
      if (begin) m.count = 0;
      else if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }
  return { batch, pair, frame };
}

export function ceramics(batch, emblem) {
  const atlas = glazeAtlas(), tiles = [];
  for (let cell = 0; cell < 5; cell++) {
    const geo = new RoundedBoxGeometry(1, 1, 1, 1, .092);
    const uv = geo.attributes.uv;
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, (cell % 4 + .025 + .95 * uv.getX(j)) / 4,
        1 - (Math.floor(cell / 4) + .975 - .95 * uv.getY(j)) / 4);
    }
    const roughness = cell === 1 || cell === 4 ? .93 : .32;
    tiles.push(batch(geo, new MeshStandardMaterial({ map: atlas, roughness }), 36));
  }
  return function paint(s, lift) {
    const d = s.size;
    for (let i = 0; i < 36; i++) {
      const t = s.tiles[i];
      if (!t.hp) continue;
      const clay = t.type === CLAY;
      const cell = clay && t.hp === 1 ? 4 : t.type;
      tiles[cell](cell === 0 ? t.color : 0xffffff, t.x, t.y + lift, t.z, d * .967, d * .967, clay ? .15 : .09);
      if (cell === TWIN) {
        for (let k = -1; k <= 1; k += 2) emblem(GOLD, t.x + k * d * .14, t.y + lift, t.z + .046, d * .192);
      }
    }
  };
}
