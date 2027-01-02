import {
  InstancedMesh, Object3D, MeshBasicMaterial, ShaderMaterial, DoubleSide,
  ConeGeometry, TubeGeometry, CatmullRomCurve3, Vector3, Color,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh, painted, oval, lathe, stencil, finish, tau } from './toys.js';
import { hold,chorusBeat } from './chart.js';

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
  }),6);
  const tint=new Color();
  for(let i=0;i<fish.count;i++)fish.setColorAt(i,tint.setHex(i%2?0xc9e5de:0x83d0d9));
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
  for(let i=0;i<2;i++){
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
    ...stencil,color:0xbdfbff,transparent:true,opacity:.46,depthWrite:false,
  }),28);
  motes.frustumCulled=false;root.add(motes);
  const m=new Object3D();
  return (t,b,run,current)=>{
    const phrase=chorusBeat(b);
    // One small, distant school. It leaves before the playable fish,
    // bubbles or chase arrive. Jellyfish only join their sung refrain.
    const shoal=1-Math.max(hold(b,51,55,222,226),hold(b,252,256,519,524));
    fish.visible=shoal>0;
    if(fish.visible){
      for(let i=0;i<fish.count;i++){
        const a=t*.24+i*.061+run*.53;
        m.position.set(2.68*Math.sin(a),.42+.11*Math.sin(a*4+i*2.3),-3.62-.23*(i%3));
        m.rotation.set(0,Math.atan2(.19*Math.sin(5*t+i),Math.cos(a)),.09*Math.sin(t+i));
        m.scale.setScalar(shoal*(.76+.1*Math.sin(i)));m.updateMatrix();
        fish.setMatrixAt(i,m.matrix);
      }
      fish.instanceMatrix.needsUpdate=true;
    }
    for(let i=0;i<bells.length;i++){
      const bell=bells[i],s=i?1:-1;
      const reveal=b<504?hold(phrase,3,6,11,14):0;
      bell.visible=reveal>0;
      if(!bell.visible)continue;
      const pass=hold(phrase,6,11,14,16);
      bell.position.set(s*(.39+pass*1.26),.16+.09*Math.sin(t*2+i),-1.56+.83*pass);
      bell.rotation.z=-.16*Math.sin(t+i);
      bell.scale.setScalar(reveal*(.9-.19*i));
    }
    // These short trails move past the sides towards +Z at the same
    // speed as the coral and the gorge, leaving the sight line clear.
    const drive=Math.min(1,current.speed*.76);
    motes.visible=drive>.02;
    if(!motes.visible)return;
    m.rotation.set(0,0,0);
    for(let i=0;i<motes.count;i++){
      const s=i%2?1:-1,u=(current.travel/3.4+i*.618)%1;
      m.position.set(s*w*(.33+.19*Math.sin(27*i)**2),h*.47*Math.sin(i*4.93),-.14-3.4*(1-u));
      m.scale.set(.006,.006,.022+drive*.079).multiplyScalar(Math.sin(Math.PI*u)*drive);
      m.updateMatrix();motes.setMatrixAt(i,m.matrix);
    }
    motes.instanceMatrix.needsUpdate=true;
  };
}
