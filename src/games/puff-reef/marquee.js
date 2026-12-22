import { Group } from '@iwsdk/core';
import { cutout } from '../kit.js';
import { clamp } from './dive.js';
import { PRIZES, SECONDS } from './round.js';
import { prizePin } from './pins.js';

const cream = '#fff5c1',
  navy = '#08223e',
  gold = '#ffc34c',
  aqua = '#82ffec';
const centers = [230, 480, 730];
const px = 0.88 / 960;
function wash(g, y, h, ...colors) {
  const fill = g.createLinearGradient(0, y, 0, y + h);
  colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c));
  return fill;
}
function ink(g, fill, stroke, width = 1) {
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke();
  }
  g.fillStyle = fill;
  g.fill();
}
function dot(g, x, y, r, fill, stroke, width) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  ink(g, fill, stroke, width);
}
function panel(g, x, y, w, h, r, fill, stroke, width) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  ink(g, fill, stroke, width);
}
function words(g, text, x, y, size, color = cream, outline = 0, max = 810) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 ' + size + 'px "Trebuchet MS",Arial,sans-serif';
  if (outline) {
    g.lineWidth = outline;
    g.strokeStyle = navy;
    g.strokeText(text, x, y, max);
  }
  g.fillStyle = color;
  g.fillText(text, x, y, max);
}
function star(g, x, y, r, c) {
  g.beginPath();
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4,
      k = j % 2 ? 0.26 : 1;
    g.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k * 1.25);
  }
  g.closePath();
  ink(g, c);
}
function pearl(g, x, y, r) {
  const light = g.createRadialGradient(x - r * 0.32, y - r * 0.45, 0, x, y, r);
  light.addColorStop(0, '#fffadf');
  light.addColorStop(0.45, '#ffdc4a');
  light.addColorStop(0.78, '#ffac20');
  light.addColorStop(1, '#c85915');
  dot(g, x, y, r, light, '#ffe790', 3);
  dot(g, x - 0.34 * r, y - 0.41 * r, 0.22 * r, 'white');
}
function crest(g) {
  g.beginPath();
  g.moveTo(150, 128);
  g.bezierCurveTo(264, 128, 288, 33, 480, 33);
  g.bezierCurveTo(672, 33, 696, 128, 810, 128);
  g.quadraticCurveTo(889, 128, 889, 218);
  g.lineTo(889, 720);
  g.bezierCurveTo(889, 852, 710, 806, 627, 868);
  g.quadraticCurveTo(480, 951, 333, 868);
  g.bezierCurveTo(250, 806, 71, 852, 71, 720);
  g.lineTo(71, 218);
  g.quadraticCurveTo(71, 128, 150, 128);
  g.closePath();
}
function ribbon(g) {
  for (const k of [-1, 1]) {
    g.save();
    g.translate(480, 328);
    g.scale(k, 1);
    g.beginPath();
    g.moveTo(308, -21);
    g.lineTo(465, -38);
    g.lineTo(429, 20);
    g.lineTo(471, 72);
    g.lineTo(309, 81);
    g.closePath();
    ink(g, '#b12849', navy, 9);
    g.beginPath();
    g.moveTo(310, 81);
    g.lineTo(413, 41);
    g.lineTo(310, -8);
    ink(g, '#651939');
    g.restore();
  }
  panel(g, 67, 270, 826, 112, 24, wash(g, 270, 112, '#ff8461', '#fa4753', '#c5254d'), navy, 12);
  panel(g, 76, 279, 808, 94, 18, '#00000000', '#ffba74', 4);
  star(g, 117, 326, 16, cream);
  star(g, 843, 326, 16, cream);
}
function board(g, s) {
  g.clearRect(0, 0, 960, 960);
  g.lineJoin = 'round';
  const prize = s.result,
    won = prize?.prizes.length || 0;
  const best = s.best;
  const metal = wash(g, 20, 886, '#fff9b8', '#ffab2e', '#fff4a2', '#ef8224');
  g.save();
  g.translate(0, 12);
  crest(g);
  ink(g, '#782741', navy, 54);
  g.restore();
  crest(g);
  ink(g, navy, metal, 34);
  crest(g);
  ink(g, wash(g, 60, 793, '#195174', '#093557', '#00616c', '#063754'), navy, 9);
  g.save();
  g.clip();
  for (let j = 0; j < 32; j++) {
    const a = j * 0.19635;
    g.beginPath();
    g.moveTo(480, 410);
    for (const b of [a, a + 0.085]) g.lineTo(480 + 760 * Math.cos(b), 410 + 760 * Math.sin(b));
    ink(g, 'rgba(99,255,232,.066)');
  }
  g.restore();
  for (const k of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = 480 + k * (167 + i * 51),
        y = 97 + 70 * Math.sin(i * 0.37);
      dot(g, x, y, 10, '#ffb925', navy, 5);
      dot(g, x - 1, y - 2, 7, cream);
    }
    for (let j = 0; j < 7; j++) {
      const y = 425 + 51 * j;
      dot(g, 480 + k * 388, y, 8, j % 2 ? gold : cream, navy, 5);
    }
  }
  const label = prize ? (prize.record ? 'NEW BEST!' : 'TIME’S UP') : SECONDS + ' SECONDS';
  words(g, label, 480, 107, 38, aqua, 5, 309);
  const title = prize ? s.caught + (s.caught === 1 ? ' PEARL' : ' PEARLS') : 'PUFF REEF';
  words(g, title, 480, 219, 108, '#c64129', 18, 694);
  words(g, title, 480, 207, 108, wash(g, 152, 104, '#ffffde', '#ffea83', '#ffb029'), 8, 694);
  ribbon(g);
  const message = !prize ? 'Feed Pip golden pearls' : won ? PRIZES[won - 1].name + ' won!' : 'Another splash?';
  words(g, message, 480, 332, 55, '#93213b', 0, 661);
  words(g, message, 480, 326, 55, cream, 0, 661);
  PRIZES.forEach(({ target, tier }, i) => {
    const x = centers[i],
      lit = target <= (prize ? s.caught : best);
    dot(g, x, 513, 109, lit ? '#ffffc0' : '#08283e', lit ? gold : '#339baa', 7);
    if (prize && i === won - 1) {
      dot(g, x, 513, 93, navy, gold, 6);
      words(g, s.pin.holder ? 'TURN' : s.pin.cue, x, 494, 45, gold, 0, 146);
      words(g, s.pin.holder ? 'ME OVER' : 'TO HOLD', x, 538, 32, cream, 0, 146);
    }
    if (lit) {
      for (const k of [-1, 1]) star(g, x + 87 * k, 433, 17, cream);
    }
    panel(g, x - 85, 607, 170, 65, 30, lit ? '#0a736a' : navy, lit ? cream : '#379bad', 5);
    pearl(g, x - 38, 639, 19);
    words(g, String(target), x + 24, 641, 45, cream);
    if (target <= best) {
      dot(g, x + 88, 637, 22, '#10877e', navy, 5);
      g.beginPath();
      g.moveTo(x + 77, 637);
      g.lineTo(x + 85, 646);
      g.lineTo(x + 100, 627);
      g.strokeStyle = cream;
      g.lineWidth = 6;
      g.stroke();
    }
    words(g, tier.toUpperCase(), x, 700, 28, ['#ffb278', '#d3faff', '#ffe35c'][i], 4);
  });
  const more = PRIZES[won];
  const chase = more ? more.target - s.caught + ' more for ' + more.tier : 'All pins won!';
  const hint = prize ? 'Best ' + best + '    •    ' + chase : 'Press to rise   •   Release to sink';
  words(g, hint, 480, 762, 39, cream, 4, 725);
  panel(g, 141, 813, 678, 111, 52, navy, navy, 20);
  panel(g, 141, 802, 678, 111, 52, wash(g, 802, 111, '#fcfff2', '#95ffeb', '#3ad8cc'), metal, 11);
  words(
    g,
    !prize ? 'PRESS PUMP TO PLAY' : s.pin.holder ? 'RELEASE PIN' : s.armed ? 'PRESS TO REPLAY' : 'LIFT TO REPLAY',
    480,
    861,
    47,
    navy,
    0,
    541,
  );
  for (const x of [194, 766]) {
    g.beginPath();
    const d = prize && !s.armed ? -1 : 1;
    g.moveTo(x - 14, 854 - 6 * d);
    g.lineTo(x, 854 + 9 * d);
    g.lineTo(x + 14, 854 - 6 * d);
    g.lineWidth = 9;
    g.strokeStyle = '#006371';
    g.stroke();
  }
}

