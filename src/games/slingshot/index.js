// Slingshot Smash: light startup metadata & live portal diorama (loaded at startup).
// The full Havok physics fortress game lives in game.js and loads lazily when its portal opens.
import {
  Group, Mesh, BoxGeometry, CylinderGeometry, OctahedronGeometry, SphereGeometry,
  TorusGeometry, MeshStandardMaterial, Vector3, Quaternion,
} from '@iwsdk/core';
import { toy, sky } from '../preview-kit.js';

const UP = new Vector3(0, 1, 0);

export default {
  id: 'slingshot', title: 'Slingshot Smash', color: 0xff9f2e, order: 130,
  icon(g, w, h) {
    // Deep Ghibli night: indigo sky, stars and a big moon
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#060b26');
    gr.addColorStop(0.6, '#1b2f68');
    gr.addColorStop(1, '#3a4c8a');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      const x = ((i * 0.618) % 1) * w; const y = ((i * 0.377) % 0.6) * h;
      g.fillRect(x, y, w * 0.008, w * 0.008);
    }
    g.fillStyle = '#fff2d6';
    g.beginPath(); g.arc(w * 0.22, h * 0.24, w * 0.09, 0, Math.PI * 2); g.fill();

    // Floating plinth: mossy slab over a tapering rock
    g.fillStyle = '#4a4038';
    g.beginPath();
    g.moveTo(w * 0.22, h * 0.56); g.lineTo(w * 0.78, h * 0.56); g.lineTo(w * 0.52, h * 0.86); g.closePath();
    g.fill();
    g.fillStyle = '#5d6b55';
    g.fillRect(w * 0.18, h * 0.50, w * 0.64, h * 0.07);
    g.fillStyle = '#ffb347';
    g.beginPath(); g.arc(w * 0.50, h * 0.63, w * 0.025, 0, Math.PI * 2); g.fill();

    // Little fort: stone tower with a terracotta roof and a soot-imp peeking out
    g.fillStyle = '#d4c6b2';
    g.fillRect(w * 0.40, h * 0.30, w * 0.20, h * 0.20);
    g.fillStyle = '#c4553a';
    g.beginPath();
    g.moveTo(w * 0.36, h * 0.31); g.lineTo(w * 0.50, h * 0.17); g.lineTo(w * 0.64, h * 0.31); g.closePath();
    g.fill();
    g.fillStyle = '#16121c';
    g.beginPath(); g.arc(w * 0.50, h * 0.43, w * 0.06, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(w * 0.47, h * 0.41, w * 0.018, w * 0.018);
    g.fillRect(w * 0.51, h * 0.41, w * 0.018, w * 0.018);

    // Wall-frame vertical brass rails on left & right edges
    g.fillStyle = '#d8a648';
    g.fillRect(w * 0.05, h * 0.16, w * 0.055, h * 0.68);
    g.fillRect(w * 0.895, h * 0.16, w * 0.055, h * 0.68);

    // Taut glowing amber wall-wide elastic band stretching edge-to-edge + iron ball
    g.strokeStyle = '#ffb74d';
    g.lineWidth = w * 0.042;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(w * 0.09, h * 0.66);
    g.lineTo(w * 0.50, h * 0.78);
    g.lineTo(w * 0.91, h * 0.66);
    g.stroke();

    g.fillStyle = '#3d4552';
    g.beginPath();
    g.arc(w * 0.50, h * 0.78, w * 0.095, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 224, 150, 0.85)';
    g.beginPath();
    g.arc(w * 0.47, h * 0.75, w * 0.030, 0, Math.PI * 2);
    g.fill();
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#060b26', '#2c3f7c');
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 60; i++) {
        const x = ((i * 0.618) % 1) * w; const y = ((i * 0.377) % 0.8) * h;
        const s = i % 7 === 0 ? 2.4 : 1.2;
        g.fillRect(x, y, s, s);
      }
      g.fillStyle = '#fff2d6';
      g.beginPath(); g.arc(w * 0.78, h * 0.22, w * 0.07, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(150, 170, 225, 0.35)';
      for (const [x, y, rx] of [[0.2, 0.82, 0.3], [0.7, 0.9, 0.35], [0.45, 0.72, 0.2]]) {
        g.beginPath(); g.ellipse(w * x, h * y, w * rx, h * 0.06, 0, 0, Math.PI * 2); g.fill();
      }
    },
    build(group, { r, depth }) {
      const stoneMat = toy(0xd4c6b0, 0.85);
      const slabMat = toy(0x5d6b55, 0.9);
      const rockMat = toy(0x4a4038, 0.95);
      const woodMat = toy(0x5a3c28, 0.75);
      const roofMat = toy(0xc4553a, 0.7);
      const sootMat = toy(0x16121c, 0.9);
      const eyeMat = new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 });
      const coreMat = new MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a1a, emissiveIntensity: 1.1 });
      const brassMat = new MeshStandardMaterial({ color: 0xd4a44a, roughness: 0.3, metalness: 0.82 });
      const ironMat = new MeshStandardMaterial({ color: 0x454c58, roughness: 0.28, metalness: 0.85 });
      const cordMat = new MeshStandardMaterial({ color: 0xf08c2e, emissive: 0x6b2800, emissiveIntensity: 0.45, roughness: 0.45 });

      // Mini floating sky-plinth with a little fort and a soot-imp, drifting gently in the night
      const fort = new Group();
      fort.position.set(0, -r * 0.16, depth * 0.26);
      const slab = new Mesh(new BoxGeometry(r * 1.15, r * 0.10, r * 0.48), slabMat);
      slab.position.y = -r * 0.05;
      const rock = new Mesh(new CylinderGeometry(r * 0.46, r * 0.02, r * 0.62, 7), rockMat);
      rock.scale.z = 0.45;
      rock.position.y = -r * 0.41;
      const core = new Mesh(new OctahedronGeometry(r * 0.06, 0), coreMat);
      core.position.set(0, -r * 0.26, r * 0.13);
      fort.add(slab, rock, core);
      for (const s of [-1, 1]) {
        const rail = new Mesh(new BoxGeometry(r * 1.0, r * 0.04, r * 0.04), woodMat);
        rail.position.set(0, -r * 0.12, s * r * 0.2);
        fort.add(rail);
      }
      const tower = new Mesh(new BoxGeometry(r * 0.34, r * 0.40, r * 0.26), stoneMat);
      tower.position.set(-r * 0.18, r * 0.20, 0);
      const roof = new Mesh(new CylinderGeometry(0, r * 0.28, r * 0.24, 4), roofMat);
      roof.rotation.y = Math.PI * 0.25;
      roof.position.set(-r * 0.18, r * 0.52, 0);
      const crate = new Mesh(new BoxGeometry(r * 0.22, r * 0.22, r * 0.22), woodMat);
      crate.position.set(r * 0.30, r * 0.11, 0);
      fort.add(tower, roof, crate);
      const imp = new Mesh(new SphereGeometry(r * 0.09, 12, 9), sootMat);
      imp.position.set(r * 0.30, r * 0.31, r * 0.02);
      for (const s of [-1, 1]) {
        const eye = new Mesh(new SphereGeometry(r * 0.022, 8, 6), eyeMat);
        eye.scale.z = 0.4;
        eye.position.set(s * r * 0.032, r * 0.012, r * 0.082);
        imp.add(eye);
      }
      fort.add(imp);
      group.add(fort);

      // Mini wall-wide brass rails & animated stretching elastic cords across the portal opening!
      const railX = r * 0.78;
      const railY = -r * 0.28;
      const railZ = depth * 0.72;
      const railGeo = new CylinderGeometry(r * 0.024, r * 0.024, r * 0.86, 8);
      for (const s of [-1, 1]) {
        const rail = new Mesh(railGeo, brassMat);
        rail.position.set(s * railX, railY + r * 0.06, railZ);
        group.add(rail);
      }
      const cordGeo = new CylinderGeometry(r * 0.018, r * 0.018, 1, 8);
      const cordL = new Mesh(cordGeo, cordMat);
      const cordR = new Mesh(cordGeo, cordMat);
      group.add(cordL, cordR);

      // Mini iron ball launching playfully at the fort
      const orb = new Mesh(new SphereGeometry(r * 0.11, 14, 10), ironMat);
      const orbBand = new Mesh(new TorusGeometry(r * 0.112, r * 0.014, 6, 16), brassMat);
      orb.add(orbBand);
      group.add(orb);

      const pL = new Vector3(-railX, railY, railZ);
      const pR = new Vector3(railX, railY, railZ);
      const pC = new Vector3(0, railY, railZ);
      const dir = new Vector3();
      const quat = new Quaternion();

      function stretchMiniCord(mesh, a, b) {
        dir.subVectors(b, a);
        const len = Math.max(0.01, dir.length());
        mesh.position.copy(a).addScaledVector(dir, 0.5);
        dir.divideScalar(len);
        quat.setFromUnitVectors(UP, dir);
        mesh.quaternion.copy(quat);
        mesh.scale.set(1, len, 1);
      }

      return {
        update(_dt, t) {
          fort.position.y = -r * 0.16 + Math.sin(t * 0.9) * r * 0.02;
          imp.position.y = r * 0.31 + Math.abs(Math.sin(t * 3.1)) * r * 0.05;
          core.rotation.y = t * 1.5;

          const c = (t * 0.55) % 1;
          if (c < 0.55) {
            const p = Math.sin((c / 0.55) * Math.PI * 0.5);
            pC.set(0, railY - p * r * 0.08, railZ + p * depth * 0.26);
            orb.position.copy(pC);
            orb.scale.setScalar(1);
          } else {
            const f = (c - 0.55) / 0.45;
            pC.set(0, railY, railZ - Math.sin(f * Math.PI * 3) * Math.exp(-f * 4) * depth * 0.08);
            orb.position.set(0, railY + Math.sin(f * Math.PI) * r * 0.44 + f * r * 0.40, railZ + depth * 0.24 - f * depth * 0.74);
            orb.scale.setScalar(f > 0.85 ? Math.max(0.01, (1 - f) / 0.15) : 1);
          }
          stretchMiniCord(cordL, pL, pC);
          stretchMiniCord(cordR, pR, pC);
          orb.rotation.x = t * 4.5;
        },
      };
    },
  },
  load: () => import('./game.js'),
};
