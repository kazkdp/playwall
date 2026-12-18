import {
  Mesh, Group, SphereGeometry, ShaderMaterial, Vector3, MeshBasicMaterial,
  TorusGeometry, InstancedMesh, Object3D, Color, CylinderGeometry,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp } from './play.js';
import { gold, vertex, finish } from './sugar.js';
import { seats, order } from './dive.js';

const palette=[[1,.22,.45],[.58,.92,.13],[.1,.67,1],[1,.56,.04],[.67,.27,1],[1,.27,.15]];
function dumpling() {
  const geo=new SphereGeometry(1,28,18), p=geo.attributes.position;
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i), width=1.02-y*.18;
    p.setXYZ(i,p.getX(i)*width,y*.91,p.getZ(i)*width*.86);
  }
  geo.computeVertexNormals();
  const bits=[geo];
  for (const sign of [-1,1]) {
    bits.push(new SphereGeometry(1,12,8).scale(.235,.17,.26).translate(sign*.43,-.735,.34));
    bits.push(new SphereGeometry(1,12,8).scale(.22,.28,.22).rotateZ(sign*-.65).translate(sign*.92,-.07,.15));
  }
  bits.push(new SphereGeometry(1,12,10).scale(.195,.225,.17).translate(-.105,.9,0));
  return mergeGeometries(bits);
}

// One draw per passenger, with the feet, little top knot and hands joined.
// Faces are projected on the front hemisphere so they turn with the baby.
function passenger(parent,geometry,tint) {
  const mat=new ShaderMaterial({
    uniforms:{fruit:{value:new Vector3(...tint)}, joy:{value:0}, blink:{value:0}},
    vertexShader:vertex,fragmentShader:`
      varying vec3 p,n,view;
      uniform vec3 fruit;
      uniform float joy,blink;
      float disc(vec2 q,vec2 r) {
        float d=length(q/r);
        return 1.-smoothstep(.94-fwidth(d)*.56,1.+fwidth(d)*.56,d);
      }
      void main(){
        vec3 N=normalize(n), V=normalize(view);
        float fres=pow(1.-abs(dot(N,V)),2.);
        vec3 c=fruit*(.72+.23*N.y+.19*N.z)+vec3(.095,.017,.05);
        c+=vec3(.42,.68,.4)*max(0.,-N.y)*.66;
        c+=fres*vec3(.74,.75,.57);
        vec3 H=normalize(V+vec3(-.55,.72,.43));
        c+=vec3(.88,.88,.94)*pow(max(0.,dot(H,N)),46.);
        if(p.z>.28) {
          vec2 q=vec2(abs(p.x),p.y);
          vec3 ink=vec3(.165,.026,.161);
          c=mix(c,vec3(1.,.19,.37),.67*disc(q-vec2(.59,-.16),vec2(.18,.1)));
          vec2 a=q-vec2(.355,.075);
          a.y-=blink*(.048-5.5*a.x*a.x);
          c=mix(c,ink,disc(a,vec2(.123,.176-.14*blink)));
          c+=vec3(1.)*(1.-blink)*disc(a-vec2(-.035,.058),vec2(.045));
          vec2 m=q-vec2(0.,-.218+q.x*q.x*1.36);
          c=mix(c,ink,disc(m,vec2(.164,.052+.134*joy)));
          c=mix(c,vec3(1.,.46,.51),joy*disc(m+vec2(0.,.095),vec2(.103,.054)));
          c+=.83*disc(p.xy-vec2(-.45,.54),vec2(.105,.052));
        }
        ${finish}
      }`,
  });
  const mesh=new Mesh(geometry,mat);
  parent.add(mesh);
  return mesh;
}

