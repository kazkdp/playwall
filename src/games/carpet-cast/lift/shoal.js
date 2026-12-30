import {Vector3,Matrix4,Quaternion} from 'three';
import {school} from '../creatures.js';
import {ease,clamp} from '../placement.js';
import {track} from './layout.js';

// Normalized coordinates across the four rails. Fish, drainage and weave
// all sample this same surface, including the moving pockets under bodies.
export function sag(s,h,x,z){
  const edge=Math.max(0,(1-x*x)*(1-z*z));
  let depth=.29-.065*s.submersion+.021*s.captured.length;
  for(const id of s.captured){
    const f=s.fish[id];
    depth+=.071/(1+13*((x-f.u)**2+(z-f.v)**2));
  }
  return -edge*(h*depth+s.sway)*(1-.73*ease(s.tip));
}

export function onNet(p,s,h,u,v,y=0){
  const a=sag(s,h,u,v)+y,b=h*v;
  return p.set(h*u,a*Math.cos(s.tip)+b*Math.sin(s.tip),
    b*Math.cos(s.tip)-a*Math.sin(s.tip)).add(s.net);
}

// Sweep the fish belly and the cloth in relative motion. Interpolate the
// lateral position at impact, including at low frame rates and on reversals.
export function crosses(f,s,h){
  const x=(f.p.x-s.net.x)/h,z=(f.p.z-s.net.z)/h;
  const gap=f.p.y-f.belly-s.net.y-sag(s,h,x,z),was=f.gap;
  f.gap=gap;
  if(!(s.speed>0&&was>0&&gap<=0&&f.age>.32))return false;
  const t=was/(was-gap);
  const u=(f.prev.x-s.net.x)/h*(1-t)+x*t,v=(f.prev.z-s.net.z)/h*(1-t)+z*t;
  if(Math.max(Math.abs(u),Math.abs(v))>1-.21*f.size/h)return false;
  f.u=u;f.v=v;
  return true;
}

const rates=[.93,1.18,1.18,1.68,.78], offsets=[.26,2.17,2.45,4.35,5.54];
function change(f,state){f.from.copy(f.p);f.age=0;f.state=state;}
function remove(list,id){list.splice(list.indexOf(id),1);}

