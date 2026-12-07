// Sand Carve: the little cave behind the sand (Kas, 2026-12-07, "idea three").
// Dug holes are not flat: they open into a small cave world a hand's depth
// behind the wall. Lean in close and look through a channel to see glowing
// roots, crystals, gems buried deeper down, and a sleeping creature that
// stirs when you free a gem and wakes up happy when a level is done.
//
// How it stays inside the board: a game-owned stencil bit (0x80). An
// invisible, front-facing plane over the board writes only that bit, and
// every cave material is drawn only where it is set. So the cave is never
// seen past the board's edge, and never from behind a free-standing wall.
// The play system's unfold/collapse window (clipToWindow, core) overwrites
// game materials' stencil state while the game opens and closes; while it
// does (material.userData.pwClip), the cave leaves it alone, and it puts its
// own state back once the window is gone. Custom on purpose: the SDK has no
// portal/stencil component (see glass-wall.js).
import {
  Group, Mesh, Points, PlaneGeometry, SphereGeometry, ConeGeometry, OctahedronGeometry,
  TubeGeometry, TorusGeometry, BufferGeometry, BufferAttribute, CatmullRomCurve3, Vector3, Color,
  MeshBasicMaterial, MeshStandardMaterial, PointsMaterial, AdditiveBlending, FrontSide, BackSide,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { canvasTex, textures } from '../kit.js';

export const CAVE_BIT = 0x80;
const MASK_ORDER = -60, CAVE_ORDER = -40, GLOW_ORDER = -30;

// Small seeded random, so each level's cave is laid out the same every time.
function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rockTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2a2131';
    g.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 90; i++) {           // soft boulders
      const x = r() * w, y = r() * h, s = 14 + r() * 40;
      const gr = g.createRadialGradient(x - s * .25, y - s * .3, 1, x, y, s);
      gr.addColorStop(0, `rgba(92, 76, 104, ${.18 + r() * .2})`);
      gr.addColorStop(1, 'rgba(20, 14, 26, 0)');
      g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    g.strokeStyle = 'rgba(12, 8, 16, .28)'; g.lineWidth = 2;   // strata
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      const y0 = (k + .5) * h / 4;
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x * .03 + k * 2) * 12 + (r() - .5) * 3);
      g.stroke();
    }
    for (let i = 0; i < 260; i++) {           // mineral specks
      g.fillStyle = r() < .3 ? 'rgba(150, 230, 255, .5)' : 'rgba(255, 220, 170, .22)';
      g.fillRect(r() * w, r() * h, 1.5, 1.5);
    }
  });
}

function zzzTexture() {
  return canvasTex(64, 64, g => {
    g.fillStyle = '#fff'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('z', 32, 34);
  });
}

