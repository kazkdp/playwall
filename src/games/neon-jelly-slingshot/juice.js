import { Color, SphereGeometry } from 'three';
import { BACK, clamp, GRAVITY } from './play.js';
import { batch, colors, jelly } from './paint.js';

const TAU = Math.PI*2;
const random = () => Math.random()*2-1;
export function juice(root,s) {
  const stains = Array.from({ length: 48 }, () => ({ born: -20, color: new Color() }));
  const drops = Array.from({ length: 128 }, () => ({ born: -20 }));
  const debris = Array.from({ length: 6 }, () => ({ born: -20 }));
  const blobs = batch(root,new SphereGeometry(1,10,7),jelly(true),stains.length*9+drops.length);
  let stain = 0, drop = 0, cup = 0;
  const fade = new Color(), dark = new Color(0x221145);

  function burst(x,y,z,r,n,face) {
    const a = stains[stain++ % stains.length];
    a.born = s.time; a.x = x; a.y = y; a.z = z;
    a.r = r*s.scale; a.face = face;
    a.color.setHex(colors[(s.color + (s.shot.mega ? stain : 0))%5]);
    for (let i=0;i<n;i++) {
      const d = drops[drop++ % drops.length], speed = 1.4+Math.random()*3;
      d.born = s.time; d.x = x; d.y = y; d.z = z;
      d.vx = random()*speed; d.vy = random()*speed+1.5; d.vz = Math.random()*3;
      d.r = .026+.059*Math.random(); d.c = s.shot.mega ? colors[i%5] : colors[s.color];
    }
  }

  function pop(q, toppled) {
    if (toppled) {
      const d = debris[cup++ % debris.length];
      d.born = s.time; d.x = q.x/s.scale; d.y = (q.y-s.center)/s.scale;
      d.z = q.z; d.spin = random()*9; d.vx = random()*2.6;
      d.c = colors[(6+q.index+s.wave)%5];
      return;
    }
    const face = q.kind === 'critter', big = q.kind === 'basket' || s.shot.mega;
    burst(q.x,q.y,q.z+(face ? .174 : .09),face ? .165 : q.radius*.91,big ? 34 : 19,face);
  }

  function miss() {
    burst(s.ball.x,s.ball.y,BACK+.009,s.shot.mega ? .52 : .27,20,false);
  }

  function draw(drawCup) {
    blobs.mesh.count = 0;
    for (let i=0;i<stains.length;i++) {
      const a = stains[i], t = s.time-a.born;
      if (t >= 14) continue;
      // First flatten against the strike, then carry through a popped target
      // to the solid backboard. Leave a stunned face visible for a beat.
      const k = clamp((t-(a.face ? .79 : .085))/.19,0,1);
      const z = a.z+(BACK+.009-a.z)*k;
      const f = clamp((14-t)/4,0,1);
      const r = a.r * Math.sqrt(f) * (1+Math.sin(t*27)*.21*Math.exp(-t*3));
      const y = a.y-r*(.017*t+.01*Math.sin(4*t));
      fade.copy(dark).lerp(a.color,f*(1-.52*k));
      blobs.put(a.x,y,z,r,r*.81,r*.23,fade);
      for (let j=0;j<8;j++) {
        const b = TAU*j/8+i, v = Math.sin(b);
        const length = r*(.54+.21*Math.cos(i+j*8)+.046*Math.sin(t*5+j));
        const drip = v < -.4 ? r*.041*t : 0;
        blobs.put(a.x+.79*r*Math.cos(b),y+.7*r*v-drip,z,
          r*.26,length+drip,r*.15,fade,-b+Math.PI/2);
      }
    }
    for (let i=0;i<drops.length;i++) {
      const d = drops[i], t = s.time-d.born;
      if (t >= .87) continue;
      const r = d.r*(1-t/.87);
      blobs.put(d.x+d.vx*t,d.y+t*(d.vy-GRAVITY*t/2),d.z+d.vz*t,r,r*1.38,r,d.c,Math.atan2(-d.vx,d.vy-GRAVITY*t));
    }
    for (let i=0;i<debris.length;i++) {
      const d = debris[i], t = s.time-d.born;
      if (t >= .92) continue;
      drawCup(d.x+t*d.vx,d.y+t*(2.25-GRAVITY*t/2),d.z+t*1.46,d.c,t*d.spin,clamp((.92-t)*6,.01,1));
    }
    blobs.flush();
  }
  return { pop, miss, draw };
}
