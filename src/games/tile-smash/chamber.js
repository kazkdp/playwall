import { Vector3 } from 'three';
import { BACK, STAR, MIRROR, JELLY, BLAST, LAVA, GOLD, strike } from './formations.js';
import { sweepBox } from './physics.js';

// Only the outbound volley enters this solver. The exit assist uses the same
// sweeps for rear destruction, without adding another bounce on the way home.
export function chamber(s,b,fx) {
  const p=b.p, v=b.v, normal=new Vector3(), test=new Vector3();
  let time, surface, tile, lastPanel, spent, passed;
  function reset() {
    lastPanel=null;
    spent=passed=0;
  }
  function plane(t,x,y,z,kind) {
    if(t<0 || t>time) return;
    normal.set(x,y,z);
    time=t; surface=kind; tile=null;
  }
  function find(dt,tilesOnly) {
    time=dt; surface=''; tile=null;
    if(!tilesOnly) {
      const side=s.half-b.r, top=s.roof-b.r;
      if(v.x) plane((Math.sign(v.x)*side-p.x)/v.x,-Math.sign(v.x),0,0,'bank');
      if(v.y) plane((Math.sign(v.y)*top-p.y)/v.y,0,-Math.sign(v.y),0,'bank');
      if(v.z<0) {
        plane((BACK+b.r-p.z)/v.z,0,0,1,'bank');
        const t=(STAR+b.r-p.z)/v.z;
        if(Math.hypot(p.x+t*v.x,p.y+t*v.y)<s.star.r*1.28+b.r) plane(t,0,0,1,'shield');
      }
      for(const o of s.panels) {
        if(o===lastPanel) continue;
        const t=sweepBox(p,v,b.r,o,time,test);
        if(t<=time) {
          time=t; surface='panel'; tile=o; normal.copy(test);
        }
      }
    }
    for(const o of s.tiles) {
      if(!o.alive || o.crack) continue;
      const r=o.kind===GOLD?b.r:Math.min(b.r,s.size*.52);
      if(Math.abs(p.z-o.z)>Math.abs(v.z)*dt+r+o.d*.5+Math.abs(o.yaw)*o.w) continue;
      const t=sweepBox(p,v,r,o,time,test);
      if(t<=time) {
        time=t; surface='tile'; tile=o; normal.copy(test);
      }
    }
  }
  function cut(dt) {
    for(let i=0;i<8;i++) {
      find(dt,true);
      p.addScaledVector(v,time);
      if(!tile) return;
      strike(s,tile,fx,p,v,b.power);
      dt-=time;
    }
    p.addScaledVector(v,dt);
  }
  function bounce() {
    const speed=v.length();
    v.reflect(normal);
    if(surface==='shield') {
      s.pulse=.34;
      // Two canted halves meet at the hub. The bank depends on the
      // impact, never on elapsed time or the locations of live sockets.
      v.x+=(p.x>=0?1:-1)*speed*.52;
      v.y+=speed*(.24+.11*p.y/s.star.r);
    } else if(surface==='tile') {
      if(tile.kind===JELLY) {
        v.x+=speed*(tile.u*1.6+(tile.x>0?-.56:.56));
        v.y+=speed*(tile.v*1.8+.4);
        v.z*=.72;
      } else if(tile.kind===BLAST || tile.kind===LAVA) {
        v.x+=speed*(tile.u+.41);
        v.y+=speed*.48;
      }
    }
    v.setLength(speed);
    p.addScaledVector(normal,.001);
    if(surface!=='tile' || tile.kind===MIRROR)
      fx.sound(surface==='shield'?'shield':'bank',p.x,tile?.kind,p.y,p.z);
    s.banks++; spent++;
    b.surge=.16;
  }
  function run(dt,age) {
    if(age>1.7 || spent>=7) return true;
    if(age<.4) v.x+=b.spin*dt;
    for(let iter=0;iter<7 && dt>0;iter++) {
      find(dt,false);
      p.addScaledVector(v,time);
      dt-=time;
      if(!surface) break;
      lastPanel=surface==='panel'?tile:null;
      if(surface==='tile') {
        const k=tile.kind;
        strike(s,tile,fx,p,v,b.power);
        b.surge=.13;
        b.material=k;
        // Thin glass yields to a push. Rear impacts and side grazes can
        // continue forward instead of flipping Z on every contact.
        if(k!==JELLY && k!==MIRROR && k!==BLAST && k!==LAVA &&
          (v.z>0 || Math.abs(normal.z)<.1 || passed<(b.power>.96?2:b.power>.38?1:0))) {
          passed++;
          continue;
        }
      }
      bounce();
      if(spent>=7) return true;
    }
    return p.z>-.91 && v.z>0;
  }
  return {run,cut,reset};
}