// layout: { boardW, boardH, boardCenterY }. parent: the game's wall group.
export function createCave({ parent, layout }) {
  const W = layout.boardW * 0.96, H = layout.boardH * 0.985;
  const cx = 0, cy = layout.boardCenterY - layout.boardH * 0.005;
  const D = Math.max(0.16, Math.min(0.3, H * 0.4));       // how deep the cave goes
  const x0 = cx - W / 2, x1 = cx + W / 2, y0 = cy - H / 2, y1 = cy + H / 2;
  const S = Math.min(W, H);                                // scale for the contents

  const group = new Group();
  group.name = 'sandcarve-cave';
  parent.add(group);
  const disposables = [];
  const own = (...xs) => { disposables.push(...xs); return xs[0]; };
  const caveMats = [];
  const mat = m => { caveMats.push(m); disposables.push(m); return m; };

  // --- the mask: writes CAVE_BIT where the board is (front side only) ---
  const maskMat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: FrontSide });
  disposables.push(maskMat);
  const mask = new Mesh(own(new PlaneGeometry(W, H)), maskMat);
  mask.position.set(cx, cy, 0.0);
  mask.renderOrder = MASK_ORDER;
  group.add(mask);

  function applyStencil() {
    if (!maskMat.userData.pwClip) {
      maskMat.stencilWrite = true; maskMat.stencilRef = CAVE_BIT; maskMat.stencilFunc = AlwaysStencilFunc;
      maskMat.stencilWriteMask = CAVE_BIT; maskMat.stencilFuncMask = 0xff;
      maskMat.stencilFail = maskMat.stencilZFail = maskMat.stencilZPass = ReplaceStencilOp;
    }
    for (const m of caveMats) {
      if (m.userData.pwClip) continue;
      m.stencilWrite = true; m.stencilRef = CAVE_BIT; m.stencilFunc = EqualStencilFunc;
      m.stencilFuncMask = CAVE_BIT; m.stencilWriteMask = 0;
      m.stencilFail = m.stencilZFail = m.stencilZPass = KeepStencilOp;
    }
  }

  // --- the rock shell: back wall, floor, ceiling and sides ---
  const rockTex = own(rockTexture());
  const rockBack = mat(new MeshBasicMaterial({ map: rockTex, color: 0xb8a8c8, toneMapped: false }));
  const rockSide = mat(new MeshBasicMaterial({ map: rockTex, color: 0x7a6c88, toneMapped: false, side: BackSide }));
  const shell = new Group();
  group.add(shell);
  const back = new Mesh(own(new PlaneGeometry(W, H)), rockBack);
  back.position.set(cx, cy, -D);
  shell.add(back);
  // Sides as the inside of a box with no front: one plane per side, facing in.
  const side = (w, h, pos, rotX, rotY) => {
    const m = new Mesh(own(new PlaneGeometry(w, h)), rockSide);
    m.position.copy(pos); m.rotation.set(rotX, rotY, 0);
    shell.add(m);
  };
  side(W, D, new Vector3(cx, y0, -D / 2), Math.PI / 2, 0);     // floor (BackSide: faces up)
  side(W, D, new Vector3(cx, y1, -D / 2), -Math.PI / 2, 0);    // ceiling
  side(D, H, new Vector3(x0, cy, -D / 2), 0, -Math.PI / 2);    // left
  side(D, H, new Vector3(x1, cy, -D / 2), 0, Math.PI / 2);     // right
  shell.traverse(o => { if (o.isMesh) o.renderOrder = CAVE_ORDER; });

  // --- per-level decor: roots, crystals, deep gems, light pools ---
  let decor = null;
  const decorDisposables = [];
  const glowMats = [];      // { m, base, ph, sp } pulsing light pools and root tips
  const deepGems = [];      // { mesh, ph }
  const glowTex = textures().glow;

  function buildDecor(levelIndex, accent) {
    if (decor) {
      group.remove(decor);
      for (const d of decorDisposables.splice(0)) d.dispose();
      const keep = new Set(caveMats.filter(m => !m.userData.decor));
      caveMats.length = 0; caveMats.push(...keep);
      glowMats.length = 0; deepGems.length = 0;
    }
    decor = new Group();
    group.add(decor);
    const r = rng(levelIndex * 31 + 5);
    const dmat = m => { m.userData.decor = true; caveMats.push(m); decorDisposables.push(m); return m; };
    const dgeo = g => { decorDisposables.push(g); return g; };
    const accentC = new Color(accent);
    const rootC = new Color(0x7dffcf).lerp(accentC, .25);

    // Glowing roots hanging from the ceiling, curling down the back wall.
    const rootMat = dmat(new MeshBasicMaterial({ color: rootC, toneMapped: false }));
    const nRoots = 4 + Math.floor(r() * 3);
    for (let i = 0; i < nRoots; i++) {
      const x = x0 + W * (.08 + .84 * (i + r() * .6) / nRoots);
      const z = -D * (.55 + r() * .4), len = H * (.18 + r() * .3);
      const pts = [];
      for (let k = 0; k <= 5; k++) {
        const u = k / 5;
        pts.push(new Vector3(x + Math.sin(u * 3 + i) * S * .03 * u, y1 - len * u, z + Math.cos(u * 2 + i) * D * .08 * u));
      }
      const tube = new Mesh(dgeo(new TubeGeometry(new CatmullRomCurve3(pts), 20, S * (.007 + r() * .004), 5, false)), rootMat);
      tube.renderOrder = CAVE_ORDER;
      decor.add(tube);
      const tipM = dmat(new MeshBasicMaterial({ map: glowTex, color: rootC, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
      const tip = new Mesh(dgeo(new PlaneGeometry(S * .12, S * .12)), tipM);
      tip.position.copy(pts[5]).setZ(pts[5].z + .004);
      tip.renderOrder = GLOW_ORDER;
      decor.add(tip);
      glowMats.push({ m: tipM, base: 1, ph: r() * 6, sp: .8 + r() });
    }

    // Crystal clusters on the floor and walls, in the level's colour and a cool cyan.
    const crysCols = [accentC, new Color(0x7cf7ff), new Color(0xc79bff)];
    const nClusters = 5 + Math.floor(r() * 3);
    for (let i = 0; i < nClusters; i++) {
      const col = crysCols[i % crysCols.length];
      const cm = dmat(new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .9, roughness: .25, metalness: .1, flatShading: true }));
      const cluster = new Group();
      const onFloor = i % 3 !== 2;
      const x = x0 + W * (.06 + r() * .88), z = -D * (.2 + r() * .72);
      if (onFloor) cluster.position.set(x, y0, z);
      else { cluster.position.set(r() < .5 ? x0 : x1, y0 + H * (.25 + r() * .5), z); cluster.rotation.z = cluster.position.x < cx ? -Math.PI / 2 : Math.PI / 2; }
      const n = 2 + Math.floor(r() * 3), size = S * (.05 + r() * .04);
      for (let k = 0; k < n; k++) {
        const h = size * (.7 + r() * .9);
        const c = new Mesh(dgeo(new ConeGeometry(h * .22, h, 5)), cm);
        c.position.set((r() - .5) * size * .7, h * .4, (r() - .5) * size * .5);
        c.rotation.set((r() - .5) * .8, r() * 3, (r() - .5) * .8);
        c.renderOrder = CAVE_ORDER;
        cluster.add(c);
      }
      decor.add(cluster);
      // a soft pool of light on the rock behind it
      const pm = dmat(new MeshBasicMaterial({ map: glowTex, color: col, transparent: true, opacity: .55, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
      const pool = new Mesh(dgeo(new PlaneGeometry(size * 5, size * 5)), pm);
      if (onFloor) pool.position.set(x, y0 + size * .9, -D + .003);
      else pool.position.copy(cluster.position).setZ(-D + .003);
      pool.renderOrder = GLOW_ORDER;
      decor.add(pool);
      glowMats.push({ m: pm, base: .55, ph: r() * 6, sp: .5 + r() * .5 });
    }

    // Gems buried deeper down, glinting in the back wall.
    const gemCols = [0xff6fae, 0x7cf7ff, 0xffe066, 0x8cff8a, accent];
    const nGems = 3 + Math.floor(r() * 3);
    for (let i = 0; i < nGems; i++) {
      const col = new Color(gemCols[i % gemCols.length]);
      const gm = dmat(new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .7, roughness: .15, metalness: .2, flatShading: true }));
      const gem = new Mesh(dgeo(new OctahedronGeometry(S * (.018 + r() * .012))), gm);
      gem.position.set(x0 + W * (.08 + r() * .84), y0 + H * (.08 + r() * .6), -D + .006);
      gem.scale.set(1, 1.3, .6);
      gem.rotation.z = r() * 3;
      gem.renderOrder = CAVE_ORDER;
      decor.add(gem);
      deepGems.push({ mesh: gem, mat: gm, ph: r() * 6 });
    }
  }

  // --- the sleeping creature: a round, soft cave-mole, curled up on the floor ---
  const R = S * .075;
  const critter = new Group();
  const body = mat(new MeshStandardMaterial({ color: 0xc9b8ff, emissive: 0x5a3fa0, emissiveIntensity: .45, roughness: .9 }));
  const dark = mat(new MeshBasicMaterial({ color: 0x1a1024, toneMapped: false }));
  const cheekM = mat(new MeshBasicMaterial({ color: 0xff8fc0, transparent: true, opacity: .8, toneMapped: false }));
  const shine = mat(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  const torso = new Mesh(own(new SphereGeometry(R, 20, 14)), body);
  torso.scale.set(1.15, .85, .9);
  critter.add(torso);
  for (const s of [-1, 1]) {
    const ear = new Mesh(own(new SphereGeometry(R * .32, 10, 8)), body);
    ear.position.set(s * R * .62, R * .62, -R * .1); ear.scale.set(1, .7, .5);
    critter.add(ear);
    const cheek = new Mesh(own(new SphereGeometry(R * .14, 8, 6)), cheekM);
    cheek.position.set(s * R * .55, -R * .12, R * .72); cheek.scale.set(1, .6, .3);
    critter.add(cheek);
  }
  // closed eyes: little arcs; open eyes: dark beads with a shine
  const eyesClosed = new Group(), eyesOpen = new Group();
  for (const s of [-1, 1]) {
    const arc = new Mesh(own(new TorusGeometry(R * .13, R * .028, 4, 10, Math.PI)), dark);
    arc.position.set(s * R * .34, R * .1, R * .8); arc.rotation.z = Math.PI;
    eyesClosed.add(arc);
    const bead = new Mesh(own(new SphereGeometry(R * .13, 10, 8)), dark);
    bead.position.set(s * R * .34, R * .1, R * .74);
    const dot = new Mesh(own(new SphereGeometry(R * .04, 6, 4)), shine);
    dot.position.set(R * .04, R * .05, R * .11);
    bead.add(dot);
    eyesOpen.add(bead);
  }
  eyesOpen.visible = false;
  critter.add(eyesClosed, eyesOpen);
  critter.traverse(o => { if (o.isMesh) o.renderOrder = CAVE_ORDER; });
  critter.position.set(cx + W * .18, y0 + R * .8, -D * .55);
  group.add(critter);
  const critterHome = critter.position.clone();

  // Zzz drifting up while it sleeps.
  const zTex = own(zzzTexture());
  const zMat = mat(new MeshBasicMaterial({ map: zTex, color: 0xe6dcff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  const zzz = [0, 1, 2].map(i => {
    const m = new Mesh(own(new PlaneGeometry(R * .7, R * .7)), zMat);
    m.renderOrder = GLOW_ORDER; group.add(m);
    return { m, ph: i / 3 };
  });

  // Drifting motes of light through the whole cave.
  const N = 50, pos = new Float32Array(N * 3), seeds = [];
  const mr = rng(99);
  for (let i = 0; i < N; i++) {
    seeds.push({ x: x0 + mr() * W, y: y0 + mr() * H, z: -D * (.1 + mr() * .85), sp: .004 + mr() * .01, ph: mr() * 6 });
  }
  const moteGeo = own(new BufferGeometry());
  moteGeo.setAttribute('position', new BufferAttribute(pos, 3));
  const moteMat = mat(new PointsMaterial({ map: glowTex, color: 0xbff6ff, size: S * .012, transparent: true, opacity: .8, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  const motes = new Points(moteGeo, moteMat);
  motes.renderOrder = GLOW_ORDER; motes.frustumCulled = false;
  group.add(motes);

  // --- creature moods ---
  let awakeT = 0, hopT = 0, cheerT = 0, lookX = 0;
  function stir(x = cx) {          // a gem was freed: it opens its eyes and looks
    awakeT = Math.max(awakeT, 2.4); hopT = .45;
    lookX = Math.max(-1, Math.min(1, (x - critter.position.x) / (W * .5)));
  }
  function cheer() {               // level done: wide awake, happy hops
    awakeT = Math.max(awakeT, 3.6); cheerT = 3.2; lookX = 0;
  }

  function update(dt, t) {
    applyStencil();
    for (const g of glowMats) g.m.opacity = g.base * (.65 + .35 * Math.sin(t * g.sp + g.ph));
    for (const g of deepGems) g.mat.emissiveIntensity = .5 + .5 * Math.pow(.5 + .5 * Math.sin(t * 1.3 + g.ph), 6);
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      let y = s.y + ((t * s.sp) % H);
      if (y > y1) y -= H;
      pos[i * 3] = s.x + Math.sin(t * .4 + s.ph) * .01; pos[i * 3 + 1] = y; pos[i * 3 + 2] = s.z;
    }
    moteGeo.attributes.position.needsUpdate = true;

    awakeT = Math.max(0, awakeT - dt);
    const awake = awakeT > 0;
    eyesOpen.visible = awake; eyesClosed.visible = !awake;
    // breathing while asleep, little hops when stirred or cheering
    const breath = awake ? 0 : Math.sin(t * 1.6) * .045;
    torso.scale.set(1.15 + breath * .5, .85 + breath, .9);
    let lift = 0;
    if (hopT > 0) { hopT = Math.max(0, hopT - dt); lift = Math.sin((1 - hopT / .45) * Math.PI) * R * .5; }
    if (cheerT > 0) { cheerT = Math.max(0, cheerT - dt); lift = Math.abs(Math.sin(cheerT * 7)) * R * .7; }
    critter.position.y = critterHome.y + lift;
    critter.rotation.y += ((awake ? lookX * .6 : 0) - critter.rotation.y) * Math.min(1, dt * 5);
    critter.rotation.z = awake ? 0 : Math.sin(t * .8) * .04;
    for (const z of zzz) {
      const u = (t * .22 + z.ph) % 1;
      z.m.position.set(critterHome.x + R * (.6 + u * .5 + Math.sin(u * 6) * .15), critterHome.y + R * (.7 + u * 2.2), critterHome.z + R * .3);
      z.m.scale.setScalar(.5 + u);
      z.m.visible = zMat.opacity > .02 && u > .05;
    }
    zMat.opacity += ((awake ? 0 : .85) - zMat.opacity) * Math.min(1, dt * 3);
  }

  applyStencil();

  return {
    group, depth: D,
    setLevel(levelIndex, accent = 0xffb74d) { buildDecor(levelIndex, accent); applyStencil(); },
    stir, cheer,
    get state() { return { awake: awakeT > 0, depth: D, roots: glowMats.length, gems: deepGems.length }; },
    update,
    dispose() {
      parent.remove(group);
      for (const d of decorDisposables.splice(0)) d.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
