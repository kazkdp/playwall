import { InstancedMesh, Object3D, ShaderMaterial, Color, SphereGeometry,
  IcosahedronGeometry, Vector3 } from '@iwsdk/core';
import {disposeGame} from '../kit.js';
import {group,stencil,finish} from './toys.js';
import {swimmer} from './swimmers.js';
import {crossingVertex,crossingFragment} from './bay.js';
import {ramp,hold} from './chart.js';
import {direction,sharkPath,whalePath,stageAt,stillness} from './scenes.js';
import {surface} from './wake.js';

function pearls(parent,pane){
  // One draw, including the few bubbles that cross the aperture at the sneeze.
  const pool=new InstancedMesh(new SphereGeometry(1,12,8),new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...pane},
    vertexShader:`
      ${crossingVertex}
      varying vec3 n,v;
      void main(){
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        windowPosition(p);n=normalMatrix*normal;
        v=-(modelViewMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*vec4(-v,1.);
      }`,
    fragmentShader:`
      ${crossingFragment}
      varying vec3 n,v;
      void main(){
        windowClip();
        vec3 a=normalize(n),r=reflect(-normalize(v),a);
        float rim=pow(1.-max(0.,dot(a,normalize(v))),1.5);
        float sun=pow(max(0.,dot(r,normalize(vec3(-.37,.72,.51)))),18.);
        vec3 c=.63+.37*cos(rim*8.+a.y*4.+vec3(1.,3.,4.));
        gl_FragColor=vec4(c+sun,.084+.87*rim+.78*sun);
        ${finish}
      }`,
  }),80);
  pool.frustumCulled=false;parent.add(pool);
  const m=new Object3D();
  return (b,eye,nose,whale)=>{
    let count=0;
    const spray=whale?32:29;
    for(let i=0;i<80;i++){
      const a=i*2.4;
      const sleepy=i<10&&whale&&b>9&&b<17;
      const t=sleepy?((b-9)*.28+.19*i)%1:(b-spray-(i%8)*.113)/4.32;
      if(t<=0||t>=1)continue;
      if(sleepy){
        m.position.set(nose.x-.89+.14*Math.sin(a+7*t),nose.y+.32+1.31*t,nose.z-.14);
      }else{
        const r=(.19+.83*(i%13)/12)*Math.sqrt(t);
        m.position.set(.023+Math.cos(a)*r,.029+Math.sin(a)*r+.68*t*t,
          Math.min(eye.z-.46,(whale?.02:-.77)+t*(.82+.48*Math.sin(3*a))));
      }
      const k=(.025+.046*(i%5)/4)*Math.sin(Math.PI*t);
      m.scale.setScalar(k);m.updateMatrix();pool.setMatrixAt(count++,m.matrix);
    }
    pool.count=count;pool.instanceMatrix.needsUpdate=true;
  };
}