const crown=[1.132,1.365,.985];
function perch(i,giant) {return Math.min(1.412,crown[i]+(giant ? .066 : 0));}
const seatY=-.054, seatZ=.674;
function path(s,u,out) {
  const from=s.last, to=s.next, home=to<0;
  const x=home ? seats[s.seat] : to-1;
  const start=perch(from,s.giant)-.10;
  const end=home ? seatY : perch(to,s.giant);
  const apex=Math.min(s.giant ? 1.454 : 1.564,Math.max(start,end)+[.45,.30,.35][from]);
  // Select a ballistic arc from its apex and endpoints. A front row
  // landing is asymmetric, with a longer fall than climb.
  const a=Math.sqrt(apex-start), b=Math.sqrt(apex-end);
  const arc=4*u*(1-u);
  out.set(from-1+(x-from+1)*u,apex-(a-(a+b)*u)**2,
    .199+arc*(home ? .366 : .16)+(home ? (seatZ-.199)*u : 0));
  if (s.retry || from===to) out.x+=arc*(from===2 ? -.18 : .18);
  else if (from===1) out.x+=arc*Math.sign(x)*.14;
}

function gallery(root,geo) {
  const brass=gold();
  const ring=new TorusGeometry(.18,.017,8,28).rotateX(-Math.PI/2);
  const cup=new CylinderGeometry(.187,.145,.086,28);
  const base=new ShaderMaterial({vertexShader:vertex,fragmentShader:`
    varying vec3 p,n,view;
    void main(){
      vec3 c=mix(vec3(.31,.012,.13),vec3(.95,.14,.36),smoothstep(-.284,-.201,p.y));
      c+=vec3(.27,.11,.12)*pow(max(0.,dot(normalize(n),normalize(view))),5.);
      if(n.y>.75) c*=.54+.22*cos(p.x*12.66);
      ${finish}
    }`});
  // Bake the static seat locations. Use the same metal shader as the shelf.
  const strip=(geo,y)=>mergeGeometries(seats.map(x=>geo.clone().translate(x,y,seatZ)));
  const rims=new Mesh(strip(ring,-.19),brass), cushions=new Mesh(strip(cup,-.237),base);
  root.add(rims,cushions);
  const crowd=order.map((k,i)=>{
    const baby=passenger(root,geo,palette[i]);
    baby.position.set(seats[k],seatY,seatZ);
    return baby;
  });
  return (s,t)=>{
    const show=s.screen==='concert', audience=s.screen!=='menu';
    cushions.visible=rims.visible=audience;
    crowd.forEach((m,i)=>{
      m.visible=audience && i<s.filled;
      if (!m.visible) return;
      const wave=show ? Math.max(0,Math.sin(t*10+i*.95)) : 0;
      const landing=s.phase==='seat' && i===s.filled-1 ? Math.sin(s.age*21)*Math.exp(-6*s.age) : 0;
      const breath=landing*.36+.052*Math.sin(t*6+i)-.09*wave;
      m.scale.set(.146*(1+breath),.146*(1-breath),.14);
      m.position.y=seatY+.101*wave-.071*breath;
      m.rotation.set(-.23,.15*Math.sin(t*2+i),.13*Math.sin(t*(show ? 9 : 3)+i));
      m.material.uniforms.joy.value=show ? 1 : .27+wave;
      m.material.uniforms.blink.value=clamp((Math.sin(t*2+i)-.947)*19);
    });
  };
}

