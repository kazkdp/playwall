// Potion Pour — the bubbling cauldron finished potions are thrown into, the
// glowing "potions brewed" count on its belly, and colour splats on the wall.
// Plain three.js meshes from @iwsdk/core; the game owns and disposes them.
import {
  Group, Mesh, LatheGeometry, CircleGeometry, TorusGeometry, CylinderGeometry,
  PlaneGeometry, Sprite, SpriteMaterial, MeshStandardMaterial, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace, Vector2, Vector3, Color, AdditiveBlending, DoubleSide,
} from '@iwsdk/core';
import { canvasTex, textures, rand } from '../kit.js';

const MOUTH_R = 0.15;

export function createCauldron(parent, spawn) {
  const root = new Group();
  parent.add(root);

  // Pot: a round-bellied iron lathe, mouth at y = 0
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 0.75;
    pts.push(new Vector2(0.02 + Math.sin(a) * 0.19, -0.19 + (1 - Math.cos(a)) * 0.095));
  }
  pts.push(new Vector2(MOUTH_R + 0.012, 0.0));
  const potGeo = new LatheGeometry(pts, 40);
  const potMat = new MeshStandardMaterial({ color: 0x1b1d2c, roughness: 0.55, metalness: 0.65, side: DoubleSide });
  const pot = new Mesh(potGeo, potMat);
  root.add(pot);

  const rimGeo = new TorusGeometry(MOUTH_R + 0.012, 0.014, 10, 40);
  const rimMat = new MeshStandardMaterial({ color: 0xd8a654, roughness: 0.3, metalness: 0.8, emissive: 0xffc870, emissiveIntensity: 0.15 });
  const rim = new Mesh(rimGeo, rimMat);
  rim.rotation.x = Math.PI / 2;
  root.add(rim);

  const legGeo = new CylinderGeometry(0.014, 0.022, 0.09, 10);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const leg = new Mesh(legGeo, potMat);
    leg.position.set(Math.cos(a) * 0.12, -0.2, Math.sin(a) * 0.12);
    root.add(leg);
  }

  // Glowing brew surface just below the rim
  const brewColor = new Color(0x6a4cff);
  const brewMat = new MeshBasicMaterial({ color: brewColor, toneMapped: false });
  const brew = new Mesh(new CircleGeometry(MOUTH_R, 40), brewMat);
  brew.rotation.x = -Math.PI / 2;
  brew.position.y = -0.03;
  root.add(brew);

  const glowMat = new SpriteMaterial({ map: textures().glow, color: brewColor, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const glow = new Sprite(glowMat);
  glow.scale.set(0.55, 0.42, 1);
  glow.position.y = 0.05;
  root.add(glow);

  // "Potions brewed" count on the cauldron's belly (brass on dark, faces the player)
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const countTex = new CanvasTexture(canvas);
  countTex.colorSpace = SRGBColorSpace;
  const countMat = new MeshBasicMaterial({ map: countTex, transparent: true, depthWrite: false, toneMapped: false });
  const countPlate = new Mesh(new PlaneGeometry(0.16, 0.08), countMat);
  countPlate.position.set(0, -0.105, 0.205);
  countPlate.rotation.x = -0.12;
  root.add(countPlate);
  function drawCount(n) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(10,10,28,0.85)';
    g.beginPath(); g.roundRect(8, 8, 240, 112, 40); g.fill();
    g.strokeStyle = '#d8a654'; g.lineWidth = 6; g.stroke();
    // little flask glyph
    g.fillStyle = '#00e5ff';
    g.beginPath(); g.arc(70, 76, 24, 0, Math.PI * 2); g.fill();
    g.fillRect(62, 30, 16, 30);
    g.fillStyle = '#ffe9b0';
    g.font = 'bold 76px system-ui, sans-serif';
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(String(n), 112, 70);
    countTex.needsUpdate = true;
  }
  drawCount(0);

  let bubbleT = 0;
  let plume = 0;      // 0..1 burst after a potion lands
  let erupt = 0;      // 0..1 big level-done eruption
  let eruptColors = [];
  let beckon = 0;     // 0..1 "throw them here" glow while potions wait
  const target = new Color(0x6a4cff);
  const _p = new Vector3();
  const _v = new Vector3();

  return {
    root,
    radius: MOUTH_R,
    // Mouth centre in the parent's coordinates
    mouth(out = new Vector3()) { return out.copy(root.position); },
    setPosition(x, y, z) { root.position.set(x, y, z); },
    setCount: drawCount,
    setBeckon(on) { beckon = on ? 1 : 0; },
    splash(hex) {
      target.lerp(new Color(hex), 0.75);
      plume = 1;
      for (let i = 0; i < 26; i++) {
        _v.set(rand(-0.35, 0.35), rand(0.6, 1.25), rand(-0.35, 0.35));
        spawn(_p.copy(root.position).add(_v.clone().multiplyScalar(0.05)), _v, i % 3 ? hex : 0xfff6d6, rand(1.0, 1.9), rand(0.55, 0.95), -1.6);
      }
    },
    erupt(colors) {
      eruptColors = colors.length ? colors : [0x6a4cff];
      erupt = 1;
    },
    update(dt, t) {
      brewColor.lerp(target, Math.min(1, dt * 3));
      plume = Math.max(0, plume - dt * 1.6);
      const pulse = beckon * (0.5 + 0.5 * Math.sin(t * 4));
      glowMat.opacity = 0.45 + plume * 0.5 + pulse * 0.35 + erupt * 0.5;
      glow.scale.set(0.55 + plume * 0.3 + pulse * 0.12 + erupt * 0.6, 0.42 + plume * 0.4 + pulse * 0.1 + erupt * 0.9, 1);
      brew.position.y = -0.03 + Math.sin(t * 2.3) * 0.004 + plume * 0.012;
      rimMat.emissiveIntensity = 0.15 + pulse * 0.5;

      bubbleT -= dt * (1 + plume * 4 + erupt * 10);
      if (bubbleT <= 0) {
        bubbleT = rand(0.12, 0.3);
        const a = Math.random() * Math.PI * 2, r = Math.random() * MOUTH_R * 0.8;
        _p.set(root.position.x + Math.cos(a) * r, root.position.y - 0.02, root.position.z + Math.sin(a) * r);
        _v.set(rand(-0.02, 0.02), rand(0.08, 0.18), rand(-0.02, 0.02));
        spawn(_p, _v, brewColor.getHex(), rand(0.9, 1.6), rand(0.4, 0.8), 0.05);
      }
      if (erupt > 0) {
        for (let i = 0; i < 3; i++) {
          _p.set(root.position.x + rand(-0.06, 0.06), root.position.y, root.position.z + rand(-0.06, 0.06));
          _v.set(rand(-0.3, 0.3), rand(1.0, 1.9), rand(-0.3, 0.3));
          spawn(_p, _v, eruptColors[Math.floor(Math.random() * eruptColors.length)], rand(1.0, 2.0), rand(0.7, 1.2), -1.4);
        }
        erupt = Math.max(0, erupt - dt * 0.6);
      }
    },
    dispose() {
      parent.remove(root);
      potGeo.dispose(); potMat.dispose(); rimGeo.dispose(); rimMat.dispose(); legGeo.dispose();
      brew.geometry.dispose(); brewMat.dispose(); glowMat.dispose();
      countPlate.geometry.dispose(); countMat.dispose(); countTex.dispose();
    },
  };
}

