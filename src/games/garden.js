// Little Garden (ported from vrtest garden.html). A drawer slides out of the
// bottom of the wall: a grassy tray with a raised flower bed and five seeds.
// Pinch the watering can to pick it up; it tips and pours on its own when the
// spout is over the bed (hands give us a position, not a wrist angle). Poke the
// sleepy cloud and it floats over the bed and rains. Every plant grows a step
// each time it gets enough water (seed, shoot, leaves, bud, flower). Flowers
// bring butterflies, which land on a finger held still. When all five bloom a
// seed packet pops up: touch it to sow new seeds. Endless, no score, no timer.
//
// Custom code, not SDK Grabbable: game modules get hand positions from the
// PlaySystem rather than ECS entities (same as Throw!), and the can has to
// auto-tilt, which a plain SDK grab cannot do.
//
// Garden-local coordinates match vrtest: x right, y up from the tray, z towards
// the player, units scaled by s.
import * as THREE from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, backdrop, sfx, clamp01, ease, easeOutBack, PENTA } from './kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BOARD = { w: .9, d: .56 };
const BED = { x: -.05, z: -.075, w: .66, d: .18, h: .056 };
const T = .018;
const SOIL_Y = BED.h - .009;
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const TULIP_COLORS = [0xff4f6d, 0xffca28, 0xb05cff, 0xff8a3d];
const TYPES = [
  { name: 'daisy', kind: 'flat', petals: 13, color: 0xffffff, tip: '#ffffff', base: '#f1e8ff', center: 0xffc928, centerR: .012, len: .03, wid: .0085, height: .15, open: .05 },
  { name: 'sunflower', kind: 'flat', petals: 17, color: 0xffc107, tip: '#ffd54f', base: '#f39c12', center: 0x5b3a1a, centerR: .02, len: .032, wid: .011, height: .22, open: -.05 },
  { name: 'tulip', kind: 'cup', color: 0xff4f6d, height: .15 },
  { name: 'cosmos', kind: 'flat', petals: 8, color: 0xff7eb6, tip: '#ffb3d6', base: '#e0468f', center: 0xffd54f, centerR: .009, len: .032, wid: .016, height: .18, open: .12 },
  { name: 'poppy', kind: 'flat', petals: 5, color: 0xff3b30, tip: '#ff6f61', base: '#c62828', center: 0x1b2318, centerR: .009, len: .028, wid: .026, height: .16, open: .45 },
];
const WING_COLS = [['#ff9800', '#ffd180', '#3e2723'], ['#4fc3f7', '#e1f5fe', '#1a237e'], ['#ffeb3b', '#fffde7', '#5d4037'], ['#f06292', '#fce4ec', '#4a148c'], ['#9ccc65', '#f1f8e9', '#1b5e20']];
const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function sunnySky(g, w, h) {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#8fd3ff'); s.addColorStop(.75, '#dff4ff'); s.addColorStop(1, '#f4fbe8');
  g.fillStyle = s; g.fillRect(0, 0, w, h);
  const sun = g.createRadialGradient(w * .82, h * .18, 4, w * .82, h * .18, w * .14);
  sun.addColorStop(0, 'rgba(255,244,170,1)'); sun.addColorStop(.35, 'rgba(255,236,140,.9)'); sun.addColorStop(1, 'rgba(255,236,140,0)');
  g.fillStyle = sun; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.92)';
  for (const [x, y, k] of [[.18, .2, 1], [.5, .12, .7], [.36, .34, .55]]) { const r = w * .035 * k; g.beginPath(); g.arc(w * x, h * y, r, 0, 7); g.arc(w * x + r * 1.1, h * y - r * .4, r * 1.25, 0, 7); g.arc(w * x + r * 2.3, h * y, r * .95, 0, 7); g.fill(); }
}

// Pod preview: sunny back wall, a flower that grows and blooms, a butterfly.
const preview = {
  back(g, w, h) {
    sunnySky(g, w, h);
    g.fillStyle = '#8fd16a'; g.beginPath(); g.ellipse(w * .3, h * 1.02, w * .6, h * .3, 0, 0, 7); g.fill();
    g.fillStyle = '#74c257'; g.beginPath(); g.ellipse(w * .85, h * 1.05, w * .5, h * .26, 0, 0, 7); g.fill();
  },
  build(group, { r, depth }) {
    const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .55 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(r * .22, r * .16, r * .26, 20), mat(0xd9825b));
    pot.position.set(0, -r * .62, depth * .5); group.add(pot);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(r * .02, r * .025, 1, 8).translate(0, .5, 0), mat(0x3f9b3a));
    stem.position.set(0, -r * .5, depth * .5); group.add(stem);
    const head = new THREE.Group(); group.add(head);
    const cols = [0xff7eb6, 0xffc107, 0xff5a5a];
    const petalMat = mat(cols[0]);
    for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(r * .1, 12, 8), petalMat); const a = i / 7 * Math.PI * 2; p.position.set(Math.cos(a) * r * .13, Math.sin(a) * r * .13, 0); p.scale.set(1, 1, .4); head.add(p); }
    const mid = new THREE.Mesh(new THREE.SphereGeometry(r * .08, 12, 8), mat(0xffd54f)); mid.position.z = r * .03; head.add(mid);
    const bfly = new THREE.Group(); group.add(bfly);
    const wing = new THREE.MeshStandardMaterial({ color: 0x4fc3f7, roughness: .5, side: THREE.DoubleSide });
    const wl = new THREE.Mesh(new THREE.CircleGeometry(r * .09, 12).translate(r * .09, 0, 0), wing), wr = wl.clone(); wr.scale.x = -1;
    bfly.add(wl, wr);
    return { update(dt, t) {
      const k = (t % 7) / 7, g = clamp01(k / .55), bloom = clamp01((k - .5) / .15) * (1 - clamp01((k - .93) / .07));
      const hgt = r * (.1 + .75 * ease(g)) * (1 - clamp01((k - .93) / .07)) + .001;
      stem.scale.y = hgt; head.position.set(Math.sin(t * 1.3) * r * .02, -r * .5 + hgt, depth * .5 + r * .05);
      head.scale.setScalar(Math.max(.001, easeOutBack(bloom)));
      petalMat.color.setHex(cols[Math.floor(t / 7) % cols.length]);
      bfly.visible = bloom > .9;
      bfly.position.set(Math.cos(t * .9) * r * .5, r * .3 + Math.sin(t * 1.7) * r * .15, depth * .6);
      const f = Math.sin(t * 20) * .9; wl.rotation.y = f; wr.rotation.y = -f;
    } };
  },
};

