import { Vector3, Quaternion } from 'three';
import { clamp, surface, floorY, limits, span } from './layout.js';
import { profiles, sectors, shardCentre } from './bottles.js';
import { looseCargo } from './cargo.js';
import { rinse } from './rinse.js';
import { residue, filmCount, trailCount } from './residue.js';
import { colors } from './palette.js';

// Separate lifetimes for the sheet, individual projectiles and surface film.
// All three are bounded independently, so a glass cascade cannot evict a wave.
export const capacities={bits:432, cargo:108, waves:16, marks:filmCount, trails:trailCount};
export const fluids = {
  water: { time:.62, spread:6.35, crown:1.16, count:31, drag:.08, stain:12 },
  dye: { time:.86, spread:6.8, crown:.62, count:19, drag:1.2, stain:58 },
  honey: { time:1.66, spread:3.17, crown:.37, count:8, drag:3.3, stain:42 },
  white: { time:.88, spread:3.9, crown:.39, count:10, drag:1.8, stain:24 },
  jelly: { time:.72, spread:3.7, crown:.68, count:12, drag:1.4, stain:22 },
  juice: { time:.39, spread:2.94, crown:.57, count:12, drag:.7, stain:20 },
};
const offset=new Vector3(), axis=new Vector3(), spin=new Quaternion();
const tau=Math.PI*2;
function records(n) {
  return Array.from({length:n},()=>({active:false,p:new Vector3(),v:new Vector3(),q:new Quaternion(),w:new Vector3()}));
}
export function debrisField(s) {
  const {L,play,random:rand}=s;
  const bits=records(capacities.bits), waves=records(capacities.waves);
  const film=residue(s), {marks,trails,deposit:mark}=film;
  const cargo=records(capacities.cargo), cargoMotion=looseCargo(s,cargo,film);
  const wash=rinse(s,[bits,cargo],marks,trails,waves);
  let cursor=0, wave=0;
  const beads=[];
  const fragments=Array.from({length:L.steps.length+2},()=>[]);
  function bit(type,b,color,r,power,lift,variant=0) {
    const a=bits[cursor++%bits.length], angle=rand()*tau, k=(.28+rand()*.72)*power;
    const v=b.incoming ?? b.v;
    const speed=clamp((b.strike??5)/5,.6,1.46);
    a.p.copy(b.p);
    a.v.set(v.x*.52+Math.cos(angle)*k*speed, lift*(.37+rand()*.63)*speed,
      v.z*.56+Math.sin(angle)*k*speed);
    a.w.set(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(type==='rind'?13:29);
    a.q.copy(b.q);
    Object.assign(a,{active:true,type,color,r,age:0,sleep:false,swept:false,ground:null,variant,
      life:type==='drop'?2.8:13+rand()*10, hits:0, split:false, fluid:null, strike:b.strike});
    return a;
  }

  function splash(b,type,color,r) {
    const a=waves[wave++%waves.length], profile=fluids[type];
    const ground=b.floor ?? surface(L,b.p.x,-b.p.z,s.lift);
    a.p.copy(b.p);
    a.p.y=Math.max(ground?.y ?? L.bottom,b.p.y-b.m.r);
    a.v.copy(b.incoming);
    const seed=rand()*tau;
    Object.assign(a,{active:true,type,color,r,age:0,life:profile.time,ground,
      seed,force:clamp(b.strike/5,.53,1.33), tear:b.type==='water'||b.type==='dye', stamped:false});
    for (let i=0;i<profile.count*s.budget;i++) {
      const d=bit('drop',b,color,(.065+rand()*.115)*r,
        1.72*profile.spread/5,2.15*profile.crown+.61);
      d.fluid=type;
      d.age=-rand()*.102;
      d.v.y+=.32;
      if (type==='water') {
        // Fine mist escapes first. Heavier beads pull off the moving rim.
        const bead=rand();
        d.r*=.35+.74*bead*bead;
        d.age-=.085*bead;
        d.v.y*=.76-.23*bead;
      }
      // Later drops detach near the lip of the sheet and inherit its
      // forward velocity. The earliest mist comes from the latex recoil.
      d.p.y-=r*.21;
      d.p.x-=d.v.x*d.age*.6;
      d.p.z=Math.min(-limits.near,d.p.z-d.v.z*d.age*.6);
    }
  }

  // Launch from the moving lip. A loose cap must not spawn again
  // when the rest of this same vessel eventually shatters.
  function popLid(b,impact) {
    const {shape,cap}=b.m.glass, path=profiles[shape], r=b.m.r;
    const lid=bit('lid',b,cap,r*path.at(-3)[0],.73,1.66);
    offset.set(0,r*(path.at(-2)[1]+.047),0).applyQuaternion(b.q);
    lid.p.add(offset);
    axis.copy(offset).normalize();
    const fizz=b.type==='soda';
    lid.v.crossVectors(b.w,offset).addScaledVector(impact,.32).addScaledVector(axis,fizz?1.64:.94);
    lid.v.y=Math.max(.72,lid.v.y+.96);
    lid.w.addScaledVector(b.w,.62);
    b.uncapped=true;
    if (fizz) {
      for(let i=0;i<12*s.budget;i++) {
        const bead=bit('foam',b,0xfff1e6,.003+rand()*.005,.38,.58);
        bead.p.copy(lid.p);
        bead.v.addScaledVector(axis,.7+1.21*rand());
        bead.life=.14+.27*rand();
      }
    }
  }

  function burst(b) {
    const {type,color,m:{r}}=b;
    const scatter=(name,c,size,n,power,lift,essential=false)=>{
      const count=Math.ceil(n*(essential?1:s.budget));
      for(let i=0;i<count;i++) {
        const a=bit(name,b,c??colors[i%colors.length],size*(.84+.31*rand()),power,lift,i);
        if (name==='rind' || name==='shell') {
          // Retain the parent orientation, a complete irregular patch and
          // its local outward normal. A neck travels with its shoulder.
          const phi=i*tau/n;
          offset.set(Math.cos(phi),.56*Math.sin(phi*3),Math.sin(phi)).applyQuaternion(b.q);
          a.p.addScaledVector(offset,r*.47);
          a.v.addScaledVector(offset,.78);
          a.v.y=Math.abs(a.v.y);
          a.r=size;
        }
      }
    };
    if (b.m.glass) {
      const {shape,count,contents}=b.m.glass;
      if (count) cargoMotion.spill(b);
      // Preserve the parent pose and the outward velocity at the point of
      // fracture, including the tangential component of the spinning glass.
      for(let i=0;i<sectors;i++) for(let upper=0;upper<2;upper++) {
        const a=bit('glass',b,0xa4daec,r*.63,.61,.94,shape*2+upper);
        spin.setFromAxisAngle(axis.set(0,1,0),tau*i/sectors);
        a.q.multiply(spin);
        offset.set(0,shardCentre(shape,upper),.72).applyQuaternion(a.q);
        a.p.addScaledVector(offset,r);
        axis.crossVectors(b.w,offset).multiplyScalar(r*.43);
        a.v.addScaledVector(offset,.58).add(axis);
        a.v.y=Math.abs(a.v.y);
        a.w.addScaledVector(b.w,.43);
      }
      scatter('chip',0xe2fdff,.008,12,2.1,1.93);
      if(!b.uncapped) popLid(b,b.incoming);
      if (contents==='fizz') {
        for(let i=0;i<26*s.budget;i++) {
          const a=bit('foam',b,0xfff1e6,.003+rand()*.007,.85,2.4);
          a.v.y+=rand()*.61;
          a.life=.26+.55*rand();
        }
      }
    }
    switch (type) {
      case 'water': case 'dye':
        splash(b,type,color,r);
        scatter('latex',color,.019,3,1.03,.85,true);
        break;
      case 'soda': case 'bottle': case 'flask':
        splash(b,'water',color,r*(.69+b.fill*.55));
        break;
      case 'melon':
        scatter('rind',0xffffff,r*.59,7,1.19,1.28,true);
        scatter('pulp',0xe93043,.021,15,1.39,1.26);
        scatter('seed',0x341521,.007,24,1.82,2.36);
        splash(b,'juice',0xef4558,r*.8);
        break;
      case 'paint':
        splash(b,'dye',color,r*1.25);
        scatter('tin',color,r*.71,1,.68,.96,true);
        scatter('lid',0xe1b283,r*.9,1,1.34,1.45,true);
        break;
      case 'beads': scatter('bead',null,.012,76,1.66,2.27); break;
      case 'jelly':
        splash(b,'jelly',color,r);
        scatter('gel',color,.032,9,.94,1.56); break;
      case 'ice':
        scatter('crystal',color,.033,11,1.55,1.6);
        scatter('chip',0xdbfeff,.012,14,1.86,1.79); break;
      case 'egg':
        scatter('shell',color,.027,6,.96,1.14,true);
        splash(b,'white',0xffefc5,r);
        bit('yolk',b,0xffa301,.032,.33,.94);
        break;
      case 'honey': splash(b,'honey',color,r); break;
      case 'cake':
        scatter('sponge',0xed9c4a,.029,11,.78,.8);
        scatter('cream',0xfff5d8,.023,13,.79,1.02);
        scatter('crumb',0xbc6724,.009,28,1.38,1.48);
        scatter('berry',0xde2442,.017,4,1.28,1.82,true);
        splash(b,'jelly',0xfff6dd,r);
    }
  }

  function sound(a,speed) {
    const type = ({lid:'lid',glass:'tinkle',chip:'tinkle',crystal:'ice',rind:'melon',drop:'drip',
      seed:'seed',bead:'beads',yolk:'jelly',tin:'paint'})[a.type];
    if (type && speed>.69 && rand() < (a.type==='bead' ? .12:.37))
      play(type,a.p,clamp(speed*.083,.085,.39));
  }
  function tick(a,dt) {
    const {p,v,r,type}=a;
    if (a.ground?.id===-2) p.y+=s.deckDy;
    if (a.sleep || a.age<0) return;
    v.y-=9.81*dt;
    if (a.fluid) v.multiplyScalar(1-dt*fluids[a.fluid].drag);
    p.addScaledVector(v,dt);
    if (p.z>-.73) { p.z=-.73; v.z=-Math.abs(v.z)*.5; }
    const edge=span(L,-p.z)-r;
    if (Math.abs(p.x)>edge) {
      p.x=clamp(p.x,-edge,edge); v.x*=-.39;
    }
    if (p.z<-limits.far+r) { p.z=-limits.far+r; v.z*=-.48; }
    const ground=surface(L,p.x,-p.z,s.lift);
    const shard=type==='glass';
    const clearance=shard ? r*.49:['latex','lid','seed','chip','cream'].includes(type) ? .32*r:r;
    if (ground && p.y<=ground.y+clearance && v.y<=0) {
      if (p.y<ground.y-.115) { a.active=false; return; }
      p.y=ground.y+clearance;
      a.ground=ground;
      const speed=-v.y;
      a.hits++;
      if (a.hits<=4) sound(a,speed);
      if (type==='drop') {
        if (speed>1.1 && (a.fluid==='dye'||rand()<.36))
          mark(p.x,p.z,ground,a.fluid,a.color,r*(2+rand()*2),fluids[a.fluid].stain,rand()*tau);
        if (a.fluid!=='water' || a.hits>1 || rand()>.32) { a.active=false; return; }
      }
      if (type==='crystal' && a.hits===1) mark(p.x,p.z,ground,'water',0x7acbe4,r*1.4,12,1);
      if (type==='rind' && speed>1.75 && !a.split) {
        a.split=true;
        for (let j=0;j<3;j++) bit('pulp',a,0xed3441,.018,.63,1);
        a.r*=.83;
      }
      if (type==='yolk' && (speed>2.6 || a.strike>5.65)) {
        a.active=false; mark(p.x,p.z,ground,'honey',a.color,.096,19,2.8); return;
      }
      const rolling=type==='bead'||type==='crystal'||type==='seed';
      v.y=speed*(type==='bead' ? .65:type==='gel' ? .51:rolling ? .39:.22);
      const drag=rolling ? .94:shard ? .87:.71;
      v.x*=drag; v.z*=drag; a.w.multiplyScalar(.68);
      if (v.y<.23) {
        v.y=0;
        if (ground.id>=0 && rolling) v.z=Math.min(-.44,v.z);
        else if (v.lengthSq()<.003) {
          a.sleep=true;
          if(shard) {
            axis.set(0,0,1).applyQuaternion(a.q);
            spin.setFromUnitVectors(axis,offset.set(0,axis.y<0?-1:1,0));
            a.q.premultiply(spin);
            a.w.setScalar(0);
          } else if (clearance<r) a.q.identity();
        }
      }
    }
    const speed=a.w.length();
    if (speed>.01) a.q.premultiply(spin.setFromAxisAngle(axis.copy(a.w).divideScalar(speed),speed*dt));
    if (type==='bead') {
      // A bounded neighbourhood, even for several jars at once.
      for(let i=beads.length-1;i>=Math.max(0,beads.length-12);i--) {
        const b=beads[i], d=p.distanceToSquared(b.p);
        if (d>1e-8 && d<(r+b.r)**2) {
          offset.subVectors(p,b.p).normalize();
          const j=(b.v.dot(offset)-v.dot(offset))*.76;
          if (j>0) { v.addScaledVector(offset,j); b.v.addScaledVector(offset,-j); }
        }
      }
      beads.push(a);
    }
  }
  function updateWave(a,dt) {
    if (a.ground?.id===-2) a.p.y+=s.deckDy;
    const f=fluids[a.type], g=a.ground;
    if (g) {
      const base=g.id===-2?floorY(L,s.lift):g.y;
      a.p.y=Math.max(base,a.p.y-3.9*dt);
      if (a.p.y>base+.025) return;
    }
    if (g && !a.stamped && a.age>f.time*.16) {
      a.stamped=true;
      const r=a.r*f.spread*a.force;
      const x=a.p.x, z=a.p.z;
      const ground=surface(L,x,-z,s.lift);
      if (!ground) return;
      mark(x,z,ground,a.type,a.color,r,f.stain,a.seed);
    }
  }
  // Use the floor ID as a broad phase. Marbles can kick settled shards,
  // seeds and other loose pieces without testing every airborne droplet.
  function scatterResting() {
    for(const a of cargo) {
      if(!a.active || a.swept || a.sleep || !a.ground || a.v.lengthSq()<.042) continue;
      for(const b of fragments[a.ground.id+2]) {
        if(!b.sleep) continue;
        const radius=a.r+b.r;
        if(Math.abs(a.p.x-b.p.x)>radius) continue;
        offset.subVectors(b.p,a.p);
        if(offset.lengthSq()>=radius*radius) continue;
        offset.y=0; offset.normalize();
        const speed=offset.dot(a.v);
        if(speed<.13) continue;
        const transfer=clamp(.71*a.r/b.r,.3,1);
        b.sleep=false;
        b.v.copy(offset).multiplyScalar(speed*transfer);
        b.v.y=Math.min(1.2,.24+speed*.34);
        b.w.set(b.v.z,-speed*.36,-b.v.x).multiplyScalar(9);
        a.v.addScaledVector(offset,-speed*(.39-.26*transfer));
        if(speed>.62) sound(b,speed);
      }
    }
  }
  function step(dt) {
    cargoMotion.step(dt);
    beads.length=0;
    for(const list of fragments) list.length=0;
    for (const a of bits) if (a.active && !a.swept) {
      if ((a.age+=dt)>a.life) a.active=false;
      else tick(a,dt);
      if(a.active && a.sleep && a.ground) fragments[a.ground.id+2].push(a);
    }
    scatterResting();
    for (const a of waves) if (a.active) {
      if ((a.age+=dt)>a.life) a.active=false;
      else updateWave(a,dt);
    }
    film.step(dt);
    wash.step(dt);
  }
  return {bits,cargo,waves,marks,trails,film,wash,burst,popLid,step};
}
