import { Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from '@iwsdk/core';
import { titles } from './rounds.js';

const format = (t) => t.toFixed(1) + 's';
export function windowPanel(w, h) {
  const canvas = document.createElement('canvas');
  const W = (canvas.width = 1024),
    H = (canvas.height = Math.round((W * h) / w));
  const g = canvas.getContext('2d'),
    map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const panel = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, alphaTest: 0.5 }));
  panel.position.z = -0.08;
  function oval(x, y, rx, ry, color, angle = 0) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    g.fill();
  }
  function lettering(text, x, y, size, color = '#fff8df', width = 0.82) {
    g.font = '1000 ' + H * size + 'px "Arial Rounded MT Bold",system-ui,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(4, H * size * 0.107);
    g.strokeStyle = '#362060';
    g.strokeText(text, W * x, H * (y + size * 0.055), W * width);
    g.strokeText(text, W * x, H * y, W * width);
    g.fillStyle = color;
    g.fillText(text, W * x, H * y, W * width);
  }
  function meadow() {
    for (let i = 0; i < 4; i++) {
      const x = (i * 0.31 + 0.04) * W,
        y = H * (i % 2 ? 0.28 : 0.38);
      for (let j = -1; j <= 1; j++) oval(x + j * 44, y, 53, j ? 24 : 42, '#fffef3');
    }
    oval(W * 0.22, H, W * 0.76, H * 0.48, '#a7e76c');
    oval(W * 0.84, H, W * 0.69, H * 0.41, '#50ce92');
    oval(W * 0.34, H * 1.14, W * 0.84, H * 0.37, '#279d86');
    for (let i = 0; i < 28; i++) {
      const x = 40 + i * 35,
        y = H * (0.88 + 0.047 * Math.sin(i * 5));
      for (let j = 0; j < 5; j++)
        oval(x + 6 * Math.sin(j * 1.257), y + 6 * Math.cos(j * 1.257), 4, 4, i % 2 ? '#fff9d2' : '#ff9bc3');
      oval(x, y, 4, 4, '#ffb631');
    }
  }
  function packed() {
    const colors = ['#fc3964', '#00bcdc', '#fdbd10', '#7f48e9', '#26dc9a', '#fe7b24'];
    for (let i = 0; i < 70; i++) {
      const r = Math.max(W / 19, H / 12),
        x = (((i % 10) + 0.3 + 0.37 * (Math.floor(i / 10) % 2)) * W) / 10,
        y = ((Math.floor(i / 10) + 0.4) * H) / 7;
      const c = colors[(i + Math.floor(i / 10)) % 6];
      const grad = g.createRadialGradient(x - r * 0.25, y - r * 0.35, 0, x, y, r * 1.15);
      grad.addColorStop(0, c);
      grad.addColorStop(0.63, c);
      grad.addColorStop(1, '#392058');
      oval(x, y, r, r * 1.08, grad);
    }
  }
  let key = '';
  function paint(state) {
    const { level: i, remaining: n, phase, age, times, best, record } = state;
    const rescue = i === 1,
      result = phase === 'result',
      pack = i === 2 && phase === 'intro';
    const held = state.held;
    const id = [i, phase, n, held].join('/');
    panel.scale.setScalar(pack ? 1 + 0.03 * age + 0.012 * Math.sin(age * 17) : 1);
    if (id === key) return;
    key = id;
    g.clearRect(0, 0, W, H);
    g.save();
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, rescue ? '#2888e1' : '#45208c');
    sky.addColorStop(1, rescue ? '#a3fffc' : '#087cc7');
    for (const [pad, fill] of [
      [0, '#332068'],
      [10, '#fff6d2'],
      [23, sky],
    ]) {
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(pad, pad, W - 2 * pad, H - 2 * pad, 76 - pad);
      g.fill();
    }
    g.clip();
    if (rescue) meadow();
    else if (pack) packed();
    else
      for (let j = 0; j < 42; j++) {
        const x = 50 + ((j * 181) % (W - 100)),
          y = 48 + ((j * 119) % (H - 96));
        g.save();
        g.translate(x, y);
        g.rotate(j * 0.74);
        g.fillStyle = ['#73d4ff', '#ffd756', '#ff81b2'][j % 3];
        g.fillRect(-4, -9, 8, 18);
        g.restore();
      }
    if (result && i === 2) {
      lettering('You did it!', 0.5, 0.18, 0.16, '#ffdc62');
      lettering('Time', 0.585, 0.35, 0.069);
      lettering('Best', 0.803, 0.35, 0.069);
      titles.forEach((title, j) => {
        const y = 0.48 + j * 0.16;
        lettering(title, 0.279, y, 0.073, '#fff9e2', 0.35);
        lettering(format(times[j]), 0.585, y, 0.079, '#ffffff', 0.18);
        lettering(format(best[j]), 0.803, y, 0.079, '#ffdf69', 0.18);
      });
    } else if (result) {
      lettering(
        record ? 'New best!' : rescue ? 'All home!' : 'You did it!',
        0.5,
        rescue ? 0.145 : 0.31,
        rescue ? 0.117 : 0.19,
        '#ffdb53',
      );
      lettering(
        format(times[i]) + '   Best ' + format(best[i]),
        0.5,
        rescue ? 0.287 : 0.63,
        rescue ? 0.084 : 0.124,
      );
    } else if (rescue) {
      lettering(
        phase === 'intro' ? titles[i] : held ? 'Send me home!' : 'Catch & return!',
        0.5,
        0.17,
        0.137,
        '#ffe577',
      );
      lettering(held ? 'Reach forward and let go' : 'Grab me or my string', 0.5, 0.313, 0.068);
    } else if (pack) {
      lettering('Balloon', 0.5, 0.34, 0.225);
      lettering('Mania!', 0.5, 0.63, 0.26, '#ffdf54');
    } else {
      lettering(titles[i], 0.5, 0.26, 0.17, '#ffde69');
      lettering(String(n), 0.5, 0.62, 0.45);
    }
    g.restore();
    map.needsUpdate = true;
  }
  return { panel, paint };
}
