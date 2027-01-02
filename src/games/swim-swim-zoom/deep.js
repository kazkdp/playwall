import { InstancedMesh, Object3D, ShaderMaterial, Color, SphereGeometry,
  IcosahedronGeometry, Vector3 } from '@iwsdk/core';
import {stencil,finish} from './toys.js';
import {swimmer} from './swimmers.js';
import {crossingVertex,crossingFragment} from './bay.js';
import {ramp,hold} from './chart.js';
import {direction,sharkPath,whalePath,stillness,pursuit} from './scenes.js';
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
  return (b,eye,nose,whale,tunnel=false)=>{
    if(tunnel){
      for(let i=0;i<32;i++){
        const u=(b*.29+(i%8)*.125)%1,a=i*2.4+.19*b;
        const radius=.47+.33*u;
        m.position.set(Math.cos(a)*radius+eye.x*u,Math.sin(a)*radius+(eye.y-.15)*u,
          -2.45+(eye.z+2.02)*u);
        m.scale.setScalar((.035+.038*(i%3))*Math.sin(u*Math.PI)*hold(b,0,1,6,8));
        m.updateMatrix();pool.setMatrixAt(i,m.matrix);
      }
      pool.visible=true;pool.count=32;pool.instanceMatrix.needsUpdate=true;
      return;
    }
    if(b<0){pool.visible=false;return;}
    let count=0;
    const spray=whale?28:36;
    const wake=whale?0:hold(b,7,10,30,33);
    if(wake){
      for(let i=0;i<38;i++){
        const u=(b*.62+i*.618)%1,side=i%2?1:-1;
        const trail=1.45+u*1.75;
        m.position.set(nose.x-trail*Math.sin(nose.yaw)+side*(.18+.43*u)+.084*Math.sin(i*3+b),
          nose.y+.22*Math.sin(i*5+b*2)+.29*u*u,Math.min(-.19,nose.z-trail*Math.cos(nose.yaw)));
        m.scale.set(.033,.033,.104).multiplyScalar(wake*Math.sin(Math.PI*u));
        m.updateMatrix();pool.setMatrixAt(count++,m.matrix);
      }
    }
    for(let i=0;i<(whale?24:16);i++){
      const a=i*2.4;
      const sleepy=i<10&&whale&&b>6&&b<13;
      const t=sleepy?((b-6)*.28+.19*i)%1:(b-spray-(i%8)*.113)/4.32;
      if(t<=0||t>=1)continue;
      if(sleepy){
        m.position.set(nose.x-.89+.14*Math.sin(a+7*t),nose.y+.32+1.31*t,nose.z-.14);
      }else{
        const r=(.19+.83*(i%13)/12)*Math.sqrt(t);
        m.position.set(.023+Math.cos(a)*r,.029+Math.sin(a)*r+.68*t*t,
          Math.min(eye.z-.46,(whale?.02:-.77)+t*(.82+.48*Math.sin(3*a))));
      }
      const k=(.025+.046*(i%5)/4)*Math.sin(Math.PI*t)*(whale?1:.7);
      m.scale.setScalar(k);m.updateMatrix();pool.setMatrixAt(count++,m.matrix);
    }
    pool.visible=count>0;pool.count=count;pool.instanceMatrix.needsUpdate=true;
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
    if(b<0){walls.visible=false;return;}
    const close=ramp(b,26,32)*(1-ramp(b,36,40));
    const drive=current.travel;
    const join=hold(b,26,29,36,40);
    const progress=hold(b,3,8,32,36);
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
      m.position.set(.76*Math.cos(a),-.54+1.32*Math.sin(a),-2.78-6.82*(1-close));
      m.rotation.set(i*.29,i*.16,a);
      m.scale.set(lower?.53:.47,.395,.31).multiplyScalar(join);
      m.updateMatrix();walls.setMatrixAt(count++,m.matrix);
    }
    walls.visible=close+progress>0;
    walls.instanceMatrix.needsUpdate=true;
  };
}

