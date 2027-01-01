import {
  InstancedMesh, Object3D, MeshBasicMaterial, ShaderMaterial, DoubleSide,
  ConeGeometry, TubeGeometry, CatmullRomCurve3, Vector3, Color,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh, painted, oval, lathe, stencil, finish, tau } from './toys.js';
import { hold,fish as passes } from './chart.js';

// Little striped reef fish in two schools. All markings and fins share one draw.
function pennants(root){
  const parts=[];
  const add=(g,c,x=0,y=0,z=0,r=0)=>parts.push(painted(g,c,x,y,z,r));
  add(oval(.097,.059,.024,8),0xffb623);
  add(oval(.057,.061,.026,8),0xfff6bd,-.002,.002);
  add(oval(.022,.063,.027,8),0x12305c,.007,.002,0,.21);
  add(new ConeGeometry(.045,.07,4),0xffc228,-.108,0,0,-Math.PI/2);
  add(new ConeGeometry(.026,.054,4),0xffd647,-.023,.057,0,.63);
  for(const s of [-1,1]){
    add(oval(.012,.012,.005,6),0x0d2241,.061,.012,s*.018);
    add(oval(.004,.004,.003,6),0xffffff,.064,.015,s*.022);
  }
  const fish=new InstancedMesh(mergeGeometries(parts),new MeshBasicMaterial({
    vertexColors:true,...stencil,
  }),34);
  const tint=new Color();
  for(let i=0;i<fish.count;i++)fish.setColorAt(i,tint.setHex(i<14||i>=24?0xfff7ec:0x368ba3));
  fish.frustumCulled=false;root.add(fish);
  return fish;
}

function driftingBells(root,time){
  const parts=[];
  const bell=lathe([[0,.13],[.069,.12],[.134,.085],[.166,.031],[.176,-.026],[.155,-.052],[.136,-.036],[.101,.01],[0,.032]],24);
  const p=bell.attributes.position;
  for(let i=0;i<p.count;i++){
    const a=Math.atan2(p.getZ(i),p.getX(i));
    if(i%9>=4)p.setY(i,p.getY(i)+.018*Math.cos(8*a));
  }
  parts.push(painted(bell,0xbb79ff,0,0,0));
  const c=bell.attributes.color;
  for(let i=0;i<c.count;i++){
    if(i%9===5||i%9<2)c.setXYZ(i,.42,.98,1);
  }
  for(let i=0;i<9;i++){
    const a=i*tau/9,x=.112*Math.cos(a),z=.112*Math.sin(a);
    const k=.16+.115*(1+Math.sin(a*3));
    const line=new CatmullRomCurve3([new Vector3(x,-.025,z),new Vector3(.8*x,-.1,z),
      new Vector3(.81*x+.037,-k*.72,z),new Vector3(.72*x,-k,z)]);
    parts.push(painted(new TubeGeometry(line,8,.0065,5),i%2?0xff94ce:0x6ee4ff,0,0,0));
  }
  const geo=mergeGeometries(parts);
  const jelly=[];
  for(let i=0;i<3;i++){
    const m=mesh(root,geo,new ShaderMaterial({
      ...stencil,vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
      uniforms:{time,offset:{value:i*2.1}},
      vertexShader:`
        uniform float time,offset;
        varying vec4 tint;
        void main(){
          float a=time*2.8+offset;
          vec3 q=position;
          float tendril=smoothstep(.03,.32,-q.y);
          q.xz*=1.+.126*sin(a+q.y*8.);
          q.x+=tendril*.071*sin(a+11.*q.y);
          q.y*=1.-.128*sin(a);
          float edge=pow(1.-abs(normal.z),2.);
          tint=vec4(color+edge*vec3(.21,.55,.44),.44+.38*edge+.16*tendril);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
        }`,
      fragmentShader:`varying vec4 tint; void main(){gl_FragColor=tint;
        ${finish}
      }`,
    }));
    m.scale.setScalar([.98,.64,.43][i]);jelly.push(m);
  }
  return jelly;
}

