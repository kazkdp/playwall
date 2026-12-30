import { Color, DynamicDrawUsage, FrontSide, Vector4 } from '@iwsdk/core';
import { lacquer, TAU, turn, vec } from './craft.js';
import { colors } from './cast.js';
import { CAPACITY } from './juice.js';
import { clamp, smooth } from './math.js';
import { nextPlace } from './bottles.js';
import { SEALS, TURN } from './nights.js';

// A quadratic direction curve bows over the room. Interpolate distance
// separately so the full stream (radius <= 21 mm) clears the live headset.

export function arcPath() {
  const a=vec(),b=vec(),middle=vec();
  let start,end;
  function begin(from,to,eye) {
    start=a.subVectors(from,eye).length();
    end=b.subVectors(to,eye).length();
    if(start<.0001) a.set(0,-1,0); else a.normalize();
    if(end<.0001) b.set(0,-1,0); else b.normalize();
    middle.addVectors(a,b);
    if(middle.lengthSq()<.16) {
      middle.set(0,-1,0).addScaledVector(a,a.y);
      if(middle.lengthSq()<.01) middle.set(1,0,0).addScaledVector(a,-a.x);
    } else { middle.normalize();middle.y+=.36; }
    middle.normalize();
  }
  function sample(out,t,eye) {
    out.copy(a).multiplyScalar((1-t)**2).addScaledVector(middle,2*t*(1-t)).addScaledVector(b,t*t);
    const r=Math.max(.385,start+(end-start)*t);
    return out.setLength(r).add(eye);
  }
  return {begin,sample};
}

function stream(parent,cast,base) {
  // Split adjacent bands at a shared ring to avoid interpolation across
  // colours. Transport the section frame along the path, including turns
  // through vertical when the player is facing away.
  const sides=8,steps=6,shape=cast(),dyes=[];
  const profile=Array.from({length:steps+1},(_,i)=>[1,i]);
  const piece=turn(profile,sides);
  for(let i=0;i<CAPACITY;i++){
    shape.tag=i;
    shape.add(piece,0xffffff,0,0,0);
    dyes.push(new Color());
  }
  const mat=lacquer({...base,dyes:{value:dyes}},{cross:true,
    varyings:`uniform vec3 dyes[${CAPACITY}];`,
    motion:'paint=dyes[int(part)];',
    surface:'c=paint*(1.13+.22*n.y)+.46*rim+.47*pow(high,24.)+.055;'});
  const tube=shape.mount(parent,mat);
  tube.frustumCulled=false;
  const {position,normal}=tube.geometry.attributes;
  position.setUsage(DynamicDrawUsage);normal.setUsage(DynamicDrawUsage);
  const arc=arcPath(),start=vec(),p=vec(),axis=vec(),side=vec(),up=vec(),n=vec();
  const circle=Array.from({length:sides},(_,i)=>[Math.sin(i*TAU/sides),Math.cos(i*TAU/sides)]);
  return {update(s,frame){
    tube.visible=!!s.target;
    if(!s.target) return;
    start.set(0,.157,-.014).applyQuaternion(frame.quaternion).add(frame.position);
    const eye=s.field.eye,head=1.68*s.travel;
    arc.begin(start,s.target,eye);
    side.set(1,0,0);
    let index=0;
    for(let i=0;i<CAPACITY;i++){
      dyes[i].set(colors[s.transfer.kinds[Math.floor(i*s.transfer.units/CAPACITY)]]);
      for(let j=0;j<=steps;j++){
        const u=(i+j/steps)/CAPACITY,t=clamp(head-.68*u);
        arc.sample(p,t,eye);
        arc.sample(axis,t+.0001,eye).sub(p).normalize();
        if(Math.abs(side.dot(axis))>.99) side.set(0,1,0);
        up.crossVectors(axis,side).normalize();
        side.crossVectors(up,axis);
        const r=(.018+.0025*Math.cos(u*31))*smooth((1-u)*12)*smooth(24*u);
        for(const pair of circle){
          n.copy(side).multiplyScalar(pair[0]).addScaledVector(up,pair[1]);
          normal.setXYZ(index,n.x,n.y,n.z);
          position.setXYZ(index++,p.x+r*n.x,p.y+r*n.y,p.z+r*n.z);
        }
      }
    }
    position.needsUpdate=normal.needsUpdate=true;
  }};
}

