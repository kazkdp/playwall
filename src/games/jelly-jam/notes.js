import {
  BufferAttribute, BufferGeometry, DynamicDrawUsage, Shape, Mesh, ExtrudeGeometry, MeshBasicMaterial, SphereGeometry,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gold } from './sugar.js';

// A single quaver and two joined quavers. One continuous outline each, with
// a round lip on both sides that catches strips of light as the note spins.
function note(pair) {
  const path = new Shape();
  function head(x,y) {
    path.bezierCurveTo(x-.018,y+.047,x-.152,y+.035,x-.144,y-.041);
    path.bezierCurveTo(x-.14,y-.104,x+.05,y-.098,x+.045,y+.008);
  }
  path.moveTo(0,.202);
  path.lineTo(0,0);
  head(0,0);
  if (pair) {
    path.lineTo(.045,.134);
    path.lineTo(.221,.178);
    path.lineTo(.221,.044);
    head(.221,.044);
    path.lineTo(.266,.268);
    path.lineTo(0,.202);
  } else {
    path.lineTo(.045,.136);
    path.quadraticCurveTo(.135,.093,.097,.033);
    path.bezierCurveTo(.15,.042,.17,.136,.091,.183);
    path.lineTo(.033,.23);
    path.quadraticCurveTo(0,.254,0,.202);
  }
  return new ExtrudeGeometry(path,{depth:.035,bevelThickness:.012,bevelSize:.009,
    bevelSegments:3,curveSegments:8}).center();
}

// The last third of each note separates into four little glints. Reuse
// one indexed buffer across the entire cast, including the closing chord.
function glitter(parent,capacity,material) {
  const shape=new BufferGeometry();
  const pos=new BufferAttribute(new Float32Array(capacity*4*9*3),3);
  shape.setAttribute('position',pos.setUsage(DynamicDrawUsage));
  const indices=[];
  for(let i=0;i<pos.count;i+=9) {
    for(let j=0;j<8;j++) indices.push(i,i+1+j,i+1+(j+1)%8);
  }
  shape.setIndex(indices);
  const mesh=new Mesh(shape,material);
  mesh.visible=false;
  mesh.frustumCulled=false;
  parent.add(mesh);
  let cursor=0;
  const star=Array.from({length:8},(_,j)=>{
    const r=j%2 ? .23 : 1;
    return [Math.cos(Math.PI*j/4)*r,Math.sin(Math.PI*j/4)*r*1.3];
  });
  return {
    scatter(point,t) {
      for(let i=0;i<4;i++) {
        const angle=i*1.57+.4+t*.6;
        const x=point.x+Math.cos(angle)*(.04+t*.135);
        const y=point.y+Math.sin(angle)*(.05+t*.121);
        const size=(.035-i*.004)*Math.sin(Math.PI*t);
        pos.setXYZ(cursor++,x,y,point.z);
        for(const [a,b] of star) pos.setXYZ(cursor++,x+a*size,y+b*size,point.z);
      }
    },
    flush() {
      mesh.visible=cursor>0;
      if (mesh.visible) {
        shape.setDrawRange(0,cursor/9*24);
        pos.needsUpdate=true;
      }
      cursor=0;
    },
  };
}

export function notes(parent) {
  const metal = gold(), single = note(false), pair = note(true);
  const floats = [-1.37,-.58,.615,1.32].map((x,i) => {
    const m = new Mesh(i === 2 ? pair : single,metal);
    m.position.set(x,1.2,-.12);
    parent.add(m);
    return m;
  });
  const cue = new Mesh(single,metal);
  cue.visible=false;
  parent.add(cue);
  const pops = Array.from({length:6},() => {
    const m = new Mesh(single,metal);
    parent.add(m);
    m.visible = false;
    return { m, age:1 };
  });
  const flash = new MeshBasicMaterial({ color:0xffea87, toneMapped:false });
  const sparkle=glitter(parent,pops.length,flash);
  // The six accents move as one. Draw them in a single call per singer.
  const rays = [];
  for (const sign of [-1,1]) {
    for (let k=0; k<3; k++) {
      const a=.24+k*.4;
      rays.push(new SphereGeometry(1,10,6)
        .scale(.014,k===1 ? .058 : .037,.014)
        .rotateZ(sign*(a-Math.PI/2))
        .translate(sign*(.274+.208*Math.cos(a)),.23*Math.sin(a),.1));
    }
  }
  const accent = mergeGeometries(rays);
  const marks = [0,1,2].map(i => {
    const m = new Mesh(accent,flash);
    parent.add(m);
    m.position.x=i-1;
    return m;
  });
  let current=0;
  return {
    pop(index,height,encore) {
      if (encore && pops.some(p=>p.x===index-1 && p.age<.38)) return;
      const p = pops[current++ % pops.length];
      p.m.visible=true;
      p.age=0; p.x=index-1; p.y=height+[.12,.202,.073][index];
      p.size=encore ? .49 : .71;
      p.dir=current%2 ? 1 : -1;
    },
    animate(t, dt, players, show) {
      // The musical cue settles above the next singer, then lifts
      // away as the player takes the lead.
      cue.visible=show.hint>=0 && show.challenge?.phase==='listen';
      if (cue.visible) {
        const i=show.hint;
        cue.position.set(i-1+(i===1 ? .21 : .03),
          players[i].top+[.37,.19,.234][i]-.071*show.glow,.343);
        cue.scale.setScalar(.51+.22*show.glow);
        cue.rotation.set(.1,.26*Math.sin(t*6),-.19);
      }
      floats.forEach((m,i) => {
        m.visible=!show.dive || ['free','concert','results'].includes(show.dive.screen);
        const a = t*1.7 + i*2.2;
        const power = players[Math.round(i*2/3)].song;
        m.position.y = [1.238,1.314,1.28,1.15][i]+.05*Math.sin(a)+power*.06;
        m.rotation.set(.09,.38*Math.sin(a),[.34,-.32,.23,-.41][i]+.17*Math.cos(a));
        const size=.85+.15*Math.sin(a*.7)+power*.12-.18*show.energy;
        const avoid=i===0 ? 1-Math.max(show.peek,show.baby) : i===3 ? 1-show.party : 1;
        m.scale.setScalar(size*(i===2 ? 1 : .86)*Math.min(1,t*1.45)*Math.max(.001,avoid));
      });
      for (const p of pops) {
        if(p.age>=1) continue;
        p.age+=dt*1.36;
        if (p.age>=1) { p.m.visible=false; continue; }
        const u = p.age;
        const drift=p.x===0 ? .22+.091*Math.sin(u*2.34) : .223*Math.sin(u*2.34);
        p.m.position.set(p.x+p.dir*drift,p.y+u*(p.x===0 ? .28 : .47),.12+.43*u);
        p.m.scale.setScalar(p.size*Math.sin(Math.PI*u)**.55*Math.min(1,(1-u)*3.35));
        p.m.rotation.set(.13,.63*Math.sin(4*u),p.dir*(.21+.36*Math.sin(u*6)));
        if (u>.6) sparkle.scatter(p.m.position,(u-.6)*2.5);
      }
      sparkle.flush();
      marks.forEach((m,i) => {
        const j = players[i];
        m.visible = !j.roll && (j.flash>0 || j.trill>.38);
        m.position.y = j.hop+j.top*(1-.435*j.squish)-.06;
        m.scale.setScalar(1.04*Math.min(1,Math.max(j.flash*3,j.trill)));
      });
    },
  };
}
