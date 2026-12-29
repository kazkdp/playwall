import { CylinderGeometry, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';
import { toy } from '../preview-kit.js';

function back(g, w, h) {
  const glow = g.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.56);
  glow.addColorStop(0, '#8135ae'); glow.addColorStop(1, '#140d39');
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI / 9;
    g.beginPath(); g.arc(w*(.5+.39*Math.cos(a)), h*(.5+.39*Math.sin(a)), .013*w, 0, 7);
    g.fillStyle = i%2 ? '#ffae46' : '#ff4f94'; g.fill();
  }
}

export default {
  id: 'neon-jelly-slingshot', title: 'Neon Jelly-Slingshot', color: 0xff3380,
  order: 217, board: 'carnival', room: true, hideWallOutline: true,
  icon(g, w, h) {
    back(g, w, h);
    g.lineWidth = .085*w; g.strokeStyle = '#ffc439'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(.5*w,.82*h); g.lineTo(.5*w,.57*h);
    g.lineTo(.25*w,.26*h); g.moveTo(.5*w,.57*h); g.lineTo(.75*w,.26*h); g.stroke();
    g.lineWidth = .03*w; g.strokeStyle = '#42ffe2';
    g.beginPath(); g.moveTo(.25*w,.26*h); g.lineTo(.75*w,.26*h); g.stroke();
    g.fillStyle = '#ff2779'; g.beginPath(); g.arc(.5*w,.3*h,.15*w,0,7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(.45*w,.24*h,.034*w,0,7); g.fill();
  },
  preview: {
    back,
    build(group, { r, depth }) {
      const stick = new CylinderGeometry(1, 1, 1, 12), paint = toy(0xffb932, .93);
      function bar(x, y, length, width, angle, mat) {
        const m = new Mesh(stick, mat);
        m.position.set(x*r, y*r, depth*.42); m.rotation.z = angle;
        m.scale.set(width*r, length*r, width*r); group.add(m);
      }
      bar(0,-.45,.68,.115,0,paint);
      for (const side of [-1,1]) bar(side*.31,.15,.87,.10,-side*.8,paint);
      bar(0,.45,1.29,.048,Math.PI/2,new MeshBasicMaterial({ color: 0x35ffdf }));
      const blob = new Mesh(new SphereGeometry(.34*r, 20, 14), toy(0xff1777,.2));
      blob.material.emissive.setHex(0x960834);
      group.add(blob);
      return { update(dt, t) {
        const k = Math.sin(5*t);
        blob.scale.set(1+.07*k,1-.1*k,1);
        blob.position.set(0,.37*r,depth*(.53+.09*k));
      } };
    },
  },
  load: () => import('./game.js'),
};