// Everything about a flask is measured in its own size: radius about a half,
// 1.3 to the lip. The juice follows the same round belly a little inside.
const belly=y=>.515*Math.sqrt(Math.max(0,1-((y-.46)/.5)**2));
const GUESTS=6;

// A sill with three big round flasks. The caught ghosts bob about in the
// glowing juice. One batch each for the solid parts, the juice and the glass.
function flasks(parent,cast,base,places) {
  const r=places[0].size,bottom=places[0].y-1.3*r;
  const status=places.map(()=>new Vector4()),pose=places.map(()=>new Vector4(1,0,0,0));
  const dyes=Array.from({length:SEALS*GUESTS},()=>new Color());
  const uniforms={...base,status:{value:status},hop:{value:pose},dyes:{value:dyes}};
  // tag = flask*32 + piece. status: fill level, cork, glow, ghosts inside.
  const varyings=`uniform vec4 status[${SEALS}],hop[${SEALS}]; uniform vec3 dyes[${SEALS*GUESTS}];
    varying vec4 state; varying vec3 spot;`;
  const place=`
    vec3 home=vec3(hop[flask].y,${bottom.toFixed(4)},${places[0].z.toFixed(4)});
    p.xz=spin(hop[flask].w)*p.xz;
    p=home+vec3(0.,hop[flask].z,0.)+p*hop[flask].x*${r.toFixed(4)};`;
  const head=`
    int flask=int(floor(part/32.));
    float piece=part-32.*float(flask);
    state=status[flask]; spot=p;`;
  const solid=cast(),juice=cast(),glass=cast();
  const wall=[],fill=[];
  for(let j=0;j<=14;j++) {
    const y=-.01+j*.93/14;
    wall.push([Math.max(.27,belly(y)),Math.max(0,y)]);
    fill.push([Math.max(.02,.93*belly(.02+j*.92/14)),.02+j*.92/14]);
  }
  wall.push([.2,.98],[.185,1.06],[.185,1.2],[.235,1.25],[.225,1.3]);
  const guest=turn([[.02,1],[.42,.92],[.72,.62],[.8,.2],[.78,-.3],[.9,-.8],[.6,-.72],[.02,-.6]],10);
  const shell=turn(wall,24),core=turn(fill,20);
  for(let i=0;i<SEALS;i++) {
    const tag=i*32;
    solid.tag=juice.tag=glass.tag=tag;
    solid.gloss=.62;
    // Brass foot and collar, a rope with a little moon charm.
    solid.tube(0xd28a3c,0,.0,0,.35,.07,.3,20);
    solid.ring(0xffcf72,0,.035,0,.325,.032,Math.PI/2);
    solid.ring(0xe9a24b,0,1.045,0,.2,.038,Math.PI/2);
    solid.gloss=.1;
    solid.ring(0xf4dfae,0,.975,0,.225,.026,Math.PI/2);
    solid.line(0xf4dfae,.06,.97,.22,.1,.83,.4,.014);
    solid.gloss=.5;
    solid.oval(0xffd45e,.1,.73,.46,.105,.105,.028,14,-.5);
    solid.oval(0x3a2b5e,.065,.745,.478,.018,.026,.014,8,-.5);
    solid.oval(0x3a2b5e,.135,.745,.478,.018,.026,.014,8,-.5);
    // Cork with a blob of wax running down it.
    solid.tag=tag+1;
    solid.gloss=.08;
    solid.tube(0xb4703f,0,1.34,0,.17,.28,.2,14);
    solid.gloss=.7;
    solid.oval(0xe2385f,0,1.47,0,.225,.075,.225,14);
    for(let k=0;k<6;k++) solid.oval(0xe2385f,.2*Math.sin(k*1.05+.3),1.42-.035*(k%3),.2*Math.cos(k*1.05+.3),.05,.085,.05,8);
    solid.oval(0xffd45e,0,1.545,0,.075,.02,.075,10);
    solid.gloss=.3;
    for(let k=0;k<GUESTS;k++) {
      solid.tag=tag+4+k;
      solid.light=0;
      solid.add(guest,0xffffff,0,0,0);
      solid.light=1;
      for(const s of [-1,1]) {
        solid.oval(0x1c1030,s*.3,.34,.68,.15,.21,.1,8);
        solid.oval(0xffffff,s*.3+.05,.42,.77,.055,.065,.035,6);
      }
      solid.oval(0x5a1838,0,.0,.78,.13,.1,.05,8);
    }
    solid.light=0;
    solid.tag=tag+12;
    solid.light=1;
    for(let k=0;k<4;k++) {solid.tag=tag+12+k;solid.oval(0xffffff,0,0,0,1,1,1,6);}
    solid.light=0;
    juice.add(core,0xffffff,0,0,0);
    glass.add(shell,0xffffff,0,0,0);
  }
  const hard=lacquer(uniforms,{varyings,motion:`${head}
    float level=state.x;
    if(piece==1.) {
      if(state.y<0.) {
        float u=1.+state.y;
        p-=vec3(0.,1.4,0.);
        p.xy=spin(u*9.)*p.xy*(1.-u*u);
        p+=vec3(.7*u,1.4+1.5*sin(u*3.14),.9*u);
      } else {
        p*=step(.5,state.y);
        float tug=max(0.,state.y-1.);
        p.xy=spin(.4*tug*sin(clock*21.))*(p.xy-vec2(0.,1.2))+vec2(0.,1.2);
        p.y+=.24*tug;
      }
    } else if(piece>=12.) {
      // Bubbles
      float f=fract(clock*(.23+.05*(piece-12.))+piece*.37);
      p*=.022*step(.12,level)*sin(3.14*f);
      p+=vec3(.27*sin(piece*2.6),mix(.08,max(.1,level-.03),f),.12+.16*cos(piece*4.));
      paint=vec3(1.);
    } else if(piece>=4.) {
      float k=piece-4., a=clock*(.42+.05*k)+k*2.1+float(flask);
      float deep=level-.17;
      float show=step(k+.5,state.w)*smoothstep(.12,.3,level);
      p.xy=spin(.22*sin(a*2.3))*p.xy;
      p.x*=1.+.08*sin(a*5.);p.y*=1.-.08*sin(a*5.);
      p*=.155*show;
      p.xz=spin(.55*sin(a))*p.xz;
      float lane=mix(.27,max(.27,deep),fract(k*.38+.1));
      p+=vec3(.25*sin(a),lane+.045*sin(a*1.7),.15+.12*cos(a));
      if(details.z<.5) paint=dyes[flask*${GUESTS}+int(k)]*1.15+.26;
    }
    ${place}`,
  surface:'c+=vec3(1.,.7,.3)*state.z*.45; c+=.2*rim*vec3(.6,.8,1.);'});
  const wet=lacquer(uniforms,{varyings,motion:`${head}
    float level=max(.03,state.x);
    float wave=.012*sin(clock*2.6+p.x*7.)+.009*sin(clock*3.7+p.z*8.);
    if(p.y>level) {
      float t=(p.y-level)/max(.001,.94-level);
      float edge=.48*sqrt(max(0.,1.-pow((level-.46)/.5,2.)));
      float now=max(.0001,length(p.xz));
      p.xz*=edge*(1.-t)/now;
      p.y=level+wave*(1.-t);
      n=vec3(0.,1.,0.);
      details.z=1.;
    }
    p*=step(.02,state.x);
    ${place}`,
  // Colours of the caught ghosts drift into each other like a lava lamp.
  surface:`
    int flask=int(floor(details.x/32.+.02));
    float top=smoothstep(.4,.9,details.z);
    float h=spot.y*4.6+.8*sin(spot.x*5.+clock*.7)+.55*sin(spot.y*9.-clock*.9+spot.z*4.);
    float at=mod(h+8.,max(1.,min(${GUESTS}.,state.w)));
    int a=int(at), b=int(mod(at+1.,max(1.,min(${GUESTS}.,state.w))));
    vec3 dye=mix(dyes[flask*${GUESTS}+a],dyes[flask*${GUESTS}+b],smoothstep(.35,1.,fract(at)));
    dye=max(vec3(0.),mix(vec3(dot(dye,vec3(.3,.5,.2))),dye,1.55));
    float heart=pow(abs(dot(n,v)),1.7);
    c=dye*(.42+.75*heart)+dye*dye*.35+.3*state.z;
    c*=.78+.4*smoothstep(0.,.8,spot.y);
    c=mix(c,dye*1.05+.22,top);`,
  alpha:'mix(.97,.24,heart)*mix(1.,.9,top)'});
  const clear=lacquer(uniforms,{varyings,motion:`${head} ${place}`,
  surface:`
    float edge=pow(rim,.8);
    // A tall window and a small lamp reflected in the belly.
    float window=smoothstep(.05,.0,abs(n.x+.56)-.085)*smoothstep(.62,.5,abs(n.y-.12))*step(0.,n.z);
    window*=1.-.75*smoothstep(.018,.0,abs(n.y-.1)-.012);
    float lamp=smoothstep(.045,.0,abs(n.x-.62)-.022)*smoothstep(.34,.24,abs(n.y+.02))*step(0.,n.z);
    c=mix(vec3(.35,.7,.95),vec3(.72,.93,1.),edge)+vec3(1.,.72,.3)*state.z;
    c=mix(c,vec3(1.),clamp(window+lamp,0.,1.));
    float cover=.02+.5*edge*edge+.05*edge+.6*window+.4*lamp+.8*pow(high,60.)+.34*state.z*(.3+edge);`,
  alpha:'min(.95,cover)'});
  for(const m of [wet,clear]) {m.transparent=true;m.depthWrite=false;m.forceSinglePass=true;}
  // One closed shape seen from outside, so back faces only add haze.
  wet.side=clear.side=FrontSide;
  for(const [b,mat,order] of [[solid,hard,0],[juice,wet,1],[glass,clear,2]]) {
    const mesh=b.mount(parent,mat);
    mesh.frustumCulled=false;mesh.renderOrder=order;
  }
  return s=>{
    const next=s.target||nextPlace(s),leaving=s.turn>0;
    for(const b of places) {
      const i=b.index,active=b===s.target;
      const from=active?s.transfer:b;
      const amount=active?clamp((s.travel-.59)/.41):1;
      let guests=0;
      for(let k=0;k<Math.min(CAPACITY,from.units) && guests<GUESTS;k++)
        if(!k || from.starts[k]) dyes[i*GUESTS+guests++].set(colors[from.kinds[k]]);
      const tug=s.thief?.thief===b?s.thief.tug/8:0;
      const cork=b.pop?-b.pop:b.full?1+tug:0;
      const glow=b.glow+(b===next && !b.full && s.phase==='play'?.16+.16*Math.cos(s.elapsed*5):0);
      status[i].set(.88*amount*Math.min(1,from.units/CAPACITY),cork,glow,guests*(amount>.3?1:0));
      // A finished night: each flask hops, spins and is gone. New ones drop in.
      let size=1,lift=0,spinning=0;
      if(leaving) {
        const u=clamp((TURN-s.turn-.55-.3*i)/.55);
        size=1-smooth((u-.35)/.65);lift=.9*b.size*Math.sin(u*2.2);spinning=9*u*u;
      } else {
        const u=clamp((s.elapsed-(s.dusk??-9)-.12*i)/.5);
        size=u<1?smooth(u*1.4)*(1+.22*Math.sin(u*Math.PI)):1;
      }
      pose[i].set(size,b.x,lift,spinning);
    }
  };
}

