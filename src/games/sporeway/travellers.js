import { Vector4,BufferGeometry,EqualStencilFunc,InstancedMesh,InstancedBufferAttribute,Object3D,DynamicDrawUsage } from 'three';
import { mushroom,sculpt } from './mushrooms.js';
import { paint,Clay,TAU,DistanceClay,detailRange } from './craft.js';
import { V,ease,clamp } from './layout.js';
import { outing } from './homeward.js';
import { orientFeet } from './hands.js';
import { tapTime,testEnd,tapDepth,settle } from './track.js';
import { expression } from './reactions.js';
import { habit } from './visitors.js';
import { visitor } from './landscape.js';
import { species } from './levels.js';

const head=`
attribute vec4 stepPose, gesture, balance, gait, costume, action;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
`;
const pose=`
  float stride=stepPose.x, moving=stepPose.y, bounce=stepPose.z, lean=stepPose.w;
  float wave=gesture.x, arms=gesture.y, blink=gesture.z, nod=gesture.w;
  float phase=balance.x, sit=balance.y, look=balance.z, tilt=balance.w;
  float load=costume.x, faceY=costume.y, gaitLift=costume.z, waddle=costume.w;
  float tuck=action.x, flop=action.y, hang=action.z==1.?1.:0., hold=action.z==1.25?1.:0., flare=action.w;
  float side=1.-mod(part,2.)*2.;
  float swing=sin(stride)*moving;
  bool lantern=part>=19.;
  bool bag=part==6.||(part>=12.&&part<19.);
  // Suppress unused pieces before any motion. Every vertex of an
  // omitted triangle goes to the same point, with no alpha pass.
  bool omit=load==0. || (part==13.&&load==3.) || (part==14.&&load!=2.&&load!=4.)
    || (part==15.&&load!=3.) || (part==16.&&load!=4.)
    || (part==17.&&abs(gait.z)<.69);
  if((bag&&omit)||(lantern&&action.z<1.5)){
    p=vec3(0.);
  }else if(part==1.||part==2.){
    float t=fract(stride/6.2831853+part*.5);
    float air=max(0.,2.*t-1.);
    float roll=sin(air*3.14159265);
    float travel=t<.5?.25-t:smoothstep(0.,1.,air)*.5-.25;
    float toe=step(1.5,part);
    p.yz=turn(-.27*sin(air*6.283185)*moving)*(p.yz-vec2(3.,0.))+vec2(3.,0.);
    p.z+=travel*gait.x+toe*gait.w+(hang+hold)*swing*side*6.8;
    p.y+=roll*moving*gaitLift+toe*gait.y;
    p.z+=sit*(11.+3.*sin(phase*4.+side*1.57));
    p.y+=sit+hang*1.7;
    if(hang>0.){
      vec2 root=vec2(0.,faceY+20.);
      p.xy=turn(tilt*.16)*(p.xy-root)+root;
      p.yz=turn(lean)*(p.yz-root.yx)+root.yx;
    }
  }else{
    if(part==3.||part==4.||lantern){
      if(lantern)side=1.;
      float lift=side<0.?max(wave,arms):arms;
      vec2 pivot=vec2(side*12.,faceY-12.);
      p.yz=turn(wave<0.&&side<0.?wave:cos(stride)*moving*.63*side-.49*sit)*(p.yz-vec2(pivot.y,0.))+vec2(pivot.y,0.);
      p.xy=turn(side*lift)*(p.xy-pivot)+pivot;
      p.z+=tuck*7.-hold*40.;
      // Reach back over one shoulder to rest a hand on the latch.
      if(part==3.&&action.z< -1.)p.yz+=vec2(16.,-29.)*smoothstep(0.,13.,pivot.y+2.-p.y)*(-action.z-1.);
    }
    if(part==5.||part==8.||part==10.||part==11.){
      p.x*=1.+.066*gait.z;
      p.y+=max(0.,p.y-faceY-11.)*.091*gait.z;
      p.y+=.092*p.z;
      if(part==5. && pigment.r>pigment.g*2.){
        pigment*=vec3(1.+.134*gait.z,1.+.34*gait.z,1.-.26*gait.z);
      }
      if(part==11.)pigment*=.937+.063*gait.z;
      if(waddle>0.)p.xz*=1.+.18*flare;
      if(gaitLift>7.)p.y+=.17*dot(p.xz,p.xz)*.008*(swing+3.*bounce+tilt);
      p.xz=turn(1.87*gait.z)*p.xz;
      n.xz=turn(1.87*gait.z)*n.xz;
      vec2 root=vec2(0.,faceY+9.);
      p.xy=turn(.065*gait.z+.042*swing+.025*sin(phase*2.)+.12*tilt)*(p.xy-root)+root;
      p.y+=sin(stride*2.-.7)*moving*1.25+sin(phase*2.)*.42-7.*tuck;
    }
    if(bag&&part!=12.&&part!=17.){
      float size=load==4.?1.33:load==1.?.81:1.;
      p.x*=size;
      p.y=(p.y-21.)*size+21.;
      p.z-=4.*(size-1.);
      float lag=load==4.?1.78:1.;
      p.xy=turn(.073*moving*sin(stride-.83)*lag)*(p.xy-vec2(0.,28.))+vec2(0.,28.);
      p.z-=lag*(1.08*moving*cos(stride*2.-1.83)+.42*arms);
      p.y+=lag*(1.32*moving*sin(stride*2.-2.24)+.56*arms);
      p.x+=1.15*tilt;
      pigment*=.95+.19*gait.z;
      if(load==3.&&part==6.){
        id=18.;
        pigment=vec3(.55,.27,.075);
      }
    }
    if(part==9.)local.y+=39.-faceY;
    if(part==7.){
      p.y=faceY+(p.y-faceY)*blink;
      p.x-=look*.93;
    }
    float neck=bag?0.:smoothstep(faceY-8.,faceY-4.,p.y);
    p.yz=turn(nod*neck*.74)*(p.yz-vec2(faceY-7.,0.))+vec2(faceY-7.,0.);
    p.xz=turn(look*neck)*p.xz;
    p.y*=1.+bounce+.012*sin(phase*2.2)-.47*tuck;
    p.y+=swing*swing*2.05-sit*4.8;
    p.x+=(1.6+waddle)*swing;
    p.xy=turn(tilt*.16+waddle*.043*swing)*p.xy;
    // Suspend from the cap while held. Plant the feet during a stumble.
    float pivotY=hang*(faceY+20.);
    p.yz=turn(lean-flop)*(p.yz-vec2(pivotY,0.))+vec2(pivotY,0.);
    p.x+=sin(tilt*.16)*pivotY;
    p.y+=abs(flop)*12.;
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
  if(tag==20.)c=vec3(2.4,1.17,.19)*(.39+.61*sunPath.w);
  if(tag==18.){
    float weave=sin(local.y*3.05+sin(local.x*1.18)*.65);
    c*=.86+.24*weave+.12*cos(local.x*2.36);
  }
  if(tag==6.||tag==12.||tag==13.||tag==14.)c*=.87+.13*fibre+.04*sin(local.y*12.);
  if(tag==7.||tag==10.) c=pigment*vec3(1.21,1.19,1.12);
  if(tag==9.){
    vec2 eye=(vec2(abs(local.x)-5.2,local.y-39.))*vec2(.42,.31);
    c+=vec3(.20,.11,.045)*exp(-dot(eye,eye)*1.25);
    c+=vec3(.055,.065,.085)*smoothstep(37.,46.,local.y);
  }
  if(tag==5.){
    c*=.97+.04*fibre+.047*sin(local.z*.71+sin(local.x*.62));
    float skin=sin(local.x*1.27+sin(local.y*.57)+.79*local.z);
    c*=1.+.037*skin;
    c+=vec3(.092,.054,.027)*rim;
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
// The whole crew now rides in view. Keep the hat silhouette and eyes
// when the entire batch is across the room, simplify the body and gear.
class Crew extends DistanceClay {
  steps(kind,n,m,closed){
    if(kind===7)return [1,1];
    if(kind===5&&closed&&n<=14)return [1,m>4?2:1];
    return [n>=5||!closed?2:1,m>=3?2:1];
  }
}

export function travellers(root,uniforms){
  const mat=paint(uniforms,head,pose,finish),batches={},meshes=[];
  // Depth-test the full silhouette against the tunnel. Pick up its light
  // vertex by vertex as the cap, body and trailing luggage pass inside.
  const recess={value:new Vector4()};
  const light='uniform vec4 recess; varying float inside;';
  const behind=paint({...uniforms,recess},head+light,pose+`
    inside=action.z<0.?smoothstep(recess.w-.105,recess.w,(instanceMatrix*vec4(p,1.)).z):0.;
  `,finish+'c=mix(c,recess.rgb,inside);',{
    stencilWrite:true,stencilWriteMask:0,stencilRef:128,stencilFuncMask:128,stencilFunc:EqualStencilFunc
  },light);
  const dummy=new Object3D(),point=V(),acting=new Vector4();
  function actors(geo,material,count){
    for(const key of ['stepPose','gesture','balance','gait','costume','action'])
      geo.setAttribute(key,new InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(DynamicDrawUsage));
    const m=batch(root,geo,material,count);
    m.visible=false;meshes.push(m);return m;
  }
  for(const name in species){
    // Both distant layers use identical static vertex and index buffers.
    // Separate pose attributes keep their stencil submissions independent.
    const far=sculpt(name,false,0,new Crew()).geometry(),back=new BufferGeometry();
    for(const key in far.attributes)back.setAttribute(key,far.attributes[key]);
    back.setIndex(far.index);back.setDrawRange(0,far.userData.full);
    batches[name]=[actors(far,mat,28),actors(mushroom(name,true),mat,28),actors(back,behind,28)];
  }
  // One traveller at a time, sharing the existing shaders on both sides
  // of the glass. Prepare the next costume while crossing.
  const costume=id=>batches[id]??=actors(mushroom('red',false,id),mat,1);
  let prepared;
  const seeds=batch(root,seed(),paint(uniforms),20);
  const routes=[],sight=V(),axis=V(0,0,1);
  const neighbour={mode:'walk',edge:{kind:'village'},wait:0,wave:0};
  function put(s,type,p,yaw,scale,a,idx,pack=a?.pack??idx%5){
    // A single batch can span the bridge. Skip only individuals well
    // behind both eyes, leaving room for the tallest hat and its luggage.
    if(a.mode!=='aboard'&&s.gaze&&sight.subVectors(p,s.eye).dot(s.gaze)<-.22)return;
    const held=a?.mode==='pinch';
    const distance=p.distanceToSquared(s.eye);
    const near=held || a?.hand || a?.push || distance<s.detail*(idx?.45:.78);
    const back=p.z>s.layout.depth;
    const b=a.rare?costume(a.rare):batches[type][back?2:near?1:0],i=b.count++,attr=b.geometry.attributes;
    b.nearest=i?Math.min(distance,b.nearest):distance;
    if(a.rare){
      b.material=back?behind:mat;
      scale*=a.cap/.061;
      type='red';
    }
    const t=s.clock,f=s.world.time+idx*1.724,mode=a?.mode;
    const waiting=a?.wait>.15,carried=mode==='palm',dangle=held||mode==='fall'||mode==='return'||mode==='taken'||mode==='float'||mode==='hang',cling=mode==='hang';
    const kind=a?.edge.kind;
    const hero=idx===0&&waiting&&kind==='entry',lookUp=carried||mode==='aboard'&&a.wave>0||mode==='done'&&a.wave>0;
    if(a?.gag)expression(a,t,acting);else acting.set(0,0,0,1);
    const caught=carried&&a.caught&&a.age<.76;
    const pointing=a?.pointing?s.track.entry.end:mode==='done'&&a.reach>.5&&s.reveal===1?a.focus:s.track.guide===a&&s.track.point;
    const focus=pointing||a?.focus;
    if(pointing)yaw=Math.atan2(focus.x-p.x,focus.z-p.z);
    const puff=type==='puff',tall=type==='chanterelle';
    const sitting=!a.roam&&waiting&&(type==='brown'||idx%5===4&&a.wait>2);
    const test=hero?a.test:0;
    const probe=ease((test-.23)/.23)*ease((testEnd-test)/.23);
    const lifting=Math.sin(Math.PI*ease((test-.22)/(tapTime-.22)));
    const withdraw=Math.sin(Math.PI*ease((test-tapTime-.08)/.25));
    const log=test?s.track.edges[0]:null;
    const contact=log?(log.piece?settle(log.piece):0)-log.pulse*tapDepth:0;
    const peek=hero?ease((a.wait-.12)*4)*ease((.86-a.wait)*4):0;
    const notice=a?.notice?Math.sin(Math.PI*clamp((t-a.notice)*2,0,1)):0;
    // On a single rope they hold both arms out and teeter.
    const teeter=kind==='rope'&&mode==='walk'?ease(a.u*9)*ease((1-a.u)*9):0;
    if(teeter)acting.z=Math.max(acting.z,teeter*(1.5+.16*Math.sin(f*6.1)));
    const crossing=mode==='walk'&&!a.wait;
    const slip=crossing&&kind==='ice'?Math.sin(a.u*Math.PI)**2:0;
    const skid=slip?slip*Math.sin(11*a.u):0;
    const dance=crossing&&kind==='chimes'?Math.sin(a.u*s.track.chimes.keys.length*Math.PI):0;
    // Peek over the crest, shade eyes at the jewel or skip over the dew.
    const crest=crossing&&kind==='arch'?Math.sin(a.u*Math.PI)**4:0;
    const dazzled=crossing&&kind==='prism'?Math.sin(a.u*Math.PI)**2:0;
    const skip=crossing&&kind==='dew'?Math.sin(3*a.u*Math.PI)**4:0;
    if(dazzled)acting.w*=1-.68*dazzled;
    if(skip)acting.z=1.45*skip;
    if(slip)acting.z=1.62*slip;
    if(dance)acting.z=1.4*Math.abs(dance);
    if(crossing&&kind==='lantern')acting.w*=.86+.14*Math.cos(a.u*s.track.lantern.n*TAU);
    const pace=a?a.pace*TAU:f*4,run=a?((mode==='walk'||mode==='plank'||mode==='aboard'||carried||mode==='transfer'||mode==='done')?Math.min(1,a.speed/a.spec.speed*1.13):dangle?1:0):0;
    const turn=a&&!a.roam&&!carried&&!dangle&&!focus&&(lookUp||waiting && (idx%3===2||hero));
    const eyeAngle=Math.atan2(s.eye.x-p.x,s.eye.z-p.z)-yaw;
    if(turn) yaw+=Math.atan2(Math.sin(eyeAngle),Math.cos(eyeAngle))*ease(hero?(a.wait-.54)*3:a.wait*2)*(1-ease(test/.28));
    dummy.position.copy(p);
    if(slip)dummy.position.x+=.016*skid;
    if(skip)dummy.position.y+=.018*skip;
    if(dance)dummy.position.y+=.012*dance*dance;
    orientFeet(dummy,a,yaw);
    if(mode==='aboard'){
      dummy.rotation.set(0,s.ship.yaw,s.ship.bank,'YXZ');
      dummy.rotateY(yaw-s.ship.yaw);
    }else if(cling){
      // Turn about the hands on the rim, legs out on the wind.
      dummy.rotation.set(-a.stream,a.yaw,0,'YXZ');
    }else if(a?.roll)dummy.rotateOnWorldAxis(axis,a.roll);
    dummy.scale.setScalar(.001*scale);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);
    const tilt=held?a.balance+.23*Math.sin(f*12):carried?clamp(a.balance+(a.hand.n.x*Math.cos(yaw)-a.hand.n.z*Math.sin(yaw))*1.7,-1,1):cling?.3*Math.sin(f*5):dangle?.62*Math.sin(f*7):.14*Math.sin(pace)*run+teeter*(.62*Math.sin(f*2.9)+.34*Math.sin(f*5.3+1));
    const lean=.28*crest+(a?.lean||0)+.21*peek+.13*probe+(a?.slope||0)*.68;
    const gaze=clamp(Math.atan2(s.eye.y-p.y-.039,Math.hypot(s.eye.x-p.x,s.eye.z-p.z)),.14,.96);
    const eye=(a.thanksUntil>s.clock&&a.thanks)||focus||!dangle&&mode!=='done'&&p.z<s.layout.depth&&s.trouble?.watch;
    const aim=eye?Math.atan2(eye.x-p.x,eye.z-p.z)-yaw:0;
    const glance=eye?clamp(Math.atan2(Math.sin(aim),Math.cos(aim)),-.72,.72):
      hero?.055*Math.sin(f*1.24):waiting?.24*Math.sin(f*1.8):.07*Math.sin(f*2);
    const nod=held?-.12:eye?-clamp(Math.atan2(eye.y-p.y-.039,Math.hypot(eye.x-p.x,eye.z-p.z)),-.61,.96):
      hero?.46*peek-gaze*ease((a.wait-.53)*3)*(1-ease(test/.28))+.43*probe:
      lookUp?-gaze:Math.sin(f*3)*.046-.29*notice;
    const blink=.075+.925*ease(Math.abs((f%3.49)-1.5)*12);
    const waving=a.wave>0||carried && (a.caught?a.age>.44&&a.age<1.22:a.age<.85);
    const lift=a.brace?1.4*a.brace:carried?.58+Math.abs(tilt)*.8+.51*ease(1-a.age):cling?1.5:dangle?1.86+.25*Math.sin(f*14):0;
    const recoil=puff&&mode==='walk'&&a.age<.5?.126*Math.sin(Math.PI*ease(a.age/.5)):0;
    const flinch=focus?.14*ease(1-focus.distanceTo(p)/.14):0;
    attr.stepPose.setXYZW(i,dangle?f*20:pace,run,recoil-.14*(a?.squash||0),lean-flinch);
    attr.gesture.setXYZW(i,pointing?nod-1.57:dazzled?2.24*dazzled:waving?2.06+.46*Math.sin(f*11):hero&&t>7&&!test?1.28:0,Math.max(lift,acting.z),blink*acting.w*(1-(a.doze||0)),nod+(crossing&&kind==='lantern'?.39:0)+(a.chat||0)+.48*(a.doze||0));
    // Keep the planted half-cycle at full distance even at a slow palm walk.
    const walking=a && run && !dangle && !a.wait && !a.push;
    const mm=1000/Math.max(.7,scale);
    attr.gait.setXYZW(i,walking?a.spec.stride*mm:0,
      6*lifting+3*withdraw+probe*contact*mm,a.rare?0:Math.sin(idx*5.13),17*probe);
    const sit=caught?ease((.69-a.age)*5):sitting?1:a.sit||0;
    attr.balance.setXYZW(i,f,sit,glance,tilt+(a.chat||0)+skid*.68+.34*dance);
    attr.costume.setXYZW(i,pack,tall?47:puff?34.71:39,tall?9:puff?4:5.4,puff?1.7:0);
    const inflate=puff?Math.max(acting.x,acting.w-1,0):0;
    // Reuse the motion state for lanterns, independent of luggage.
    const lamp=kind==='village' && s.world.map===4;
    const state=lamp?2:cling?1.25:dangle?1:kind==='exit'?-1-(a.reach||0):0;
    attr.action.setXYZW(i,acting.x,acting.y+(puff?.65*inflate:0),state,inflate);
    if(a.rare&&!dangle&&!carried&&!focus&&!a.gag&&!teeter&&mode!=='done')habit(a.rare,f,attr,i);
    if((mode==='fall'&&a.age>.21)||mode==='return'||mode==='float'){
      const k=mode==='float'?ease(a.age*3):mode==='return'?clamp((1.6-a.age)*3,0,1):ease((a.age-.21)*4);
      dummy.rotation.set(.06*Math.sin(t*5),f,.14*Math.sin(f*4));dummy.scale.set(.001*k,.001*(.5+.5*k),.001*k);
      dummy.updateMatrix();seeds.setMatrixAt(seeds.count++,dummy.matrix);
    }
  }
  return s=>{
    for(const m of meshes) m.count=0;
    seeds.count=0;
    const l=s.layout,world=s.world,map=world.map;
    if(s.phase==='crossing'&&prepared!==s.track){
      const next=visitor(l.trip+1,world.villages[(map+1)%6]);
      if(next)costume(next);
      prepared=s.track;
    }
    if(map===0)recess.value.set(1.2,.62,.18,l.depth+.262);
    if(map===1)recess.value.set(1.25,.65,.218,l.depth+.257);
    if(map===2)recess.value.set(1.2,.62,.21,l.depth+.262);
    if(map===3)recess.value.set(1.2,.66,.18,l.depth+.262);
    if(map===4)recess.value.set(1.2,.62,.19,l.depth+.262);
    if(map===5)recess.value.set(1.2,.62,.18,l.depth+.262);
    if(s.deep)recess.value.w+=.48;
    for(const a of s.folk){
      if(a.inside||a.mode==='plank'&&!s.ship.scale||a.p.z>l.depth&&(!s.reveal||s.eye.z>l.depth))continue;
      const size=(.96+.065*Math.sin(a.seed))*(a.mode==='aboard'?s.ship.scale:1);
      if(size>.001)put(s,a.type,a.p,a.yaw,size,a,a.id);
    }
    const residents=world.villages[map].residents;
    if(!s.deep&&s.reveal&&residents.length>=3 && s.eye.z<l.depth&&world.time>=residents[2].ready){
      const walk=routes[map]??=outing(map);
      for(let i=0;i<3;i++){
        // A porch guest can't also be on the outing. Use the next
        // neighbour in arrival order once they are through the door.
        const person=residents[i].rare?residents[3]:residents[i];
        if(!person||world.time<person.ready)continue;
        neighbour.spec=species[person.type];
        if(!walk(s,i,neighbour,point))continue;
        put(s,person.type,point,neighbour.yaw,(.96+.065*Math.sin(person.seed))*neighbour.size,
          neighbour,person.id,person.pack);
      }
    }
    for(const m of meshes){
      m.visible=!!m.count;if(!m.count) continue;
      detailRange(m.geometry,s.ship.scale?m.nearest:0);
      // The animated arms, cap and gear can extend outside the rest
      // pose. Bound the batch for both eyes, even on the moving ship.
      m.computeBoundingSphere();m.boundingSphere.radius+=.075;
      m.frustumCulled=true;
      m.instanceMatrix.needsUpdate=true;
      const attr=m.geometry.attributes;
      attr.stepPose.needsUpdate=attr.gesture.needsUpdate=attr.balance.needsUpdate=attr.gait.needsUpdate=true;
      attr.costume.needsUpdate=attr.action.needsUpdate=true;
    }
    seeds.visible=!!seeds.count;seeds.instanceMatrix.needsUpdate=true;
  };
}
