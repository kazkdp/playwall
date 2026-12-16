import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, DynamicDrawUsage,
  Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Object3D,
  ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { canvasTex } from '../kit.js';
import { trunkRadius } from './tree-shape.js';
import { brush } from './proximity.js';
import { clearView, sway } from './vines.js';

const { sin, cos, min, max, PI } = Math;
const clamp = t => min(1,max(0,t));
const ease = t => t*t*(3-2*t);

// A pale pattern over a dark rim. The shader colours the cells on each insect.
function wingPattern() {
  return canvasTex(256,256,g=>{
    g.fillStyle='#15162b';
    g.beginPath();
    g.moveTo(0,132);
    g.bezierCurveTo(59,51,200,3,240,12);
    g.bezierCurveTo(262,50,205,119,135,139);
    g.bezierCurveTo(209,166,121,251,97,221);
    g.lineTo(74,247); g.lineTo(66,213);
    g.quadraticCurveTo(17,196,0,132);
    g.fill();
    const wash = g.createLinearGradient(0,136,172,77);
    wash.addColorStop(0,'#fff'); wash.addColorStop(.32,'#aaa');
    wash.addColorStop(.7,'#eee'); wash.addColorStop(1,'#999');
    g.fillStyle=wash;
    for (const [x,y,u,v] of [[204,28,194,48],[204,49,174,72],[176,76,150,98],
      [151,101,129,117],[126,120,96,132],[110,140,145,162],[144,169,118,194],
      [112,197,83,202],[78,201,48,184],[42,180,26,158]]) {
      g.beginPath(); g.moveTo(6,133);
      g.quadraticCurveTo(x,y,u,v);
      g.quadraticCurveTo(u*.83,v+(v<133?8:3),6,133);
      g.fill();
    }
    // A dark ocellus with two concentric bands and a pinprick of pearl.
    for(const [r,ink] of [[21,'#29223f'],[17,'#f4e1c5'],[13,'#805bb9'],[8,'#161637']]) {
      g.fillStyle=ink;
      g.beginPath(); g.arc(97,175,r,0,2*PI); g.fill();
    }
    g.fillStyle='#fffdf2';
    for (const [x,y,r] of [[93,172,3],[219,32,6],[210,54,5],[193,76,4],[170,98,5],[148,116,3],
      [150,150,3],[158,163,4],[147,187,5],[129,202,5],[108,211,4],[65,195,3]]) {
      g.beginPath(); g.arc(x,y,r,0,PI*2); g.fill();
    }
  });
}

