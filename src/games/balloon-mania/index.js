// Balloon Mania: light metadata & live hex portal diorama loaded at startup.
// Full game lives in ./game.js and loads lazily when the portal opens.
import {
  Group, Mesh, SphereGeometry, CylinderGeometry, TorusGeometry, BoxGeometry,
  MeshBasicMaterial,
} from '@iwsdk/core';
import { toy, wrap, sky } from '../preview-kit.js';

export default {
  id: 'balloon-mania',
  title: 'Balloon Mania',
  color: 0xff4769,
  order: 15,
  icon(g, w, h) {
    // Warm sunlit carnival factory glow backdrop
    const bg = g.createRadialGradient(w * 0.5, h * 0.42, w * 0.08, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, '#ffe39a');
    bg.addColorStop(0.55, '#ff7b54');
    bg.addColorStop(1, '#5a1e38');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Protruding brass pressure frame arch
    g.strokeStyle = '#e6b44c';
    g.lineWidth = w * 0.075;
    g.strokeRect(w * 0.12, h * 0.14, w * 0.76, h * 0.72);
    g.strokeStyle = '#c82d3b';
    g.lineWidth = w * 0.028;
    g.strokeRect(w * 0.16, h * 0.18, w * 0.68, h * 0.64);

    // Sweeping golden silk ribbon slash arc across the balloons
    g.strokeStyle = 'rgba(255, 240, 140, 0.92)';
    g.lineWidth = w * 0.045;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(w * 0.14, h * 0.72);
    g.quadraticCurveTo(w * 0.48, h * 0.46, w * 0.88, h * 0.24);
    g.stroke();

    // Glossy Pixar balloon cluster + striped Boom balloon
    const items = [
      [0.34, 0.50, 0.14, '#2bb8ff'],
      [0.67, 0.54, 0.13, '#3ce07a'],
      [0.50, 0.42, 0.18, '#ff4769'],
    ];
    for (const [bx, by, br, col] of items) {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(w * bx, h * by, w * br, h * br * 1.16, 0, 0, Math.PI * 2);
      g.fill();
      // Glossy specular window glint
      g.fillStyle = 'rgba(255,255,255,0.68)';
      g.beginPath();
      g.ellipse(w * (bx - br * 0.34), h * (by - br * 0.36), w * br * 0.24, h * br * 0.38, -0.45, 0, Math.PI * 2);
      g.fill();
    }

    // Metallic gold stripes on center Boom balloon
    g.strokeStyle = '#ffd84d';
    g.lineWidth = w * 0.032;
    g.beginPath();
    g.arc(w * 0.50, h * 0.42, w * 0.12, -0.7, 0.9);
    g.stroke();

    // Brass pressure dial badge in top-left corner
    g.fillStyle = '#e6b44c';
    g.beginPath();
    g.arc(w * 0.22, h * 0.24, w * 0.095, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff5dd';
    g.beginPath();
    g.arc(w * 0.22, h * 0.24, w * 0.068, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#d92638';
    g.lineWidth = w * 0.022;
    g.beginPath();
    g.moveTo(w * 0.22, h * 0.24);
    g.lineTo(w * 0.27, h * 0.20);
    g.stroke();
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#3d2238', '#ff9b54');
      // Subtle toy-factory vault arches & warm skylight beams
      g.fillStyle = 'rgba(255, 224, 140, 0.22)';
      g.beginPath();
      g.moveTo(w * 0.22, 0);
      g.lineTo(w * 0.48, 0);
      g.lineTo(w * 0.68, h);
      g.lineTo(w * 0.34, h);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(230, 180, 76, 0.45)';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(w * 0.5, h * 0.58, w * 0.36, 0, Math.PI * 2);
      g.stroke();
    },
    build(group, { r, depth }) {
      const stage = new Group();
      group.add(stage);

      // Miniature brass factory ring + spinning turbine in the back
      const ring = new Mesh(new TorusGeometry(r * 0.48, r * 0.055, 8, 24), toy(0xd9a441, 0.28));
      ring.position.set(0, 0, depth * 0.16);
      stage.add(ring);

      const turbine = new Group();
      turbine.position.set(0, 0, depth * 0.12);
      const bladeGeo = new BoxGeometry(r * 0.72, r * 0.075, r * 0.025);
      const bladeMat = toy(0xc82d3b, 0.35);
      for (let i = 0; i < 3; i++) {
        const b = new Mesh(bladeGeo, bladeMat);
        b.rotation.z = (i * Math.PI) / 3;
        turbine.add(b);
      }
      stage.add(turbine);

      // Rising glossy balloon bouquet + pulsing gold-banded Boom balloon
      const palette = [0xff4769, 0xffd13b, 0x2bb8ff, 0x3ce07a, 0xa66cff];
      const bGeo = new SphereGeometry(r * 0.15, 16, 12);
      const knotGeo = new CylinderGeometry(r * 0.015, r * 0.032, r * 0.04, 6);
      const strGeo = new CylinderGeometry(0.001, 0.001, r * 0.26, 4);
      const strMat = new MeshBasicMaterial({ color: 0xfff6e5 });

      const balloons = palette.map((c, i) => {
        const g = new Group();
        const body = new Mesh(bGeo, toy(c, 0.18));
        body.scale.set(0.95, 1.18, 0.95);
        const knot = new Mesh(knotGeo, toy(c, 0.25));
        knot.position.y = -r * 0.18;
        const str = new Mesh(strGeo, strMat);
        str.position.y = -r * 0.32;
        g.add(body, knot, str);
        stage.add(g);
        return {
          g,
          x: (i / (palette.length - 1) - 0.5) * r * 0.95,
          z: depth * (0.34 + (i % 3) * 0.18),
          sp: r * (0.28 + (i % 2) * 0.09),
          ph: i * 0.41 * r * 2,
        };
      });

      return {
        update(_dt, t) {
          turbine.rotation.z = t * 1.4;
          for (const it of balloons) {
            const y = wrap(it.ph + t * it.sp, -r * 0.95, r * 0.95);
            it.g.position.set(it.x + Math.sin(t * 2.1 + it.ph * 8) * r * 0.055, y, it.z);
            const k = Math.max(0.001, Math.min(1, (r * 0.92 - Math.abs(y)) / (r * 0.28)));
            it.g.scale.setScalar(k);
          }
        },
      };
    },
  },
  load: () => import('./game.js'),
};