// A string of moons over the house. Every bottle fills a third of one, so a
// whole moon is a night. A golden ring marks the best run.
const MOONS=8;
function garland(parent,cast,base,width,height) {
  const pitch=width*.108,r=Math.min(.036*width,.05*height);
  const at=i=>[(i-(MOONS-1)/2)*pitch,.415*height-.03*height*(1-((i-(MOONS-1)/2)/(MOONS/2))**2),.02+r*.4];
  const state=Array.from({length:MOONS},()=>new Vector4()),b=cast();
  let last=[-width*.475,.45*height,.012];
  for(let i=0;i<=MOONS;i++) {
    const next=i<MOONS?at(i):[width*.475,.45*height,.012];
    if(i<MOONS) next[1]+=r*1.12;
    b.tag=-1;b.line(0xe9bd73,...last,...next,r*.05);
    last=next;
    if(i===MOONS) break;
    const [x,y,z]=at(i);
    b.oval(0xe9a24b,x,y+r*1.04,z,r*.16,r*.13,r*.16,8);
    b.tag=i;b.gloss=.35;
    b.oval(0xffffff,0,0,0,r,r,r*.42,18);
    b.tag=i+16;b.ring(0xffc94d,0,0,0,r*1.13,r*.085);
    b.gloss=.08;
  }
  const mat=lacquer({...base,moons:{value:state}},{
    varyings:`uniform vec4 moons[${MOONS}]; varying vec4 moon; varying vec2 disc;`,
    motion:`
      moon=vec4(0.);disc=p.xy/${r.toFixed(4)};
      if(part>=0.) {
        int i=int(mod(part,16.));
        moon=moons[i];
        if(part>=16.) p*=step(.5,moon.z);
        p*=1.+.3*moon.y;
        p.xy=spin(.09*sin(clock*1.3+float(i)*1.7))*(p.xy-vec2(0.,${r.toFixed(4)}))+vec2(0.,${r.toFixed(4)});
        float o=float(i)-${((MOONS-1)/2).toFixed(1)}, q=o/${(MOONS/2).toFixed(1)};
        p+=vec3(o*${pitch.toFixed(4)},${(.415*height).toFixed(4)}-${(.03*height).toFixed(4)}*(1.-q*q),${(.02+r*.4).toFixed(4)});
      }`,
    surface:`
      if(details.x>=0. && details.x<15.5) {
        float lit=smoothstep(-.05,.05,moon.x*2.1-1.05-disc.y+.05*sin(disc.x*5.+clock*2.));
        lit*=step(.01,moon.x);
        float pits=1.-smoothstep(.12,.2,length(disc-vec2(-.42,.4)));
        pits=max(pits,1.-smoothstep(.09,.15,length(disc-vec2(.5,.52))));
        pits=max(pits,1.-smoothstep(.1,.17,length(disc-vec2(.5,-.5))));
        vec3 pale=mix(vec3(1.,.77,.3),vec3(1.,.5,.1),moon.w);
        vec3 full=pale*(.95+.12*n.y)-pits*vec3(.12,.16,.12)-rim*vec3(0.,.12,.12);
        // A full moon sleeps with a smile.
        vec2 f=vec2(abs(disc.x)-.33,disc.y-.02);
        float lids=smoothstep(.055,.02,abs(length(f)-.15))*step(f.y,0.);
        float smile=smoothstep(.055,.02,abs(length(disc-vec2(0.,-.16))-.17))*step(disc.y,-.2);
        full=mix(full,vec3(.45,.23,.3),max(lids,smile)*step(.99,moon.x));
        c=mix(vec3(.028,.03,.1)-pits*.012+.16*rim*vec3(.4,.5,1.),full,lit)+moon.y*.3;
      }`});
  b.mount(parent,mat).frustumCulled=false;
  let shown=0;
  return (s,dt)=>{
    // Slow to rise, so a player who looks round still sees it fill.
    shown=s.score<shown?s.score:Math.min(s.score,shown+dt*1.6);
    const best=Math.ceil(s.best/SEALS);
    for(let i=0;i<MOONS;i++) {
      const lap=shown/SEALS-i-MOONS,fill=clamp(shown/SEALS-i);
      const toll=s.phase==='finale' && s.counted%MOONS===(i+1)%MOONS && s.counted?clamp(1-(s.time-(s.nextPop-.36))*2.4):0;
      const rising=fill>0 && fill<1 && shown<s.score?.5:0;
      state[i].set(fill,Math.max(toll,rising),best && (best-1)%MOONS===i?1:0,clamp(lap*3));
    }
  };
}