export function deepWater(level,pane,w,h,sound){
  // Prepare both skins and the shared effects during pod creation, before
  // the invitation. They stay attached for PlaySystem's one disposal pass.
  const shark=swimmer(level,pane,true),whale=swimmer(level,pane);
  const bubbles=pearls(level,pane),rocks=channel(level),ring=surface(level,w,h);
  const freeze=stillness(),position=new Vector3(),weights={};
  let progress=0;
  function exit(){
    progress=0;
    shark.root.visible=whale.root.visible=false;
    ring(null);rocks(-10);bubbles(-10);
    freeze.reset();
  }
  exit();
  function update(scene,local,eye,input,state,dt){
    const name=scene?.name;
    const fin=name==='deep'&&local>=28;
    const chase=name==='shark',quiet=name==='whale';
    const retreat=name==='combination'&&local<11.9;
    const party=name==='finalchorus'||name==='finale'||name==='combination'&&local>29;
    const b=fin?local-32:retreat?local+32:local;
    state.moved=quiet&&freeze.tick(b,eye,input.hands,dt);
    const act=chase||quiet||retreat?direction(chase?'shark':'whale',b,state.moved,weights):null;
    shark.root.visible=fin||chase||name==='crab'&&b<.8;
    whale.root.visible=quiet||retreat||party;
    if(!quiet)freeze.reset();
    ring(null);
    if(shark.root.visible){
      const k=chase||fin?b:b+40;
      progress=pursuit(progress,input.current.energy,dt);
      sharkPath(position,k,progress);
      rocks(k,input.current);
      const wedged=hold(k,30.6,32,35.9,36.76);
      shark.phase.value=2.26*k+wedged*Math.sin(k*6);
      shark.grin.value=.76-.73*wedged;
      shark.gaze.value.set(.24*Math.sin(.64*k)+wedged*.21*Math.sin(5*k),-.14+.46*wedged);
      shark.openEye.value=1-.89*hold(k,31,31.35,31.57,32);
      shark.root.rotation.set(0,position.yaw,.13*Math.sin(k*1.23)+wedged*.5*Math.sin(k*4.37+input.run));
      shark.root.position.copy(position);
      if(!quiet){state.nose=position;sound.wash(position);}
      bubbles(k,eye,position,false);
    }else{
      rocks(-10,input.current);
      if(party){
        const t=state.beat-456;
        shark.root.visible=true;
        shark.root.position.set(5.5-4.45*ramp(t,0,10)+.48*Math.sin(t*.31)+6*ramp(t,52,60),
          -.64+.18*Math.sin(t*1.57),-3.65);
        shark.root.rotation.set(0,-.44+.41*Math.sin(t*.36),.16*Math.sin(t*.78));
        shark.phase.value=t*1.5;shark.grin.value=1;shark.openEye.value=1;
        shark.gaze.value.set(-.14,.18);
        bubbles(-10);
      }
    }
    if(quiet||retreat){
      whalePath(position,b,eye,w,h);
      whale.phones.visible=false;
      if(retreat){
        // Linger beyond the burst to watch the free pops.
        const watch=hold(b,32,34.24,41,43.8);
        position.x+=(.48-position.x)*watch;
        position.z+=(-3.16-position.z)*watch;
        position.y+=(.19+.095*input.reply-position.y)*watch;
        position.yaw+=(.31-position.yaw)*watch;
      }
      const wake=ramp(b,11.84,12.85);
      const blink=hold(b,26.15,26.41,26.52,26.81);
      whale.phase.value=.92*b+.66*Math.sin(.47*b);
      whale.breath.value=Math.sin(1.66*b);
      whale.shadow.value=Number(position.shadow);
      whale.openEye.value=wake*(1-blink)*(1-.75*hold(b,28,28.43,29.17,29.65));
      whale.grin.value=hold(b,27.03,27.84,42,44);
      const check=ramp(b,state.moved?14:17.7,state.moved?16:20.6);
      whale.gaze.value.set(.13*Math.sin(b*.73)+.14*act.peek,-.32+.46*check+.095*act.jolt);
      whale.root.rotation.set(0,position.yaw,.05*Math.sin(b*.8)+.11*act.jolt);
      whale.root.position.copy(position);
      state.nose=position;
      ring(position,.74);sound.wash(position);
      if(b>=.8)bubbles(b,eye,position,true);
    }else if(party){
      const k=state.beat-456,enter=ramp(k,-5,3),leave=ramp(k,59,65);
      const sway=Math.sin(k*Math.PI/4);
      whale.phones.visible=true;
      whale.phase.value=k*1.28;whale.breath.value=Math.cos(k*Math.PI);
      whale.openEye.value=.94-.78*hold((k+24)%24,21.4,21.8,22.2,22.6);
      whale.shadow.value=0;whale.grin.value=1;
      whale.gaze.value.set(-.22*sway,-.13);
      whale.root.position.set(-5.3*(1-enter)-.55*sway+5.8*leave,.13+.11*input.reply-.093*Math.cos(k*Math.PI)+leave,
        -2.57-.35*Math.cos(k*.46)-2.2*(1-enter+leave));
      whale.root.rotation.set(.06*Math.cos(k*Math.PI),.43*Math.sin(k*.42)+leave,.18*sway);
    }
    if(state.beat>=512&&state.beat<520)bubbles(state.beat-512,eye,null,false,true);
    else if(!shark.root.visible&&!quiet&&!retreat)bubbles(-10);
    return act;
  }
  return {update,exit,interrupt:freeze.reset};
}
