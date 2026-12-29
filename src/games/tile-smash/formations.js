import { MathUtils } from 'three';

export const WALL = -1.72, STAR = -3.32, BACK = -4.85, LIMIT = 112;
export const CRYSTAL=0, JELLY=1, ICE=2, LAVA=3, POP=4, BLAST=5, RAINBOW=6, MIRROR=7, GOLD=8;
const palette=[0x00daba,0x009dff,0x783aff,0xe72397,0x254bff,0x35d3fa];
const tint=[0,0xff299f,0x80dbff,0x432037,0xff8383,0xff4531,0xeeeeff,0x94cdef,0xff9c06];
const duration=[.071,.205,.135,.29,.098,.128,.083,.12,.148];
const codes=' JILPBRMG';
export const names=['Crystal Garden','Ice Cathedral','Pinball Palace','Jelly Factory',
  'The Reactor','Chain Reaction','The Vault','Supernova'];

// Rows from the crown down. A dash extends its left neighbour, a bar the one above.
// Spaces in the silhouettes are shooting lanes. Each map has a separate deep course.
const plans=[
  [
    '..01.22.10..',
    '.0104554101.',
    '00G12..21G00',
    '10P4....4P01',
    '4123....3214',
    '.2332..2332.',
    '..2-3G33-2..',
    '...42.224...',
  ],[
    '.I...II...I.',
    '.I.II55IIGI.',
    'IIII1..1I5II',
    'II1I....I1II',
    'I|GI....I.|I',
    'II.I....I.II',
    '4II4IIGI4II4',
    '12I14..41I21',
  ],[
    '.M11....11M.',
    '1.G.M22M.G.1',
    '0M01....10M0',
    '.011....110.',
    'M..M....M..M',
    '04..M..M..40',
    '1M01..G.10M1',
    '.04M1221M40.',
  ],[
    '.3JJ....JJ3.',
    'JJPJ3..3JPJJ',
    'J.G.J22J.3.J',
    '3JJJ....JJJ3',
    'JPJ......GPJ',
    '3J.JJ..JJ.J3',
    '.J3J2.J2J3J.',
    '22P2GJJJ2P22',
  ],null,[
    '11I02LL20I11',
    '0BI1.22.1IB0',
    '2IGR1441RGI2',
    '2I01B..B10I2',
    '4L23....32L4',
    '41B301103B14',
    '10I4L.G14I01',
    '1LI12222ILL1',
  ],[
    'M14-0..0-41M',
    '1.211MM112.1',
    '4.G.1..4.G.4',
    '0.04....40.0',
    '1.M1....1M.1',
    '4.20....02.4',
    '2.1R1G11R1.2',
    'M14-1..1-41M',
  ],
];

export function makeStage(width,height,eye=1.35) {
  const zoom=1-WALL/MathUtils.clamp(eye,.85,2.6);
  const dx=width*.755*zoom/12, dy=height*.71*zoom/8, size=Math.min(dx,dy);
  const s={
    width,height,dx,dy,size,depth:Math.min(.145,size*.55),
    half:Math.max(width*.56,7.5*dx),roof:Math.max(height*.56,5.18*dy),
    tiles:[],keys:[],pool:Array.from({length:LIMIT},()=>({})),
    number:0,star:{x:0,y:0,z:STAR,r:1.83*size},
    panels:[], quality:1,
  };
  // The same oriented boxes drive the inclined rear flippers and their art.
  for(const sign of [-1,1]) for(const row of [-1,1]) {
    s.panels.push({x:sign*s.half*.69,y:row*s.roof*.42,z:BACK+.61,
      w:s.half*.56,h:s.roof*.69,d:.09,yaw:-sign*.51});
  }
  advance(s);
  return s;
}

