import { tricks } from './feats.js';
import { names } from './crew.js';
import * as T from 'three';
import { gloss, pool, PAT } from './art.js';

// Keep the score inside the portal and within reach of the two signs.
const W = 720, H = 256;
const GOLD = 0xffc93a, DULL = 0x6b5a8e;

function surface() {
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return c;
  }
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : null;
}

export function star(ctx, x, y, r, fill) {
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

export function board(root, PW, PH, mood, glass, restY = 0) {
  const canvas = surface(), ctx = canvas?.getContext('2d') ?? null;
  const texture = canvas ? new T.CanvasTexture(canvas) : null;
  if (texture) texture.colorSpace = T.SRGBColorSpace;
  const plate = new T.Mesh(new T.PlaneGeometry(.294, .1045),
    new T.MeshBasicMaterial({ map: texture, color: texture ? 0xffffff : 0xff8ad8, transparent: true, depthWrite: false }));
  plate.name = 'LevelBoard';
  plate.position.set(0, Math.min(PH*.5-.068, restY+.52), PH > 1 ? .16 : .112);
  plate.renderOrder = 989;
  root.add(plate);

  const geo = new T.ExtrudeGeometry(starShape(), { depth: .32, bevelEnabled: true, bevelSize: .12,
    bevelThickness: .12, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -.16);
  const stars = pool(root, geo, gloss(mood, glass, { vertexColors: false }), 3);
  stars.mesh.name = 'WinStars';
  const y = PH * .5 - .24, z = -.42, gap = Math.min(.2, PW * .2);

  let level = -1, lit = -1, total = -1, show = -1, earned = 0;
  let count = -1, remaining = -1, lastName, lastFresh, lastMode;
  function draw(n, k, sum, name, par, swings, standing, fresh = 0, mode = 'tour') {
    if (n === level && k === lit && sum === total && count === swings && remaining === standing &&
        lastName === name && lastFresh === fresh && mode === lastMode) return;
    lastName = name; lastFresh = fresh; lastMode = mode;
    level = n; lit = k; total = sum; count = swings; remaining = standing;
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#783273');
    g.addColorStop(1, '#38154e');
    ctx.fillStyle = g;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(8, 8, W - 16, H - 16, 56);
    else ctx.rect(8, 8, W - 16, H - 16);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#fff6df';
    ctx.stroke();
    function label(value, x, y, size, width, color = '#fff') {
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 '+size+'px sans-serif';
      ctx.fillText(value, x, y, width);
    }
    const party = mode === 'party';
    const title = mode === 'replay' ? 'REPLAY' : party ? 'PARTY' : 'LEVEL';
    label(title+' '+(n+1), 140, 58, 45, 208, '#ffe092');
    if (party) label(sum+' saved', 555, 58, 46, 240, '#85ffe4');
    else {
      star(ctx, 539, 55, 29, '#ffcb29');
      label(sum, 622, 58, 51, 100, '#ffe092');
    }
    const joined = fresh && names.filter((_,i) => fresh & (1<<i)).join(' + ');
    const hint = mode === 'replay' && !k && tricks[n];
    label(hint || (joined ? joined+' joined!' : name || 'Snack Smash'), W/2, 128, hint ? 45 : 60, 634);
    if (k || !name) {
      for (let i = 0; i < 3; i++) star(ctx,W/2+(i-1)*84,199,33,i<k ? '#ffd23a' : '#8a6fb0');
    } else {
      label(standing+' left', 136, 204, 43, 180, '#85ffe4');
      if (party) label(swings+' swings', 505, 204, 42, 300);
      else {
        label('Par '+par, 337, 204, 43, 158, '#ffe092');
        label(swings+' swings', 552, 204, 43, 230);
      }
    }
    texture.needsUpdate = true;
  }

  return {
    position: plate.position,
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