export function butterflyMesh(count,magic) {
  const geo=new BufferGeometry();
  const xyz=[], uv=[], idx=[];
  function strip(cols, rows, fn, wing=false) {
    const start=xyz.length/3;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const u=i/cols, v=j/rows;
      xyz.push(...fn(u,v));
      uv.push(wing ? u : -1,v);
      const p=start+j*(cols+1)+i;
      if(i && j) idx.push(p-cols-2,p-1,p, p-cols-2,p,p-cols-1);
    }
  }
  for(const side of [-1,1]) {
    strip(8,6,(u,v)=>[side*.053*u,.052*(v-.49),.003*u*sin(v*PI)],true);
    strip(1,5,(u,v)=>[side*(.001+.009*v*v)+u*.00055,.014+.016*v,.003*v]);
  }
  strip(8,10,(u,v)=>{
    const r=.0031*sin(PI*v)**.47*(.91+.22*sin(v*PI*3));
    return [r*cos(u*PI*2),v*.039-.021,r*sin(u*PI*2)];
  });
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  const flap=new InstancedBufferAttribute(new Float32Array(count),1).setUsage(DynamicDrawUsage);
  geo.setAttribute('flap',flap);
  const paint=wingPattern();
  const mat=new ShaderMaterial({
    uniforms:{...magic, pattern:{value:paint}}, side:DoubleSide,
    vertexShader:`
      ${HOME_VERTEX}
      attribute float flap;
      varying vec2 st;
      varying vec3 pigment;
      void main() {
        st=uv;
        vec3 p=position;
        if(uv.x>=0.) {
          // Rounded blues, long-tailed swallowtails and narrow skippers.
          int species=gl_InstanceID%3;
          if(species==1) p.x*=.87+.17*(1.-uv.y);
          if(species==2) p.y*=.79+.25*uv.x;
          if(species==0) p.y-=.010*smoothstep(.69,.91,1.-uv.y);
          float a=flap*(1.08-.19*uv.x)+.18*uv.x*uv.x;
          p.z+=abs(p.x)*sin(a);
          p.x*=cos(a);
        }
        pigment=instanceColor*(1.18+.36*cos(5.*uv.x+flap));
        pigment=mix(pigment,pigment.gbr,.32*smoothstep(.42,.99,uv.x));
        gl_Position=gardenProjection(modelViewMatrix*instanceMatrix*vec4(p,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform sampler2D pattern;
      varying vec2 st;
      varying vec3 pigment;
      void main() {
        if(inHomeView()) discard;
        vec3 c=vec3(.052,.036,.024);
        if(st.x>=0.) {
          vec4 tex=texture2D(pattern,st);
          if(tex.a<.4)discard;
          c=tex.rgb*mix(pigment,vec3(1.,.93,.68),smoothstep(.89,.99,tex.r))+.009;
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new InstancedMesh(geo,mat,count);
  mesh.name='Garden butterflies';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled=false;
  return {mesh,flap,dispose(){mesh.dispose(); paint.dispose();}};
}

export function createButterflies(room, paths, w,h, magic, anchors) {
  const flights=[];
  const mid=(w*.5+trunkRadius(w))*.5;
  for(const {side,tassel,drape} of paths) {
    for (const lower of [false,true]) {
      const perch=(lower?drape:tassel).getPointAt(1);
      const x=max(.42,w*.43), z=perch.z;
      const y=lower ? -1 : 1;
      const at=(a,b,c)=>new Vector3(side*a,y*b,c);
      // Fly down the stone walk or skim the spring before crossing the
      // opening. All waypoints remain stationary as the player leans.
      const origin=new Vector3(...(side<0 ? anchors.WalkFlight : anchors.PondFlight));
      origin.y+=y*.073*h;
      const portal=at(mid,.086*h,-.14);
      const turn=origin.clone().lerp(portal,.52);
      turn.y+=.11*h;
      turn.x+=.057*y;
      const edge=at(max(mid,w*.405),.105*h,.043);
      const far=at(x+.13,.10*h+.04,z+.23);
      const over=perch.clone().add(at(.035,.075,.04));
      const start=perch.clone().add(at(-.074,.126,.092));
      const inbound=new CatmullRomCurve3([origin,turn,portal,edge,at(x,.12*h,.22),far,over,perch]);
      const outbound=new CatmullRomCurve3([perch,start,at(x+.25,.19*h,z+.14),
        at(x+.085,.06*h,.32),edge,portal,turn,origin]);
      flights.push({side,lower,inbound,outbound,position:new Vector3(),goal:new Vector3(),size:0,alarm:0,curious:0});
    }
  }
  // A second population lives entirely on the room side of the wall.
  // Each arc returns to a particular blossom as that vine opens.
  for(const {shoots,side} of paths) for(const [i,shoot] of shoots.entries()) {
    if(shoot.compact || i===2 || i===5) continue;
    const tip=shoot.path.getPointAt(1);
    const mid=shoot.path.getPointAt(.44);
    const up=shoot.upper ? -.12 : .17;
    const point=(p,x,y,z)=>new Vector3(side*max(.43,Math.abs(p.x)+x),p.y+y,p.z+z);
    const far=point(tip,-.09,up,.085);
    const over=point(tip,-.018,.062,.034);
    const turn=point(mid,.033,up,.08);
    const inbound=new CatmullRomCurve3([turn,far,over,tip]);
    const outbound=new CatmullRomCurve3([tip,over,point(tip,-.13,.021,-.16),turn]);
    flights.push({side,lower:!shoot.upper,inbound,outbound,position:new Vector3(),goal:new Vector3(),
      size:0,alarm:0,curious:0,open:shoot.end,host:shoot.slot});
  }
  const batch=butterflyMesh(flights.length,magic);
  const {mesh,flap}=batch;
  room.add(mesh);
  const pose=new Object3D(), next=new Vector3(), tint=new Color(), dye=new Color();
  const palette=[0x49edff,0xff85ca,0xffb031,0xad88ff].map(c=>new Color(c));
  function update(t, colours, dt=0) {
    const quiet=magic.grotto.value
      ? (1-.68*magic.focus.value)*(1-.79*magic.harvestFocus.value)
      : (1-.51*magic.focus.value)*(1-.67*magic.harvestFocus.value);
    flights.forEach((f,i)=>{
      const {side,lower,position:p}=f;
      const period=f.open ? 7.7+(i%5)*1.23 : 16.7+i*1.37;
      const phase=(t/period+(f.open ? i*.618034 : [.035,.72,.46,.92][i]))%1;
      const arrival=phase<.38;
      const u=arrival ? phase/.38 : clamp((phase-.50)/.36);
      const path=arrival ? f.inbound : f.outbound;
      path.getPointAt(u,p);
      // A slow bottle can draw a visitor alongside its shoulder. A moving
      // hand startles the visitor back onto its route, away from the neck.
      const slot = magic.still.value.y>magic.still.value.x ? 1 : 0;
      const target = slot ? magic.right.value : magic.left.value;
      const interest = !f.open && !lower && side*target.x>0 && p.z>.16 && target.z>.08 && target.z<1.1 ?
        magic.still.value.getComponent(slot)*(1-f.alarm) : 0;
      f.curious+=(interest-f.curious)*(1-Math.exp(-dt*2.7));
      f.alarm*=Math.exp(-dt*2.4);
      if (interest>.01) {
        next.set(target.x+side*.20,target.y+.09,target.z);
        f.goal.lerp(next,f.curious<.02 ? 1 : 1-Math.exp(-dt*5));
      }
      path.getPointAt(min(1,u+.012),next).sub(p);
      p.lerp(f.goal,f.curious);
      const approach=brush(p,magic,.10);
      f.alarm=max(f.alarm,clamp(approach*5));
      p.y+=.145*f.alarm;
      p.x+=side*.064*f.alarm;
      const grown=f.host>=0 ? magic.unfurled.value[f.host] : magic.season.value;
      const settle=(1-f.alarm)*(1-f.curious)*ease(clamp(min((phase-.31)/.07,(.57-phase)/.07))) *
        ease(clamp(f.open ? (grown-f.open-.025)/.088 :
          (magic.growth.value-(lower ? .79 : .89))/.09));
      const moving=1-settle;
      const bob=sin(3.2*t+i*2)*.031+sin(5.1*t+i)*.011;
      p.y+=bob*moving;
      p.x+=(.027*sin(2.4*t+i)+magic.wind.value*.046)*moving;
      if(settle>0) {
        sway(p,t,settle,magic);
        p.y+=(.013-.026*(magic.load.value[f.host]??0))*settle;
      }
      // Guard the rack even on narrow walls. The portal stays inside the
      // opening, then the butterfly turns outwards before it reaches the glass.
      const turn=ease(clamp((p.z+.060)/.133));
      p.x=side*max(Math.abs(p.x),.419*turn);
      let k=ease(clamp(min(phase,.86-phase)*20));
      if(lower) k*=ease(clamp((magic.growth.value-.6)*3));
      if(f.open) k*=ease(clamp((grown-f.open)/.095));
      k*=ease(clearView(p,magic));
      f.size=k*quiet*(f.open ? .39+.053*(i%4) : lower ? .46 : .61);
      pose.position.copy(p);
      pose.rotation.set(-.48+moving*.27*sin(4*t+i),.57*sin(2*t+i)*moving,
        -.34*side-.68*moving*Math.tanh(next.x*65));
      pose.scale.setScalar(max(.0001,f.size));
      pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);
      const beat=sin(t*(31+i*1.8)+2*sin(t*4.2+i));
      const glide=.65+.35*cos(t*3+i);
      flap.setX(i,moving*(.28+.98*beat*glide)+settle*(1.06+.23*sin(t*3)));
      tint.copy(palette[i%palette.length]);
      if(colours.length) tint.lerp(dye.setHex(colours[i%colours.length]),.48);
      mesh.setColorAt(i,tint);
    });
    mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=flap.needsUpdate=true;
  }
  update(0,[]);
  return {update,flights,dispose:batch.dispose};
}
