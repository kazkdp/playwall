// Floor is Lava: the living Volcano Cliff on the wall (all in the game's wall
// group, wall coordinates). A dark basalt cliff with glowing cracks and a warm
// underglow along its bottom 35 cm; the Volcano Core sticking out of it at
// the player's chest height with two big glowing eyes that follow the player;
// three 3D hearts along the top; a small board with score, wave and best.
import {
  Group, Mesh, InstancedMesh, PlaneGeometry, SphereGeometry, TorusGeometry, ExtrudeGeometry, Shape, MeshBasicMaterial,
  MeshStandardMaterial, AdditiveBlending, Matrix4, Vector3, Quaternion, Color,
} from '@iwsdk/core';
import { canvasTex, textures } from '../kit.js';

const HEART_ON = new Color(0xff2f55), HEART_OFF = new Color(0x2a2224);

function cliffTexture(PW, PH) {
  const px = 1536, w = px, h = Math.max(64, Math.round(px * PH / PW)), mPerPx = PW / w;
  return canvasTex(w, h, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#1b1517'); gr.addColorStop(0.7, '#130e0f'); gr.addColorStop(1, '#1d0d08');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // basalt columns
    const cols = Math.max(6, Math.round(PW / 0.14));
    for (let i = 0; i < cols; i++) {
      const x = i * w / cols, cw = w / cols, l = 9 + (i * 37 % 7);
      const cg = g.createLinearGradient(x, 0, x + cw, 0);
      cg.addColorStop(0, `hsl(350,8%,${l * 0.7}%)`); cg.addColorStop(0.5, `hsl(350,8%,${l}%)`); cg.addColorStop(1, `hsl(350,8%,${l * 0.6}%)`);
      g.fillStyle = cg; g.fillRect(x + 1, (i % 3) * 14, cw - 2, h);
      g.fillStyle = 'rgba(0,0,0,.35)';
      for (let y = 40 + (i * 53 % 90); y < h; y += 120 + (i * 31 % 80)) g.fillRect(x, y, cw, 3);
    }
    // glowing magma cracks running up from the bottom
    g.lineCap = 'round';
    for (let k = 0; k < Math.max(5, Math.round(PW / 0.25)); k++) {
      let x = (k + 0.3 + Math.random() * 0.4) * w / Math.max(5, Math.round(PW / 0.25)), y = h;
      const pts = [[x, y]];
      while (y > h * (0.15 + Math.random() * 0.4)) { x += (Math.random() - 0.5) * 50; y -= 30 + Math.random() * 40; pts.push([x, y]); }
      for (const [lw, c] of [[16, 'rgba(255,90,10,.18)'], [6, 'rgba(255,120,20,.7)'], [2, 'rgba(255,230,150,.9)']]) {
        g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
      }
    }
    // warm underglow along the bottom 35 cm
    const ug = Math.min(h, 0.35 / mPerPx);
    const u = g.createLinearGradient(0, h, 0, h - ug);
    u.addColorStop(0, 'rgba(255,110,20,.75)'); u.addColorStop(0.4, 'rgba(255,70,10,.3)'); u.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = u; g.fillRect(0, h - ug, w, ug);
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  });
}
function coreTexture() {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#ff7a12'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,240,160,.6)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,200,80,.5)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // dark cooling crust plates with bright seams
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 18 + Math.random() * 34;
      g.fillStyle = `rgba(${30 + Math.random() * 20 | 0},16,12,.92)`;
      g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28, rr = r * (0.7 + Math.random() * 0.4); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); } g.fill();
    }
  });
}
function boardTexture() {
  const tex = canvasTex(512, 160, () => {});
  return tex;
}
function drawBoard(tex, s) {
  const c = tex.image, g = c.getContext('2d'), w = c.width, h = c.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(20,10,8,.78)'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
  g.strokeStyle = 'rgba(255,120,40,.6)'; g.lineWidth = 4; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const col = (x, label, val, color) => {
    g.font = '600 26px system-ui, sans-serif'; g.fillStyle = 'rgba(255,200,160,.75)'; g.fillText(label, x, 42);
    g.font = '800 62px system-ui, sans-serif'; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 18; g.fillText(String(val), x, 104); g.shadowBlur = 0;
  };
  col(w * 0.2, 'WAVE', s.wave, '#ffb347');
  col(w * 0.5, 'SCORE', s.score, '#ffffff');
  col(w * 0.8, 'BEST', s.best, s.newBest ? '#ffe14d' : '#7fe8ff');
  tex.needsUpdate = true;
}

