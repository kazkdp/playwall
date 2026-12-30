import { EqualStencilFunc,InstancedMesh,InstancedBufferAttribute,Object3D,DynamicDrawUsage } from 'three';
import { mushroom } from './mushrooms.js';
import { paint,Clay,TAU } from './craft.js';
import { V,ease,clamp } from './layout.js';
import { transition,villageWalk } from './landscape.js';
import { orientFeet } from './hands.js';
import { tapTime,testEnd,tapDepth,settle } from './track.js';
import { species } from './levels.js';

const head=`
attribute vec4 stepPose, gesture, balance, gait;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
`;
const pose=`
  float stride=stepPose.x, moving=stepPose.y, bounce=stepPose.z, lean=stepPose.w;
  float wave=gesture.x, arms=gesture.y, blink=gesture.z, nod=gesture.w;
  float phase=balance.x, sit=balance.y, look=balance.z, tilt=balance.w;
  float side=1.-mod(part,2.)*2.;
  float swing=sin(stride)*moving;
  if(part==1.||part==2.){
    // Distance phase: a half-cycle of stationary world-space support
    // followed by a softer toe-off, swing and heel strike.
    float t=fract(stride/6.2831853+part*.5);
    float air=max(0.,2.*t-1.);
    float roll=sin(air*3.14159265);
    float travel=t<.5?.25-t:smoothstep(0.,1.,air)*.5-.25;
    float toe=step(1.5,part);
    p.yz=turn(-.21*sin(air*6.283185)*moving)*(p.yz-vec2(3.,0.))+vec2(3.,0.);
    p.z+=travel*gait.x+toe*gait.w;
    p.y+=roll*moving*5.4+toe*gait.y;
    p.z+=sit*11.;
    p.y+=sit*1.;
  }else{
    if(part==3.||part==4.){
      float lift=side<0.?max(wave,arms):arms;
      p.yz=turn(cos(stride)*moving*.63*side-.49*sit)*(p.yz-vec2(27.,0.))+vec2(27.,0.);
      vec2 pivot=vec2(side*12.,27.);
      p.xy=turn(side*lift)*(p.xy-pivot)+pivot;
    }
    if(part==5.||part==8.||part==10.||part==11.){
      p.x*=1.+.066*gait.z;
      p.y+=max(0.,p.y-50.)*.091*gait.z;
      p.y+=.11*p.z;
      if(part==5. && pigment.r>pigment.g*2.){
        pigment*=vec3(1.+.134*gait.z,1.+.34*gait.z,1.-.26*gait.z);
      }
      if(part==11.)pigment*=.937+.063*gait.z;
      p.xz=turn(1.87*gait.z)*p.xz;
      p.xy=turn(.065*gait.z+.042*swing+.025*sin(phase*2.)+.12*tilt)*(p.xy-vec2(0.,48.))+vec2(0.,48.);
      p.y+=sin(stride*2.-.7)*moving*1.25+sin(phase*2.)*.42;
    }
    if(part==6.){
      p.xy=turn(.051*moving*sin(stride-.83))*(p.xy-vec2(0.,28.))+vec2(0.,28.);
      p.z-=.84*moving*cos(stride*2.-1.83)+.42*arms;
      p.y+=1.32*moving*sin(stride*2.-2.24)+.56*arms;
      p.x+=1.15*tilt;
      pigment*=.95+.19*gait.z;
    }
    if(part==7.){
      p.y=39.+(p.y-39.)*blink;
      p.x-=look*.84;
    }
    float neck=part==6.||part==12.?0.:smoothstep(31.,35.,p.y);
    p.yz=turn(nod*neck*.74)*(p.yz-vec2(32.,0.))+vec2(32.,0.);
    p.xz=turn(look*neck)*p.xz;
    p.y*=1.+bounce+.012*sin(phase*2.2);
    p.y+=swing*swing*2.05-sit*4.8;
    p.x+=1.6*swing;
    p.xy=turn(tilt*.16)*p.xy;
    p.yz=turn(lean)*p.yz;
  }
`;
const finish=`
  float tag=floor(id+.5);
  float fibre=hash(floor(vec2((local.x+local.z*.28)*3.3+sin(local.y*.29),local.y*.23)));
  if(tag<5.) {
    c*=.95+.08*fibre+.023*sin(local.x*6.1+local.z*1.3+sin(local.y*.42));
    c*=1.-.36*smoothstep(38.,49.,local.y);
    if(tag==0.)c*=.81+.19*smoothstep(5.,14.,local.y);
    if(tag==1.||tag==2.)c*=.77+.23*smoothstep(0.,4.,local.y);
    c+=.036*rim*vec3(1.,.53,.16);
  }
  if(tag==6.||tag==12.)c*=.87+.13*fibre+.04*sin(local.y*12.);
  if(tag==7.||tag==10.) c=pigment*vec3(1.21,1.19,1.12);
  if(tag==9.){
    vec2 eye=(vec2(abs(local.x)-5.2,local.y-39.))*vec2(.42,.31);
    c+=vec3(.20,.11,.045)*exp(-dot(eye,eye)*1.25);
    c+=vec3(.055,.065,.085)*smoothstep(37.,46.,local.y);
  }
  if(tag==5.){
    c*=.97+.04*fibre+.047*sin(local.z*.71+sin(local.x*.62));
    c+=vec3(.22,.15,.105)*pow(max(0.,dot(n,normalize(vec3(-.45,.75,.5)))),14.);
    if(pigment.b>pigment.r) c+=pigment*.52;
  }
`;
function batch(root,geo,mat,count){
  const mesh=new InstancedMesh(geo,mat,count);
  mesh.frustumCulled=false;mesh.count=0;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);root.add(mesh);
  return mesh;
}
function seed(){
  const g=new Clay();
  g.cord([V(0,48,0),V(4,79,0),V(1,112,0)],[.65,1,.73],0xdeb261);
  g.bean(1,112,0,4,7,3,0xad7030);
  for(let i=0;i<38;i++){
    const a=i*2.4,w=29+9*Math.sin(i*71),x=Math.sin(a)*w,z=Math.cos(a)*w;
    g.cord([V(1,113,0),V(x*.42,129,z*.42),V(x,132+4*Math.cos(i),z)],[.29,.43,.62],0xfffcdc,3);
    g.bean(x,132+4*Math.cos(i),z,1.68,1.1,1.68,0xfff9da,4,3);
  }
  return g.geometry();
}
export function travellers(root,uniforms){
  const mat=paint(uniforms,head,pose,finish),batches={},meshes=[];
  const behind=paint(uniforms,head,pose,finish,{
    stencilWrite:true,stencilWriteMask:0,stencilRef:128,stencilFuncMask:128,stencilFunc:EqualStencilFunc
  });
  const dummy=new Object3D(),point=V();
  for(const name in species){
    batches[name]=[false,true,false].map((close,layer)=>{
      const geo=mushroom(name,close);
      for(const a of ['stepPose','gesture','balance','gait'])
        geo.setAttribute(a,new InstancedBufferAttribute(new Float32Array(28*4),4).setUsage(DynamicDrawUsage));
      const b=batch(root,geo,layer===2?behind:mat,28);meshes.push(b);return b;
    });
  }
  const seeds=batch(root,seed(),paint(uniforms),20);
  const neighbour={mode:'walk',edge:{kind:'village'},wait:0,wave:0};
  function put(s,type,p,yaw,scale,a,idx){
    const near=a?.hand || a?.push || p.distanceToSquared(s.eye)<s.detail*(idx?.56:1);
    const b=batches[type][p.z<0||p.z>s.layout.depth?2:near?1:0],i=b.count++,attr=b.geometry.attributes;
    const t=s.clock,f=s.world.time+idx*1.724,mode=a?.mode;
    const waiting=a?.wait>.15,carried=mode==='palm',dangle=mode==='fall'||mode==='return'||mode==='bird';
    const kind=a?.edge.kind,slide=kind==='spiral'||kind==='bank'||kind==='chute';
    const hop=mode==='flight',glide=hop&&type==='parasol';
    const hero=idx===0&&waiting&&kind==='entry',final=a?.bye>0,lookUp=carried||final||s.bird.mode==='call';
    const sitting=slide||waiting&&(type==='brown'||idx%5===4&&a.wait>2);
    const test=hero?a.test:0;
    const probe=ease((test-.23)/.23)*ease((testEnd-test)/.23);
    const lifting=Math.sin(Math.PI*ease((test-.22)/(tapTime-.22)));
    const withdraw=Math.sin(Math.PI*ease((test-tapTime-.08)/.25));
    const log=test?s.track.edges[0]:null;
    const contact=log?(log.piece?settle(log.piece):0)-log.pulse*tapDepth:0;
    const peek=hero?ease((a.wait-.12)*4)*ease((.86-a.wait)*4):0;
    const notice=a?.notice?Math.sin(Math.PI*clamp((t-a.notice)*2,0,1)):0;
    const pace=a?a.pace*TAU:f*4,run=a?(!slide && (mode==='walk'||carried||mode==='transfer')?Math.min(1,a.speed/a.spec.speed*1.13):dangle?1:0):0;
    const turn=a&&!carried&&(lookUp||waiting && (idx%3===2||hero));
    const eyeAngle=Math.atan2(s.eye.x-p.x,s.eye.z-p.z)-yaw;
    if(turn) yaw+=Math.atan2(Math.sin(eyeAngle),Math.cos(eyeAngle))*ease(final?(1.28-a.bye)*4:hero?(a.wait-.54)*3:a.wait*2)*(1-ease(test/.28));
    dummy.position.copy(p);
    orientFeet(dummy,a,yaw);
    dummy.scale.setScalar(.001*scale);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);
    const tilt=carried?clamp(a.balance+(a.hand.n.x*Math.cos(yaw)-a.hand.n.z*Math.sin(yaw))*1.7,-1,1):dangle?.62*Math.sin(f*7):.14*Math.sin(pace)*run;
    const lean=(a?.lean||0)+.21*peek+.13*probe-(slide?.18:0)+(a?.slope||0)*.68;
    const gaze=clamp(Math.atan2(s.eye.y-p.y-.039,Math.hypot(s.eye.x-p.x,s.eye.z-p.z)),.14,.96);
    const nod=hero?.46*peek-gaze*ease((a.wait-.53)*3)*(1-ease(test/.28))+.43*probe:
      lookUp?-gaze:Math.sin(f*3)*.046-.29*notice;
    const blink=.075+.925*ease(Math.abs((f%3.49)-1.5)*12);
    const waving=a?a.wave>0||carried && a.age<.85:
      (s.world.time-3.58-(idx-25)*.42+31)%15.5<.88;
    const lift=carried?.58+Math.abs(tilt)*.8+.51*ease(1-a.age):glide?1.1:hop||dangle?1.86+.25*Math.sin(f*14):slide?.83:0;
    attr.stepPose.setXYZW(i,dangle?f*20:pace,run,-.14*(a?.squash||0)-(a?.charging>0?.12:0),lean);
    attr.gesture.setXYZW(i,waving?2.06+.46*Math.sin(f*11):hero&&t>7&&!test?1.28:0,lift,blink,
      nod);
    // Keep the planted half-cycle at full distance even at a slow palm walk.
    const walking=a && run && !dangle && !a.wait && !a.push;
    const mm=1000/Math.max(.7,scale);
    attr.gait.setXYZW(i,walking?a.spec.stride*mm:0,
      6*lifting+3*withdraw+probe*contact*mm,Math.sin(idx*5.13),17*probe);
    attr.balance.setXYZW(i,f,sitting?1:0,hero?.055*Math.sin(f*1.24):waiting?.24*Math.sin(f*1.8):.07*Math.sin(f*2),tilt);
    if((mode==='fall'&&a.age>.21)||mode==='return'){
      const k=mode==='return'?clamp((1.6-a.age)*3,0,1):ease((a.age-.21)*4);
      dummy.rotation.set(.06*Math.sin(t*5),f,.14*Math.sin(f*4));dummy.scale.set(.001*k,.001*(.5+.5*k),.001*k);
      dummy.updateMatrix();seeds.setMatrixAt(seeds.count++,dummy.matrix);
    }
  }
  return (s,scene=transition(s))=>{
    for(const m of meshes) m.count=0;
    seeds.count=0;
    for(const a of s.folk){
      if(a.mode==='done'||a.p.z<-.79||s.eye.z<0&&a.p.z<0||s.eye.z>s.layout.depth&&a.p.z>s.layout.depth) continue;
      const k=ease((a.p.z+.71)*10)*(a.edge===s.track.exit?ease((1-a.u)*6):1);
      put(s,a.type,a.p,a.yaw,k*(.96+.065*Math.sin(a.seed)),a,a.id);
    }
    const l=s.layout,end=s.track.exit.start,world=s.world;
    // The first arrival can be spotted again on the rope walk between
    // houses. Their trip takes its time and survives a new puzzle.
    const village=world.villages[world.map];
    const age=(world.time-village.arrivedAt)%43;
    if(world.map!==0 && village.first && age>3 && age<16 && s.eye.z<l.depth){
      const t=(age-3)/13;
      villageWalk(-l.sign,t,point);
      point.set(-point.x,point.y,l.depth-point.z);
      neighbour.spec=species[village.first];
      neighbour.speed=1.71/13;
      neighbour.pace=1.71*t/neighbour.spec.stride;
      neighbour.slope=(.263-.167*Math.PI*Math.cos(Math.PI*t))/1.71;
      const k=ease(t*8)*ease((1-t)*8)*(1-scene.mist);
      put(s,village.first,point,Math.atan2(l.sign*1.71,.12),k,neighbour,24);
    }
    for(let i=0;i<3;i++){
      const appear=ease((world.time-3.58-i*.21)*4)*(1-scene.mist);
      if(!appear)continue;
      point.set(end.x-l.sign*(.093+i*.076),scene.destination,end.z+.097);
      // In the meadow the first settler joins the welcome party on
      // the dock. Only the later villages have a suspension walk.
      const resident=!world.map && i===2 && village.first;
      put(s,resident || (i===1?'ink':'red'),point,Math.PI,appear,null,25+i);
    }
    for(const m of meshes){
      m.visible=!!m.count;if(!m.count) continue;
      m.instanceMatrix.needsUpdate=true;
      const attr=m.geometry.attributes;
      attr.stepPose.needsUpdate=attr.gesture.needsUpdate=attr.balance.needsUpdate=attr.gait.needsUpdate=true;
    }
    seeds.visible=!!seeds.count;seeds.instanceMatrix.needsUpdate=true;
  };
}