export function passengers(stage) {
  const root=new Group();
  stage.add(root);
  const geo=dumpling(), crowd=gallery(root,geo), baby=passenger(root,geo,palette[0]);
  const trail=new InstancedMesh(new SphereGeometry(1,8,6),new MeshBasicMaterial({toneMapped:false}),24);
  const temp=new Object3D();
  trail.frustumCulled=false;
  root.add(trail);
  for(let i=0;i<24;i++) trail.setColorAt(i,new Color([0xffef76,0xff79d2,0x80fff6,0xffffff][i%4]));
  const spot=new Mesh(new TorusGeometry(.18,.014,8,40),new MeshBasicMaterial({color:0xfff595,toneMapped:false}));
  spot.rotation.x=-Math.PI/2;
  root.add(spot);
  function animate(t,s,players) {
    root.visible=s.screen!=='free';
    if (!root.visible) return;
    crowd(s,t);
    const menu=s.screen==='menu', active=s.screen==='play';
    baby.visible=menu || (active && s.phase!=='seat');
    spot.visible=active && s.phase!=='seat';
    trail.count=0;
    if (!menu && !active) return;
    if (spot.visible) {
      spot.position.set(seats[s.seat],-.173,seatZ);
      spot.scale.setScalar(1.12+.091*Math.sin(t*8));
    }
    const u=clamp(s.age/(s.duration || 1)), arch=Math.sin(Math.PI*u);
    const scale=menu ? .161 : s.giant ? .229 : .165;
    let r=scale, squash=0, spin=0, joy=.15;
    const at=baby.position;
    const i=s.target;
    if(menu) {
      const v=(t*.72)%4, step=Math.floor(v), a=v-step;
      const from=[0,1,2,1][step], to=[1,2,1,0][step];
      const x=from+(to-from)*a-1;
      at.set(x,crown[from]*(1-a)+crown[to]*a+.332*4*a*(1-a),.167);
      spin=.28*Math.sin(v*Math.PI);
      joy=1;
    } else if(s.phase==='drop') {
      const first=!s.filled, f=first ? clamp((u-.27)/.73) : u;
      const y=perch(i,s.giant);
      const height=first ? .85+(y-.85)*f+.427*4*f*(1-f) : y+.268*(1-f*f);
      at.set(first ? -1+i*f : i-1,Math.min(1.53,height),.199);
      r*=clamp(f*4);
      joy=f;
      spin=.25*Math.sin(f*6.28);
    } else if(s.phase==='ready' || s.phase==='squash') {
      const waiting=s.phase==='ready', j=players[i];
      const h=perch(i,s.giant);
      const wobble=Math.sin(s.age*22)*Math.exp(-6*s.age);
      squash=waiting ? .24*wobble+.045*Math.sin(t*6) : .32*u;
      at.set(i-1-.03*j.glance,h-(waiting ? .055*wobble : .1*u)+.016*Math.sin(t*6),.199);
      spin=.105*Math.sin(t*4);
      const talking=s.practice && s.age<.55;
      joy=waiting ? talking ? .6+.38*Math.sin(s.age*26) : .16+.28*s.gold : .85;
    } else if(s.phase==='flight') {
      path(s,u,at);
      joy=1;
      const direction=s.last===2 ? 1 : -1;
      spin=direction*(s.perfect && !s.giant ? u*Math.PI*2 : .38*arch);
      squash=-.14*Math.sin(2*Math.PI*u);
      if (s.next<0) r+= (.146-r)*u;
      for(let k=0;k<12;k++) {
        const v=u-(k+1)*.022;
        if (v<0) break;
        path(s,v,temp.position);
        temp.position.y+=Math.sin(k*2+t*8)*.04;
        temp.scale.setScalar((.042-.0027*k)*clamp((1-u)*6));
        temp.updateMatrix();
        trail.setMatrixAt(trail.count++,temp.matrix);
      }
    } else if(s.phase==='seat') {
      for(let k=0;k<24;k++) {
        const a=k*2.4;
        temp.position.set(seats[s.seat]+Math.cos(a)*.42*u,seatY+(.46+.176*Math.sin(a))*arch,
          seatZ+.1*Math.sin(a));
        temp.scale.set(.015*arch,.042*arch,.014*arch);
        temp.rotation.z=a+u*5;
        temp.updateMatrix();
        trail.setMatrixAt(trail.count++,temp.matrix);
      }
    }
    trail.instanceMatrix.needsUpdate=trail.count>0;
    baby.rotation.set(-.1,-.21*at.x,spin);
    baby.scale.set(r*(1+squash),r*(1-squash),r*.96);
    baby.material.uniforms.fruit.value.fromArray(palette[menu ? 0 : s.filled%6]);
    baby.material.uniforms.joy.value=joy;
    baby.material.uniforms.blink.value=clamp((Math.sin(t*2.6)-.96)*25);
  }
  animate.dispose=()=>trail.dispose();
  return animate;
}
