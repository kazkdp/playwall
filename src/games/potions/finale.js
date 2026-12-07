// Potion Pour — level-complete finale visuals on the dark wall: a glow that
// builds behind the spinning ring of finished potions, then colour rings that
// sweep out across the wall when the potions burst. The game moves the bottles.
import {
  Mesh, RingGeometry, PlaneGeometry, MeshBasicMaterial, PointLight, AdditiveBlending,
} from '@iwsdk/core';
import { textures } from '../kit.js';

export function createFinale(parent, pw, ph) {
  const glowMat = new MeshBasicMaterial({ map: textures().glow, color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const glow = new Mesh(new PlaneGeometry(1, 1), glowMat);
  glow.renderOrder = 8;
  glow.visible = false;
  parent.add(glow);

  const light = new PointLight(0xffffff, 0, 2.2, 1.6);
  parent.add(light);

  const ringGeo = new RingGeometry(0.46, 0.5, 64);
  const rings = [];
  const reach = Math.hypot(pw, ph) * 0.75;
  let flash = 0;

  function clearRings() {
    for (const r of rings) { parent.remove(r.mesh); r.mat.dispose(); }
    rings.length = 0;
  }

  return {
    // Glow on the wall behind the ring: k in 0..1, colour follows the potions
    charge(x, y, k, hex) {
      glow.visible = k > 0.001;
      glow.position.set(x, y, 0.006);
      glow.scale.setScalar(0.4 + k * 0.9);
      glowMat.color.setHex(hex);
      glowMat.opacity = k * 0.75;
    },
    burst(x, y, z, colors) {
      clearRings();
      colors.forEach((hex, i) => {
        const mat = new MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
        const mesh = new Mesh(ringGeo, mat);
        mesh.position.set(x, y, 0.007 + i * 0.0004);
        mesh.renderOrder = 9;
        mesh.scale.setScalar(0.01);
        parent.add(mesh);
        rings.push({ mesh, mat, t: -i * 0.12 });
      });
      light.position.set(x, y, z + 0.1);
      light.color.setHex(colors[0] ?? 0xffffff);
      flash = 1;
    },
    update(dt) {
      for (const r of rings) {
        r.t += dt;
        if (r.t < 0) continue;
        const k = Math.min(1, r.t / 1.5);
        const e = 1 - Math.pow(1 - k, 3);
        r.mesh.scale.setScalar(0.05 + e * reach);
        r.mat.opacity = 0.9 * (1 - k);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        if (rings[i].t >= 1.5) { parent.remove(rings[i].mesh); rings[i].mat.dispose(); rings.splice(i, 1); }
      }
      flash = Math.max(0, flash - dt * 1.6);
      light.intensity = flash * 6;
      if (flash > 0) { glowMat.opacity = Math.max(glowMat.opacity * (1 - dt * 2), 0); }
    },
    reset() {
      clearRings();
      glow.visible = false;
      glowMat.opacity = 0;
      flash = 0;
      light.intensity = 0;
    },
    dispose() {
      clearRings();
      parent.remove(glow, light);
      glow.geometry.dispose();
      glowMat.dispose();
      ringGeo.dispose();
    },
  };
}
