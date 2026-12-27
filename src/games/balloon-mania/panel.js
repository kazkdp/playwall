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
  function lettering(text, x, y, size, color = '#fff8df', width = 0.82) {
    g.font = '1000 ' + H * size + 'px "Arial Rounded MT Bold",system-ui,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(4, H * size * 0.107);
    if (size > 0.11) {
      // Draw a gentle arch, one cached panel update per title or count.
      const letters = Array.from(text);
      const advance = letters.map((c) => g.measureText(c).width);
      const total = advance.reduce((a, b) => a + b, 0);
      g.save();
      g.translate(W * x, H * y);
      g.scale(Math.min(1, (W * width) / total), 1);
      let offset = -total / 2;
      letters.forEach((letter, j) => {
        const u = (offset + advance[j] * 0.5) / total;
        g.save();
        g.translate(offset + advance[j] * 0.5, H * size * (0.47 * u * u - 0.045));
        g.rotate(0.24 * u + 0.032 * Math.sin(j * 4));
        g.strokeStyle = '#2e1b61';
        g.strokeText(letter, 0, H * size * 0.072);
        g.strokeText(letter, 0, 0);
        const gradient = g.createLinearGradient(0, -H * size * 0.44, 0, H * size * 0.34);
        gradient.addColorStop(0, '#fffbe4');
        gradient.addColorStop(0.6, color);
        gradient.addColorStop(1, color === '#ffde69' || color === '#ffdf54' ? '#ffa332' : '#9eeaff');
        g.fillStyle = gradient;
        g.fillText(letter, 0, 0);
        g.restore();
        offset += advance[j];
      });
      g.restore();
      return;
    }
    g.strokeStyle = '#362060';
    g.strokeText(text, W * x, H * (y + size * 0.055), W * width);
    g.strokeText(text, W * x, H * y, W * width);
    g.fillStyle = color;
    g.fillText(text, W * x, H * y, W * width);
  }
  let key = '';
  function paint(state) {
    const { level: i, remaining: n, phase, age, times, best, record } = state;
    const rescue = i === 1,
      result = phase === 'result',
      pack = i === 2 && phase === 'intro';
    const held = state.held;
    const id = i * 1000 + (result ? 200 : phase === 'play' ? 100 : 0) + (rescue ? Number(held) : n);
    const entrance = Math.min(1, age * 3.5);
    panel.scale.setScalar(
      (phase === 'play' ? 1 : 1 - 0.045 * (1 - entrance) * Math.cos(entrance * 5)) +
        (pack ? 0.009 * Math.sin(age * 16) : 0),
    );
    panel.position.z = rescue
      ? 0.002
      : pack
        ? 0.045
        : i === 2 && phase === 'play'
          ? -0.08 - 1.04 * Math.min(1, Math.max(0, 2.7 - age))
          : -0.08;
    panel.rotation.z = phase === 'intro' ? 0.025 * Math.sin(age * 7) * (1 - entrance) : 0;
    if (rescue) {
      panel.scale.setScalar(1);
      panel.rotation.z = 0;
    }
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
    if (pack || rescue) g.clearRect(0, 0, W, H);
    else if (!rescue)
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
      lettering('Balloon', 0.5, 0.36, 0.18);
      lettering('Mania!', 0.5, 0.6, 0.22, '#ffdf54');
    } else {
      lettering(titles[i], 0.5, 0.26, 0.17, '#ffde69');
      lettering(String(n), 0.5, 0.62, 0.45);
    }
    g.restore();
    map.needsUpdate = true;
  }
  return { panel, paint };
}
