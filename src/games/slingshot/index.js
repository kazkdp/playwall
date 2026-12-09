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
  leak: ['paper', 'fireflies'],
  icon(g, w, h) {
    // Sunlit courtyard sky gradient
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2d68a8');
    gr.addColorStop(0.65, '#f0be7a');
    gr.addColorStop(1, '#5a4e42');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Stone pillars & oak lintel arch
    g.fillStyle = '#d4c6b2';
    g.fillRect(w * 0.22, h * 0.30, w * 0.14, h * 0.44);
    g.fillRect(w * 0.64, h * 0.30, w * 0.14, h * 0.44);
    g.fillStyle = '#9c6635';
    g.fillRect(w * 0.16, h * 0.22, w * 0.68, h * 0.10);

    // Glowing cyan crystal core nestled under the arch
    g.fillStyle = '#4df5ff';
    g.beginPath();
    g.moveTo(w * 0.50, h * 0.36);
    g.lineTo(w * 0.60, h * 0.50);
    g.lineTo(w * 0.50, h * 0.64);
    g.lineTo(w * 0.40, h * 0.50);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(w * 0.50, h * 0.40);
    g.lineTo(w * 0.54, h * 0.49);
    g.lineTo(w * 0.50, h * 0.56);
    g.lineTo(w * 0.46, h * 0.49);
    g.closePath();
    g.fill();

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
      sky(g, w, h, '#2f6aa8', '#f2c182');
      g.fillStyle = '#6e768f';
      g.beginPath();
      g.moveTo(0, h * 0.76);
      g.lineTo(w * 0.28, h * 0.52);
      g.lineTo(w * 0.55, h * 0.66);
      g.lineTo(w * 0.80, h * 0.46);
      g.lineTo(w, h * 0.74);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();
      g.fillStyle = '#9a8f7e';
      g.fillRect(0, h * 0.74, w, h * 0.26);
    },
    build(group, { r, depth }) {
      const stoneMat = toy(0xd4c6b0, 0.85);
      const woodMat = toy(0x9b6434, 0.75);
      const glassMat = new MeshStandardMaterial({
        color: 0xaef4ff,
        roughness: 0.12,
        metalness: 0.1,
        transparent: true,
        opacity: 0.58,
      });
      const crystalMat = new MeshStandardMaterial({
        color: 0x6ef6ff,
        emissive: 0x00c8ff,
        emissiveIntensity: 0.9,
        roughness: 0.14,
      });
      const brassMat = new MeshStandardMaterial({ color: 0xd4a44a, roughness: 0.3, metalness: 0.82 });
      const ironMat = new MeshStandardMaterial({ color: 0x454c58, roughness: 0.28, metalness: 0.85 });
      const cordMat = new MeshStandardMaterial({ color: 0xf08c2e, emissive: 0x6b2800, emissiveIntensity: 0.45, roughness: 0.45 });

      // Mini sunlit stone & timber fortress arch inside the portal
      const fort = new Group();
      fort.position.set(0, -r * 0.28, depth * 0.26);
      const deck = new Mesh(new BoxGeometry(r * 1.15, r * 0.10, r * 0.48), stoneMat);
      deck.position.y = -r * 0.05;
      fort.add(deck);

      for (const s of [-1, 1]) {
        const pillar = new Mesh(new BoxGeometry(r * 0.16, r * 0.52, r * 0.18), stoneMat);
        pillar.position.set(s * r * 0.36, r * 0.26, 0);
        fort.add(pillar);

        const pane = new Mesh(new BoxGeometry(r * 0.08, r * 0.48, r * 0.16), glassMat);
        pane.position.set(s * r * 0.17, r * 0.24, r * 0.04);
        fort.add(pane);
      }

      const beam = new Mesh(new BoxGeometry(r * 0.96, r * 0.10, r * 0.20), woodMat);
      beam.position.y = r * 0.57;
      const cap = new Mesh(new BoxGeometry(r * 0.40, r * 0.16, r * 0.18), stoneMat);
      cap.position.y = r * 0.70;
      fort.add(beam, cap);

      // Glowing Crystal Core hovering in the arch center
      const crystal = new Mesh(new OctahedronGeometry(r * 0.14, 0), crystalMat);
      crystal.scale.set(0.82, 1.32, 0.82);
      crystal.position.set(0, r * 0.24, 0);
      const ring = new Mesh(new TorusGeometry(r * 0.17, r * 0.018, 6, 18), brassMat);
      ring.position.copy(crystal.position);
      ring.rotation.x = Math.PI * 0.4;
      fort.add(crystal, ring);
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

      // Mini iron wrecking ball launching playfully in front of the arch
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
          crystal.rotation.y = t * 1.9;
          crystal.position.y = r * 0.24 + Math.sin(t * 2.8) * r * 0.03;
          ring.rotation.z = -t * 1.4;
          ring.position.y = crystal.position.y;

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