// Update only on a second, catch or state change. The small dial is the
// only canvas uploaded during a swim. Never place it in Pip's column.
function dial(g, s, paused) {
  g.clearRect(0, 0, 768, 136);
  g.lineJoin = 'round';
  panel(g, 11, 14, 746, 110, 55, navy, navy, 14);
  panel(g, 11, 10, 746, 109, 55, wash(g, 10, 109, '#115575', '#082444'), gold, 6);
  if (paused) {
    words(g, 'Return hand to pump', 384, 66, 52, cream);
    return;
  }
  const t = Math.ceil(s.remaining),
    color = t <= 5 ? '#ffae70' : cream;
  dot(g, 68, 64, 34, '#08344d', color, 6);
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(68, 39);
  g.lineTo(68, 64);
  g.lineTo(85, 72);
  g.stroke();
  words(g, Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), 194, 69, 69, color);
  for (const x of [290, 496]) panel(g, x, 31, 4, 66, 2, '#3f879a');
  pearl(g, 354, 63, 34);
  words(g, String(s.caught), 440, 69, 72);
  const next = PRIZES.find((p) => p.target > s.caught);
  const tier = next ?? PRIZES.at(-1);
  words(g, tier.tier.toUpperCase(), 617, 44, 32, aqua);
  words(g, next ? 'AT ' + next.target : 'WON!', 617, 86, 42);
  star(g, 718, 64, 19, gold);
}