// Neon colour splats on the dark wall where a potion smashes.
function splatTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.22, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, d = w * rand(0.18, 0.36), r = w * rand(0.03, 0.09);
      g.beginPath(); g.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, r, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 4; i++) { // drips
      const x = w / 2 + rand(-0.18, 0.18) * w, len = rand(0.12, 0.3) * h, r = w * rand(0.018, 0.03);
      g.fillRect(x - r, h / 2, r * 2, len);
      g.beginPath(); g.arc(x, h / 2 + len, r * 1.4, 0, Math.PI * 2); g.fill();
    }
  });
}

export function createWallSplats(parent, max = 14) {
  const texs = [splatTexture(), splatTexture(), splatTexture()];
  const geo = new PlaneGeometry(1, 1);
  const list = [];
  return {
    add(x, y, hex) {
      if (list.length >= max) {
        const old = list.shift();
        parent.remove(old.mesh, old.halo); old.mat.dispose(); old.haloMat.dispose();
      }
      const mat = new MeshBasicMaterial({ map: texs[list.length % texs.length], color: hex, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const mesh = new Mesh(geo, mat);
      mesh.position.set(x, y, 0.004 + list.length * 0.0003);
      mesh.rotation.z = rand(-0.4, 0.4);
      mesh.renderOrder = 7;
      const haloMat = new MeshBasicMaterial({ map: textures().glow, color: hex, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const halo = new Mesh(geo, haloMat);
      halo.position.set(x, y, 0.006);
      halo.renderOrder = 8;
      parent.add(mesh, halo);
      list.push({ mesh, mat, halo, haloMat, age: 0, size: rand(0.26, 0.34) });
    },
    update(dt) {
      for (const s of list) {
        s.age += dt;
        const pop = Math.min(1, s.age / 0.12);
        s.mesh.scale.set(s.size * pop, s.size * pop * (1 + Math.min(0.25, s.age * 0.02)), 1);
        s.halo.scale.setScalar(s.size * 1.8 * (0.6 + 0.4 * pop));
        s.haloMat.opacity = Math.max(0, 0.9 - s.age * 0.7);
        s.mat.opacity = s.age < 22 ? 0.95 : Math.max(0, 0.95 - (s.age - 22) * 0.25);
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const s = list[i];
        if (s.mat.opacity <= 0) { parent.remove(s.mesh, s.halo); s.mat.dispose(); s.haloMat.dispose(); list.splice(i, 1); }
      }
    },
    dispose() {
      for (const s of list) { parent.remove(s.mesh, s.halo); s.mat.dispose(); s.haloMat.dispose(); }
      list.length = 0;
      geo.dispose();
      texs.forEach(t => t.dispose());
    },
  };
}
