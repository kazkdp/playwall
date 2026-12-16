// One batch of stereo billboards. Sizes and trajectories are in metres,
// independent of Quest render resolution. No additional lights or bloom pass.
import {
  AdditiveBlending, Color, DynamicDrawUsage, InstancedBufferAttribute,
  InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { createDew, SPARKS } from './dew.js';
import { gustAt } from './breeze.js';
import { trunkRadius } from './tree-shape.js';
import { brush } from './proximity.js';
import { clearView, sway } from './vines.js';

const { sin, cos, PI, min, max } = Math;
const clamp = n => max(0,min(1,n));

// The same lights drift, gather and disperse. Stagger their arrivals
// along the outline, leaving a few seconds of stillness between visits.
const wings=[[0,.34],[-.51,.84],[-1,.91],[-.88,.28],[-.49,-.05],[-.69,-.58],
  [-.39,-.83],[0,-.55],[.39,-.83],[.69,-.58],[.49,-.05],[.88,.28],[1,.91],[.51,.84]];
const crescent=[[-.54,.91],[-.12,.99],[.31,.9],[.67,.55],[.82,.12],[.76,-.33],
  [.47,-.71],[.03,-.91],[-.47,-.8],[.02,-.48],[.19,.03],[-.01,.51],[-.62,.11],[-.85,.39]];
const swarmSize=wings.length;
function gathering(t,magic,extent,depth,space,p,light,gold,blue) {
  const strength=clamp((magic.season.value-.14)*2.5)*(1-.89*magic.focus.value)*(1-.6*magic.celebrate.value);
  if(strength<.01 || depth<.55) return;
  const top=(space?.ceilY??1.2)-.08;
  const ease=x=>{ const k=clamp(x); return k*k*(3-2*k); };
  for(let j=0;j<2;j++) {
    const side=j?1:-1, edge=extent[j];
    const radius=min(.185,(edge-.425)*.43,top*.29);
    if(radius<.068) continue;
    const x=side*(edge-radius-.024), y=min(top-radius-.04,.16+.051*cos(t*.5));
    const z=min(depth-.21,.65+.09*sin(t*.31));
    const clock=t+j*13, age=clock%26;
    const shape=Math.floor(clock/26)%2 ? wings : crescent;
    for(let i=0;i<swarmSize;i++) {
      const seed=i*2.39996+side;
      const gather=ease((age-3.4-i*.069)/2.1)*ease((9.3+.5*sin(seed)-age)/1.8);
      const [a,b]=shape[i];
      const drift=sin(t*.87+seed);
      p.set(x+side*radius*(a*gather+(1-gather)*(.89*drift-.18)),
        y+radius*(b*gather+1.32*(1-gather)*cos(t*.64+seed*3)),
        z+.17*(1-gather)*sin(seed-t*.93)+a*side*.036);
      p.y+=.006*sin(t*3+seed);
      brush(p,magic,.12);
      p.x=side*min(edge,max(.415,side*p.x));
      p.y=min(top,p.y);
      p.z=min(depth,p.z);
      const shimmer=.78+.22*cos(t*3.6-i*.63);
      light(p,i%4?gold:blue,.038+.058*gather,strength*shimmer*(.42+1.02*gather),gather>.6?1:0,t*.3+seed);
    }
  }
}

export function createWisps(room, w,h, paths, flights, magic, space, valley, leaves) {
  const dew=createDew(room,leaves,magic);
  // Roaming lights, flowers, wing trails, mist/halos, six simultaneous
  // streams, spray, embers, gold pollen and two five-star constellations.
  const pollen=144;
  // At most two birds. Freeze sparks in room space as the vial passes.
  const trail=Array.from({length:20},()=>({at:new Vector3(),tint:new Color(),born:-1,size:0}));
  let cursor=0, nextSpark=0;
  const capacity = trail.length+leaves.length*SPARKS+2*swarmSize+72+pollen+6*paths.length+4*flights.length+16+6*9+10+12+12+2*17+magic.berries.value.length*2;
  const geo = new PlaneGeometry(1,1);
  const style = new InstancedBufferAttribute(new Float32Array(capacity*3),3);
  geo.setAttribute('style',style.setUsage(DynamicDrawUsage));
  const mat = new ShaderMaterial({
    transparent:true, depthWrite:false, blending:AdditiveBlending,
    uniforms:{...magic, bounds:{value:[w,h]}},
    vertexShader:`
      ${HOME_VERTEX}
      attribute vec3 style;
      varying vec2 st;
      varying vec3 radiance;
      varying float kind;
      uniform vec2 bounds;
      void main() {
        vec3 centre = instanceMatrix[3].xyz;
        vec3 eye = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        vec4 p = modelViewMatrix*vec4(centre,1.);
        float size = min(instanceMatrix[0].x, max(.0,-p.z)*.19);
        if(centre.z<0.) {
          vec2 hit = mix(eye.xy,centre.xy,eye.z/max(.001,eye.z-centre.z));
          if(any(greaterThan(abs(hit)+.4*size,bounds*.5))) size=0.;
        }
        float a=style.z;
        st = mat2(cos(a),sin(a),-sin(a),cos(a))*(uv*2.-1.);
        radiance = instanceColor*style.x;
        kind = style.y;
        p.xy += position.xy*size;
        gl_Position=gardenProjection(p);
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      varying vec2 st;
      varying vec3 radiance;
      varying float kind;
      void main() {
        float r2=dot(st,st);
        if (r2>1. || inHomeView()) discard;
        float halo = max(0.,exp(-4.7*r2)-.01);
        float core = 1.-smoothstep(.002,.023,r2);
        if (kind>.5) {
          vec2 q=abs(st);
          core+=max(0.,1.-min(q.x,q.y)*42.)*pow(1.-r2,5.);
        }
        float light=kind<-.5 ? halo : .21*halo+core;
        gl_FragColor=vec4(radiance+.4*core*step(-.5,kind),light);
        #include <colorspace_fragment>
        gl_FragColor.a *= min(1.,max(max(radiance.r,radiance.g),radiance.b));
      }`,
  });
  const mesh = new InstancedMesh(geo,mat,capacity);
  mesh.name='Window and room lights';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled=false;
  room.add(mesh);
  const m=new Matrix4(), p=new Vector3(), c=new Color();
  const white=new Color(0xfff8ce), honey=new Color(0xffbf42), mist=new Color(0x9cefff);
  const mid=(w/2+trunkRadius(w))/2;
  const depth=space?.scanned ? min(2.12,space.z1-.12) : 1.19;
  const coal=new Color(0xff6232), star=new Color(0xc5a1ff);
  const sky=paths.map(({side,crown})=>{
    const tip=crown.getPointAt(.81);
    const height=min((space?.ceilY ?? 1.2)-.065,tip.y+.113);
    const outer=min(Math.abs(tip.x),w*.49+.29);
    return [[0,0],[.21,.049],[.47,-.012],[.8,.093],[1,.047]].map(([u,y])=>
      new Vector3(side*(mid+u*(outer-mid)),height+y-.09,.09+u*.28));
  });
  const extent=paths.map(({side})=> {
    const limit = side<0 ? -space?.x0 : space?.x1;
    return space?.scanned ? min(w*.5+.7,limit-.035) : w*.5+.34;
  });
  const points=paths.flatMap(({crown,tassel,drape})=>
    [[crown,.66],[tassel,.89],[drape,.79]].map(([curve,start])=>({tip:curve.getPointAt(1),start})));
  const chimney = new Vector3(...valley.anchors.Chimney);
  const spray = new Vector3(...valley.anchors.Pool);
  // Each successive puff inherits the gust that left the chimney below it.
  const draught=new Float32Array(7);
  let count=0;
  function light(at,colour,size,intensity,type=0,angle=0) {
    const safe = clearView(at,magic);
    if (safe*intensity<.01) return;
    m.makeScale(size,size,size).setPosition(at);
    mesh.setMatrixAt(count,m);
    mesh.setColorAt(count,colour);
    style.setXYZ(count++,intensity*safe,type,angle);
  }

  function update(t,colours,dt=0) {
    count=0;
    const pulse=magic.pulse.value;
    dew.update(t,dt,light);
    gathering(t,magic,extent,depth,space,p,light,honey,mist);
    // Wisps in the chimney draught and spray lifting from the pool.
    for(let i=0; i<7; i++) {
      const u=(t*.17+i/7)%1;
      p.copy(chimney);
      p.y+=.41*u;
      p.x+=u*(.14+.16*draught[Math.floor(u*7)]+.044*sin(t+5*u));
      p.z+=.082*u;
      const hue=magic.smoke.value[i], glow=hue.w;
      c.setRGB(hue.x,hue.y,hue.z).lerp(white,1-glow);
      light(p,c,.09+u*.25,(.13+.77*glow)*sin(u*PI),-1);
      const v=(t*.29+i/7)%1;
      p.copy(spray);
      p.x+=.23*sin(i*4.1+t*.54);
      p.y+=v*.18;
      p.z+=v*.25;
      light(p,mist,.31,.19*sin(v*PI),-1);
    }
    for(let i=0;i<10;i++) {
      const u=(t*(1.13+.23*sin(i))+i*.618)%1;
      p.copy(spray);
      p.x+=.19*cos(5*i)+.1*u*sin(i*7);
      p.y+=u*(1-u)*(.19+.17*sin(i*4));
      p.z+=u*.13;
      light(p,mist,.035,.86*sin(u*PI));
    }
    // Fireflies start in the valley, cross the drape and disperse on either
    // side. A few stay close to the frame, others travel out into the room.
    for(let i=0;i<72;i++) {
      const f=i*2.399963, side=i%2?1:-1;
      const u=(t*(.036+.012*sin(f))+i*.61803)%1;
      const travel=sin(u*PI*.68);
      const z=-.42+(.42+depth*(.59+.41*sin(f*7)))*travel;
      const x=mid+(extent[i%2]-mid)*travel*(.53+.39*cos(f*4.3))+.047*sin(f+t*.96);
      const y=h*(.18*cos(f*3.2)-.24+.59*u)+.082*sin(f+t*.93);
      p.set(side*max(x,.36*clamp((z+.06)/.16)),y,z);
      p.x+=magic.wind.value*.047*travel;
      // Two fireflies follow the growing wood so their moving light lands
      // on real leaf joints. All others are free to travel into the room.
      if (i<2) {
        const u=.48+.46*sin(t*.46+i*3.4);
        paths[i].crown.getPointAt(min(u,magic.growth.value/.66),p);
        sway(p,t,u,magic);
        p.y+=.038*sin(t*2.5+i);
        p.x+=.039*cos(t*1.9+i);
        p.z+=.037;
      }
      brush(p,magic,.16);
      p.x=side*max(side*p.x,.37*clamp((p.z+.06)/.14));
      p.x=side*min(extent[i%2],side*p.x);
      p.z=min(depth,p.z);
      p.y=min(p.y,(space?.ceilY ?? 1.2)-.05);
      const k=(1-.47*magic.focus.value+.26*magic.celebrate.value)*(i<2 ? 1 : sin(u*PI))*(.65+.45*sin(t*2.2+f)+.46*pulse);
      if(i>=2 && colours.length && i%3) c.setHex(colours[i%colours.length]);
      else c.copy(i%5?honey:white);
      if(i<2) {
        const lamp=(i ? magic.fireflyR : magic.fireflyL).value;
        lamp.copy(p);
        light(p,honey,.116,k*.4,-1);
      }
      light(p,c,.033+.035*(.5+.5*cos(f)),k,i%6===0?1:0,t*.31+f);
    }
    // Luminous seed dust lifts from the air under the crown. Different depths,
    // lifetimes and delayed gusts keep the air from moving as a sheet.
    const motes=magic.season.value*pollen;
    const low=magic.floorY.value+.04, high=(space?.ceilY ?? 1.2)-.065;
    for(let i=0;i<motes;i++) {
      const side=i%2, seed=2.39996*i, age=(t*(.057+.025*cos(seed))+i*.381966)%1;
      const swirl=seed+t*.68+age*3.2, limit=extent[side];
      const x=.41+(limit-.41)*(.45+.36*cos(swirl)+.16*sin(3*seed));
      p.set((side?1:-1)*x,low+(high-low)*age*(.76+.23*sin(seed))+.076*cos(swirl),
        .16+(depth-.23)*(.49+.45*cos(seed*6+age*2.2)));
      const gust=gustAt(magic.front.value,p.x,p.z);
      p.x+=gust*.11;
      p.y+=Math.abs(gust)*.09;
      brush(p,magic,.11);
      p.y=max(low,min(high,p.y));
      p.z=min(depth,p.z);
      p.x=(side?1:-1)*min(limit,max(.38,Math.abs(p.x)));
      const wink=.54+.28*sin(seed+2*t)+.18*cos(seed*9+t*3.2);
      const k=clamp(motes-i)*sin(age*PI)*wink*(1-.63*magic.focus.value+.36*pulse);
      const memory=magic.keepsakes.value[i%6];
      c.copy(i%4===0?mist:honey);
      if(memory.r+memory.g+memory.b>.05) c.lerp(memory,.56);
      light(p,c,.019+.022*(.5+.5*cos(seed)),k,i%9===0?1:0,swirl);
    }
    // The completed colours remain in their habitats until the level changes.
    const quiet=1-.55*magic.focus.value;
    if (magic.embers.value>.01) for (let i=0;i<12;i++) {
      const u=(t*(.28+.07*sin(i))+i*.618)%1;
      const side=i%2?1:-1;
      p.set(side*(w*.39+u*.15)+u*(.073*sin(i+t*2.1)+.05*magic.wind.value),
        min(h*.36+.27*u,(space?.ceilY ?? 1.2)-.04),.09+.39*u*u);
      light(p,coal,.042,quiet*magic.embers.value*sin(PI*u));
    }
    if (magic.sunlight.value>.01) for(let i=0;i<12;i++) {
      const u=(t*.11+i/12)%1;
      p.set(-mid-.10*cos(i*3.9)-.17*u,.33*h-.49*u+.04*sin(i+t),-.24+u*.91);
      brush(p,magic,.12);
      light(p,honey,.048,quiet*magic.sunlight.value*sin(PI*u),1,t*.71+i);
    }
    if(magic.stars.value>.01) for(const arc of sky) {
      for(let i=0;i<arc.length;i++) {
        const strength=quiet*clamp(magic.stars.value*2-i*.21);
        light(arc[i],star,.072,strength*(.83+.17*sin(i+t*3)),1,t*.38);
        if(i) for(let j=1;j<4;j++) {
          p.lerpVectors(arc[i-1],arc[i],j*.25);
          light(p,star,.021,strength*.58);
        }
      }
    }
    for(const {tip,start} of points) {
      p.copy(tip);
      sway(p,t,1,magic);
      p.y-=.045;
      p.z+=.02;
      const bloom=clamp((magic.growth.value-start-.045)*15);
      c.copy(honey).lerp(magic.enchant.value,.38);
      light(p,c,.108,bloom*(.29+.09*sin(t*3+tip.x*8)+.19*pulse),-1);
      light(p,c,.048,bloom,1,t);
    }
    for(const f of flights) {
      if(f.size<.1)continue;
      for(let j=0;j<4;j++){
        p.copy(f.position);
        p.y-=.011+j*.012;
        p.x+=.014*sin(t*3+j)*j;
        p.z-=.019*j;
        light(p,f.side<0?mist:honey,.025,f.size*(.73-j*.15));
      }
    }
    const emit=t>=nextSpark;
    if(emit) nextSpark=t+.032;
    for(const {centre,tint,size,id} of magic.berries.value) {
      if(size<.05) continue;
      const airborne=id!==undefined;
      const strength=airborne ? quiet : 1;
      light(centre,tint,.28*size,strength*(.59+.08*sin(2.8*t+centre.x*6)),-1);
      if(airborne && emit && size>.14) {
        const spark=trail[cursor];
        cursor=(cursor+1)%trail.length;
        spark.at.copy(centre);
        spark.tint.copy(tint);
        spark.born=t;
        spark.size=size;
        spark.phase=t*27+id*3;
      }
      p.copy(centre);
      p.y+=.018*size;
      p.z+=.044*size;
      p.x-=.021*size;
      light(p,white,.064*size,strength*(.58+.31*sin(t*3.2+centre.z*4)),1,t*.37);
    }
    for(const spark of trail) {
      const u=(t-spark.born)/.31;
      if(u>=1) continue;
      p.copy(spark.at);
      p.x+=u*.027*cos(spark.phase);
      p.y+=u*(.035*sin(spark.phase)-.062*u);
      const flash=sin(spark.phase)>.64;
      light(p,spark.tint,(flash?.065:.043)*spark.size,quiet*.88*(1-u),flash?1:0,spark.phase+u);
    }
    // Follow the socket, crown fork and pendant on the very same splines
    // that drive the wood. A small halo marks the advancing flow.
    for(const {side,wood,crown,shoots} of paths) {
      for(const branch of shoots) {
        if(branch.slot<0) continue;
        const packet=magic.sap.value[branch.slot];
        if(packet.w<0 || packet.w>1.2) continue;
        c.setRGB(packet.x,packet.y,packet.z);
        const fork=.32+.20*branch.fork;
        for(let j=0;j<9;j++) {
          const d=packet.w-j*.012;
          if(d<0 || d>1) continue;
          if(d<.32) wood.getPointAt(d/.32,p);
          else if(d<fork) {
            const v=(d-.32)/.20;
            crown.getPointAt(v,p);
            sway(p,t,v,magic);
          } else {
            const u=(d-fork)/(1-fork);
            branch.path.getPointAt(u,p);
            sway(p,t,branch.fork+(1-branch.fork)*u,magic);
            p.y-=.026*magic.load.value[branch.slot]*u*u;
          }
          p.z+=.012;
          light(p,c,j?.043:.115,(1-j/9)*.68,j ? 0 : -1);
        }
      }
    }
    mesh.count=count;
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=style.needsUpdate=true;
  }
  update(0,[]);
  return {
    update(dt,t,colours) {
      for(let j=draught.length-1;j>=0;j--) {
        const source=j ? draught[j-1] : magic.wind.value;
        draught[j]+=(source-draught[j])*(1-Math.exp(-dt*2.2));
      }
      update(t,colours,dt);
    },
    dispose(){dew.dispose();mesh.dispose();},
  };
}