export function advance(s) {
  const level=s.number++%8, cycle=Math.floor((s.number-1)/8);
  const mirror=cycle%2 ? -1 : 1;
  s.level=level;
  s.age=s.failed=s.shots=s.collected=s.banks=s.assists=s.pending=s.pulse=0;
  s.wave=false;
  s.star.z=STAR;
  s.tiles.length=s.keys.length=0;
  for(const p of s.panels) p.yaw=-Math.sign(p.x)*(.41+.12*((cycle+(p.y>0?1:0))%3));
  function put(x,y,z,code,w=1,h=1,orbit=0,angle=0,rx=0,ry=0) {
    const i=s.tiles.length, t=s.pool[i], kind=Math.max(0,codes.indexOf(code));
    if(!t) throw new Error('Formation exceeds tile pool');
    const gold=kind===GOLD, index=gold?s.keys.length:-1;
    if(gold) {
      s.keys.push(t);
      w=h=1.48;
    }
    t.x=x*s.dx*mirror; t.y=y*s.dy; t.z=z;
    t.w=w*s.dx; t.h=h*s.dy; t.d=s.depth;
    t.kind=kind; t.index=index;
    t.color=kind?tint[kind]:palette[(Number(code)+cycle)%palette.length];
    t.pattern=(i+Math.floor(i/6)+s.number)%3;
    t.yaw=kind===MIRROR ? (x<0?1:-1)*mirror*(i%2?.49:.62) : 0;
    t.vertical=kind===RAINBOW && (x*mirror>0);
    t.orbit=orbit; t.angle=angle; t.rx=rx*s.dx; t.ry=ry*s.dy;
    t.delay=t.beam=t.link=Infinity;
    t.alive=true;
    t.crack=t.kick=t.u=t.v=t.vx=t.vy=t.vz=t.force=t.flash=0;
    t.duration=duration[kind];
    t.arrival=gold?.19+index*.115:.013*(Math.abs(x)+4-y)+(z<WALL-.32?0:.043);
    s.tiles.push(t);
  }
  const rows=plans[level];
  if(rows) {
    for(let j=0;j<8;j++) for(let i=0;i<12;i++) {
      const c=rows[j][i];
      if('.-|'.includes(c)) continue;
      const w=rows[j][i+1]==='-'?2:1,h=rows[j+1]?.[i]==='|'?2:1;
      const x=i+w*.5-6, y=4-j-h*.5;
      const tier=level===6 ? .215*(i%3) : level===1 ? .04*(i%3) : .054*((i+j+cycle)%3);
      const z=c==='G' ? WALL+(level===6 ? .09-(i===9?.74:i===5?.42:0) : .19) : WALL-tier;
      put(x,y,z,c,w,h);
    }
    // Rear buttresses, midfield banks and the inner vault are deliberately
    // offset from front seams, leaving sight lines to the reactor and keys.
    for(const side of [-1,1]) {
      const columns=level===2||level===6 ? 3 : 2;
      for(let i=0;i<columns;i++) for(let j=0;j<5;j++) {
        const x=side*(2.65+i*1.23), y=(j-2)*1.34;
        const code=['04120','5I1I5','4M0M4','3J2J3','','0B140','14201'][level][j];
        put(x,y,-2.52-i*.135,code,.91,1.08);
      }
      if(level===6 || level===2) for(const y of [-1,1]) {
        put(side*1.33,y*3.52,-2.97,'2',2,1);
        put(side*3.6,y*3.55,-2.85,'M');
      }
      if(level===0) put(side*4.92,-2.63,-2.24,'1',2,2);
    }
  } else if(level===4) {
    for(const [rx,ry,count,speed,z] of [[5.46,3.63,28,.12,-1.76],[3.92,2.61,20,-.17,-2.08],[5.35,3.54,26,-.1,-2.65]]) {
      for(let j=0;j<count;j++) {
        if(j%7===3) continue;
        const angle=j*2*Math.PI/count+cycle*.38;
        const code=count===28 && (j===2||j===12||j===21)?'G':j%8===5?'M':'011442'[j%6];
        put(rx*Math.cos(angle),ry*Math.sin(angle),z,code,.87,.87,speed*mirror,angle,rx,ry);
      }
    }
    for(let i=0;i<10;i++) {
      const a=i*Math.PI/5;
      put(2.54*Math.cos(a),1.94*Math.sin(a),-2.68,'2',.76,.76,.19*mirror,a,2.54,1.94);
    }
  } else {
    // Latitude bands on a real ellipsoid. Key bearings ride the near shell,
    // with limited yaw so no objective ever vanishes around the far side.
    for(let j=-3;j<=3;j++) {
      const k=j+3, count=[8,13,17,20,17,13,8][k], r=Math.sqrt(1-(j/3.56)**2);
      for(let i=0;i<count;i++) {
        const a=(i-(count-1)/2)*2*Math.PI/count;
        const key=(j===1 && (i===5||i===11)) || (j===-2 && i===6);
        const c=key?'G':i%9===2?'IL2B2LI'[k]:'0123421'[k];
        put(5.32*r*Math.sin(a),j*1.11,-2.09+.89*r*Math.cos(a),c,
          .96,.97,2,a,5.32*r,.89*r/s.dy);
      }
    }
  }
  s.mirror=mirror;
  s.remaining=s.tiles.length;
  if(s.keys.length!==3) throw new Error('Missing energy socket');
}

function move(s,t) {
  if(t.orbit===2) {
    const a=t.angle+.23*Math.sin(s.age*.49);
    t.x=s.mirror*t.rx*Math.sin(a);
    t.z=-2.09+t.ry*Math.cos(a);
  } else if(t.orbit) {
    const a=t.angle+t.orbit*s.age;
    t.x=s.mirror*t.rx*Math.cos(a);
    t.y=t.ry*Math.sin(a);
  }
}

