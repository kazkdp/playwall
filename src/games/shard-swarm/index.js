// Keep the animated main-wall preview independent of the lazy game bundle.
import { Color, Float32BufferAttribute, InstancedMesh, MeshBasicMaterial,
  Object3D, OctahedronGeometry } from 'three';
import { sky } from '../preview-kit.js';

export default {
  id: 'shard-swarm', title: 'Shard Swarm', color: 0x78eaff, order: 240,
  room: true, hideWallOutline: true,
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
      for (const scale of [.14, .28, .49]) {
        g.strokeStyle = 'rgba(95,218,255,.42)';
        g.lineWidth = 1 + 4 * scale;
        g.strokeRect(cx - w*scale, cy - h*scale*.74, 2*w*scale, 1.48*h*scale);
      }
    },
    build(group, { r, depth }) {
      // Bake the facet shading once. All six legs, armour and visor share one draw.
      const geo = new OctahedronGeometry(r);
      const shades = [];
      for (let i = 0; i < geo.attributes.normal.count; i++) {
        const n = geo.attributes.normal;
        const light = .65 + n.getY(i)*.32 - n.getX(i)*.26 + n.getZ(i)*.24;
        shades.push(light, light, light);
      }
      geo.setAttribute('color', new Float32BufferAttribute(shades, 3));
      const bug = new InstancedMesh(geo, new MeshBasicMaterial({
        vertexColors: true, toneMapped: false,
      }), 20);
      bug.frustumCulled = false;
      group.add(bug);
      const part = new Object3D(), color = new Color();
      let slot = 0, painted = false;
      function piece(x, y, z, w, h, d, tilt, tint) {
        part.position.set(x*r, y*r, z*r);
        part.scale.set(w, h, d);
        part.rotation.z = tilt;
        part.updateMatrix();
        bug.setMatrixAt(slot, part.matrix);
        if (!painted) bug.setColorAt(slot, color.setHex(tint));
        slot++;
      }
      piece(0, 0, 0, .39, .38, .22, 0, 0x268aba);
      for (const side of [-1, 1]) {
        piece(side*.15, .15, .08, .15, .29, .16, side*.54, 0xa5faff);
        piece(side*.22, -.17, .09, .12, .21, .14, -side*.55, 0x50ccf9);
      }
      piece(0, -.05, .21, .36, .20, .09, 0, 0x06172a);
      piece(0, -.05, .30, .27, .11, .06, 0, 0xff421c);
      piece(0, -.05, .36, .15, .05, .02, 0, 0xffefb5);
      const legStart = slot;
      function update(_dt, t) {
        bug.position.set(r*.075*Math.sin(t*2), r*.038*Math.sin(t*6), depth*(.48+.10*Math.sin(t*2)));
        bug.rotation.z = .09*Math.cos(t*2);
        slot = legStart;
        for (const side of [-1, 1]) for (let row = -1; row <= 1; row++) {
          const lift = .07*side*Math.sin(9*t + row*Math.PI);
          const knee = .59 - .07*row*row;
          const y = row*.25 + lift;
          piece(side*.37, y, 0, .24, .073, .07, side*(.4+lift*1.7), 0x54bafa);
          piece(side*(knee+.088), y-.09, .03, .077, .24, .075, side*(.55+lift), 0xb6ffff);
        }
        painted = true;
        bug.instanceMatrix.needsUpdate = true;
      }
      update(0, 0);
      return { update };
    },
  },
  load: () => import('./game.js'),
};
