// Slingshot Smash: light startup metadata & live portal diorama (loaded at startup).
// The full Havok physics fortress game lives in game.js and loads lazily when its portal opens.
import {
  Group, Mesh, BoxGeometry, CylinderGeometry, OctahedronGeometry, SphereGeometry,
  TorusGeometry, MeshStandardMaterial, Vector3, Quaternion,
} from '@iwsdk/core';
import { toy, sky } from '../preview-kit.js';
import { createGemGeometry } from './gems.js';

const UP = new Vector3(0, 1, 0);

export default {
  id: 'slingshot', title: 'Slingshot Smash', color: 0xff9f2e, order: 130,
  icon(g, w, h) {
    // Ghibli summer sky over a patchwork countryside far below
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2f6fc4');
    gr.addColorStop(0.55, '#9cc4ea');
    gr.addColorStop(0.62, '#dbe9ee');
    gr.addColorStop(0.66, '#8fb86a');
    gr.addColorStop(1, '#5f8f4a');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (const [x, y, rx] of [[0.2, 0.2, 0.14], [0.3, 0.17, 0.1], [0.78, 0.3, 0.12]]) {
      g.beginPath(); g.ellipse(w * x, h * y, w * rx, h * 0.05, 0, 0, Math.PI * 2); g.fill();
    }

    // Floating plinth: mossy slab over a tapering rock
    g.fillStyle = '#4a4038';
    g.beginPath();
    g.moveTo(w * 0.22, h * 0.56); g.lineTo(w * 0.78, h * 0.56); g.lineTo(w * 0.52, h * 0.86); g.closePath();
    g.fill();
    g.fillStyle = '#5d6b55';
    g.fillRect(w * 0.18, h * 0.50, w * 0.64, h * 0.07);
    g.fillStyle = '#ffb347';
    g.beginPath(); g.arc(w * 0.50, h * 0.63, w * 0.025, 0, Math.PI * 2); g.fill();

    // Little open timber fort with a terracotta roof and a glowing gem star inside
    g.fillStyle = '#7a5030';
    g.fillRect(w * 0.38, h * 0.30, w * 0.035, h * 0.20);
    g.fillRect(w * 0.585, h * 0.30, w * 0.035, h * 0.20);
    g.fillRect(w * 0.36, h * 0.29, w * 0.28, h * 0.035);
    g.fillStyle = '#c4553a';
    g.beginPath();
    g.moveTo(w * 0.35, h * 0.30); g.lineTo(w * 0.50, h * 0.16); g.lineTo(w * 0.65, h * 0.30); g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255, 190, 40, 0.35)';
    g.beginPath(); g.arc(w * 0.50, h * 0.42, w * 0.07, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd23c';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5; const rr = (i % 2 ? 0.022 : 0.05) * w;
      g.lineTo(w * 0.50 + Math.cos(a) * rr, h * 0.42 + Math.sin(a) * rr);
    }
    g.closePath(); g.fill();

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
      sky(g, w, h, '#2f6fc4', '#dbe9ee');
      g.fillStyle = '#8fb86a';
      g.fillRect(0, h * 0.72, w, h * 0.28);
      g.fillStyle = '#c9b66a';
      g.fillRect(w * 0.1, h * 0.8, w * 0.3, h * 0.06);
      g.fillStyle = '#6fa258';
      g.fillRect(w * 0.55, h * 0.86, w * 0.35, h * 0.08);
      g.fillStyle = '#fff6dc';
      g.beginPath(); g.arc(w * 0.18, h * 0.2, w * 0.05, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (const [x, y, rx] of [[0.25, 0.4, 0.22], [0.7, 0.3, 0.26], [0.55, 0.62, 0.3]]) {
        g.beginPath(); g.ellipse(w * x, h * y, w * rx, h * 0.06, 0, 0, Math.PI * 2); g.fill();
      }
    },
    build(group, { r, depth }) {
      const stoneMat = toy(0xd4c6b0, 0.85);
      const slabMat = toy(0x5d6b55, 0.9);
      const rockMat = toy(0x4a4038, 0.95);
      const woodMat = toy(0x5a3c28, 0.75);
      const roofMat = toy(0xc4553a, 0.7);
      const gemMat = new MeshStandardMaterial({ color: 0xffd23c, emissive: 0xffb000, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.3, flatShading: true });
      const coreMat = new MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a1a, emissiveIntensity: 1.1 });
      const brassMat = new MeshStandardMaterial({ color: 0xd4a44a, roughness: 0.3, metalness: 0.82 });
      const ironMat = new MeshStandardMaterial({ color: 0x454c58, roughness: 0.28, metalness: 0.85 });
      const cordMat = new MeshStandardMaterial({ color: 0xf08c2e, emissive: 0x6b2800, emissiveIntensity: 0.45, roughness: 0.45 });

      // Mini floating sky-plinth with an open timber fort and a glowing gem star, drifting in the sky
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
      const tower = new Group();
      tower.position.set(-r * 0.18, 0, 0);
      for (const sx of [-1, 1]) {
        const post = new Mesh(new BoxGeometry(r * 0.05, r * 0.36, r * 0.05), woodMat);
        post.position.set(sx * r * 0.14, r * 0.18, 0);
        tower.add(post);
      }
      const beam = new Mesh(new BoxGeometry(r * 0.36, r * 0.05, r * 0.24), woodMat);
      beam.position.y = r * 0.385;
      tower.add(beam);
      const roof = new Mesh(new CylinderGeometry(0, r * 0.28, r * 0.24, 4), roofMat);
      roof.rotation.y = Math.PI * 0.25;
      roof.position.set(-r * 0.18, r * 0.52, 0);
      const crate = new Mesh(new BoxGeometry(r * 0.22, r * 0.22, r * 0.22), stoneMat);
      crate.position.set(r * 0.30, r * 0.11, 0);
      fort.add(tower, roof, crate);
      const gemGeo = createGemGeometry(r * 0.2);
      const gem = new Mesh(gemGeo, gemMat);
      gem.position.set(-r * 0.18, r * 0.06, r * 0.02);
      const gem2 = new Mesh(gemGeo, gemMat);
      gem2.position.set(r * 0.30, r * 0.22, r * 0.02);
      gem2.scale.setScalar(0.8);
      fort.add(gem, gem2);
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
          gem.rotation.y = Math.sin(t * 1.3) * 0.5;
          gem2.rotation.y = Math.sin(t * 1.1 + 1) * 0.5;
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
