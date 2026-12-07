// Sand Carve: light metadata & live portal diorama loaded at startup.
// The full game lives in game.js and loads lazily when its portal opens.
import {
  Mesh, PlaneGeometry, SphereGeometry, CylinderGeometry,
  MeshStandardMaterial, MeshBasicMaterial,
} from '@iwsdk/core';
import { toy, wrap } from '../preview-kit.js';

export default {
  id: 'sandcarve', title: 'Sand Carve', color: 0xffb74d, order: 100,
  leak: ['paper', 'fireflies'],
  icon(g, w, h) {
    // Stratified desert sand layers
    const bands = ['#f6d08c', '#e89f54', '#d96b43', '#f2be72', '#c85a3b'];
    const bh = h / bands.length;
    for (let i = 0; i < bands.length; i++) {
      g.fillStyle = bands[i];
      g.beginPath();
      g.moveTo(0, i * bh);
      for (let x = 0; x <= w; x += w / 8) {
        g.lineTo(x, i * bh + Math.sin(x * 0.06 + i * 1.4) * h * 0.025);
      }
      g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
    }
    // Carved dark-slate S-tunnel with warm bevel rim
    g.lineCap = 'round'; g.lineJoin = 'round';
    const trace = () => {
      g.beginPath();
      g.moveTo(w * 0.30, h * 0.22);
      g.bezierCurveTo(w * 0.34, h * 0.42, w * 0.72, h * 0.44, w * 0.66, h * 0.62);
      g.bezierCurveTo(w * 0.62, h * 0.75, w * 0.50, h * 0.78, w * 0.50, h * 0.90);
    };
    g.strokeStyle = 'rgba(28, 16, 12, 0.55)'; g.lineWidth = w * 0.22; trace(); g.stroke();
    g.strokeStyle = '#18212e'; g.lineWidth = w * 0.16; trace(); g.stroke();
    // Bright glossy marbles rolling down the carved channel
    for (const [mx, my, col] of [
      [0.31, 0.24, '#ff4081'], [0.44, 0.40, '#00e5ff'],
      [0.64, 0.58, '#ffd43b'], [0.51, 0.80, '#69db7c'],
    ]) {
      g.fillStyle = col;
      g.beginPath(); g.arc(w * mx, h * my, w * 0.065, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.beginPath(); g.arc(w * (mx - 0.02), h * (my - 0.02), w * 0.02, 0, Math.PI * 2); g.fill();
    }
  },
  preview: {
    back(g, w, h) {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#182433');
      grad.addColorStop(1, '#0e1722');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      // Warm feathered earth-and-ocean kinetic sand strata with organic sculpted S-channel
      const bands = ['#f0d39a', '#dda35e', '#c66b3d', '#4fa8ad', '#e4b876'];
      g.save();
      const mask = g.createRadialGradient(w * 0.5, h * 0.46, w * 0.14, w * 0.5, h * 0.46, w * 0.48);
      mask.addColorStop(0, 'rgba(255,255,255,1)');
      mask.addColorStop(0.75, 'rgba(255,255,255,0.92)');
      mask.addColorStop(1, 'rgba(255,255,255,0)');
      for (let i = 0; i < bands.length; i++) {
        g.fillStyle = bands[i];
        g.beginPath();
        const y0 = h * (0.14 + i * 0.13);
        g.moveTo(w * 0.12, y0);
        for (let x = 0.12; x <= 0.881; x += 0.095) {
          g.lineTo(w * x, y0 + Math.sin(x * 11 + i * 1.4) * h * 0.022);
        }
        g.lineTo(w * 0.88, h * 0.80);
        g.lineTo(w * 0.12, h * 0.80);
        g.closePath();
        g.fill();
      }
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = mask;
      g.fillRect(0, 0, w, h);
      g.restore();
      // Sculpted dark slate channel with soft bevel shadow
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(20, 12, 10, 0.55)';
      g.lineWidth = w * 0.16;
      g.beginPath();
      g.moveTo(w * 0.36, h * 0.22);
      g.quadraticCurveTo(w * 0.64, h * 0.46, w * 0.50, h * 0.75);
      g.stroke();
      g.strokeStyle = '#18212e';
      g.lineWidth = w * 0.11;
      g.stroke();
    },
    build(group, { r, depth }) {
      // Frameless layered kinetic sand diorama: soft translucent chute, glossy lip jar, & rolling marbles
      const fh = r * 1.08;
      const lipMat = toy(0xffb74d, 0.25);
      const glassMat = new MeshBasicMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.36, depthWrite: false });
      const chute = new Mesh(new PlaneGeometry(r * 0.25, r * 0.30), glassMat);
      chute.position.set(0, -fh * 0.42, depth * 0.38);
      chute.rotation.x = -0.95;
      group.add(chute);
      const jar = new Mesh(new CylinderGeometry(r * 0.22, r * 0.19, r * 0.26, 18, 1, true), glassMat);
      jar.position.set(0, -fh * 0.66, depth * 0.54);
      group.add(jar);
      const jarRim = new Mesh(new CylinderGeometry(r * 0.23, r * 0.23, r * 0.032, 18, 1, true), lipMat);
      jarRim.position.set(0, -fh * 0.53, depth * 0.54);
      group.add(jarRim);
      // 4 bright jewel marbles rolling smoothly down the frameless channel into the jar
      const cols = [0xff3366, 0x00d9ff, 0xffca28, 0x2ee67a];
      const marbles = cols.map(c => {
        const m = new Mesh(new SphereGeometry(r * 0.078, 16, 12), new MeshStandardMaterial({ color: c, roughness: 0.14, metalness: 0.06 }));
        group.add(m);
        return m;
      });
      return {
        update(_dt, time) {
          marbles.forEach((m, i) => {
            const u = wrap(time * 0.44 + i * 0.25, 0, 1);
            if (u < 0.65) {
              const p = u / 0.65;
              const x = Math.sin(p * Math.PI) * r * 0.22 - r * 0.12 * (1 - p);
              const y = fh * (0.36 - p * 0.78);
              m.position.set(x, y, depth * 0.24);
              m.scale.setScalar(Math.min(1, p * 8));
            } else {
              const p = (u - 0.65) / 0.35;
              const x = (i - 1.5) * r * 0.055 * p;
              const y = -fh * 0.42 - fh * 0.28 * p * p + Math.sin(p * Math.PI) * r * 0.08;
              const z = depth * (0.24 + 0.30 * p);
              m.position.set(x, y, z);
              m.scale.setScalar(p > 0.82 ? Math.max(0.01, (1 - p) / 0.18) : 1);
            }
          });
          jar.scale.y = 1 + 0.05 * Math.sin(time * 4.5);
        },
      };
    },
  },
  load: () => import('./game.js'),
};
