// Monster Munch: what the PlayWall hub shows before the game is opened (loaded at startup).
// The game itself is in game.js and is only loaded when its portal opens.
import {
  Group, Mesh, SphereGeometry, OctahedronGeometry, TorusGeometry, CircleGeometry,
  ConeGeometry, MeshStandardMaterial, MeshBasicMaterial,
} from '@iwsdk/core';
import { toy, sky, stars } from '../preview-kit.js';

export default {
  id: 'munch', title: 'Monster Munch', color: 0xff4081, order: 110,
  leak: ['fireflies', 'butterflies'],
  icon(g, w, h) {
    // Deep playful backdrop
    const gr = g.createRadialGradient(w * 0.5, h * 0.45, w * 0.06, w * 0.5, h * 0.5, w * 0.6);
    gr.addColorStop(0, '#361b6b');
    gr.addColorStop(1, '#0e0722');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Swirling glowing floor black hole at bottom
    g.strokeStyle = '#00f0ff';
    g.lineWidth = w * 0.045;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.77, w * 0.30, h * 0.11, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#04020a';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.77, w * 0.25, h * 0.085, 0, 0, Math.PI * 2);
    g.fill();

    // Chunky hungry monster face above
    g.fillStyle = '#7b4dff';
    g.beginPath();
    g.arc(w * 0.5, h * 0.41, w * 0.27, 0, Math.PI * 2);
    g.fill();

    // Cute gold horns
    g.fillStyle = '#ffd43b';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(w * (0.5 + s * 0.14), h * 0.22);
      g.lineTo(w * (0.5 + s * 0.26), h * 0.10);
      g.lineTo(w * (0.5 + s * 0.24), h * 0.27);
      g.closePath();
      g.fill();
    }

    // Little paws peeking at sides
    g.fillStyle = '#6b3ef5';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(w * (0.5 + s * 0.30), h * 0.52, w * 0.08, 0, Math.PI * 2);
      g.fill();
    }

    // Wide happy open mouth + white teeth + pink nose
    g.fillStyle = '#2d061c';
    g.beginPath();
    g.arc(w * 0.5, h * 0.46, w * 0.15, 0, Math.PI);
    g.fill();
    g.fillStyle = '#ffffff';
    for (const s of [-0.07, 0, 0.07]) {
      g.beginPath();
      g.moveTo(w * (0.5 + s - 0.03), h * 0.46);
      g.lineTo(w * (0.5 + s + 0.03), h * 0.46);
      g.lineTo(w * (0.5 + s), h * 0.52);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#ff4d88';
    g.beginPath();
    g.arc(w * 0.5, h * 0.42, w * 0.042, 0, Math.PI * 2);
    g.fill();

    // Big glossy eyes looking down at the hole
    for (const s of [-1, 1]) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(w * (0.5 + s * 0.11), h * 0.34, w * 0.075, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#120c29';
      g.beginPath();
      g.arc(w * (0.5 + s * 0.10), h * 0.365, w * 0.04, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(w * (0.5 + s * 0.085), h * 0.345, w * 0.015, 0, Math.PI * 2);
      g.fill();
    }
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#241457', '#080518');
      stars(g, w, h, 40);
      const gr = g.createRadialGradient(w * 0.5, h * 0.58, 6, w * 0.5, h * 0.58, w * 0.46);
      gr.addColorStop(0, 'rgba(255, 64, 129, 0.40)');
      gr.addColorStop(1, 'rgba(0, 240, 255, 0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
    build(group, { r, depth }) {
      // Mini protruding 3D monster head with cute paws & glossy nose
      const monster = new Group();
      monster.position.set(0, r * 0.16, depth * 0.42);
      const bodyMat = toy(0x7b4dff, 0.38);
      const head = new Mesh(new SphereGeometry(r * 0.30, 18, 14), bodyMat);
      head.scale.set(1.08, 0.96, 0.88);
      monster.add(head);

      const hornGeo = new ConeGeometry(r * 0.075, r * 0.19, 8);
      const hornMat = toy(0xffd43b, 0.32);
      for (const s of [-1, 1]) {
        const horn = new Mesh(hornGeo, hornMat);
        horn.position.set(s * r * 0.21, r * 0.24, 0);
        horn.rotation.z = -s * 0.45;
        monster.add(horn);
      }

      const pawGeo = new SphereGeometry(r * 0.10, 12, 10);
      const paws = [];
      for (const s of [-1, 1]) {
        const paw = new Mesh(pawGeo, bodyMat);
        paw.position.set(s * r * 0.36, -r * 0.08, r * 0.12);
        paw.scale.set(1.05, 0.82, 0.9);
        monster.add(paw);
        paws.push({ mesh: paw, side: s });
      }

      const nose = new Mesh(new SphereGeometry(r * 0.055, 10, 8), toy(0xff4d88, 0.22));
      nose.position.set(0, -r * 0.01, r * 0.28);
      monster.add(nose);

      const eyeGeo = new SphereGeometry(r * 0.095, 12, 10);
      const pupilGeo = new SphereGeometry(r * 0.048, 10, 8);
      const whiteMat = toy(0xffffff, 0.16);
      const darkMat = toy(0x110824, 0.14);
      const pupils = [];
      for (const s of [-1, 1]) {
        const eye = new Mesh(eyeGeo, whiteMat);
        eye.position.set(s * r * 0.13, r * 0.09, r * 0.22);
        const pupil = new Mesh(pupilGeo, darkMat);
        pupil.position.set(0, -r * 0.02, r * 0.068);
        eye.add(pupil);
        monster.add(eye);
        pupils.push(pupil);
      }

      const mouth = new Mesh(new SphereGeometry(r * 0.14, 12, 10), toy(0x2a0518, 0.7));
      mouth.scale.set(1.2, 0.72, 0.55);
      mouth.position.set(0, -r * 0.12, r * 0.21);
      monster.add(mouth);
      group.add(monster);

      // Swirling neon black hole beneath the monster
      const vortex = new Group();
      vortex.position.set(0, -r * 0.46, depth * 0.52);
      vortex.rotation.x = -Math.PI * 0.36;
      const core = new Mesh(new CircleGeometry(r * 0.24, 24), new MeshBasicMaterial({ color: 0x020108, toneMapped: false }));
      const rim = new Mesh(
        new TorusGeometry(r * 0.25, r * 0.036, 8, 24),
        new MeshStandardMaterial({ color: 0x00f0ff, emissive: 0xff4081, emissiveIntensity: 0.75, roughness: 0.25 }),
      );
      vortex.add(core, rim);
      group.add(vortex);

      // Orbiting gems getting spiralled in
      const gemGeo = new OctahedronGeometry(r * 0.068, 0);
      const gemCols = [0xff3b5c, 0x00e676, 0xffd43b, 0x2b95ff];
      const gems = gemCols.map((c, i) => {
        const m = new Mesh(gemGeo, toy(c, 0.25));
        group.add(m);
        return { m, phase: (i / gemCols.length) * Math.PI * 2 };
      });

      return {
        update(dt, t) {
          monster.position.y = r * 0.16 + Math.sin(t * 2.6) * r * 0.035;
          mouth.scale.y = 0.55 + Math.abs(Math.sin(t * 3.2)) * 0.45;
          for (const p of paws) {
            p.mesh.position.y = -r * 0.08 + Math.sin(t * 5.2 + p.side) * r * 0.04;
          }
          const lookX = Math.sin(t * 1.4) * r * 0.03;
          for (const p of pupils) p.position.x = lookX;
          rim.rotation.z = t * 2.4;
          for (let i = 0; i < gems.length; i++) {
            const g = gems[i];
            const u = ((t * 0.45 + i * 0.25) % 1);
            const ang = g.phase + t * 2.8 + u * 2.5;
            const rad = r * (0.48 * (1 - u * 0.85));
            g.m.position.set(
              Math.cos(ang) * rad,
              -r * 0.46 + Math.sin(ang) * rad * 0.35 + (1 - u) * r * 0.08,
              depth * 0.52 + Math.sin(ang) * r * 0.12,
            );
            g.m.rotation.y = t * 3 + i;
            g.m.scale.setScalar(Math.max(0.01, 1 - u * 0.88));
          }
        },
      };
    },
  },
  load: () => import('./game.js'),
};
