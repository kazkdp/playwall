import * as T from 'three';
import { clamp, far, surface } from './layout.js';
import { instances, pile, wet } from './optics.js';

// The golden bottle. Paper bursts out of it on the stairs and rains into the
// room from the top of the opening. On the stairs it stays until the wash, in
// the room it is gone after a few seconds.
const papers=[0xff2e63,0xffc400,0x1fb6ff,0x3ddc55,0xff7a00,0xb44dff,0xffffff,0xffb91e];
const turn=new T.Quaternion(), euler=new T.Euler(), at=new T.Vector3();

function sheets(n,random,ground,wall){
  const pos=new Float32Array(3*n),vel=new Float32Array(3*n),life=new Float32Array(n),down=new Uint8Array(n),fresh=new Uint8Array(n),spin=new Float32Array(n);
  let next=0,used=0,awake=0;
  function burst(count,place){
    for(let j=0;j<count;j++){
      const i=next++%n,k=3*i;
      place(pos,vel,k,j);
      life[i]=1e6;down[i]=0;fresh[i]=1;spin[i]=random()*40;used=Math.max(used,i+1);
    }
    awake=Math.max(awake,9);
  }
  function update(dt){
    if(awake<=0)return;
    awake-=dt;
    for(let i=0;i<used;i++)if(life[i]>0&&!(down[i]&&life[i]>9)){
      const k=3*i, a=spin[i];
      fresh[i]=1;life[i]-=dt;
      if(down[i])continue;
      // Air stops paper almost at once. Then it flutters down.
      const drag=Math.min(1,dt*(vel[k+1]>-.4?2.4:5));
      const sway=.34*Math.sin(a*.55+i);
      vel[k]+=(sway-vel[k])*drag;vel[k+2]+=(.3*Math.cos(a*.4+2*i)-vel[k+2])*drag;
      vel[k+1]+=(-.42-.2*(i%5)/4-vel[k+1])*drag-(vel[k+1]>0?2.6*dt:0);
      spin[i]+=dt*(5+i%6);
      pos[k]+=vel[k]*dt;pos[k+1]+=vel[k+1]*dt;pos[k+2]+=vel[k+2]*dt;
      wall?.(pos,vel,k);
      const floor=ground(pos,k,i);
      if(pos[k+1]<floor){pos[k+1]=floor;down[i]=1;if(!wall)life[i]=.8;}
    }
  }
  function draw(batch){
    return pile(n,()=>used,fresh,i=>{
      const k=3*i, size=clamp(life[i]*2);
      if(down[i]&&life[i]>9)fresh[i]=0;
      if(!(life[i]>0)){fresh[i]=0;batch.hide(i);return;}
      const a=spin[i];
      if(down[i])euler.set(.12*Math.sin(i),a,.12*Math.cos(3*i));else euler.set(a,.7*a+i,.5*Math.sin(a));
      batch.set(i,at.fromArray(pos,k),turn.setFromEuler(euler),.0085*size,1,.0125*size,papers[i%papers.length]);
    });
  }
  return {pos,life,down,burst,update,draw,wake(){awake=Math.max(awake,3);},
    clear(){life.fill(0);fresh.fill(1);awake=0;},get count(){let c=0;for(let i=0;i<used;i++)if(life[i]>0)c++;return c;}};
}
export function confetti(s){
  const {L,random}=s, between=(a,b)=>a+(b-a)*random();
  const stairs=sheets(300,random,(pos,k,i)=>surface(L,clamp(-pos[k+2],0,far)).y+.004+.0007*(i%6),(pos,vel,k)=>{
    const x=clamp(pos[k],L.min+.01,L.max-.01),z=clamp(pos[k+2],-far+.02,-.01);
    if(x!==pos[k]){pos[k]=x;vel[k]*=-.3;}
    if(z!==pos[k+2]){pos[k+2]=z;vel[k+2]*=-.3;}
  });
  // Metres of the room. The floor is as far as it falls.
  const room=sheets(170,random,()=>L.floor+.01);
  function celebrate(p){
    stairs.burst(190,(pos,vel,k)=>{
      const a=random()*2*Math.PI,u=random()**.6*1.9;
      pos[k]=p.x;pos[k+1]=p.y+.06;pos[k+2]=p.z;
      vel[k]=Math.cos(a)*u;vel[k+1]=between(1.4,4.6);vel[k+2]=Math.sin(a)*u+.5;
    });
    room.burst(130,(pos,vel,k)=>{
      pos[k]=between(L.left,L.unit);pos[k+1]=L.top+between(-.02,.03);pos[k+2]=L.glassZ+.06;
      vel[k]=between(-1.2,1.2);vel[k+1]=between(.6,2.2);vel[k+2]=between(.8,3.4);
    });
  }
  function wash(d){
    for(let i=0;i<stairs.life.length;i++)if(stairs.life[i]>9&&-stairs.pos[3*i+2]<d){stairs.life[i]=.5*random();stairs.wake();}
  }
  return {celebrate,wash,stairs,room,update(dt){stairs.update(dt);room.update(dt);},clear(){stairs.clear();room.clear();}};
}
export function confettiView(root,court,s){
  const paper=()=>new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
  const shade='c=tint*(.7+.34*abs(light))+.25*spec;';
  const a=instances(court,paper(),wet('',shade,1,true,true),s.party.stairs.life.length,'Confetti');
  const b=instances(root,paper(),wet('',shade,1,false,true),s.party.room.life.length,'Room confetti');
  const one=s.party.stairs.draw(a), two=s.party.room.draw(b);
  return ()=>{one([a]);two([b]);};
}