export function createVolcano({ group, PW, PH }) {
  const root = new Group(); group.add(root);
  const disp = [];
  const keep = x => { disp.push(x); return x; };
  // cliff
  const cliffTex = keep(cliffTexture(PW, PH));
  const cliffMat = keep(new MeshBasicMaterial({ map: cliffTex, toneMapped: false }));
  const cliff = new Mesh(keep(new PlaneGeometry(PW, PH)), cliffMat); cliff.position.z = 0.001; root.add(cliff);
  // frost flash over the cliff after a hit
  const frostMat = keep(new MeshBasicMaterial({ map: textures().glow, color: 0x9fe8ff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const frost = new Mesh(keep(new PlaneGeometry(1, 1)), frostMat); frost.position.z = 0.004; frost.renderOrder = 3; root.add(frost);
  const shockMat = keep(new MeshBasicMaterial({ map: textures().ring, color: 0xbff4ff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const shock = new Mesh(keep(new PlaneGeometry(1, 1)), shockMat); shock.position.z = 0.006; shock.renderOrder = 4; root.add(shock);

  // core: sized to the wall
  const R = Math.max(0.14, Math.min(0.28, Math.min(PW, PH) * 0.24));
  const core = new Group(); root.add(core);
  const coreTex = keep(coreTexture());
  const coreMat = keep(new MeshStandardMaterial({ map: coreTex, emissiveMap: coreTex, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.6 }));
  const ball = new Mesh(keep(new SphereGeometry(R, 32, 20)), coreMat); core.add(ball);
  const collarMat = keep(new MeshStandardMaterial({ color: 0x2b2224, roughness: 0.95, emissive: 0x3a0e00, emissiveIntensity: 0.6 }));
  const collar = new Mesh(keep(new TorusGeometry(R * 1.08, R * 0.2, 10, 28)), collarMat); collar.position.z = R * 0.05; core.add(collar);
  const haloMat = keep(new MeshBasicMaterial({ map: textures().glow, color: 0xff6a1a, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const halo = new Mesh(keep(new PlaneGeometry(R * 5, R * 5)), haloMat); halo.position.z = 0.01; halo.renderOrder = 2; core.add(halo);
  // eyes: two glowing amber eyeballs, pupils that look at the player
  const eyeR = R * 0.34, eyeGeo = keep(new SphereGeometry(1, 18, 12));
  const eyeMat = keep(new MeshStandardMaterial({ color: 0xffe9b0, emissive: 0xffa22a, emissiveIntensity: 0.9, roughness: 0.3 }));
  const pupMat = keep(new MeshBasicMaterial({ color: 0x140806 }));
  const eyes = new InstancedMesh(eyeGeo, eyeMat, 2), pupils = new InstancedMesh(eyeGeo, pupMat, 2);
  eyes.frustumCulled = pupils.frustumCulled = false; core.add(eyes, pupils);
  const eyeX = Math.min(R * 1.75, PW / 2 - eyeR * 1.4), eyeY = R * 0.35;
  // hearts along the top of the cliff
  const hs = new Shape(); hs.moveTo(0, -0.5);
  hs.bezierCurveTo(-1.1, 0.2, -0.6, 1.1, 0, 0.5); hs.bezierCurveTo(0.6, 1.1, 1.1, 0.2, 0, -0.5);
  const heartGeo = keep(new ExtrudeGeometry(hs, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12, bevelSegments: 3, curveSegments: 10 }));
  heartGeo.center();
  const heartMat = keep(new MeshStandardMaterial({ color: 0xffffff, emissive: 0xff1040, emissiveIntensity: 0.5, roughness: 0.35 }));
  const hearts = new InstancedMesh(heartGeo, heartMat, 3); hearts.frustumCulled = false; root.add(hearts);
  const HS = Math.min(0.06, PH * 0.07), heartY = PH / 2 - HS * 1.6, heartX0 = -PW / 2 + HS * 2;
  for (let i = 0; i < 3; i++) hearts.setColorAt(i, HEART_ON);
  // board, top right
  const boardTex = keep(boardTexture());
  const bw = Math.min(0.42, PW * 0.36), bh = bw * 160 / 512;
  const board = new Mesh(keep(new PlaneGeometry(bw, bh)), keep(new MeshBasicMaterial({ map: boardTex, transparent: true, depthWrite: false, toneMapped: false })));
  board.position.set(PW / 2 - bw / 2 - 0.03, PH / 2 - bh / 2 - 0.03, 0.008); board.renderOrder = 3; root.add(board);

  const corePos = new Vector3(0, 0, R * 0.55);
  let shockT = 9, frostT = 9, rumble = 0, cold = 0, blink = 0, nextBlink = 2, happy = 0, lives = 3;
  const heartT = [9, 9, 9], heartGone = [false, false, false];
  const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _d = new Vector3(), _e = new Vector3();
  let board0 = '';

  return {
    R, corePos, // core centre in wall coordinates (the front of the ball is at z = corePos.z + R)
    // y: where the core should sit (chest height), clamped to the wall
    place(y) {
      const lo = -PH / 2 + R * 0.9, hi = PH / 2 - R - HS * 2.6;
      core.position.set(0, Math.max(lo, Math.min(hi > lo ? hi : lo, y)), R * 0.55);
      corePos.copy(core.position);
    },
    blast() { shockT = 0; frostT = 0; cold = 1; happy = 1.2; },
    rumble(k) { rumble = Math.max(rumble, k); },
    setLives(n) {
      for (let i = 0; i < 3; i++) { const gone = i >= n; if (gone && !heartGone[i]) heartT[i] = 0; if (!gone && heartGone[i]) heartT[i] = -1; heartGone[i] = gone; }
      lives = n;
    },
    heartPos(i, out) { return out.set(heartX0 + i * HS * 2.6, heartY, 0.03); },
    board(s) {
      const k = `${s.score}|${s.wave}|${s.best}|${s.newBest}`;
      if (k !== board0) { board0 = k; drawBoard(boardTex, s); }
    },
    update(dt, t, eye) {
      rumble = Math.max(0, rumble - dt * 0.8); cold = Math.max(0, cold - dt * 0.25); happy = Math.max(0, happy - dt);
      shockT += dt; frostT += dt;
      // the core breathes, shakes when it rumbles, goes icy blue when cooled
      const sh = rumble * 0.012;
      ball.position.set(Math.sin(t * 53) * sh, Math.cos(t * 47) * sh, 0);
      ball.rotation.y = t * 0.15; ball.rotation.x = Math.sin(t * 0.3) * 0.2;
      const pulse = 0.9 + 0.2 * Math.sin(t * 2.2) + rumble * 0.8;
      coreMat.emissiveIntensity = pulse * (1 - cold * 0.75);
      coreMat.color.setRGB(1 - cold * 0.5, 1 - cold * 0.1, 1 + cold * 0.3);
      haloMat.color.setRGB(1 - cold * 0.6, 0.42 + cold * 0.4, 0.1 + cold * 0.9); haloMat.opacity = 0.45 + 0.2 * Math.sin(t * 2.2) + rumble * 0.4;
      // eyes look at the player; blink now and then; squint happily after a hit
      nextBlink -= dt; if (nextBlink < 0) { blink = 0.16; nextBlink = 2.5 + Math.random() * 3.5; }
      blink = Math.max(0, blink - dt);
      const lid = blink > 0 ? 0.15 : happy > 0 ? 0.45 : lives === 1 ? 0.8 : 1;
      for (let i = 0; i < 2; i++) {
        const sx = i ? 1 : -1;
        _p.set(sx * eyeX, eyeY, R * 0.55); _s.set(eyeR, eyeR * lid, eyeR * 0.8);
        _q.identity(); eyes.setMatrixAt(i, _m.compose(_p, _q, _s));
        // pupil towards the eye in core space
        _e.copy(eye).sub(core.position).sub(_p); _d.copy(_e).normalize();
        _p.addScaledVector(_d, eyeR * 0.72); _s.set(eyeR * 0.42, eyeR * 0.42 * lid, eyeR * 0.2);
        _q.setFromUnitVectors(_e.set(0, 0, 1), _d); pupils.setMatrixAt(i, _m.compose(_p, _q, _s));
      }
      eyes.instanceMatrix.needsUpdate = pupils.instanceMatrix.needsUpdate = true;
      // hearts: bob; a lost one bursts and goes dark; a regained one pops back
      for (let i = 0; i < 3; i++) {
        heartT[i] += dt;
        const gone = heartGone[i], k = heartT[i];
        let s = HS * (1 + 0.06 * Math.sin(t * 3 + i));
        if (gone && k < 0.35) s *= 1 + Math.sin(k / 0.35 * Math.PI) * 0.6;
        if (!gone && k < 0.5 && k >= -1) s *= 0.6 + 0.4 * Math.min(1, (k + 1) / 1.5) + Math.sin(Math.min(1, k / 0.5) * Math.PI) * 0.3;
        _p.set(heartX0 + i * HS * 2.6, heartY + Math.sin(t * 2 + i) * 0.004, 0.03);
        _q.setFromAxisAngle(_e.set(0, 1, 0), gone ? 0 : Math.sin(t * 1.5 + i) * 0.35);
        _s.setScalar(s); hearts.setMatrixAt(i, _m.compose(_p, _q, _s));
        hearts.setColorAt(i, gone ? HEART_OFF : HEART_ON);
      }
      hearts.instanceMatrix.needsUpdate = true; hearts.instanceColor.needsUpdate = true;
      // frost shockwave over the cliff
      const sw = Math.min(1, shockT / 0.9);
      shockMat.opacity = shockT < 0.9 ? (1 - sw) * 0.95 : 0; shock.visible = shockMat.opacity > 0.01;
      shock.position.set(corePos.x, corePos.y, 0.006); shock.scale.setScalar(R * 2 + sw * Math.max(PW, PH) * 1.6);
      frostMat.opacity = frostT < 1.6 ? (1 - frostT / 1.6) * 0.55 : 0; frost.visible = frostMat.opacity > 0.01;
      frost.position.set(corePos.x, corePos.y, 0.004); frost.scale.set(PW * 1.6, PH * 1.8, 1);
    },
    dispose() {
      root.removeFromParent(); eyes.dispose(); pupils.dispose(); hearts.dispose();
      for (const d of disp) d.dispose?.();
    },
  };
}