export function shoal(root,shared,l,s,cue){
  const fish=school(root,shared,['clown','clown','clown','tang','angel','clown']);
  const parent=fish.pop(),h=l.half,o=l.hole;
  const goal=new Vector3(),aim=new Vector3(),zero=new Vector3(),up=new Vector3(0,1,0);
  const mat=new Matrix4(),rot=new Quaternion();
  let cycle=0,greet=0,next=0;
  const welcome=new Vector3();
  Object.defineProperty(s,'fish',{value:fish,enumerable:false});
  parent.basin.value=0;parent.mesh.visible=true;
  parent.p.set(0,0,l.glass-.29);parent.dir.set(0,0,1);
  const size=Math.min(l.width*.326,l.height*.49,.41);
  parent.mesh.scale.setScalar(size);
  function reset(){
    cycle=s.cycle;
    for(const f of fish){
      const i=f.i;
      f.size=h*(i===0?.69:i===4?.58:.642);
      f.belly=f.size*(i===4?.272:.19);
      f.motion.x=i*1.47;f.mesh.visible=true;f.mesh.scale.setScalar(f.size);
      f.basin.value=1;f.gap=-1;
      f.dir.set(i%2?-1:1,0,.4);
      f.clock=offsets[i]+(cycle-1)*(i===2?1.34:1.22);
      f.p.set(o.x+o.sx*.8+h*Math.sin(f.clock),o.y-.8-i*.15,o.z+o.sz*.8);
      change(f,'arrive');
    }
  }
  function animate(f,dt,drive,attention,smile){
    if(aim.lengthSq()>.0000001)f.dir.lerp(aim.normalize(),1-Math.exp(-dt*9)).normalize();
    mat.lookAt(f.dir,zero,up);rot.setFromRotationMatrix(mat);
    f.mesh.quaternion.slerp(rot,1-Math.exp(-dt*19));
    f.motion.set(f.motion.x+(7+12*drive)*dt,drive,smile,attention);
  }
  function swim(f,dt){
    const i=f.i;
    f.clock+=dt*rates[i]*(1+.23*Math.sin(f.clock*2.1+i));
    const a=f.clock,assist=s.misses>=2?1-.45*s.submersion:1;
    const x=(i===0?1.08:i===4?1.41:1.29)*Math.sin(a)*assist;
    const z=(i===0?.44*Math.cos(a):i===3?1.14*Math.cos(a*1.48):
      i===4?.87*Math.sin(a*1.61):.55*Math.cos(a)+(i===1?.34:-.34))*assist;
    const depth=.078+.032*(1+Math.sin(2*a+i))+.014*Math.min(1,Math.abs(s.speed));
    goal.set(o.x+h*x,o.y-depth,o.z+h*z);
    if(f.state==='arrive'){
      f.p.lerpVectors(f.from,goal,ease(f.age/(1.45+i*.22)));
      if(f.age>=1.45+i*.22)change(f,'swim');
    }else{
      f.p.lerp(goal,1-Math.exp(-dt*6.4));
      for(const g of fish){
        if(g===f||g.state!=='swim')continue;
        aim.subVectors(f.p,g.p);aim.y=0;
        const d=aim.length();
        if(d<h*.52)f.p.addScaledVector(aim.normalize(),(h*.52-d)*Math.min(.5,dt*12));
      }
      if(crosses(f,s,h)){
        s.captured.push(i);change(f,'net');cue('scoop',f.p);
      }
    }
    aim.subVectors(f.p,f.prev);
    if(s.submersion>.4)aim.y+=.03*dt*Math.cos(a);
  }
  function ride(f,dt){
    if(s.speed<0&&s.net.y<o.y-.151){
      remove(s.captured,f.i);change(f,'swim');f.gap=-1;return;
    }
    const out=f.state==='pour';
    if(out){
      const q=ease(f.age/.47);
      f.u=f.startU*(1-q);f.v=f.startV+(-1-f.startV)*q;
      if(q===1){
        onNet(f.p,s,h,0,-1,f.belly+.02);
        remove(s.captured,f.i);s.slide.push(f.i);
        change(f,'slide');cue('slide',f.p);f.basin.value=0;
      }
    }else{
      const k=dt*2.2;
      f.u*=1-k;f.v+=(s.tip>0?-.17-f.v:-f.v)*k;
      for(const id of s.captured){
        if(id===f.i)continue;
        const g=fish[id],x=f.u-g.u,z=f.v-g.v,d=Math.hypot(x,z);
        const push=Math.max(0,.671-d)*Math.min(.52,dt*19)/Math.max(.001,d);
        f.u+=x*push;f.v+=z*push;
      }
      f.u=clamp(f.u,-.66,.66);f.v=clamp(f.v,-.665,.665);
    }
    onNet(f.p,s,h,f.u,f.v,f.belly+(out?.02*ease(f.age/.47):.002));
    if(out)aim.set(0,-.56,-1);
    else aim.set(f.u>.06?-1:1,.24,.73+.2*Math.cos(s.time*3+f.i));
  }
  function deliver(f){
    const q=f.age/(.74+Math.min(1,l.inlet.z)*.48);
    const t=clamp(q),u=t*(.48+.52*t);
    // The lip overhangs the head of the trough. Start directly below the
    // lip and blend out the short free fall before following the current.
    const v=(l.inlet.z-f.from.z)/(l.inlet.z-l.exit.z);
    track(goal,l,v+(1-v)*u);
    goal.y+=f.belly*.8;
    goal.x+=l.trough*.23*Math.sin(u*6+f.i)*Math.sin(u*Math.PI);
    f.p.copy(goal);
    f.p.y+=(f.from.y-goal.y)*(1-ease(q*4.1));
    aim.subVectors(f.p,f.prev);
    if(q>=1&&f.p.z+f.size*.53<l.glass){
      remove(s.slide,f.i);change(f,'home');s.rescued++;
      if(f.i<3)s.babies++;
      greet=.89;welcome.copy(f.p);cue('enter',f.p);
    }
  }
  function home(f){
    const a=s.time*1.09+f.i*1.257,b=s.phase==='reunion'?s.elapsed:0;
    const gather=ease(b/.8),away=ease((b-3.72)/2.36);
    goal.set(l.width*(.344-.096*gather)*Math.sin(a),
      l.height*(.237*Math.cos(a)+.053*Math.sin(a*3+b*4)),
      l.glass-.426-.19*Math.cos(a)+gather*.113-away*6);
    f.p.lerpVectors(f.from,goal,ease(f.age/1.27));
    f.mesh.scale.setScalar((f.size+(.51*size-f.size)*ease(f.age))* (1-ease((b-5)/1.1)));
    aim.subVectors(f.p,f.prev);aim.z+=.003;
  }
  function step(dt){
    if(s.cycle!==cycle)reset();
    if(s.phase==='delivering'&&s.time>=next){
      let first=null;
      for(const id of s.captured){
        const f=fish[id];
        if(f.state==='net'&&(!first||f.v<first.v))first=f;
      }
      if(first){change(first,'pour');first.startU=first.u;first.startV=first.v;next=s.time+.53;}
    }
    for(const f of fish){
      f.prev.copy(f.p);f.age+=dt;
      if(f.state==='arrive'||f.state==='swim')swim(f,dt);
      else if(f.state==='net'||f.state==='pour')ride(f,dt);
      else if(f.state==='slide')deliver(f);
      else home(f);
      animate(f,dt,f.state==='net'?.22:clamp(f.p.distanceTo(f.prev)/dt*2,.25,.9),s.submersion,.26);
    }
    greet=Math.max(0,greet-dt);
    const g=ease(greet/.73),joy=s.phase==='reunion'?Math.sin(s.elapsed*4)*.09:0;
    goal.set(.24*l.width*Math.sin(.82*s.time)*(1-g)+welcome.x*g,
      .066*Math.sin(s.time*2)+l.exit.y*g*.5+joy,l.glass-.29-.08*Math.cos(s.time));
    parent.p.lerp(goal,1-Math.exp(-dt*7));
    aim.set(.71*Math.cos(s.time*.82)*(1-g),-.38*(1-g)+joy,1);
    if(g>0)aim.lerp(goal.subVectors(welcome,parent.p).normalize(),g*.81);
    animate(parent,dt,.27+g*.46,1,-.8+.31*s.babies+.78*g);
  }
  return {step,fish,parent};
}