// The gorge and narrowing arch stay strictly on the recessed side.
// Rock rows advance in depth, never the room, glass or tracked camera.
function channel(parent){
  const rock=new IcosahedronGeometry(1,1);
  const pos=rock.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const r=1+.09*Math.sin(8*x+5*y)*Math.cos(5*z);
    pos.setXYZ(i,r*x,r*y,r*z);
  }
  rock.computeVertexNormals();
  const tint=new Color(),palette=[0x174261,0x155571,0x11768a,0x256e85,0x2eb4aa];
  const walls=new InstancedMesh(rock,new ShaderMaterial({
    ...stencil,
    vertexShader:`
      varying vec3 col;
      void main(){
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float up=smoothstep(-.48,.93,dot(n,normalize(vec3(.31,.85,.4))));
        float k=sin(19.*p.x+8.*p.y)+cos(13.*p.z+11.*p.x)+.6*sin(21.*p.y);
        col=instanceColor*mix(vec3(.21,.28,.46),vec3(1.45,1.33,1.19),up);
        col+=up*vec3(.14,.34,.32)*.052/(.066+k*k);
        col=mix(col,vec3(.014,.19,.37),smoothstep(1.,6.,-p.z)*.94);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 col;
      void main(){gl_FragColor=vec4(col,1.);
        ${finish}
      }`,
  }),64);
  walls.frustumCulled=false;parent.add(walls);
  for(let i=0;i<64;i++)walls.setColorAt(i,tint.setHex(palette[(i*7)%5]));
  const m=new Object3D();
  return (b,current)=>{
    const close=ramp(b,19,28.9)*(1-ramp(b,32,36));
    const drive=.76*(b-6)+current.travel;
    const join=hold(b,18,20,34.8,36);
    const progress=hold(b,5,8,24,29);
    let count=0;
    for(let i=0;i<48;i++){
      const k=((Math.floor(i/6)+drive)%8+8)%8;
      const z=-8.34+k;
      const side=i%2?1:-1,h=Math.floor((i%6)/2)-1;
      m.position.set(side*(1.45+.24*Math.sin(i*3.6)-.28*z),h*1.13+.19*Math.sin(i*6),z);
      m.rotation.set(i*3,i*7,.43*Math.sin(i*6));
      m.scale.set(.71,1.05,.86).multiplyScalar(progress*hold(k,0,.7,6.7,7.99));
      m.updateMatrix();walls.setMatrixAt(count++,m.matrix);
    }
    for(let i=0;i<16;i++){
      const a=(i/15)*Math.PI,lower=i<2||i>13;
      m.position.set(.83*Math.cos(a),-.47+1.39*Math.sin(a),-.52-7.35*(1-close));
      m.rotation.set(i*.29,i*.16,a);
      m.scale.set(lower?.53:.47,.395,.31).multiplyScalar(join);
      m.updateMatrix();walls.setMatrixAt(count++,m.matrix);
    }
    walls.visible=close+progress>0;
    walls.instanceMatrix.needsUpdate=true;
  };
}

export function deepWater(level,pane,w,h,sound){
  let active=null,animal,bubbles,rocks,ring;
  const freeze=stillness(),position=new Vector3();
  function exit(){
    if(!active)return;
    active.removeFromParent();disposeGame(active);
    active=animal=bubbles=rocks=ring=null;
    freeze.reset();
  }
  function update(scene,b,eye,input,state,dt){
    const whale=scene.name==='whale';
    if(!active||active.name!==scene.name){
      exit();active=group(level);active.name=scene.name;
      animal=swimmer(active,pane,!whale);
      bubbles=pearls(active,pane);
      if(whale)ring=surface(active,w,h);
      else rocks=channel(active);
    }
    const {root,gaze,grin,breath,openEye,phase,shadow}=animal;
    const moved=whale&&freeze.tick(b,eye,input.hands,dt);
    state.moved=moved;
    state.pose=stageAt(scene,b);
    const act=direction(scene.name,b,moved);
    if(whale){
      whalePath(position,b,eye,w,h);
      const out=ramp(b,34,39);
      const wake=ramp(b,14.65,15.57);
      const blink=hold(b,30.15,30.41,30.52,30.81);
      phase.value=.92*b+.66*Math.sin(.47*b);
      breath.value=Math.sin(1.66*b);
      shadow.value=Number(position.shadow);
      openEye.value=wake*(1-blink)*(1-.75*hold(b,32,32.43,33.17,33.65));
      grin.value=hold(b,31.03,31.84,34,36);
      const check=hold(b,22,24.36,28.79,29.56);
      gaze.value.set(.15*Math.sin(b*.73)+.14*act.peek,
        -.32+.46*check+.21*out+.095*act.jolt);
      root.rotation.z=.05*Math.sin(b*.8)+.11*act.jolt;
      ring(position,.74);
    }else{
      sharkPath(position,b,input.current.energy);
      rocks(b,input.current);
      phase.value=2.26*b;
      grin.value=.5+.44*act.stop;
      gaze.value.set(.22*Math.sin(.64*b),-.14+.46*act.stop);
      openEye.value=1-.89*hold(b,29,29.35,29.57,30);
      root.rotation.z=.13*Math.sin(b*1.23)+act.stop*.56*Math.sin(b*4.37);
    }
    root.position.copy(position);root.rotation.y=position.yaw;
    state.nose=position;
    bubbles(b,eye,position,whale);sound.wash(position);
    return act;
  }
  return {update,exit,interrupt:freeze.reset};
}
