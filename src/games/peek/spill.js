import * as T from 'three';
import { PALM, CORAL, HOLLOW, WOOD, MOON, CLOUD, ease } from './hunt.js';
import { shapes } from './shapes.js';
import { firefly } from './hollow.js';
import { button } from './wood.js';
import { crab } from './palm.js';
import { planet } from './moon.js';
import { glider } from './cloud.js';
import { reefFish } from './coral.js';

// Only the open world can submit a wildlife draw. PlayWall
// disposes the instance buffers with the rest of the game tree.
function wildlife(parent){
  function pool(build,count,name){
    const art=shapes();
    build(art);
    const mesh=new T.InstancedMesh(art.geometry(),
      new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.visible=mesh.frustumCulled=false;
    mesh.name=name;parent.add(mesh);
    return mesh;
  }
  const fish=pool(reefFish,5,'Coral Garden fish');
  const crabs=pool(art=>crab(art,true),3,'Palm Cay crabs');
  const flies=pool(firefly,9,'Firefly Hollow swarm');
  const caps=pool(button,3,'Toadstool Wood mushrooms');
  const planets=pool(planet,2,'Moonrise planets');
  const planes=pool(glider,2,'Cloud Sea planes');
  const pose=new T.Object3D();
  function sky(t,gate,id,eye,floor,variant){
    const orbit=id===MOON,batch=orbit?planets:planes;
    const c=Math.cos(gate.yaw),s=Math.sin(gate.yaw);
    const period=orbit?10:8;
    let n=0;
    for(let i=0;i<batch.instanceMatrix.count;i++){
      const age=t-i*(orbit?3.8:3.1);
      if(age<=0)break;
      const u=(age%period)/period,side=(i+variant)%2?1:-1;
      const a=Math.PI*u,wave=2*a+i*2.4+variant;
      // The planets rise in a lazy arc. Planes bank outwards and
      // level off, aiming along their curved path below the opening.
      const x=side*(.37+.66*u+(orbit?.102*Math.sin(wave):-.12*Math.sin(a)));
      const z=.025+(orbit?.38*Math.sin(a)+.17*u:.35*u+.19*Math.sin(a));
      const y=Math.max(floor+.15,gate.y-.425+(orbit?.174*Math.sin(a)+.084*Math.cos(wave):
        .105*Math.cos(a)+.049*Math.sin(wave)));
      pose.position.set(gate.x+c*x+s*z,y,gate.z-s*x+c*z);
      const fade=ease((pose.position.distanceTo(eye)-.44)/.14)*ease(u*9)*ease((1-u)*5);
      if(fade<=0)continue;
      pose.scale.setScalar(fade*(.61+.12*Math.sin(i*3.6+variant)));
      if(orbit)pose.rotation.set(.24*Math.sin(wave),gate.yaw+.36*Math.cos(wave),.39*Math.sin(wave),'YXZ');
      else{
        const yaw=Math.atan2(side*(.66-.12*Math.PI*Math.cos(a)),.35+.19*Math.PI*Math.cos(a));
        pose.rotation.set(.19*Math.sin(a)-.15*Math.cos(wave),gate.yaw+yaw,side*.62*Math.sin(a),'YXZ');
      }
      pose.updateMatrix();batch.setMatrixAt(n++,pose.matrix);
    }
    batch.count=n;batch.visible=n>0;
    if(n)batch.instanceMatrix.needsUpdate=true;
  }
  function forest(t,gate,id,eye,floor,variant,fleck){
    const flying=id===HOLLOW,batch=flying?flies:caps;
    const c=Math.cos(gate.yaw),s=Math.sin(gate.yaw);
    const period=flying?5.2:12;
    let n=0;
    for(let i=0;i<batch.instanceMatrix.count;i++){
      const age=t-i*(flying?.27:1.6);
      if(age<=0)break;
      const u=(age%period)/period,side=(i+variant)%2?1:-1;
      const phase=i*2.4+variant;
      const wave=phase+u*Math.PI*4;
      // The swarm fans out below eye level. Mushrooms stay anchored
      // at the floor and fold back down before growing somewhere new.
      const ring=phase+Math.floor(age/period)*1.3;
      const x=side*(flying?.19+.47*u+.096*Math.sin(wave):.47+.17*Math.sin(ring));
      const z=flying?.026+.52*u+.088*Math.sin(wave):.28+.21*Math.cos(ring);
      const y=flying?Math.max(floor+.15,gate.y-.36+.114*Math.cos(wave)+.16*Math.sin(phase)):floor;
      pose.position.set(gate.x+c*x+s*z,y,gate.z-s*x+c*z);
      const fade=ease((pose.position.distanceTo(eye)-.44)/.14)*ease(u*9)*ease((1-u)*5);
      if(fade<=0)continue;
      if(flying){
        pose.scale.setScalar(fade*(.73+.16*Math.cos(phase)));
        pose.rotation.set(.12*Math.sin(wave),gate.yaw+.41*Math.cos(wave),.32*Math.sin(wave*2),'YXZ');
        const pulse=.5+.5*Math.sin(phase+age*3.8);
        fleck(pose.position.x,y-.01,pose.position.z+.001,fade*(.041+.029*pulse),wave,HOLLOW);
      }else{
        const size=fade*(.62+.14*Math.sin(phase));
        pose.scale.setScalar(size);
        pose.rotation.set(0,gate.yaw,.085*Math.sin(wave),'YXZ');
      }
      pose.updateMatrix();batch.setMatrixAt(n++,pose.matrix);
    }
    batch.count=n;batch.visible=n>0;
    if(n)batch.instanceMatrix.needsUpdate=true;
  }
  return function update(t,gate,id,eye,floor,variant,fleck){
    fish.visible=crabs.visible=flies.visible=caps.visible=planets.visible=planes.visible=false;
    if(gate && (id===MOON || id===CLOUD))return sky(t,gate,id,eye,floor,variant);
    if(gate && (id===HOLLOW || id===WOOD))return forest(t,gate,id,eye,floor,variant,fleck);
    if(!gate || (id!==PALM && id!==CORAL))return;
    const swim=id===CORAL,school=swim?fish:crabs;
    const c=Math.cos(gate.yaw),s=Math.sin(gate.yaw);
    const cycle=swim?4.9:6.2;
    let n=0;
    for(let i=0;i<school.instanceMatrix.count;i++){
      const age=t-i*(swim?.52:1.1);
      if(age<=0)break;
      const u=(age%cycle)/cycle,side=(i+variant)%2?1:-1;
      const wave=age*3.4+i*1.7;
      // Lower than the opening's centre, then curve out to each side.
      const x=side*(.124+.62*u+.035*Math.sin(wave));
      const z=.035+.48*u+.08*Math.sin(Math.PI*u);
      const y=swim?Math.max(floor+.12,gate.y-.395+.069*(i%3)+.055*Math.sin(wave)):
        floor+.04+.003*Math.sin(wave*4);
      pose.position.set(gate.x+c*x+s*z,y,gate.z-s*x+c*z);
      // Include the extremities of a fish or claw in the face exclusion.
      const fade=ease((pose.position.distanceTo(eye)-.44)/.15)*ease(u*8)*ease((1-u)*5);
      if(fade<=0)continue;
      const size=swim?.87+.08*(i%3):.171;
      pose.scale.setScalar(size*fade);
      if(swim){
        const yaw=(side>0?0:Math.PI)-side*(.83-.61*u);
        pose.rotation.set(0,gate.yaw+yaw+.18*Math.sin(wave*3),.17*Math.cos(wave),'YXZ');
      }else{
        pose.position.y=floor+(.04+.003*Math.sin(wave*4))*fade;
        pose.rotation.set(0,gate.yaw+side*.29*Math.sin(wave),.07*Math.sin(wave*5),'YXZ');
      }
      pose.updateMatrix();school.setMatrixAt(n++,pose.matrix);
    }
    school.count=n;
    school.visible=n>0;
    if(n)school.instanceMatrix.needsUpdate=true;
  };
}

// A single batch of world-space flecks for the entire room. Each burst
// originates on its own seam and travels toward the room, with gravity
// for sand and snow and buoyancy for fireflies, bubbles and petals.
export function spill(parent){
  const animals=wildlife(parent);
  const max=64;
  const geo=new T.BufferGeometry(),uv=[],index=[];
  const positions=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage);
  const data=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<max;i++){
    const j=i*4;
    uv.push(-1,-1,1,-1,1,1,-1,1);
    index.push(j,j+1,j+2,j,j+2,j+3);
  }
  geo.setAttribute('position',positions);
  geo.setAttribute('motion',data);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 motion;
      varying vec2 p;
      varying float id;
      void main(){
        p=uv;id=motion.z;
        float c=cos(motion.y),s=sin(motion.y);
        vec4 eye=modelViewMatrix*vec4(position,1.);
        eye.xy+=mat2(c,s,-s,c)*uv*motion.x;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float id;
      void main(){
        float r=length(p);
        float alpha=1.-smoothstep(.58,.88,r);
        vec3 col=vec3(1.,.65,.21);
        if(id==5.){
          float a=atan(p.y,p.x);
          float arms=abs(sin(3.*a))*r;
          alpha=(1.-smoothstep(.067,.15,arms))*(1.-smoothstep(.74,.98,r));
          col=vec3(.75,.94,1.);
        }else if(id==8.){
          col=vec3(.33,.91,1.);
          alpha=.18*alpha+.77*(1.-smoothstep(.045,.13,abs(r-.71)));
          if(length(p-vec2(-.3,.34))<.145){col=vec3(1.);alpha=1.;}
        }else if(id==1.){
          col=mix(vec3(1.,1.,.73),vec3(.52,1.,.035),smoothstep(.1,.41,r));
          alpha=1.-smoothstep(.09,.31,r)+.35*(1.-smoothstep(.18,1.,r));
        }else if(id==6.){
          float edge=abs(p.x)+.64*p.y*p.y;
          alpha=1.-smoothstep(.49,.57,edge);
          col=mix(vec3(.96,.23,.024),vec3(1.,.73,.102),.5+.5*p.y);
          if(abs(p.x)<.044)col=vec3(1.,.91,.36);
        }else if(id==4.){
          float shaft=p.x-.23*p.y*p.y;
          float edge=abs(shaft)+.44*p.y*p.y;
          alpha=1.-smoothstep(.34,.41,edge);
          col=abs(shaft)<.046?vec3(1.,.64,.37):vec3(1.,.95,.89);
        }else if(id==2.){
          alpha=1.-smoothstep(.68,.79,max(abs(p.x),.5*abs(p.x)+.866*abs(p.y)));
          col=mix(vec3(.14,.16,.33),vec3(.79,.81,1.),.5+.5*p.y-.32*p.x);
        }else if(id==3.){
          col=vec3(1.,.65,.06);
          alpha=1.-smoothstep(.65,.83,length(p*vec2(1.85,1.)));
        }else if(id==9.){
          col=vec3(1.,.7,.22);
        }
        gl_FragColor=vec4(col,clamp(alpha,0.,1.));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false;parent.add(mesh);
  mesh.name='World spill';
  let n=0;
  function fleck(x,y,z,radius,angle,id){
    for(let v=0;v<4;v++){
      positions.setXYZ(n*4+v,x,y,z);
      data.setXYZ(n*4+v,radius,angle,id);
    }
    n++;
  }
  return function update(t,gate,id,eye,floor,variant){
    n=0;
    animals(t,gate,id,eye,floor,variant,fleck);
    if(!gate){mesh.visible=false;return;}
    const c=Math.cos(gate.yaw),s=Math.sin(gate.yaw);
    const falls=id===0 || id===5 || id===7 || id===WOOD;
    const sky=id===MOON || id===CLOUD;
    const count=sky?5:id===HOLLOW?0:id===5?max:id===WOOD?5:22;
    const cycle=id===WOOD || sky?7:id===5?3.8:2.5;
    for(let j=0;j<count;j++){
      const seed=j*7.7,age=t-cycle*j/count;
      if(age<0)continue;
      const u=(age%cycle)/cycle;
      const side=Math.sin(seed);
      const dx=side*(.21+.19*u)+.046*Math.cos(6*u+seed);
      const front=.018+u*(.48+.14*Math.sin(seed*3));
      const lateral=id===WOOD || sky?(j%2?1:-1)*(.49+.09*Math.sin(age+seed)):dx;
      const x=gate.x+c*lateral+s*front,z=gate.z-s*lateral+c*front;
      const start=sky?gate.y-.46-.155*Math.cos(seed*1.7):gate.y+.28*Math.sin(seed*1.7);
      const y=sky?Math.max(floor+.05,start+(id===MOON?.17:-.16)*u+.068*Math.sin(6*u+seed)):
        falls?Math.max(floor+.009,start-(start-floor)*u*1.25):
        start-.27+.67*u+.025*Math.sin(8*u+seed);
      const dist=Math.hypot(x-eye.x,y-eye.y,z-eye.z);
      const clearance=sky?.44:.34;
      if(dist<clearance)continue;
      const fade=Math.min(1,(dist-clearance)*8,12*u,8*(1-u));
      const radius=(id===0||id===7 ? .008:.014+.006*Math.sin(seed))*fade;
      fleck(x,y,z,id===WOOD || id===CLOUD?radius*1.55:radius,seed+u*3,id);
    }
    mesh.visible=n>0;
    if(n){
      geo.setDrawRange(0,n*6);
      positions.needsUpdate=data.needsUpdate=true;
    }
  };
}