// Each tile owns exactly one fuse. Earlier fronts can overtake it, but can
// never re-arm a spent cell. Distances include depth, even on the rear tier.
function fuse(t,time,source,strength) {
  if(time>=t.delay || t.crack || !t.alive) return;
  t.delay=time;
  const k=strength/Math.max(.03,Math.hypot(t.x-source.x,t.y-source.y,t.z-source.z));
  t.vx=(t.x-source.x)*k; t.vy=(t.y-source.y)*k; t.vz=(t.z-source.z)*k;
  t.force=strength*.18;
}
export function strike(s,t,fx,p=t,v=null,power=0) {
  if(!t.alive || t.crack) return false;
  t.crack=.0001; t.delay=Infinity;
  const x=p.x-t.x, z=p.z-t.z;
  t.u=MathUtils.clamp((x*Math.cos(t.yaw)-z*Math.sin(t.yaw))/t.w,-.44,.44);
  t.v=MathUtils.clamp((p.y-t.y)/t.h,-.44,.44);
  if(v) { t.vx=v.x; t.vy=v.y; t.vz=v.z; t.force=power; }
  fx.sound(t.kind===LAVA?'pressure':'hit',t.x,t.kind,t.y,t.z,t.force);
  fx.contact?.(t);
  for(const o of s.tiles) {
    if(o===t || !o.alive || o.crack) continue;
    const dx=Math.abs(o.x-t.x)/s.dx,dy=Math.abs(o.y-t.y)/s.dy,dz=Math.abs(o.z-t.z);
    const d2=dx*dx+dy*dy+(dz/.26)**2;
    if(d2<2.62) o.kick=.18;
    if(s.wave || !v || o.kind===GOLD || t.kind===MIRROR || t.kind===JELLY && power<.36) continue;
    // A breached socket sheds its surrounding casing. The short pulse
    // crosses the step behind a mount, but cannot activate another key.
    if(t.kind===GOLD && dx*dx+dy*dy+(dz/.49)**2<2.49) {
      fuse(o,.095+.032*d2,t,3.4);
      continue;
    }
    const radius=(s.level===0?1.33:1.17)+.54*power;
    const along=(o.x-t.x)*v.x+(o.y-t.y)*v.y;
    if(d2<radius*radius && (power>.44 || along>=-.025))
      fuse(o,.045+.026*d2,t,2+power);
  }
  return true;
}

function release(s,t,fx) {
  t.alive=false;
  s.remaining--;
  fx.burst(t);
  fx.sound('break',t.x,t.kind,t.y,t.z,t.force,Math.max(t.w/s.dx,t.h/s.dy));
  if(t.kind===GOLD) {
    t.link=0;
    s.collected++; s.failed=0;
    fx.sound('key'+s.collected,t.x,t.kind,t.y,t.z);
  }
  if(s.wave) return;
  const blast=t.kind===BLAST || t.kind===LAVA;
  if(t.kind===RAINBOW) t.beam=0;
  if(!blast && t.kind!==RAINBOW && t.kind!==ICE) return;
  for(const o of s.tiles) {
    if(!o.alive || o.crack) continue;
    const x=Math.abs(o.x-t.x)/s.dx, y=Math.abs(o.y-t.y)/s.dy, z=Math.abs(o.z-t.z);
    if(blast) {
      const d=Math.hypot(x,y,z/.36);
      if(d<(t.kind===BLAST?2.16:1.74)) fuse(o,.026+.048*d,t,6);
    } else if(t.kind===ICE) {
      if(o.kind===ICE && z<.16 && x<(t.w+o.w)*.5/s.dx+.14 &&
        y<(t.h+o.h)*.5/s.dy+.14 && (x<.55 || y<.55)) fuse(o,.031,t,2.5);
    } else {
      const lateral=t.vertical?x:y, along=t.vertical?y:x;
      if(lateral<.46 && z<.32) fuse(o,.052*along,t,4);
    }
  }
}

export function sweepStage(s,p) {
  s.wave=true;
  for(const t of s.tiles) {
    const d=Math.hypot((t.x-p.x)/s.dx,(t.y-p.y)/s.dy,(t.z-p.z)*2);
    fuse(t,.072*d,p,s.level===7?8:6);
  }
}

export function tickStage(s,dt,fx) {
  s.age+=dt;
  s.pulse=Math.max(0,s.pulse-dt);
  s.pending=0;
  for(const t of s.tiles) {
    if(!t.alive) {
      if(t.link<.56 && (t.link+=dt)>=.56) fx.sound('latch',s.star.x,t.kind,0,STAR);
      if(t.beam<.72) t.beam+=dt;
      continue;
    }
    if(!t.crack && t.orbit) move(s,t);
    t.kick=Math.max(0,t.kick-dt);
    t.flash=Math.max(0,t.flash-dt);
    if(!t.crack && (t.delay-=dt)<=0) strike(s,t,fx);
    if(t.crack && (t.crack+=dt)>=t.duration) release(s,t,fx);
    if(t.crack || t.delay<Infinity) s.pending++;
  }
}