export function display(parent,cast,base,places,width,height) {
  const {size:r,y,z}=places[0],bottom=y-1.3*r;
  const wood=cast();
  wood.gloss=.3;
  wood.box(0x35204f,0,bottom-.14*r,z,width*.95,.2*r,1.06*r);
  wood.box(0x5b3572,0,bottom-.035*r,z,width*.97,.05*r,1.12*r);
  wood.box(0xffbf53,0,bottom-.035*r,z+.565*r,width*.97,.035*r,.02*r);
  // A scalloped valance with brass drops, like the theatre's awning.
  for(let i=0;i<15;i++) {
    const x=(i-7)*width*.95/15;
    wood.oval(i%2?0x9c3659:0x6b2a5c,x,bottom-.22*r,z+.5*r,width*.0318,.15*r,.05*r,10);
    wood.shard(0xffd45e,x,bottom-.37*r,z+.53*r,.022*r,.045*r,.022*r);
  }
  for(const b of places) {
    wood.tube(0x2e1636,b.x,bottom-.006*r,z,.43*r,.02*r,.43*r,20);
    wood.ring(0xffbf53,b.x,bottom+.004*r,z,.45*r,.018*r,Math.PI/2);
  }
  wood.mount(parent,lacquer(base));
  const bottles=flasks(parent,cast,base,places),moons=garland(parent,cast,base,width,height);
  const arc=stream(parent,cast,base);
  return {update(s,frame,dt){bottles(s);moons(s,dt);arc.update(s,frame);}};
}