function sign(parent, width, height, x, y, z, side) {
  const mesh = cutout(width, height, () => {}, side);
  mesh.position.set(x, y, z);
  // Alpha-test the painted contour into the depth buffer so the moving
  // enamel pins can sit just proud of the face, even in oblique views.
  Object.assign(mesh.material, { transparent: false, alphaTest: 0.5, depthWrite: true });
  mesh.renderOrder = -2;
  parent.add(mesh);
  return mesh;
}

export function marquee(root, paints, layout, glint) {
  const cabinet = new Group();
  cabinet.position.set(Math.min(0.215, layout.span / 2 - 0.495), 0, -0.079);
  root.add(cabinet);
  const art = sign(cabinet, 0.88, 0.88, 0, 0, 0, 960);
  const pins = PRIZES.map((_, i) => prizePin(i, cabinet, paints.wet));
  const meter = sign(root, 0.6, 0.10625, 0.302, 0.428, -0.013, 768);
  const brush = art.material.map.image.getContext('2d');
  const counter = meter.material.map.image.getContext('2d');
  let oldCue, oldHolder, oldPhase, oldArmed, oldScore, oldSeconds, oldPause;
  return (s, paused) => {
    const playing = s.phase === 'swim';
    const seconds = Math.ceil(s.remaining);
    cabinet.visible = !playing;
    meter.visible = playing;
    if (!playing) {
      if (
        oldPhase !== s.phase ||
        oldArmed !== s.armed ||
        oldHolder !== s.pin.holder ||
        (s.result && oldCue !== s.pin.cue)
      ) {
        board(brush, s);
        art.material.map.needsUpdate = true;
      }
      const age = s.time - s.endedAt;
      cabinet.position.y = 0.011 * Math.sin(s.time * 2.5);
      for (let i = 0; i < pins.length; i++) {
        const pin = pins[i],
          x = (centers[i] - 480) * px;
        pin.visible = true;
        const won = s.caught >= PRIZES[i].target;
        const pop = won ? Math.sin(Math.PI * clamp((age - 0.13 * i) / 0.51)) : 0;
        const breathe = 0.025 * Math.cos(s.time * 3 + i);
        pin.position.set(x, -24 * px, 0.016 + 0.009 * pop);
        pin.scale.setScalar(px * 89 * (1 + breathe + 0.14 * pop));
        pin.rotation.set(
          -0.085 + 0.042 * Math.sin(s.time * 2 + i),
          0.21 * Math.sin(2.4 * s.time + i) + 0.48 * pop,
          0.055 * Math.cos(s.time * 2 + i),
        );
        const sparkle = 0.5 + 0.5 * Math.sin(s.time * 4 + i * 2.1);
        glint(
          cabinet.position.x + x - 0.063,
          cabinet.position.y + 0.027,
          -0.023,
          0.012 + 0.016 * sparkle,
          0xffedaa,
          sparkle,
          2,
        );
      }
    } else {
      if (oldPhase !== s.phase || oldSeconds !== seconds || oldScore !== s.caught || oldPause !== paused) {
        dial(counter, s, paused);
        meter.material.map.needsUpdate = true;
      }
      const punch = Math.sin(Math.PI * clamp((s.time - s.lastBite) * 3.7));
      meter.scale.setScalar(1 + 0.04 * punch);
      const age = s.time - s.pinAt;
      if (age < 0.98) {
        for (let i = 0; i < 14; i++) {
          const t = (age + i / 14) % 1;
          glint(0.49 + 0.126 * Math.sin(i * 5.8), 0.42 - 0.165 * t, -0.008, 0.016, 0xffeb7c, (1 - t) * (1 - age), 2);
        }
      }
    }
    oldHolder = s.pin.holder;
    oldCue = s.pin.cue;
    oldPhase = s.phase;
    oldScore = s.caught;
    oldSeconds = seconds;
    oldPause = paused;
    oldArmed = s.armed;
    if (s.result?.prizes.length) return pins[s.result.prizes.length - 1];
  };
}
