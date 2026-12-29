// Shard Swarm: light startup metadata & live portal diorama (loaded at startup).
// Features the calm minimalist cove-lit gallery, beveled glass panes, and our self-contained
// chamfered glass cube with glowing internal core (zero exterior orbiting rings!).
import {
  Group, Mesh, BoxGeometry, PlaneGeometry,
  MeshStandardMaterial, MeshBasicMaterial, AdditiveBlending,
} from '@iwsdk/core';
import { sky } from '../preview-kit.js';

export default {
  id: 'shard-swarm', title: 'Shard Swarm', color: 0x87cbff, order: 141,
  leak: ['comet', 'fireflies'],
  icon(g, w, h) {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#07131e');
    gr.addColorStop(0.55, '#0b1c2a');
    gr.addColorStop(1, '#050a11');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Subtle stepped static gallery frame
    const cx = w * 0.5;
    const cy = h * 0.5;
    g.strokeStyle = 'rgba(0, 240, 255, 0.22)';
    g.lineWidth = Math.max(1.5, w * 0.014);
    g.strokeRect(w * 0.14, h * 0.14, w * 0.72, h * 0.72);
    g.strokeStyle = 'rgba(0, 240, 255, 0.12)';
    g.strokeRect(w * 0.26, h * 0.26, w * 0.48, h * 0.48);

    // Soft internal light bleed radiating from the cube center
    const glow = g.createRadialGradient(cx, cy, w * 0.03, cx, cy, w * 0.34);
    glow.addColorStop(0, 'rgba(255, 250, 238, 0.85)');
    glow.addColorStop(0.35, 'rgba(0, 240, 255, 0.40)');
    glow.addColorStop(1, 'rgba(0, 240, 255, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);

    g.strokeStyle = '#affaff';
    g.lineWidth = w*.032;
    for (const side of [-1,1]) for(let j=-1;j<=1;j++) {
      g.beginPath();
      g.moveTo(cx,cy+j*h*.08);
      g.lineTo(cx+side*w*.23,cy+j*h*.17);
      g.lineTo(cx+side*w*.32,cy+j*h*.21+h*.1);
      g.stroke();
    }
    // Self-contained chamfered glass cube (rotated isometric tilt)
    g.save();
    g.translate(cx, cy);
    g.rotate(Math.PI * 0.12);
    const outer = w * 0.34;
    const inner = w * 0.17;
    g.fillStyle = 'rgba(180, 248, 255, 0.24)';
    g.strokeStyle = '#74f8ff';
    g.lineWidth = Math.max(2.5, w * 0.022);
    g.fillRect(-outer * 0.5, -outer * 0.5, outer, outer);
    g.strokeRect(-outer * 0.5, -outer * 0.5, outer, outer);

    // Glowing internal core cube contained cleanly inside!
    g.rotate(-Math.PI * 0.08);
    g.fillStyle = '#ff613d';
    g.fillRect(-inner * 0.5, -inner * 0.5, inner, inner);
    g.restore();

    // Subtle glinting beveled glass splinters
    g.fillStyle = 'rgba(220, 252, 255, 0.85)';
    g.beginPath();
    g.moveTo(w * 0.74, h * 0.24);
    g.lineTo(w * 0.81, h * 0.29);
    g.lineTo(w * 0.72, h * 0.34);
    g.closePath();
    g.fill();

    g.fillStyle = 'rgba(255, 130, 196, 0.78)';
    g.beginPath();
    g.moveTo(w * 0.20, h * 0.70);
    g.lineTo(w * 0.28, h * 0.65);
    g.lineTo(w * 0.25, h * 0.76);
    g.closePath();
    g.fill();
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#06111c', '#090b14');
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rad = g.createRadialGradient(cx, cy, 4, cx, cy, w * 0.48);
      rad.addColorStop(0, 'rgba(0, 240, 255, 0.26)');
      rad.addColorStop(0.55, 'rgba(0, 140, 180, 0.10)');
      rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = rad;
      g.fillRect(0, 0, w, h);
    },
    build(group, { r, depth }) {
      const bayMat = new MeshStandardMaterial({ color: 0x161d28, roughness: 0.78, metalness: 0.22 });
      const glassMat = new MeshStandardMaterial({
        color: 0xd8f8ff,
        emissive: 0x005e73,
        emissiveIntensity: 0.35,
        roughness: 0.05,
        metalness: 0.12,
        transparent: true,
        opacity: 0.28,
      });
      const coreMat = new MeshBasicMaterial({ color: 0xfff8eb, toneMapped: false });
      const haloMat = new MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.32,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });

      // Two completely static dark gallery bays inside the portal
      const pierGeo = new BoxGeometry(r * 0.10, r * 1.15, r * 0.10);
      const beamGeo = new BoxGeometry(r * 1.28, r * 0.09, r * 0.10);
      for (const zFrac of [0.22, 0.54]) {
        const bay = new Group();
        const l = new Mesh(pierGeo, bayMat); l.position.x = -r * 0.58;
        const ri = new Mesh(pierGeo, bayMat); ri.position.x = r * 0.58;
        const top = new Mesh(beamGeo, bayMat); top.position.y = r * 0.54;
        bay.add(l, ri, top);
        bay.position.z = depth * zFrac;
        group.add(bay);
      }

      // Self-Contained Chamfered Glass Cube with Glowing Internal Core
      const outerCube = new Mesh(new BoxGeometry(r * 0.30, r * 0.30, r * 0.30), glassMat);
      outerCube.position.set(0, 0, depth * 0.56);
      const innerCore = new Mesh(new BoxGeometry(r * 0.15, r * 0.15, r * 0.15), coreMat);
      innerCore.position.copy(outerCube.position);
      const halo = new Mesh(new PlaneGeometry(r * 0.52, r * 0.52), haloMat);
      halo.position.copy(outerCube.position);
      group.add(innerCore, outerCube, halo);

      // Pair of clean beveled glass panes flanking the cube
      const paneGeo = new BoxGeometry(r * 0.30, r * 0.62, r * 0.025);
      const paneL = new Mesh(paneGeo, glassMat);
      paneL.position.set(-r * 0.36, 0, depth * 0.42);
      const paneR = new Mesh(paneGeo, glassMat);
      paneR.position.set(r * 0.36, 0, depth * 0.42);
      group.add(paneL, paneR);

      return {
        update(_dt, t) {
          const py = Math.sin(t * 2.0) * r * 0.04;
          outerCube.position.y = py;
          outerCube.rotation.set(0.45 + t * 0.42, t * 0.85, 0.2);
          innerCore.position.y = py;
          innerCore.rotation.set(-0.35 - t * 0.55, t * 1.15, 0.3);
          halo.position.y = py;
          halo.scale.setScalar(0.94 + Math.sin(t * 3.6) * 0.07);
        },
      };
    },
  },
  load: () => import('./game.js'),
};
