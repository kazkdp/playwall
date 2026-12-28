// Coconut Shy: light startup metadata and Carnival stall preview.
// game.js is loaded lazily only when the player opens the booth.
import {
  Group, Mesh, CylinderGeometry, SphereGeometry, CircleGeometry,
  MeshBasicMaterial,
} from 'three';
import { toy } from '../preview-kit.js';

function stripes(g, w, h) {
  const n = 8, sw = w / n;
  for (let i = 0; i < n; i++) {
    const gr = g.createLinearGradient(i * sw, 0, (i + 1) * sw, 0);
    if (i % 2 === 0) {
      gr.addColorStop(0, '#b51a2a');
      gr.addColorStop(0.5, '#e82b3e');
      gr.addColorStop(1, '#ad1625');
    } else {
      gr.addColorStop(0, '#ebd8bc');
      gr.addColorStop(0.5, '#fff8eb');
      gr.addColorStop(1, '#e5d2b4');
    }
    g.fillStyle = gr;
    g.fillRect(i * sw, 0, sw + 1, h);
  }
  const spot = g.createRadialGradient(w * 0.5, h * 0.48, w * 0.08, w * 0.5, h * 0.5, w * 0.72);
  spot.addColorStop(0, 'rgba(255,246,205,0.20)');
  spot.addColorStop(1, 'rgba(24,6,12,0.44)');
  g.fillStyle = spot;
  g.fillRect(0, 0, w, h);

  // Scalloped carnival awning valance with gold braided trim.
  const sc = 6, r = w / (sc * 2);
  for (let i = 0; i < sc; i++) {
    g.fillStyle = i % 2 === 0 ? '#e82b3e' : '#fff8eb';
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

function drawCoconutIcon(g, cx, cy, r, gold = false) {
  // Turned-wood post & shallow cup beneath coconut.
  g.fillStyle = '#a86026';
  g.fillRect(cx - r * 0.24, cy + r * 0.85, r * 0.48, r * 1.65);
  g.fillStyle = '#d48a42';
  g.beginPath();
  g.ellipse(cx, cy + r * 0.88, r * 0.68, r * 0.22, 0, 0, Math.PI * 2);
  g.fill();

  // Fuzzy brown (or gleaming gold) coconut body.
  const gr = g.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r * 1.05);
  if (gold) {
    gr.addColorStop(0, '#fff7b8');
    gr.addColorStop(0.55, '#ffd038');
    gr.addColorStop(1, '#b87008');
  } else {
    gr.addColorStop(0, '#9c6030');
    gr.addColorStop(0.6, '#6e3d1a');
    gr.addColorStop(1, '#3d1d0a');
  }
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(cx, cy, r * 0.96, r * 1.04, 0, 0, Math.PI * 2);
  g.fill();

  // Cute expressive cartoon eyes.
  for (const sx of [-1, 1]) {
    const ex = cx + sx * r * 0.34;
    const ey = cy - r * 0.08;
    g.fillStyle = '#fffef8';
    g.beginPath();
    g.arc(ex, ey, r * 0.24, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#241208';
    g.lineWidth = Math.max(1.5, r * 0.07);
    g.stroke();
    g.fillStyle = '#1c0f08';
    g.beginPath();
    g.arc(ex - r * 0.04, ey + r * 0.02, r * 0.11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(ex - r * 0.01, ey - r * 0.03, r * 0.045, 0, Math.PI * 2);
    g.fill();
  }

  if (gold) {
    // Tiny royal crown atop golden coconut.
    g.fillStyle = '#ffe052';
    g.strokeStyle = '#995800';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx - r * 0.42, cy - r * 0.92);
    g.lineTo(cx - r * 0.48, cy - r * 1.38);
    g.lineTo(cx - r * 0.18, cy - r * 1.12);
    g.lineTo(cx, cy - r * 1.48);
    g.lineTo(cx + r * 0.18, cy - r * 1.12);
    g.lineTo(cx + r * 0.48, cy - r * 1.38);
    g.lineTo(cx + r * 0.42, cy - r * 0.92);
    g.closePath();
    g.fill();
    g.stroke();
  }
}

export default {
  id: 'coconut-shy',
  title: 'Coconut Shy',
  color: 0xd92638,
  order: 214,
  board: 'carnival',
  room: true,
  hideWallOutline: true,
  icon(g, w, h) {
    stripes(g, w, h);
    g.save();
    g.scale(w / 200, h / 200);
    // 3 classic posts + expressive coconuts (center one golden crown!).
    drawCoconutIcon(g, 52, 114, 24, false);
    drawCoconutIcon(g, 148, 114, 24, false);
    drawCoconutIcon(g, 100, 102, 28, true);

    // Chunky tan wooden throwing ball flying in from lower left.
    const bx = 44, by = 148, br = 20;
    const bg = g.createRadialGradient(bx - 6, by - 6, 3, bx, by, br);
    bg.addColorStop(0, '#f4d9aa');
    bg.addColorStop(0.65, '#d6a25e');
    bg.addColorStop(1, '#996228');
    g.fillStyle = bg;
    g.beginPath();
    g.arc(bx, by, br, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#d62634';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(bx, by, br - 3, -0.35, 0.35);
    g.stroke();
    g.restore();
  },
  preview: {
    back: stripes,
    build(group, { r, depth }) {
      const rig = new Group();
      const postMat = toy(0xb96e2e, 0.52);
      const cupMat = toy(0xd48a42, 0.48);
      const cocoMat = toy(0x703d1a, 0.84);
      const goldMat = toy(0xffd23f, 0.24);
      const whiteMat = new MeshBasicMaterial({ color: 0xfffef8 });
      const darkMat = new MeshBasicMaterial({ color: 0x1c1008 });

      const postGeo = new CylinderGeometry(r * 0.055, r * 0.072, r * 0.56, 10);
      const cupGeo = new CylinderGeometry(r * 0.14, r * 0.075, r * 0.08, 12);
      const cocoGeo = new SphereGeometry(r * 0.18, 14, 10);
      const eyeGeo = new CircleGeometry(r * 0.048, 10);
      const pupGeo = new CircleGeometry(r * 0.024, 10);

      const posts = [-0.46, 0, 0.46].map((xNorm, i) => {
        const px = xNorm * r;
        const py = i === 1 ? -r * 0.04 : -r * 0.10;
        const post = new Mesh(postGeo, postMat);
        post.position.set(px, py - r * 0.42, depth * 0.24);
        const cup = new Mesh(cupGeo, cupMat);
        cup.position.set(px, py - r * 0.15, depth * 0.24);
        rig.add(post, cup);

        const coco = new Group();
        const body = new Mesh(cocoGeo, i === 1 ? goldMat : cocoMat);
        body.scale.set(0.95, 1.08, 0.95);
        coco.add(body);
        for (const sx of [-1, 1]) {
          const e = new Mesh(eyeGeo, whiteMat);
          e.position.set(sx * r * 0.068, r * 0.025, r * 0.165);
          e.rotation.y = sx * 0.28;
          const p = new Mesh(pupGeo, darkMat);
          p.position.set(0, 0, 0.002);
          e.add(p);
          coco.add(e);
        }
        coco.position.set(px, py, depth * 0.24);
        rig.add(coco);
        return { coco, bx: px, by: py };
      });

      const ball = new Mesh(new SphereGeometry(r * 0.135, 14, 10), toy(0xe2b778, 0.46));
      rig.add(ball);
      group.add(rig);

      return {
        update(_dt, t) {
          const cycle = (t * 0.68) % 1;
          const hit = cycle > 0.44;
          const f = Math.min(1, cycle / 0.44);
          ball.position.set(
            r * (-0.54 + 0.54 * f),
            r * (-0.34 + 0.46 * Math.sin(f * Math.PI)),
            depth * (0.86 - 0.56 * f),
          );
          ball.rotation.y = t * 4.0;
          ball.rotation.z = -t * 3.0;

          if (hit) {
            const u = (cycle - 0.44) / 0.56;
            ball.position.z = depth * (0.30 + 0.28 * u);
            ball.position.y -= r * 0.48 * u * u;
            // Center coconut launches backward spinning while neighbors wobble playfully!
            const mid = posts[1];
            mid.coco.position.set(mid.bx + r * 0.14 * u, mid.by + r * (0.28 * u - 0.58 * u * u), depth * (0.24 - 0.34 * u));
            mid.coco.rotation.set(-u * 5.2, u * 3.1, u * 2.4);
            posts[0].coco.rotation.z = Math.sin(u * 18) * 0.18 * (1 - u);
            posts[2].coco.rotation.z = -Math.sin(u * 18) * 0.18 * (1 - u);
          } else {
            for (let i = 0; i < posts.length; i++) {
              posts[i].coco.position.set(posts[i].bx, posts[i].by, depth * 0.24);
              posts[i].coco.rotation.set(0, Math.sin(t * 2.2 + i) * 0.16, 0);
            }
          }
        },
      };
    },
  },
  load: () => import('./game.js'),
};
