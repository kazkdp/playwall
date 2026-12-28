// Boop-a-Critter: light startup metadata and Carnival stall diorama preview.
// game.js is loaded lazily only when the player opens the booth.
import { Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { toy } from '../preview-kit.js';

function carnivalStripes(g, w, h) {
  const n = 8;
  const sw = w / n;
  for (let i = 0; i < n; i++) {
    const gr = g.createLinearGradient(i * sw, 0, (i + 1) * sw, 0);
    if (i % 2 === 0) {
      gr.addColorStop(0, '#ba1b2b');
      gr.addColorStop(0.5, '#eb2f42');
      gr.addColorStop(1, '#b01826');
    } else {
      gr.addColorStop(0, '#ebd8bc');
      gr.addColorStop(0.5, '#fff8eb');
      gr.addColorStop(1, '#e6d3b5');
    }
    g.fillStyle = gr;
    g.fillRect(i * sw, 0, sw + 1, h);
  }
  const spot = g.createRadialGradient(w * 0.5, h * 0.48, w * 0.08, w * 0.5, h * 0.5, w * 0.72);
  spot.addColorStop(0, 'rgba(255,244,200,0.2)');
  spot.addColorStop(1, 'rgba(28,6,14,0.42)');
  g.fillStyle = spot;
  g.fillRect(0, 0, w, h);

  // Scalloped red-and-cream carnival awning valance with gold trim.
  const sc = 6;
  const r = w / (sc * 2);
  for (let i = 0; i < sc; i++) {
    g.fillStyle = i % 2 === 0 ? '#eb2f42' : '#fff7eb';
    g.beginPath();
    g.rect(i * 2 * r, 0, 2 * r + 0.5, h * 0.13);
    g.arc(i * 2 * r + r, h * 0.13, r, 0, Math.PI);
    g.fill();
    g.strokeStyle = '#ffd24a';
    g.lineWidth = Math.max(2, w * 0.014);
    g.beginPath();
    g.arc(i * 2 * r + r, h * 0.13, r - 2, 0, Math.PI);
    g.stroke();
  }
}

export default {
  id: 'boop-a-critter',
  title: 'Boop-a-Critter',
  color: 0xe83142,
  order: 212,
  board: 'carnival',
  room: true,
  hideWallOutline: true,
  icon(g, w, h) {
    carnivalStripes(g, w, h);
    g.save();
    g.scale(w / 200, h / 200);

    // Chunky tilted wooden critter stage deck.
    g.fillStyle = '#8a4618';
    g.beginPath();
    g.moveTo(22, 174);
    g.lineTo(178, 174);
    g.lineTo(164, 134);
    g.lineTo(36, 134);
    g.closePath();
    g.fill();

    g.fillStyle = '#d48a42';
    g.beginPath();
    g.moveTo(26, 162);
    g.lineTo(174, 162);
    g.lineTo(162, 122);
    g.lineTo(38, 122);
    g.closePath();
    g.fill();

    // Hole rims + dark holes.
    const holes = [[58, 144, 18], [100, 140, 22], [142, 144, 18]];
    for (const [hx, hy, hr] of holes) {
      g.fillStyle = '#f2be3d';
      g.beginPath(); g.ellipse(hx, hy, hr + 4, (hr + 4) * 0.45, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#24100a';
      g.beginPath(); g.ellipse(hx, hy, hr, hr * 0.4, 0, 0, Math.PI * 2); g.fill();
    }

    // Center cheeky cartoon gopher with big eyes and yellow hard hat!
    g.fillStyle = '#c97b42';
    g.beginPath(); g.ellipse(100, 114, 24, 30, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffe4b8';
    g.beginPath(); g.ellipse(100, 124, 15, 16, 0, 0, Math.PI * 2); g.fill();
    // Ears
    g.fillStyle = '#c97b42';
    g.beginPath(); g.arc(78, 92, 8, 0, Math.PI * 2); g.arc(122, 92, 8, 0, Math.PI * 2); g.fill();
    // Big bright eyes
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(91, 102, 8, 0, Math.PI * 2); g.arc(109, 102, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#181020';
    g.beginPath(); g.arc(92, 102, 4.5, 0, Math.PI * 2); g.arc(108, 102, 4.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(94, 100, 1.8, 0, Math.PI * 2); g.arc(110, 100, 1.8, 0, Math.PI * 2); g.fill();
    // Pink nose & cheeks
    g.fillStyle = '#ff6b8a';
    g.beginPath(); g.ellipse(100, 112, 6, 4.5, 0, 0, Math.PI * 2); g.fill();
    // Shiny yellow hard hat!
    g.fillStyle = '#ffd233';
    g.beginPath(); g.arc(100, 86, 22, Math.PI, 0); g.closePath(); g.fill();
    g.fillRect(74, 84, 52, 6);

    // Comic impact star sparkles.
    const drawStar = (cx, cy, sr, col) => {
      g.fillStyle = col;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? sr : sr * 0.45;
        if (i === 0) g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        else g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    };
    drawStar(54, 78, 13, '#ffe44a');
    drawStar(146, 74, 11, '#45e5ff');
    drawStar(150, 102, 8, '#ff7aa2');
    g.restore();
  },
  preview: {
    back: carnivalStripes,
    build(group, { r, depth }) {
      const rig = new Group();
      // Mini 45° tilted wooden stage inside the Carnival booth window!
      const stage = new Group();
      stage.position.set(0, -r * 0.22, depth * 0.36);
      stage.rotation.x = -Math.PI / 4;
      rig.add(stage);

      const deck = new Mesh(new BoxGeometry(r * 1.24, r * 0.72, r * 0.16), toy(0xd48a42, 0.52));
      deck.position.z = -r * 0.08;
      const trim = new Mesh(new BoxGeometry(r * 1.28, r * 0.07, r * 0.18), toy(0xe83142, 0.4));
      trim.position.set(0, -r * 0.36, -r * 0.07);
      stage.add(deck, trim);

      const rimGeo = new TorusGeometry(r * 0.165, r * 0.032, 10, 20);
      const rimMat = toy(0x995220, 0.45);
      const holeGeo = new CylinderGeometry(r * 0.155, r * 0.155, r * 0.04, 18);
      holeGeo.rotateX(Math.PI / 2);
      const holeMat = toy(0x180a08, 0.9);
      const bodyGeo = new SphereGeometry(r * 0.135, 14, 10);
      const eyeGeo = new SphereGeometry(r * 0.042, 10, 8);
      const pupilGeo = new SphereGeometry(r * 0.023, 8, 6);
      const whiteMat = toy(0xffffff, 0.25);
      const darkMat = toy(0x160f1d, 0.2);
      const hatGeo = new SphereGeometry(r * 0.145, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
      const hatMat = toy(0xffd233, 0.22);

      const specs = [
        { x: -r * 0.35, y: -r * 0.06, col: 0xc97b42, hat: false, phase: 0 },
        { x: 0, y: r * 0.10, col: 0x7a5c8a, hat: true, phase: 2.1 },
        { x: r * 0.35, y: -r * 0.06, col: 0x45a0a8, hat: false, phase: 4.2 },
      ];

      const critters = specs.map(s => {
        const rim = new Mesh(rimGeo, rimMat);
        rim.position.set(s.x, s.y, r * 0.01);
        const hole = new Mesh(holeGeo, holeMat);
        hole.position.set(s.x, s.y, 0);
        stage.add(rim, hole);

        const cGroup = new Group();
        cGroup.position.set(s.x, s.y, 0);
        const body = new Mesh(bodyGeo, toy(s.col, 0.58));
        body.scale.set(1, 1, 1.35);
        cGroup.add(body);

        for (const side of [-1, 1]) {
          const eye = new Mesh(eyeGeo, whiteMat);
          eye.position.set(side * r * 0.055, -r * 0.10, r * 0.08);
          const pupil = new Mesh(pupilGeo, darkMat);
          pupil.position.set(side * r * 0.055, -r * 0.125, r * 0.095);
          cGroup.add(eye, pupil);
        }

        if (s.hat) {
          const hat = new Mesh(hatGeo, hatMat);
          hat.rotation.x = Math.PI / 2;
          hat.position.set(0, 0, r * 0.11);
          cGroup.add(hat);
        }

        stage.add(cGroup);
        return { g: cGroup, phase: s.phase };
      });

      group.add(rig);

      return {
        update(_dt, t) {
          for (let i = 0; i < critters.length; i++) {
            const c = critters[i];
            const wave = Math.sin(t * 2.6 + c.phase);
            const pop = Math.max(0, wave);
            const squash = wave < -0.7 ? (Math.abs(wave) - 0.7) / 0.3 : 0;
            c.g.position.z = pop * r * 0.22 - (1 - pop) * r * 0.06;
            c.g.scale.set(1 + squash * 0.25, 1 + squash * 0.25, Math.max(0.25, 0.55 + pop * 0.55));
            c.g.visible = pop > 0.02;
          }
        },
      };
    },
  },
  load: () => import('./game.js'),
};
