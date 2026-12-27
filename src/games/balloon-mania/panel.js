import { meadow } from './meadow.js';
import { Mesh, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from '@iwsdk/core';
import { titles } from './rounds.js';
import { boardGeometry } from './panel-geometry.js';

const ink = '#241450',
  cream = '#fff8d9',
  gold = '#ffdf5d';
const format = (t) => t.toFixed(1) + 's';
const digitW = 200,
  digitH = 222;
export function windowPanel(w, h) {
  const canvas = document.createElement('canvas');
  const W = (canvas.width = 1024),
    H = Math.round((W * h) / w);
  const promptH = Math.ceil(H * 0.34);
  canvas.height = H + Math.max(2 * digitH, 2 * promptH) + 24;
  const g = canvas.getContext('2d'),
    map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const board = boardGeometry(w, h, W, H, canvas.height);
  const panel = new Mesh(board.geometry, new MeshBasicMaterial({ map, alphaTest: 0.5 }));
  panel.position.z = -0.08;
  function pill(x, y, width, height, r, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, width, height, r);
    g.fill();
  }
  function type(px) {
    g.font = '900 ' + px + 'px "Arial Rounded MT Bold",system-ui,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
  }
  function label(text, x, y, size, color = cream, width = 0.82, align = 'center') {
    type(size * H);
    g.textAlign = align;
    g.lineWidth = H * size * 0.118;
    g.strokeStyle = ink;
    g.strokeText(text, W * x, H * y, W * width);
    g.fillStyle = color;
    g.fillText(text, W * x, H * y, W * width);
  }
  // Paint the outline of the whole word first, so neighbouring letters
  // never draw over each other's faces, even with a fallback headset font.
  function heading(text, x, y, px, width, bright = false) {
    type(px);
    const letters = Array.from(text),
      advances = letters.map((c) => g.measureText(c).width + px * 0.026);
    const span = advances.reduce((a, b) => a + b, 0);
    g.save();
    g.translate(x, y);
    g.scale(Math.min(1, width / span), 1);
    const face = g.createLinearGradient(0, -px * 0.38, 0, px * 0.39);
    face.addColorStop(0, bright ? '#ffffff' : '#fffac5');
    face.addColorStop(0.55, bright ? '#f5ffff' : gold);
    face.addColorStop(1, bright ? '#90edff' : '#ff9b34');
    g.lineWidth = px * 0.125;
    g.strokeStyle = ink;
    g.fillStyle = face;
    for (let pass = 0; pass < 3; pass++) {
      let at = -span / 2;
      for (let i = 0; i < letters.length; i++) {
        const center = at + advances[i] / 2,
          u = center / span;
        g.save();
        g.translate(center, px * (0.45 * u * u - 0.034 + (pass === 0 ? 0.073 : 0)));
        g.rotate(0.24 * u + 0.027 * Math.sin(i * 4));
        if (pass === 2) g.fillText(letters[i], 0, 0);
        else g.strokeText(letters[i], 0, 0);
        g.restore();
        at += advances[i];
      }
    }
    g.restore();
  }
  function frame(open, summary, rescue) {
    g.clearRect(0, 0, W, canvas.height);
    pill(0, 0, W, H, 76, ink);
    pill(9, 9, W - 18, H - 18, 67, cream);
    const sky = g.createLinearGradient(0, 18, 0, H - 18);
    sky.addColorStop(0, '#6837bc');
    sky.addColorStop(0.53, '#38308c');
    sky.addColorStop(1, '#1265a8');
    pill(22, 22, W - 44, H - 44, 54, sky);
    g.save();
    g.clip();
    if (rescue) meadow(g, W, H);
    else if (open) g.clearRect(0, 0, W, H);
    else {
      // Leave the middle clear for lettering and scores.
      for (let i = 0; i < 26; i++) {
        const j = i >> 1,
          side = i % 2 ? 1 : -1;
        const x =
          W * 0.5 +
          side * W * (summary ? 0.44 + 0.012 * Math.sin(i * 2.35) : 0.417 + 0.035 * Math.sin(i * 2.35));
        g.save();
        g.translate(x, H * (0.084 + j * 0.069));
        g.rotate(i * 2.2);
        g.fillStyle = ['#66efff', '#ffd65c', '#ff86b5', '#ab96ff'][i % 4];
        if (j % 3 === 1) {
          g.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4,
              r = k % 2 ? 5 : 17;
            g.lineTo(r * Math.cos(a), r * Math.sin(a));
          }
          g.closePath();
          g.fill();
        } else pill(-4, -9, 8, 18, 4, g.fillStyle);
        g.restore();
      }
    }
    g.restore();
  }
  function digitSheet() {
    for (let n = 0; n < 10; n++) {
      const x = 12 + ((n % 5) + 0.5) * digitW,
        y = H + 12 + (n >= 5 ? 1.5 : 0.5) * digitH;
      heading(String(n), x, y, 204, 158, true);
    }
  }
  function counter(n) {
    const digits = String(n);
    const scale = Math.min((H * 0.523) / digitH, (W * 0.7) / (digits.length * digitW));
    const step = scale * digitW * 0.8;
    for (let j = 0; j < digits.length; j++) {
      const i = Number(digits[j]);
      const x = W * 0.5 + step * (j - (digits.length - 1) / 2);
      board.quad(
        x - digitW * scale * 0.5,
        H * 0.647 - digitH * scale * 0.5,
        digitW * scale,
        digitH * scale,
        12 + (i % 5) * digitW,
        H + 12 + Math.floor(i / 5) * digitH,
        digitW,
        digitH,
      );
    }
  }
  function prompt(held) {
    g.save();
    g.translate(0, H + 12 + (held ? promptH : 0));
    heading(held ? 'Plug it in!' : 'Grab the string!', W * 0.5, H * 0.095, 0.115 * H, W * 0.78);
    const instruction = held ? 'Bring it near the glowing ring' : 'Find its matching ring';
    type(H * 0.063);
    const width = Math.min(W * 0.76, g.measureText(instruction).width) + H * 0.098;
    pill((W - width) / 2, H * 0.172, width, H * 0.099, H * 0.048, '#292263');
    label(instruction, 0.5, 0.219, 0.063, cream, 0.76);
    g.restore();
  }
  function result(state) {
    const { level, times, best, record } = state;
    if (level === 2) {
      heading(record ? 'New best!' : 'You did it!', W * 0.5, H * 0.165, H * 0.153, W * 0.72);
      label('Time', 0.59, 0.321, 0.06);
      label('Best', 0.799, 0.321, 0.06, gold);
      titles.forEach((title, j) => {
        const y = 0.446 + j * 0.166;
        pill(W * 0.09, H * (y - 0.071), W * 0.82, H * 0.142, H * 0.055, j === 2 ? '#252466' : '#302570');
        label(title, 0.128, y, 0.065, cream, 0.335, 'left');
        label(format(times[j]), 0.59, y, 0.074, '#fff', 0.18);
        label(format(best[j]), 0.799, y, 0.074, gold, 0.18);
      });
    } else {
      const rescue = level === 1;
      heading(
        record ? 'New best!' : rescue ? 'All home!' : 'You did it!',
        W * 0.5,
        H * (rescue ? 0.14 : 0.29),
        H * (rescue ? 0.121 : 0.2),
        W * 0.73,
      );
      const y = rescue ? 0.278 : 0.62;
      if (rescue) pill(0.18 * W, 0.222 * H, 0.64 * W, 0.117 * H, 0.056 * H, '#292263');
      else pill(0.158 * W, 0.516 * H, 0.684 * W, 0.208 * H, 0.084 * H, '#302570');
      label('Time  ' + format(times[level]), 0.347, y, rescue ? 0.066 : 0.08, cream, 0.288);
      label('Best  ' + format(best[level]), 0.653, y, rescue ? 0.066 : 0.08, gold, 0.288);
    }
  }
  let surface = -1,
    value = -1;
  function paint(state) {
    const { level, phase, age, remaining, held } = state;
    const rescue = level === 1,
      pack = level === 2 && phase === 'intro';
    const counting = !rescue && !pack && phase !== 'result';
    // Keep one sheet for both phases of the opening pop round.
    const key = level * 3 + (phase === 'result' ? 2 : phase === 'intro' && !counting ? 0 : 1);
    const next = counting ? remaining : rescue && phase === 'play' ? Number(held) : 0;
    // Keep the meadow flat against the wall. Ease the finale board back
    // behind the crowd, then bring it forward as the last layer leaves.
    const u = Math.min(1, Math.max(0, 2.7 - age));
    panel.position.z = rescue
      ? 0.002
      : pack
        ? 0.045
        : level === 2 && counting
          ? -0.08 - 1.04 * u * u * (3 - 2 * u)
          : -0.08;
    const enter = Math.min(1, age * 3.5);
    panel.scale.setScalar(rescue || phase === 'play' ? 1 : 1 - 0.045 * (1 - enter) * Math.cos(enter * 5));
    if (surface === key && value === next) return;
    if (surface !== key) {
      frame(pack, phase === 'result', rescue);
      if (phase === 'result') result(state);
      else if (rescue) {
        if (phase === 'intro') heading(titles[1], W * 0.5, H * 0.18, H * 0.14, W * 0.81);
        else {
          prompt(false);
          prompt(true);
        }
      } else if (pack) {
        heading('Balloon', W * 0.5, H * 0.364, H * 0.186, W * 0.74, true);
        heading('Mania!', W * 0.5, H * 0.596, H * 0.229, W * 0.76);
      } else {
        heading(level === 0 ? titles[0] : 'Pop them all!', W * 0.5, H * 0.218, H * 0.163, W * 0.75);
        digitSheet();
      }
      map.needsUpdate = true;
      surface = key;
    }
    value = next;
    board.begin();
    if (counting) counter(remaining);
    if (rescue && phase === 'play')
      board.quad(0, H * 0.035, W, promptH, 0, H + 12 + next * promptH, W, promptH);
    board.end();
  }
  return { panel, paint };
}
