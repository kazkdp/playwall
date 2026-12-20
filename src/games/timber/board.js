import { names } from './crew.js';
import * as T from 'three';
import { gloss, pool, PAT } from './art.js';

// The level board: a candy plaque on the frame's top-left corner shows the
// level number, this level's three stars and the total. It is redrawn only
// when something changes. At a win, three big stars pop up inside the portal.
const W = 512, H = 256;
const GOLD = 0xffc93a, DULL = 0x6b5a8e;

function surface() {
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return c;
  }
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : null;
}

function star(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .46 : r;
    ctx.lineTo(x + k * Math.cos(a), y + k * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#5a2a6e';
  ctx.stroke();
}

function starShape() {
  const s = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? .46 : 1;
    if (i) s.lineTo(k * Math.cos(a), k * Math.sin(a));
    else s.moveTo(k * Math.cos(a), k * Math.sin(a));
  }
  return s;
}

export function board(root, PW, PH, mood, glass) {
  const canvas = surface(), ctx = canvas?.getContext('2d') ?? null;
  const texture = canvas ? new T.CanvasTexture(canvas) : null;
  if (texture) texture.colorSpace = T.SRGBColorSpace;
  const plate = new T.Mesh(new T.PlaneGeometry(.26, .13),
    new T.MeshBasicMaterial({ map: texture, color: texture ? 0xffffff : 0xff8ad8, transparent: true, depthWrite: false }));
  plate.name = 'LevelBoard';
  // Bolted above the portal's top-left corner, on the room side.
  plate.position.set(-PW * .5 + .15, PH * .5 + .085, .02);
  plate.renderOrder = 5;
  root.add(plate);

  const geo = new T.ExtrudeGeometry(starShape(), { depth: .32, bevelEnabled: true, bevelSize: .12,
    bevelThickness: .12, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -.16);
  const stars = pool(root, geo, gloss(mood, glass, { vertexColors: false }), 3);
  stars.mesh.name = 'WinStars';
  const y = PH * .5 - .24, z = -.42, gap = Math.min(.2, PW * .2);

  let level = -1, lit = -1, total = -1, show = -1, earned = 0;
  let count = -1, remaining = -1, lastName, lastFresh;
  function draw(n, k, sum, name, par, swings, standing, fresh = 0, challenge = false) {
    if (n === level && k === lit && sum === total && count === swings && remaining === standing && lastName === name && lastFresh === fresh) return;
    lastName = name; lastFresh = fresh;
    level = n; lit = k; total = sum; count = swings; remaining = standing;
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, name ? '#753fae' : '#ff9ee0');
    g.addColorStop(1, name ? '#401858' : '#c86bff');
    ctx.fillStyle = g;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(8, 8, W - 16, H - 16, 56);
    else ctx.rect(8, 8, W - 16, H - 16);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#fff6fb';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (name) {
      ctx.textAlign = 'left';
      ctx.font = '900 41px sans-serif';
      ctx.fillStyle = '#ffe39a';
      ctx.fillText((challenge ? 'ROUND ' : 'LEVEL ') + (n + 1), 37, 49, 234);
      star(ctx, 358, 46, 24, '#ffcb29');
      ctx.fillText(String(sum), 388, 49, 92);
      ctx.textAlign = 'center';
      ctx.font = '900 55px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(fresh ? names.filter((_,i) => fresh & (1<<i)).join(' + ') + ' joined!' : name, W / 2, 119, 457);
      if (!k) {
        // The remaining faces and swing goal are visible before the hit.
        for (let i = 0; i < standing; i++) {
          const x = 116 + (i - (standing - 1) / 2) * 58;
          ctx.beginPath();
          ctx.ellipse(x, 196, 24, 25, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#66f5e6';
          ctx.fill();
          ctx.fillStyle = '#32124b';
          ctx.beginPath();
          ctx.ellipse(x - 8, 195, 4, 6, 0, 0, Math.PI * 2);
          ctx.ellipse(x + 8, 195, 4, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fff4c1';
        ctx.font = 'bold 36px sans-serif';
        ctx.fillText((challenge ? 'MAX ' : 'PAR ') + par, 272, 198, 112);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('SWINGS ' + swings, 406, 198, 147);
      }
    } else {
      ctx.font = 'bold 92px sans-serif';
      ctx.fillText('LEVEL ' + (n + 1), W * .5, 82);
      ctx.font = 'bold 64px sans-serif';
      star(ctx, 362, 186, 26, '#ffd23a');
      ctx.textAlign = 'left';
      ctx.fillText(String(sum), 396, 190);
    }
    if (k || !name) {
      for (let i = 0; i < 3; i++) star(ctx, (name ? 184 : 120) + i * 72,
        name ? 195 : 186, 32, i < k ? '#ffd23a' : '#8a6fb0');
    }
    texture.needsUpdate = true;
  }

  return {
    draw,
    // Pop the three big stars, `earned` of them gold.
    win(k) { earned = k; show = 0; },
    hide() { show = -1; },
    get showing() { return show >= 0; },
    update(dt, time, audio) {
      stars.clear();
      if (show >= 0) {
        const before = show;
        show += dt;
        for (let i = 0; i < 3; i++) {
          const at = .25 + .42 * i;
          if (before < at && show >= at) audio.play('star', i, i < earned);
          const u = show - at;
          if (u < 0) continue;
          const gold = i < earned;
          const s = (gold ? .085 : .06) * (1 + .35 * Math.exp(-7 * u) * Math.sin(16 * u)) * Math.min(1, u * 8);
          const spin = gold ? 2 * Math.PI * Math.exp(-4 * u) : 0;
          stars.put((i - 1) * gap, y + (i === 1 ? .04 : 0), z, s, s, s * .5, gold ? GOLD : DULL,
            0, spin, (1 - i) * .2, null, gold ? PAT.gold : PAT.plain);
        }
      }
      stars.flush();
      plate.scale.setScalar(1 + .06 * Math.max(0, Math.sin(time * 3)) * (show >= 0 ? 1 : 0));
    },
    dispose() { texture?.dispose(); },
  };
}