export default {
  id: 'garden', title: 'Little Garden', color: 0x69db7c, preview,
  icon(g, w, h) {
    g.fillStyle = '#3f9b3a'; g.fillRect(w * .47, h * .45, w * .06, h * .4);
    g.fillStyle = '#ff7eb6'; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.beginPath(); g.arc(w * .5 + Math.cos(a) * w * .13, h * .38 + Math.sin(a) * w * .13, w * .1, 0, 7); g.fill(); }
    g.fillStyle = '#ffd54f'; g.beginPath(); g.arc(w * .5, h * .38, w * .09, 0, 7); g.fill();
  },
  create({ PW, PH, group, fx }) {
    group.add(backdrop(PW, PH, (g, w, h) => {
      sunnySky(g, w, h);
      // soft hills and a little picket fence along the bottom
      g.fillStyle = '#a5dc86'; g.beginPath(); g.ellipse(w * .25, h * 1.08, w * .45, h * .34, 0, 0, 7); g.fill();
      g.fillStyle = '#8fd16a'; g.beginPath(); g.ellipse(w * .8, h * 1.1, w * .5, h * .32, 0, 0, 7); g.fill();
      const pw = w / 40;
      g.fillStyle = '#fffaf0'; g.strokeStyle = 'rgba(120,100,70,.25)'; g.lineWidth = 2;
      g.fillRect(0, h * .86, w, h * .018); g.fillRect(0, h * .93, w, h * .018);
      for (let x = pw * .3; x < w; x += pw * 1.6) { g.beginPath(); g.moveTo(x, h); g.lineTo(x, h * .82); g.lineTo(x + pw / 2, h * .8); g.lineTo(x + pw, h * .82); g.lineTo(x + pw, h); g.closePath(); g.fill(); g.stroke(); }
    }));

    // The tray scales with the wall: bigger walls get a bigger garden.
    const s = Math.max(.7, Math.min(1.35, PW / 1.0, (PH - .05) / .42));
    const root = new THREE.Group();
    root.scale.setScalar(s);
    const OPEN_Z = BOARD.d / 2 * s, ROOT_Y = -PH / 2 + .03;
    root.position.set(0, ROOT_Y, 0);
    group.add(root);
    const toWall = (v, out = V()) => out.copy(v).multiplyScalar(s).add(root.position);
    const toLocal = (x, y, z, out = V()) => out.set(x, y, z).sub(root.position).divideScalar(s);

    // ---------------- the drawer: grass tray with a wooden front ----------------
    const woodTex = canvasTex(256, 64, (g, w, h) => {
      g.fillStyle = '#c08a56'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(${90 + Math.random() * 40},${50 + Math.random() * 25},20,${.2 + Math.random() * .3})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + (Math.random() - .5) * 10, w * .7, y + (Math.random() - .5) * 10, w, y + (Math.random() - .5) * 6); g.stroke(); }
    });
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: .75 });
    const grassTex = canvasTex(512, 320, (g, w, h) => {
      g.fillStyle = '#7cc35a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 3000; i++) { g.fillStyle = `hsla(${95 + Math.random() * 20},55%,${35 + Math.random() * 22}%,.6)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 3 + Math.random() * 3); }
    });
    const tray = new THREE.Mesh(new THREE.BoxGeometry(BOARD.w, .035, BOARD.d), [woodMat, woodMat, new THREE.MeshStandardMaterial({ map: grassTex, roughness: .95 }), woodMat, woodMat, woodMat]);
    tray.position.y = -.0175; root.add(tray);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(BOARD.w + .02, .05, .02), woodMat); // the drawer front
    lip.position.set(0, -.01, BOARD.d / 2 + .01); root.add(lip);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.014, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffd28a, roughness: .4 }));
    knob.scale.z = .6; knob.position.set(0, -.01, BOARD.d / 2 + .024); root.add(knob);

    // ---------------- raised wooden bed ----------------
    const bed = new THREE.Group(); bed.position.set(BED.x, 0, BED.z); root.add(bed);
    for (const [w, d, x, z] of [[BED.w, T, 0, BED.d / 2 - T / 2], [BED.w, T, 0, -BED.d / 2 + T / 2], [T, BED.d - 2 * T, BED.w / 2 - T / 2, 0], [T, BED.d - 2 * T, -BED.w / 2 + T / 2, 0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, BED.h, d), woodMat); m.position.set(x, BED.h / 2, z); bed.add(m);
    }
    const soilTex = canvasTex(512, 160, (g, w, h) => {
      g.fillStyle = '#5a3b24'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { const r = Math.random() * 3 + .6; g.fillStyle = Math.random() < .5 ? `rgba(40,24,12,${.3 + Math.random() * .5})` : `rgba(130,92,60,${.2 + Math.random() * .4})`; g.fillRect(Math.random() * w, Math.random() * h, r, r); }
    });
    const soilSide = new THREE.MeshStandardMaterial({ color: 0x3d2716, roughness: 1 });
    const soil = new THREE.Mesh(new THREE.BoxGeometry(BED.w - 2 * T, SOIL_Y, BED.d - 2 * T), [soilSide, soilSide, new THREE.MeshStandardMaterial({ map: soilTex, roughness: 1 }), soilSide, soilSide, soilSide]);
    soil.position.y = SOIL_Y / 2; bed.add(soil);

    // grass tufts and pebbles
    {
      const blade = (a, tilt, hgt) => { const g = new THREE.ConeGeometry(.0028, hgt, 3); g.translate(0, hgt / 2, 0); g.rotateZ(tilt); g.rotateY(a); return g; };
      const tuftGeo = mergeGeometries([blade(0, .18, .022), blade(2.1, .25, .017), blade(4.2, .22, .019), blade(1, .05, .025)]);
      const spots = [];
      const busy = (x, z) => (Math.abs(x - BED.x) < BED.w / 2 + .02 && Math.abs(z - BED.z) < BED.d / 2 + .02) || Math.hypot(x - .3, z - .15) < .08 || Math.hypot(x + .36, z - .16) < .08;
      for (let i = 0; i < 400 && spots.length < 110; i++) { const x = (Math.random() - .5) * (BOARD.w - .05), z = (Math.random() - .5) * (BOARD.d - .05); if (!busy(x, z)) spots.push([x, z]); }
      const tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 }), spots.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
      spots.forEach(([x, z], i) => { m.compose(V(x, 0, z), q.setFromAxisAngle(V(0, 1, 0), Math.random() * 6.28), V().setScalar(.7 + Math.random() * .7)); tufts.setMatrixAt(i, m); tufts.setColorAt(i, c.setHSL(.27 + Math.random() * .06, .55, .32 + Math.random() * .12)); });
      root.add(tufts);
      const pebbleMat = new THREE.MeshStandardMaterial({ color: 0xb8b2a8, roughness: .6 });
      const pebbleGeo = new THREE.SphereGeometry(1, 12, 8);
      for (const [x, z, r] of [[.38, -.2, .014], [.4, -.17, .009], [-.4, -.22, .012], [.16, .2, .01], [.42, .05, .011]]) {
        const p = new THREE.Mesh(pebbleGeo, pebbleMat); p.scale.set(r * 1.2, r * .55, r); p.position.set(x, r * .25, z); p.rotation.y = Math.random() * 3; root.add(p);
      }
    }

    // ---------------- plants ----------------
    const leafGeo = (() => {
      const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(.35, .34, 1, 0); sh.quadraticCurveTo(.35, -.34, 0, 0);
      const g = new THREE.ShapeGeometry(sh, 8);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) + .3) / .6);
      g.rotateX(-Math.PI / 2); return g;
    })();
    const leafTex = canvasTex(128, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#2f7d32'); gr.addColorStop(1, '#6cc04a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(220,255,190,.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); g.lineWidth = 1.2; for (let i = 1; i < 6; i++) { const x = i / 6 * w; g.beginPath(); g.moveTo(x - 12, h / 2); g.lineTo(x, h * .18); g.moveTo(x - 12, h / 2); g.lineTo(x, h * .82); g.stroke(); } });
    const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, side: THREE.DoubleSide, roughness: .6 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f9b3a, roughness: .6 });
    const stemGeo = new THREE.CylinderGeometry(.0032, .0042, 1, 8, 1).translate(0, .5, 0);
    const moundGeo = new THREE.SphereGeometry(.024, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const moundMat = new THREE.MeshStandardMaterial({ map: soilTex, color: 0x9a7b62, roughness: 1 });
    const seedGeo = new THREE.SphereGeometry(.0055, 10, 8);
    const seedMat = new THREE.MeshStandardMaterial({ color: 0xd8b98a, roughness: .5 });
    const wetGeo = new THREE.CircleGeometry(.05, 24).rotateX(-Math.PI / 2);
    const budGeo = new THREE.SphereGeometry(.011, 14, 10);
    const cupGeo = new THREE.SphereGeometry(1, 14, 10);
    const petalGeoCache = new Map(), petalTexCache = new Map();
    function petalGeo(len, wid) {
      const key = len + ':' + wid;
      if (petalGeoCache.has(key)) return petalGeoCache.get(key);
      const sh = new THREE.Shape();
      sh.moveTo(0, 0); sh.bezierCurveTo(len * .25, wid * .9, len * .85, wid * .75, len, 0); sh.bezierCurveTo(len * .85, -wid * .75, len * .25, -wid * .9, 0, 0);
      const g = new THREE.ShapeGeometry(sh, 8);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / len, (uv.getY(i) / wid + 1) / 2);
      g.rotateX(-Math.PI / 2);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, z * z / (wid * wid) * wid * .5 + Math.sin(x / len * Math.PI) * len * .05); }
      g.computeVertexNormals();
      petalGeoCache.set(key, g); return g;
    }
    function petalTex(tip, base) {
      const key = tip + base;
      if (!petalTexCache.has(key)) petalTexCache.set(key, canvasTex(128, 32, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, base); gr.addColorStop(.55, tip); gr.addColorStop(1, tip); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 1; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, h / 2); g.quadraticCurveTo(w * .5, h / 2 + i * 5, w, h / 2 + i * 8); g.stroke(); } }));
      return petalTexCache.get(key);
    }
    const centerTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(0,0,0,${.15 + Math.random() * .25})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.6, 0, Math.PI * 2); g.fill(); } });

    const plants = [];
    const SPOTS = [-2, -1, 0, 1, 2].map(i => ({ x: BED.x + i * .122, z: BED.z + (i % 2 ? .012 : -.01) }));
    function buildPlant(spot, type, idx) {
      const g = new THREE.Group(); g.position.set(spot.x, SOIL_Y, spot.z); root.add(g);
      const wet = new THREE.Mesh(wetGeo, new THREE.MeshStandardMaterial({ color: 0x24150a, roughness: .25, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
      wet.position.y = .0008;
      const mound = new THREE.Mesh(moundGeo, moundMat); mound.scale.set(1, .32, 1);
      const seed = new THREE.Mesh(seedGeo, seedMat); seed.position.y = .0075;
      const sway = new THREE.Group();
      const stem = new THREE.Mesh(stemGeo, stemMat); stem.scale.set(1, .0001, 1); sway.add(stem);
      const leaves = [];
      for (const [frac, ang, len, born] of [[.28, 0, .032, .6], [.28, Math.PI, .032, .6], [.5, Math.PI * .5 + .4, .045, 1.4], [.5, Math.PI * 1.5 + .4, .042, 1.5]]) {
        const pivot = new THREE.Group(); pivot.rotation.y = ang + (Math.random() - .5) * .4;
        const tilt = new THREE.Group(); tilt.rotation.z = .5;
        const leaf = new THREE.Mesh(leafGeo, leafMat); leaf.scale.setScalar(.0001);
        tilt.add(leaf); pivot.add(tilt); sway.add(pivot);
        leaves.push({ pivot, tilt, leaf, frac, len, born });
      }
      const head = new THREE.Group(); sway.add(head);
      const bud = new THREE.Mesh(budGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color(0x5aa83c).lerp(new THREE.Color(type.color), .35), roughness: .5 }));
      bud.scale.setScalar(.0001); head.add(bud);
      const flower = new THREE.Group(); head.add(flower);
      const petals = [];
      if (type.kind === 'cup') {
        const col = TULIP_COLORS[Math.floor(Math.random() * TULIP_COLORS.length)];
        const mat = new THREE.MeshStandardMaterial({ color: col, roughness: .4, emissive: col, emissiveIntensity: .12 });
        for (let i = 0; i < 6; i++) {
          const pivot = new THREE.Group(); pivot.rotation.y = i / 6 * Math.PI * 2 + (i % 2 ? Math.PI / 6 : 0);
          const tilt = new THREE.Group();
          const p = new THREE.Mesh(cupGeo, mat); p.scale.set(.0105, .026, .0065); p.position.set(i % 2 ? .0055 : .0075, .02, 0);
          tilt.add(p); pivot.add(tilt); flower.add(pivot);
          petals.push({ tilt, closed: .06, open: i % 2 ? -.1 : -.24 });
        }
        type = { ...type, color: col };
      } else {
        const mat = new THREE.MeshStandardMaterial({ map: petalTex(type.tip, type.base), side: THREE.DoubleSide, roughness: .45, emissive: type.color, emissiveIntensity: .06 });
        const geo = petalGeo(type.len, type.wid);
        for (let i = 0; i < type.petals; i++) {
          const pivot = new THREE.Group(); pivot.rotation.y = i / type.petals * Math.PI * 2 + Math.random() * .1;
          const tilt = new THREE.Group(); tilt.position.x = type.centerR * .55;
          const p = new THREE.Mesh(geo, mat); p.position.y = (i % 2) * .0008;
          tilt.add(p); pivot.add(tilt); flower.add(pivot);
          petals.push({ tilt, closed: 1.45, open: type.open + (Math.random() - .5) * .12 });
        }
        const center = new THREE.Mesh(new THREE.SphereGeometry(type.centerR, 18, 10), new THREE.MeshStandardMaterial({ color: type.center, map: centerTex, roughness: .8 }));
        center.scale.set(1, .45, 1); center.position.y = .002; flower.add(center);
        if (type.name === 'poppy') { const ring = new THREE.Mesh(new THREE.TorusGeometry(type.centerR * 1.15, .0022, 6, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x111111 })); ring.position.y = .002; flower.add(ring); }
      }
      flower.scale.setScalar(.0001);
      g.add(wet, mound, seed, sway);
      return { idx, g, sway, stem, leaves, head, bud, flower, petals, seed, wet, type, spot,
        stage: 0, gr: 0, water: 0, wetness: 0, bloomed: false, wiggle: 0, phase: Math.random() * 6, lastWater: 0, headPos: V(), touching: new Set() };
    }
    function disposePlant(p) {
      root.remove(p.g);
      p.g.traverse(o => { if (o.material && o.material !== leafMat && o.material !== stemMat && o.material !== moundMat && o.material !== seedMat) o.material.dispose(); if (o.geometry && o.geometry.parameters?.radius && o.geometry !== budGeo && o.geometry !== cupGeo && o.geometry !== seedGeo && o.geometry !== moundGeo) o.geometry.dispose(); });
    }
    function plantAll() { const types = shuffled(TYPES); SPOTS.forEach((sp, i) => plants.push(buildPlant(sp, types[i], i))); }
    plantAll();

    function layoutPlant(p, t) {
      const gr = p.gr, H = p.type.height;
      const stemH = Math.max(.0001, H * (.16 * ease(gr - .35) + .36 * ease(gr - 1) + .48 * ease((gr - 2) / 1.2)));
      p.stem.scale.y = stemH;
      p.stem.scale.x = p.stem.scale.z = .6 + .4 * ease(gr / 2.5);
      p.seed.scale.set(1, .65, 1.4).multiplyScalar(Math.max(.0001, 1 - ease((gr - .3) / .6)));
      for (const l of p.leaves) {
        const sc = ease((gr - l.born + .6) / .9) * l.len * (.7 + .3 * ease(gr - 2));
        l.leaf.scale.setScalar(Math.max(.0001, sc));
        l.pivot.position.y = stemH * l.frac * (l.born < 1 ? 1.3 - .3 * ease(gr - 1) : 1);
        l.tilt.rotation.z = .7 - .45 * ease(gr - l.born) + Math.sin(t * 1.7 + p.phase + l.frac * 4) * .04;
      }
      p.head.position.y = stemH;
      const budS = .0001 + ease((gr - 2.1) / .8) * (1 - ease((gr - 3.35) / .45));
      p.bud.scale.set(budS * 1.15, budS * 1.75, budS * 1.15);
      p.bud.position.y = .012 * budS;
      const open = ease((gr - 3.1) / .85);
      p.flower.scale.setScalar(Math.max(.0001, .35 + .65 * open) * (open > .001 ? 1.3 : .0001));
      for (const pt of p.petals) pt.tilt.rotation.z = pt.closed + (pt.open - pt.closed) * open + (p.type.kind === 'cup' ? 0 : Math.sin(t * 2 + p.phase) * .02 * open);
      p.head.rotation.x = .32 * open; // faces up and a little towards the player
      p.sway.rotation.z = Math.sin(t * 1.2 + p.phase) * .035 * Math.min(1, gr / 2) + Math.sin(p.wiggle * 18) * p.wiggle * .18;
      p.sway.rotation.x = Math.cos(t * .9 + p.phase) * .025 * Math.min(1, gr / 2);
    }

    // ---------------- sounds (synth only) ----------------
    const sndGrow = p => { const f = SCALE[p.idx] * (p.stage >= 4 ? 2 : 1); sfx.tone({ f, a: .01, d: .9, peak: .12 }); sfx.tone({ f: f * 1.5, at: .09, a: .01, d: .7, peak: .07 }); sfx.tone({ f: f * 2, at: .18, a: .01, d: .6, peak: .05 }); };
    const sndBloom = p => { const b = SCALE[p.idx]; [1, 1.25, 1.5, 2, 2.5].forEach((m, i) => sfx.tone({ type: i % 2 ? 'triangle' : 'sine', f: b * m, at: i * .07, a: .01, d: .8, peak: .08 })); };
    const sndTouch = p => { const f = SCALE[p.idx] * 2; sfx.tone({ f, a: .004, d: .55, peak: .1 }); sfx.tone({ f: f * 2.76, a: .002, d: .2, peak: .03 }); };
    const sndWater = vol => { sfx.noise({ type: 'bandpass', f: 2600 + Math.random() * 900, f2: 1700, q: .9, a: .04, d: .2, peak: .04 * vol }); if (Math.random() < .5) sfx.tone({ f: 900 + Math.random() * 700, f2: 1500, a: .002, d: .04, peak: .015 * vol }); };
    const sndWhoosh = () => sfx.noise({ type: 'bandpass', f: 400, f2: 1800, q: .8, a: .08, d: .45, peak: .06 });
    const sndPlop = () => sfx.tone({ type: 'sine', f: 300, f2: 700, d: .12, peak: .1 });
    let waterSndT = 0;

    function touchPlant(p) {
      if (p.gr < .6) return;
      p.wiggle = 1; sndTouch(p);
      if (p.bloomed) { fx.burst(toWall(p.headPos), { n: 8, colors: [p.type.color, 0xffffff], tex: 'star', speed: .15, up: .2, grav: .1, life: .7, size: .01 }); callButterflyTo(p); }
    }
    function addWater(p, amount) {
      p.wetness = Math.min(1, p.wetness + amount * 2.2);
      p.lastWater = time;
      if (p.stage >= 4) return;
      p.water += amount;
      if (p.water >= 1 && p.gr > p.stage - .25) {
        p.water = 0; p.stage++;
        sndGrow(p);
        fx.burst(toWall(V(p.spot.x, SOIL_Y + .03, p.spot.z)), { n: 6, colors: [0xa5e887, 0xffffff], tex: 'dot', speed: .12, up: .3, grav: .1, life: .6, size: .007 });
      }
    }

    // ---------------- watering can ----------------
    const canMat = new THREE.MeshStandardMaterial({ color: 0x4fb3e8, roughness: .32, metalness: .35 });
    const canDark = new THREE.MeshStandardMaterial({ color: 0x2f8fc4, roughness: .35, metalness: .35 });
    const can = new THREE.Group(); // origin = top of the handle (where you hold it)
    const canBody = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.041, 0], [.044, .004], [.046, .03], [.043, .07], [.036, .08], [.032, .082]].map(([x, y]) => new THREE.Vector2(x, y)), 32), canMat);
    canBody.position.y = -.117;
    const lid = new THREE.Mesh(new THREE.CircleGeometry(.032, 28).rotateX(-Math.PI / 2), canDark); lid.position.y = -.035;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.032, .003, 8, 32).rotateX(Math.PI / 2), canDark); rim.position.y = -.035;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(.03, .0065, 10, 28, Math.PI), canDark); handle.rotation.y = Math.PI / 2; handle.position.set(0, -.032, -.004);
    const SPOUT_BASE = V(0, -.095, .034), SPOUT_TIP = V(0, -.028, .128);
    const spoutDir = SPOUT_TIP.clone().sub(SPOUT_BASE).normalize();
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(.0055, .011, SPOUT_TIP.distanceTo(SPOUT_BASE), 14, 1, true), canMat);
    spout.position.copy(SPOUT_BASE).lerp(SPOUT_TIP, .5); spout.quaternion.setFromUnitVectors(V(0, 1, 0), spoutDir);
    const roseGroup = new THREE.Group(); roseGroup.position.copy(SPOUT_TIP); roseGroup.quaternion.copy(spout.quaternion);
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(.017, .007, .016, 20, 1, true), canDark); rose.position.y = .006;
    const roseFace = new THREE.Mesh(new THREE.CircleGeometry(.017, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd9eef8, metalness: .6, roughness: .3, map: canvasTex(64, 64, g => { g.fillStyle = '#e8f4fa'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#355b70'; for (let r = 0; r < 4; r++) for (let k = 0; k < Math.max(1, r * 7); k++) { const a = k / Math.max(1, r * 7) * Math.PI * 2; g.beginPath(); g.arc(32 + Math.cos(a) * r * 8, 32 + Math.sin(a) * r * 8, 2.2, 0, Math.PI * 2); g.fill(); } }) }));
    roseFace.position.y = .014;
    roseGroup.add(rose, roseFace);
    const sticker = new THREE.Mesh(new THREE.CircleGeometry(.018, 24), new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, g => { g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.beginPath(); g.ellipse(32 + Math.cos(a) * 17, 32 + Math.sin(a) * 17, 11, 6, a, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#ffc928'; g.beginPath(); g.arc(32, 32, 10, 0, Math.PI * 2); g.fill(); }), transparent: true, roughness: .5 }));
    sticker.position.set(.0465, -.085, 0); sticker.rotation.y = Math.PI / 2;
    const stickerB = sticker.clone(); stickerB.position.x = -.0465; stickerB.rotation.y = -Math.PI / 2;
    can.add(canBody, lid, rim, handle, spout, roseGroup, sticker, stickerB);
    const canShadow = new THREE.Mesh(new THREE.CircleGeometry(.06, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .22, depthWrite: false }));
    canShadow.position.y = .002;
    root.add(can, canShadow);
    const CAN_HOME = V(.3, .117, .15);
    const HOME_YAW = -Math.PI / 2; // spout points left, towards the bed
    can.position.copy(CAN_HOME);
    const canState = { held: null, ret: null, yaw: HOME_YAW, tilt: 0, pour: 0, emitAcc: 0, grabOff: V() };
    const yawQ = new THREE.Quaternion(), tiltQ = new THREE.Quaternion(), Y = V(0, 1, 0), X = V(1, 0, 0);
    const setCanPose = () => can.quaternion.copy(yawQ.setFromAxisAngle(Y, canState.yaw)).multiply(tiltQ.setFromAxisAngle(X, canState.tilt));
    setCanPose();

    // ---------------- water drops ----------------
    const MAX_DROPS = 420;
    const dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.0038, 8, 6), new THREE.MeshStandardMaterial({ color: 0x9fdcff, roughness: .05, metalness: .1, transparent: true, opacity: .85 }), MAX_DROPS);
    dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dropMesh.frustumCulled = false; dropMesh.count = 0;
    root.add(dropMesh);
    const drops = [];
    const GRAV = -2.6;
    const emitDrop = (pos, vel, rain = false) => { if (drops.length < MAX_DROPS) drops.push({ p: pos.clone(), v: vel.clone(), rain, age: 0 }); };
    function groundAt(x, z) {
      if (Math.abs(x - BED.x) < BED.w / 2 - T && Math.abs(z - BED.z) < BED.d / 2 - T) return SOIL_Y;
      if (Math.abs(x - BED.x) < BED.w / 2 && Math.abs(z - BED.z) < BED.d / 2) return BED.h;
      if (Math.abs(x) < BOARD.w / 2 && Math.abs(z) < BOARD.d / 2) return .001;
      return -.5;
    }
    function landDrop(d) {
      if (Math.abs(d.p.x - BED.x) < BED.w / 2 - T && Math.abs(d.p.z - BED.z) < BED.d / 2 - T) {
        let best = null, bd = .065;
        for (const p of plants) { const dd = Math.hypot(d.p.x - p.spot.x, d.p.z - p.spot.z); if (dd < bd) { bd = dd; best = p; } }
        if (best) addWater(best, d.rain ? .02 : .016);
      }
      if (Math.random() < .25 && d.p.y > -.1) fx.spark({ pos: toWall(d.p), vel: V((Math.random() - .5) * .12, .12 + Math.random() * .08, (Math.random() - .5) * .12).multiplyScalar(s), tex: 'dot', color: 0xbfe9ff, life: .22, size: .004 * s, grav: 1.2 * s });
    }
    const dm = new THREE.Matrix4(), dq = new THREE.Quaternion(), dsc = V(), dv = V();
    function updateDrops(dt) {
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.age += dt; d.v.y += GRAV * dt; d.p.addScaledVector(d.v, dt);
        const gy = groundAt(d.p.x, d.p.z);
        if (d.p.y <= gy || d.age > 3) { if (d.p.y <= gy) { d.p.y = gy; landDrop(d); } drops[i] = drops[drops.length - 1]; drops.pop(); }
      }
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i], sp = d.v.length();
        dq.setFromUnitVectors(Y, dv.copy(d.v).divideScalar(Math.max(sp, 1e-4)));
        dsc.set(1, 1 + sp * 1.3, 1);
        dm.compose(d.p, dq, dsc); dropMesh.setMatrixAt(i, dm);
      }
      dropMesh.count = drops.length; dropMesh.instanceMatrix.needsUpdate = true;
    }

    // ---------------- the sleepy rain cloud (poke it to make it rain) ----------------
    const cloud = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: .95, emissive: 0x8090a0, emissiveIntensity: .25 });
    const puffGeo = new THREE.SphereGeometry(1, 18, 12);
    for (const [x, y, z, r] of [[0, 0, 0, .05], [-.05, -.008, .004, .038], [.052, -.006, 0, .04], [-.024, .024, -.006, .038], [.026, .026, -.004, .036], [-.088, -.016, 0, .026], [.09, -.016, .002, .027], [0, -.02, .02, .035]]) {
      const m = new THREE.Mesh(puffGeo, cloudMat); m.position.set(x, y, z); m.scale.set(r, r * .85, r); cloud.add(m);
    }
    const faceMat = new THREE.MeshBasicMaterial({ color: 0x37474f });
    const eyes = [];
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.0058, 10, 8), faceMat); e.position.set(sx * .017, .004, .052); e.scale.set(1, 1.25, .6); cloud.add(e); eyes.push(e); }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(.011, .0022, 6, 18, Math.PI), faceMat); smile.rotation.z = Math.PI; smile.position.set(0, -.009, .053); cloud.add(smile);
    const cheekMat = new THREE.MeshBasicMaterial({ color: 0xffb3c6, transparent: true, opacity: .7 });
    for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.CircleGeometry(.0065, 14), cheekMat); c.position.set(sx * .03, -.006, .051); cloud.add(c); }
    root.add(cloud);
    const CLOUD_REST = V(-.36, .075, .16), CLOUD_REST_S = .62;
    const rain = { phase: 'rest', t: 0, dur: 5.5, emitAcc: 0, from: V(), poke: 0 };
    const RB = ['#ff5a5a', '#ffa24d', '#ffe14d', '#6ddc6d', '#4fb7ff', '#6d79ff', '#b06dff'];
    const rainbow = new THREE.Group();
    const rbMats = RB.map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    RB.forEach((c, i) => rainbow.add(new THREE.Mesh(new THREE.TorusGeometry(.33 - i * .0075, .0042, 6, 64, Math.PI), rbMats[i])));
    rainbow.position.set(BED.x, 0, BED.z - .06); rainbow.visible = false; root.add(rainbow);
    let rainbowT = 0;
    function startRain() {
      if (rain.phase !== 'rest') return;
      rain.phase = 'rise'; rain.t = 0; rain.from.copy(cloud.position);
      sndWhoosh();
      sfx.tone({ type: 'sine', f: 660, f2: 990, d: .18, peak: .07 });
    }

    // ---------------- seed packet (appears when every flower has bloomed) ----------------
    const packet = new THREE.Group();
    const packetTex = canvasTex(128, 160, (g, w, h) => {
      g.fillStyle = '#fff3e0'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffb74d'; g.fillRect(0, 0, w, h * .18); g.fillRect(0, h * .9, w, h * .1);
      g.fillStyle = '#3f9b3a'; g.fillRect(w * .48, h * .5, w * .05, h * .32);
      g.fillStyle = '#ff7eb6'; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.beginPath(); g.arc(w * .5 + Math.cos(a) * 17, h * .45 + Math.sin(a) * 17, 13, 0, 7); g.fill(); }
      g.fillStyle = '#ffd54f'; g.beginPath(); g.arc(w * .5, h * .45, 12, 0, 7); g.fill();
    });
    const packetBody = new THREE.Mesh(new THREE.BoxGeometry(.07, .09, .008), [new THREE.MeshStandardMaterial({ color: 0xffe0b2 }), new THREE.MeshStandardMaterial({ color: 0xffe0b2 }), new THREE.MeshStandardMaterial({ color: 0xffb74d }), new THREE.MeshStandardMaterial({ color: 0xffe0b2 }), new THREE.MeshStandardMaterial({ map: packetTex, roughness: .7 }), new THREE.MeshStandardMaterial({ color: 0xffe0b2 })]);
    packet.add(packetBody);
    packet.position.set(.08, .07, .19); packet.visible = false; root.add(packet);
    const pk = { show: 0, on: false };

    let replanting = null, celebrated = false;
    function replant() {
      if (replanting) return;
      replanting = { t: 0 }; pk.on = false;
      for (const b of butterflies) b.leave = true;
      sndWhoosh();
      fx.burst(toWall(packet.position), { n: 10, colors: [0xffb74d, 0xd8b98a, 0xffffff], tex: 'dot', speed: .2, up: .4, grav: .6, life: .6, size: .008 });
    }

    // ---------------- butterflies ----------------
    const wingGeo = new THREE.PlaneGeometry(.034, .034).rotateX(-Math.PI / 2).translate(.017, 0, 0);
    const bodyGeo = new THREE.CapsuleGeometry(.0022, .016, 4, 8).rotateX(Math.PI / 2);
    const bHeadGeo = new THREE.SphereGeometry(.003, 8, 6);
    const antGeo = new THREE.CylinderGeometry(.0004, .0004, .012, 4);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b2118, roughness: .6 });
    const wingMats = WING_COLS.map(([main, light, edge]) => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaTest: .4, map: canvasTex(128, 128, g => {
      const lobe = (cx, cy, rx, ry, rot) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); };
      const gr = g.createRadialGradient(10, 64, 6, 40, 64, 100); gr.addColorStop(0, light); gr.addColorStop(.45, main); gr.addColorStop(1, main); g.fillStyle = gr;
      lobe(62, 40, 56, 34, -.45); g.fill(); lobe(48, 92, 38, 28, .5); g.fill();
      g.globalCompositeOperation = 'source-atop';
      g.strokeStyle = edge; g.lineWidth = 9; lobe(62, 40, 56, 34, -.45); g.stroke(); lobe(48, 92, 38, 28, .5); g.stroke();
      g.fillStyle = '#fff'; for (const [x, y] of [[104, 22], [112, 40], [96, 60], [76, 106]]) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; for (const a of [-.9, -.4, .1, .6]) { g.beginPath(); g.moveTo(4, 64); g.lineTo(4 + Math.cos(a) * 90, 64 + Math.sin(a) * 60); g.stroke(); }
    }) }));
    const butterflies = [];
    function makeButterfly(i) {
      const g = new THREE.Group();
      const headM = new THREE.Mesh(bHeadGeo, bodyMat); headM.position.z = .011;
      for (const sx of [-1, 1]) { const a = new THREE.Mesh(antGeo, bodyMat); a.position.set(sx * .003, .004, .016); a.rotation.set(.9, 0, -sx * .4); g.add(a); }
      const R = new THREE.Group(), L = new THREE.Group();
      const wr = new THREE.Mesh(wingGeo, wingMats[i % wingMats.length]), wl = new THREE.Mesh(wingGeo, wingMats[i % wingMats.length]);
      wr.rotation.y = -.25; wl.rotation.y = -.25;
      R.add(wr); L.add(wl); L.scale.x = -1;
      g.add(new THREE.Mesh(bodyGeo, bodyMat), headM, R, L);
      g.scale.setScalar(.0001); root.add(g);
      const side = Math.random() < .5 ? -1 : 1;
      const b = { g, R, L, pos: V(side * .55, .3 + Math.random() * .1, -.2 + Math.random() * .3), vel: V(), target: V(), mode: 'fly', modeT: 0, perch: null, finger: null, flapPhase: Math.random() * 6, wander: Math.random() * 100, grow: 0, leave: false, heading: 0 };
      g.position.copy(b.pos); pickTarget(b); butterflies.push(b);
      return b;
    }
    const bloomedPlants = () => plants.filter(p => p.bloomed);
    function pickTarget(b) {
      const bl = bloomedPlants().filter(p => !butterflies.some(o => o !== b && o.perch === p));
      if (bl.length && Math.random() < .7) b.perch = bl[Math.floor(Math.random() * bl.length)];
      else { b.perch = null; b.target.set(BED.x + (Math.random() - .5) * .7, .18 + Math.random() * .2, BED.z + (Math.random() - .3) * .4); }
      b.mode = 'fly'; b.modeT = 0;
    }
    function callButterflyTo(p) {
      const free = butterflies.filter(b => !b.leave && !b.finger && b.perch !== p);
      if (!free.length || butterflies.some(b => b.perch === p)) return;
      let best = free[0];
      for (const b of free) if (b.pos.distanceTo(p.headPos) < best.pos.distanceTo(p.headPos)) best = b;
      best.perch = p; best.mode = 'fly'; best.modeT = 0;
    }
    const stillTips = new Map();
    const tmpA = V(), tmpB = V();
    function updateButterflies(dt, t, tips) {
      // a fingertip held still over the garden invites a butterfly to land
      for (const tip of tips) {
        const st = stillTips.get(tip.id) || { t: 0 };
        const l = tip.local;
        const inArea = Math.abs(l.x) < .7 && l.z > -.3 && l.z < .6 && l.y > .04 && l.y < .7;
        st.t = tip.speed < .08 && inArea ? st.t + dt : 0;
        stillTips.set(tip.id, st);
        if (st.t > .9 && !butterflies.some(b => b.finger === tip.id)) {
          const free = butterflies.filter(b => !b.leave && !b.finger && b.grow > .9);
          if (free.length) {
            let best = free[0];
            for (const b of free) if (b.pos.distanceTo(l) < best.pos.distanceTo(l)) best = b;
            best.finger = tip.id; best.perch = null; best.mode = 'fly'; best.modeT = 0;
          }
        }
      }
      for (const id of [...stillTips.keys()]) if (!tips.some(x => x.id === id)) stillTips.delete(id);

      for (let i = butterflies.length - 1; i >= 0; i--) {
        const b = butterflies[i];
        b.modeT += dt; b.grow = Math.min(1, b.grow + dt * 1.5);
        let fingerTip = null;
        if (b.finger) { fingerTip = tips.find(x => x.id === b.finger); if (!fingerTip || fingerTip.speed > .4 || b.leave) { b.finger = null; b.vel.y += .3; pickTarget(b); fingerTip = null; } }
        let goal = null;
        if (b.leave) goal = tmpA.set(Math.sign(b.pos.x || 1) * .9, .5, b.pos.z);
        else if (fingerTip) goal = tmpA.copy(fingerTip.local).add(tmpB.set(0, .006 / s, 0));
        else if (b.perch) { if (!b.perch.bloomed || !plants.includes(b.perch)) pickTarget(b); else goal = tmpA.copy(b.perch.headPos).add(tmpB.set(0, .012, 0)); }
        if (!goal) goal = b.target;
        const toGoal = tmpB.copy(goal).sub(b.pos), dist = toGoal.length();
        if ((fingerTip || (b.perch && !b.leave)) && dist < .012) {
          if (b.mode !== 'rest') {
            b.mode = 'rest'; b.modeT = 0;
            if (fingerTip) { fx.burst(toWall(b.pos), { n: 5, colors: [0xff8fb1, 0xffffff], tex: 'star', speed: .08, up: .15, grav: -.05, life: .9, size: .008 }); sfx.tone({ type: 'sine', f: 1318.5, a: .003, d: .4, peak: .06 }); }
          }
          b.pos.lerp(goal, Math.min(1, dt * 12)); b.vel.set(0, 0, 0);
          if (!fingerTip && b.modeT > 3 + Math.random() * 2.5) { pickTarget(b); b.vel.set((Math.random() - .5) * .2, .25, (Math.random() - .5) * .2); }
        } else {
          if (b.mode === 'rest') b.mode = 'fly';
          b.wander += dt;
          const wob = tmpA.set(Math.sin(b.wander * 2.3) * .18, Math.sin(b.wander * 3.1 + 1) * .14, Math.cos(b.wander * 1.9) * .18).multiplyScalar(dist > .08 ? 1 : dist / .08);
          const desired = toGoal.setLength(Math.min(.22, .06 + dist * 1.2)).add(wob);
          b.vel.lerp(desired, Math.min(1, dt * 3.2));
          b.pos.addScaledVector(b.vel, dt);
          if (!b.perch && !fingerTip && !b.leave && dist < .04) pickTarget(b);
          if (b.modeT > 9 && !fingerTip && !b.leave) pickTarget(b);
          b.pos.y = Math.max(b.pos.y, groundAt(b.pos.x, b.pos.z) + .03);
          b.pos.z = Math.max(b.pos.z, -BOARD.d / 2 + .02); // stay in front of the wall
        }
        if (b.leave && (Math.abs(b.pos.x) > .85 || b.modeT > 6)) { root.remove(b.g); butterflies.splice(i, 1); continue; }
        b.g.position.copy(b.pos);
        if (b.mode !== 'rest') b.g.position.y += Math.sin(t * 9 + b.flapPhase) * .002;
        if (b.vel.lengthSq() > 1e-5) b.heading = Math.atan2(b.vel.x, b.vel.z);
        b.g.rotation.set(b.mode === 'rest' ? 0 : -.25, b.heading, 0);
        const flap = b.mode === 'rest' ? .9 + Math.sin(t * 2.5 + b.flapPhase) * .45 * (Math.sin(t * .7 + b.flapPhase) > .3 ? 1 : .1) : .35 + Math.sin(t * 24 + b.flapPhase) * .95;
        b.R.rotation.z = flap; b.L.rotation.z = -flap;
        b.g.scale.setScalar(Math.max(.0001, b.grow));
      }
      const want = Math.min(4, bloomedPlants().length); // one butterfly per bloom, up to four
      if (!replanting && butterflies.filter(b => !b.leave).length < want && Math.random() < dt * .7) makeButterfly(butterflies.length + Math.floor(Math.random() * 3));
    }

    // ---------------- hint: a bobbing droplet over a thirsty plant ----------------
    const hintDrop = new THREE.Group();
    {
      const m = new THREE.MeshStandardMaterial({ color: 0x4fc3f7, roughness: .1, emissive: 0x0277bd, emissiveIntensity: .4, transparent: true, opacity: .9 });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(.0095, .016, 16), m); cone.position.y = .012;
      hintDrop.add(new THREE.Mesh(new THREE.SphereGeometry(.011, 16, 12), m), cone);
      hintDrop.visible = false; root.add(hintDrop);
    }

    // ---------------- frame update ----------------
    let time = 0, lastAnyWater = 0, open = 0;
    const roseLocal = V(), dirLocal = V(), hl = V();
    const tipState = new Map();
    const state = {
      get stages() { return plants.map(p => p.stage); },
      get bloomed() { return plants.filter(p => p.bloomed).length; },
      get raining() { return rain.phase !== 'rest'; },
      get holding() { return !!canState.held; },
      get butterflies() { return butterflies.length; },
      get packet() { return pk.on; },
    };

    function update(dt, t, touches = [], hands = []) {
      time += dt;
      // the drawer slides out of the wall
      if (open < 1) { open = Math.min(1, open + dt / .9); root.position.z = OPEN_Z * easeOutBack(open) - BOARD.d * s * .5 * (1 - ease(open)); }

      // fingertips in garden coordinates
      const tips = touches.map(tc => ({ id: tc.id, speed: tc.speed, local: toLocal(tc.x, tc.y, tc.d) }));

      // ---- can: grab with a pinch near it, release to send it home ----
      if (canState.held) {
        const h = hands.find(x => x.id === canState.held);
        if (!h || !h.active || h.end) { canState.held = null; canState.ret = { t: 0, p: can.position.clone(), yaw: canState.yaw, tilt: canState.tilt, wait: .5 }; sfx.tone({ type: 'sine', f: 520, f2: 390, d: .1, peak: .05 }); }
        else {
          toLocal(h.x, h.y, h.z, hl).add(canState.grabOff);
          can.position.lerp(hl, Math.min(1, dt * 20));
          can.position.y = Math.max(can.position.y, .13);
          can.position.z = Math.max(can.position.z, -BOARD.d / 2 + .05);
        }
      } else {
        for (const h of hands) {
          if (!h.start || (canState.ret && canState.ret.t < .15 && canState.ret.wait <= 0)) continue;
          toLocal(h.x, h.y, h.z, hl);
          const grip = V(can.position.x, can.position.y - .05, can.position.z); // middle of the can
          if (hl.distanceTo(grip) * s < .13) {
            canState.held = h.id; canState.ret = null;
            canState.grabOff.copy(can.position).sub(hl).multiplyScalar(.5); // ease the can into the hand
            sfx.tone({ type: 'sine', f: 440, f2: 660, d: .1, peak: .06 });
            break;
          }
        }
      }
      if (!canState.held && canState.ret) {
        const r = canState.ret;
        if (r.wait > 0) r.wait -= dt;
        else {
          r.t = Math.min(1, r.t + dt * 1.6);
          const k = ease(r.t);
          can.position.lerpVectors(r.p, CAN_HOME, k); can.position.y += Math.sin(k * Math.PI) * .04;
          canState.yaw = r.yaw + (HOME_YAW - r.yaw) * k; canState.tilt = r.tilt * (1 - k);
          if (r.t >= 1) canState.ret = null;
        }
      }
      // While held, the spout turns towards the bed and tips when it is over it.
      roseLocal.copy(SPOUT_TIP).applyQuaternion(can.quaternion).add(can.position);
      if (canState.held) {
        const dx = BED.x + Math.max(-BED.w / 2, Math.min(BED.w / 2, can.position.x - BED.x)) - can.position.x, dz = BED.z - can.position.z;
        const want = Math.hypot(dx, dz) > .03 ? Math.atan2(dx, dz) : canState.yaw;
        let dyaw = want - canState.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
        canState.yaw += dyaw * Math.min(1, dt * 6);
        const m = canState.tilt > .4 ? .07 : .03;
        const overBed = Math.abs(roseLocal.x - BED.x) < BED.w / 2 + m && Math.abs(roseLocal.z - BED.z) < BED.d / 2 + m + .02 && roseLocal.y < .45;
        canState.tilt += ((overBed ? 1.2 : 0) - canState.tilt) * Math.min(1, dt * 5);
      }
      setCanPose();
      roseLocal.copy(SPOUT_TIP).applyQuaternion(can.quaternion).add(can.position);
      dirLocal.copy(spoutDir).applyQuaternion(can.quaternion);
      const pourTarget = canState.held || canState.pour > .05 ? clamp01((-dirLocal.y - .12) / .45) : 0;
      canState.pour += (pourTarget - canState.pour) * Math.min(1, dt * 10);
      if (canState.pour > .04) {
        canState.emitAcc += dt * (25 + 70 * canState.pour);
        while (canState.emitAcc >= 1) {
          canState.emitAcc -= 1;
          const p = roseLocal.clone().add(V((Math.random() - .5) * .012, (Math.random() - .5) * .012, (Math.random() - .5) * .012));
          emitDrop(p, dirLocal.clone().multiplyScalar(.22 + canState.pour * .25).add(V((Math.random() - .5) * .09, (Math.random() - .5) * .05, (Math.random() - .5) * .09)));
        }
        waterSndT -= dt;
        if (waterSndT <= 0) { waterSndT = .11; sndWater(.6 + canState.pour * .5); }
        lastAnyWater = time;
      }
      canShadow.position.set(can.position.x, groundAt(can.position.x, can.position.z) + .002, can.position.z);
      canShadow.material.opacity = .22 * clamp01(1 - (can.position.y - .117) / .4);

      // ---- touches: plants wiggle, the cloud wakes up, the seed packet replants ----
      for (const tip of tips) {
        const st = tipState.get(tip.id) || new Set(); tipState.set(tip.id, st);
        const hit = new Set();
        for (const p of plants) if (p.gr > .6 && tip.local.distanceTo(p.headPos) < .04) hit.add(p);
        if (rain.phase === 'rest' && tip.local.distanceTo(cloud.position) < .075) hit.add('cloud');
        if (pk.on && pk.show > .6 && tip.local.distanceTo(packet.position) < .06) hit.add('packet');
        for (const o of hit) if (!st.has(o)) {
          if (o === 'cloud') startRain();
          else if (o === 'packet') replant();
          else touchPlant(o);
        }
        tipState.set(tip.id, hit);
      }
      for (const id of [...tipState.keys()]) if (!tips.some(x => x.id === id)) tipState.delete(id);

      // ---- rain ----
      const restBob = Math.sin(t * 1.4) * .006;
      if (rain.phase === 'rest') {
        cloud.position.set(CLOUD_REST.x, CLOUD_REST.y + restBob, CLOUD_REST.z);
        cloud.scale.setScalar(CLOUD_REST_S * (1 + Math.sin(t * 1.4) * .02));
        cloud.rotation.z = Math.sin(t * .9) * .05;
        const blink = Math.sin(t * .7) > .985 ? .15 : 1;
        for (const e of eyes) e.scale.y = 1.25 * blink;
      } else {
        rain.t += dt;
        const startP = tmpA.set(BED.x - .32, .31, BED.z + .005);
        if (rain.phase === 'rise') {
          const k = ease(rain.t / .8);
          cloud.position.lerpVectors(rain.from, startP, k); cloud.position.y += Math.sin(k * Math.PI) * .05;
          cloud.scale.setScalar(CLOUD_REST_S + (1 - CLOUD_REST_S) * k);
          if (rain.t >= .8) { rain.phase = 'rain'; rain.t = 0; }
        } else if (rain.phase === 'rain') {
          const k = rain.t / rain.dur;
          cloud.position.set(BED.x - .32 + .64 * ease(k), .31 + Math.sin(t * 1.6) * .008, BED.z + .005);
          cloud.rotation.z = Math.sin(t * 1.3) * .04;
          rain.emitAcc += dt * 120;
          while (rain.emitAcc >= 1) { rain.emitAcc -= 1; emitDrop(V(cloud.position.x + (Math.random() - .5) * .17, cloud.position.y - .035, cloud.position.z + (Math.random() - .5) * .1), V(0, -.5, 0), true); }
          waterSndT -= dt;
          if (waterSndT <= 0) { waterSndT = .09; sndWater(.7); }
          lastAnyWater = time;
          if (rain.t >= rain.dur) {
            rain.phase = 'home'; rain.t = 0; rain.from.copy(cloud.position);
            rainbowT = 4.5; rainbow.visible = true;
            [0, 2, 4].forEach((n, i) => sfx.tone({ type: 'sine', f: PENTA[n] * 1.5, at: i * .1, d: .5, peak: .06 }));
          }
        } else {
          const k = ease(rain.t / 1);
          cloud.position.lerpVectors(rain.from, tmpB.set(CLOUD_REST.x, CLOUD_REST.y + restBob, CLOUD_REST.z), k); cloud.position.y += Math.sin(k * Math.PI) * .05;
          cloud.scale.setScalar(1 + (CLOUD_REST_S - 1) * k);
          if (rain.t >= 1) rain.phase = 'rest';
        }
      }
      if (rainbowT > 0) {
        rainbowT -= dt;
        const a = ease((4.5 - rainbowT) / .8) * ease(rainbowT / 1) * .75;
        for (const m of rbMats) m.opacity = a;
        if (rainbowT <= 0) rainbow.visible = false;
      }

      updateDrops(dt);

      // ---- plants ----
      let blooms = 0;
      for (const p of plants) {
        p.gr += (p.stage - p.gr) * Math.min(1, dt * 1.3);
        if (Math.abs(p.stage - p.gr) < .002) p.gr = p.stage;
        p.wetness = Math.max(0, p.wetness - dt * .05);
        p.wet.material.opacity = p.wetness * .6;
        p.wiggle = Math.max(0, p.wiggle - dt * 1.6);
        layoutPlant(p, t);
        p.headPos.set(p.spot.x, SOIL_Y + p.stem.scale.y + .004, p.spot.z);
        if (p.stage >= 4 && p.gr > 3.9 && !p.bloomed) {
          p.bloomed = true;
          sndBloom(p);
          fx.burst(toWall(p.headPos), { n: 16, colors: [p.type.color, 0xffffff, 0xfff59d], tex: 'star', speed: .3, up: .4, grav: .2, life: .9, size: .012, spin: 4 });
        }
        if (p.bloomed) blooms++;
      }
      if (blooms === plants.length && !celebrated && !replanting) {
        celebrated = true;
        fx.confetti(toWall(V(BED.x, .25, BED.z)));
        sfx.success();
        pk.on = true; pk.show = 0;
      }

      // ---- seed packet pops up after the celebration ----
      if (pk.on || pk.show > 0) {
        pk.show = pk.on ? Math.min(1, pk.show + dt / 1.2) : Math.max(0, pk.show - dt * 3);
        packet.visible = pk.show > 0;
        packet.scale.setScalar(Math.max(.0001, easeOutBack(pk.show)) * (1 + Math.max(0, Math.sin(t * 4)) * .05));
        packet.position.y = .07 + Math.abs(Math.sin(t * 2.2)) * .015;
        packet.rotation.set(-.35, Math.sin(t * 1.1) * .25, Math.sin(t * 1.7) * .06);
      }

      // ---- hint ----
      const thirsty = plants.filter(p => p.stage < 4).sort((a, b) => a.stage - b.stage || a.lastWater - b.lastWater)[0];
      const showHint = !replanting && thirsty && time - lastAnyWater > 10 && !canState.held;
      hintDrop.visible = !!showHint;
      if (showHint) { hintDrop.position.set(thirsty.spot.x, SOIL_Y + Math.max(.05, thirsty.stem.scale.y + .04) + Math.abs(Math.sin(t * 3)) * .02, thirsty.spot.z); hintDrop.rotation.y = t; }
      can.scale.setScalar(showHint && !canState.ret ? 1 + Math.max(0, Math.sin(t * 4)) * .05 : 1);

      // ---- replanting: everything shrinks back into the soil, new seeds are sown ----
      if (replanting) {
        replanting.t += dt;
        for (const p of plants) { p.stage = 0; p.gr = Math.max(0, p.gr - dt * 3.5); p.water = 0; }
        if (replanting.t > 1.4) {
          for (const p of plants) disposePlant(p);
          plants.length = 0; plantAll();
          replanting = null; celebrated = false; lastAnyWater = time;
          sndPlop();
          for (const sp of SPOTS) fx.burst(toWall(V(sp.x, SOIL_Y + .01, sp.z)), { n: 5, colors: [0x7a5233, 0xa1887f], speed: .15, up: .6, grav: 1.2, life: .5, size: .006 });
        }
      }

      updateButterflies(dt, t, tips);
    }

    const api = { plants, can, canState, drops, butterflies, rain, startRain, replant, addWater, BED, SOIL_Y, s, root, cloud, packet, toWall, toLocal };
    if (import.meta.env?.DEV) window.__gameApi = api;
    return { update, state, api };
  },
};