export function lagoon(root,time,w,h){
  const fish=pennants(root),bells=driftingBells(root,time);
  const motes=new InstancedMesh(oval(1,1,1,5),new MeshBasicMaterial({
    ...stencil,color:0xc5fff9,transparent:true,opacity:.54,depthWrite:false,
  }),152);
  motes.frustumCulled=false;root.add(motes);
  const m=new Object3D();
  return (t,b,run,current,scene)=>{
    // A little bow wave rolls through the near shoals after the palm splash.
    // Only the scenery responds. The big fish keep their committed lanes.
    const swim=scene?Number(scene==='shark')*hold(b,8,10,27,29):hold(b,31,33,62,65),energy=current.energy*swim;
    const bloom=hold(b-current.butterfly,0,.43,1.08,2.98);
    const ribbon=b-current.ribbon;
    const first=passes[0],second=passes[1];
    const dash=hold(b,first.start-.8,first.start+1,first.arrival-2,first.arrival+2);
    const scatter=hold(b,second.start-.8,second.start+1,second.arrival,second.end);
    for(let i=0;i<fish.count;i++){
      const far=i>=14;
      const s=i<8?1:-1,a=i*2.41,j=i%8;
      const flee=scene?hold(b,.42,3,32,36):i<8?dash:scatter;
      const phase=(far?.165:.31)*t+.084*j+(s>0?0:1.9)+.32*(run%3);
      const heading=Math.cos(phase);
      const lag=j*.046;

      m.position.set(s*(Math.sin(phase)*(far?4.3:2.22)+.25*Math.cos(a)+flee*5.6),
        (far?1.22:s>0?.42:-.10)+.23*Math.sin(a)+.10*Math.sin(1.22*t+a)+flee*.88,
        (far?-5.52:s>0?-3.05:-2.23)+.49*Math.cos(phase)+.19*Math.sin(a));
      m.rotation.set(0,Math.atan2(.22*Math.sin(phase),s*heading)+.19*Math.sin(t*6+a),
        .09*Math.sin(t*2+a)+s*.42*flee);
      const side=m.position.x<0?-1:1;
      const age=b-(side<0?current.left:current.right);
      const lift=far?0:hold(age-lag,0,.37,.48,1.16);
      if(lift){
        m.position.x+=side*.48*lift;
        m.position.y+=.30*lift;
        m.rotation.z+=s*.34*lift*Math.cos((age-lag)*3.6);
      }
      m.scale.setScalar(.69+.24*Math.cos(a));
      if(i>=24){
        const wing=i%2?1:-1,k=(i-24)>>1;
        m.position.set(wing*(.28+.096*k+.08*Math.sin(t*3+k)+.4*bloom),
          -.09+.083*k+.07*Math.sin(4*t+k)+.12*bloom,-.49-.21*k-.25*Math.sin(t*2+k));
        m.rotation.set(0,wing*(1.24+.33*Math.sin(t*9+k)),.25*Math.sin(t*3+k));
        m.scale.multiplyScalar(Math.max(energy,bloom));
      }
      m.updateMatrix();fish.setMatrixAt(i,m.matrix);
    }
    fish.instanceMatrix.needsUpdate=true;
    for(let i=0;i<bells.length;i++){
      const a=t*.31+i*.87+.67*(run%3);
      bells[i].visible=!scene||b<2||b>35;
      bells[i].position.set((.41+.19*i)*w+.24*Math.sin(a)+dash*.92,
        h*.38+.23*Math.sin(a*.88)+.038*Math.cos(t*2.8+i*2.1),-1.83-i*.27);
      bells[i].rotation.z=-.14*Math.sin(a);
    }
    m.rotation.set(0,0,0);
    for(let i=0;i<motes.count;i++){
      const a=i*2.4,u=(i*.618+t*(.061+.035*Math.sin(a)))%1;
      m.position.set((i%2?1:-1)*w*(.28+.12*Math.sin(7*a))+.055*Math.sin(8*u+a),
        (u-.37)*h*2.25,-.36-2.1*(i%11)/11);
      const side=i%2?1:-1;
      const lag=(i%11)*.062;
      const wake=hold(b-(side<0?current.left:current.right)-lag,0,.36,.48,1.22);
      m.position.x+=side*.11*wake*Math.sin(8*u+a);
      m.position.y+=.18*wake;
      m.position.z-=.31*wake;
      m.scale.setScalar((.007+.004*Math.sin(a))*Math.sin(u*Math.PI)*(1+.56*wake));
      if(i>=104){
        const j=i-104,k=j/47,pulse=hold(ribbon-k*.95,0,.16,.56,1.3);
        if(pulse){
          m.position.set((k-.5)*1.38,.04+.33*Math.sin(Math.PI*k),-.59-.68*k);
          m.scale.setScalar(.016*pulse);
        }else{
          const a=(k*7.17+current.travel*.95+t*.42)%1;
          m.position.set(side*(.16+.32*a+.053*Math.sin(j*2)),.14*Math.sin(j*3.2)+.24*a-.17,-.16-a*2.9);
          m.scale.set(.012,.012,.062).multiplyScalar(energy*Math.sin(Math.PI*a));
        }
      }
      m.updateMatrix();motes.setMatrixAt(i,m.matrix);
    }
    motes.instanceMatrix.needsUpdate=true;
  };
}
