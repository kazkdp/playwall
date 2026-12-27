import { rings } from './home.js';

// Painted once per board layout. All ten rings share the prompt's texture.
export function meadow(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.77);
  sky.addColorStop(0, '#53bdf8');
  sky.addColorStop(0.72, '#9deaff');
  sky.addColorStop(1, '#fff0b4');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  function oval(x, y, rx, ry, c, tilt = 0) {
    g.beginPath();
    g.ellipse(x * w, y * h, rx * h, ry * h, tilt, 0, 2 * Math.PI);
    g.fillStyle = c;
    g.fill();
  }
  oval(0.844, 0.236, 0.112, 0.112, '#ffef93');
  oval(0.844, 0.236, 0.096, 0.096, '#ffcd47');
  for (const [x, y] of [
    [0.105, 0.31],
    [0.91, 0.345],
    [0.63, 0.52],
  ]) {
    oval(x, y, 0.162, 0.036, '#fffdf0');
    oval(x - 0.031, y - 0.038, 0.064, 0.059, '#fffdf0');
    oval(x + 0.021, y - 0.021, 0.051, 0.042, '#fffdf0');
  }
  oval(0.22, 0.95, 0.87, 0.38, '#6fcba0');
  oval(0.78, 0.97, 0.87, 0.42, '#83d794');
  oval(0.75, 1.12, 1.13, 0.453, '#c6ea69');
  oval(0.12, 1.11, 1.17, 0.395, '#92d953');
  oval(0.81, 1.28, 1.27, 0.442, '#62c568');
  for (const x of [0.064, 0.938]) {
    oval(x, 0.701, 0.017, 0.146, '#9d583d');
    oval(x, 0.578, 0.079, 0.139, '#239675');
    oval(x - 0.009, 0.541, 0.063, 0.096, '#46c673');
    oval(x - 0.014, 0.511, 0.042, 0.053, '#98e368');
  }
  for (let i = 0; i < 40; i++) {
    const x = 0.03 + 0.94 * ((i * 0.382) % 1),
      y = 0.93 + 0.025 * Math.sin(i * 2.3);
    oval(x, y, 0.006, 0.02, '#2e9b60', 0.65 * Math.cos(i));
    if (i % 3) continue;
    for (let j = 0; j < 5; j++) {
      const a = (j * 2 * Math.PI) / 5;
      oval(
        x + 0.008 * Math.sin(a),
        y - 0.022 + 0.013 * Math.cos(a),
        0.009,
        0.011,
        i % 2 ? '#fff9e5' : '#ff8aaa',
        -a,
      );
    }
    oval(x, y - 0.022, 0.009, 0.009, '#ffb522');
  }
  for (const ring of rings) {
    const x = 0.5 + ring.x,
      y = 0.5 - ring.y;
    oval(x, y + 0.007, 0.05, 0.05, '#29205c');
    oval(x, y, 0.048, 0.048, '#29205c');
    oval(x, y, 0.042, 0.042, '#fff9db');
    oval(x, y, 0.036, 0.036, ring.colour);
    oval(x, y, 0.025, 0.025, '#322061');
  }
}
