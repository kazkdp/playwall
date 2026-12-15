import {Group,MathUtils,Mesh,MeshBasicMaterial,TorusGeometry,Vector3} from 'three';
import {swallow} from './sky-visitors.js';

const ease=MathUtils.smoothstep;
const up=new Vector3(0,1,0);

export function water({root,part,note,sfx,fly,car}){
  const tower=new Group();
  root.add(tower);
  part('Halt',tower);
  const tank=part('Tank',tower),arm=part('Spout',tower),lever=part('Lever',tower);
  const can=part('WaterCan'),surface=part('Water',can),stream=part('Water');
  const {bird,flutter}=swallow(part);
  const target=new Vector3(),tip=new Vector3(),aim=new Vector3(),level=new Vector3();
  const rings=Array.from({length:3},()=>{
    const mesh=new Mesh(new TorusGeometry(.09,.012,6,24),new MeshBasicMaterial({color:0xfff1cc}));
    root.add(mesh);
    return mesh;
  });
  const deck=new Vector3();
  let glug;
  return {
    setup(site,track,eye){
      deck.copy(site.deck);
      tower.position.copy(deck);
      aim.subVectors(track,site.deck);
      aim.y=0;
      aim.normalize();
      arm.position.copy(aim).multiplyScalar(.079);
      arm.position.y=.132;
      arm.rotation.set(-.84,Math.atan2(aim.x,aim.z),0,'YXZ');
      // Keep the lever on the viewer's side, clear of the moving arm.
      const yaw=eye?Math.atan2(eye.x-site.deck.x,eye.z-site.deck.z):0;
      tank.rotation.y=yaw;
      lever.position.set(.064,.069,.068).applyQuaternion(tank.quaternion);
      lever.rotation.set(0,yaw,0,'YXZ');
      if(lever.position.dot(aim)>.067){
        lever.position.set(-.079,.069,.067).applyQuaternion(tank.quaternion);
      }
      target.copy(site.deck).add(lever.position);
      target.y+=.059;
      tower.visible=can.visible=true;
      can.position.copy(track);
      can.position.y+=.056;
      can.rotation.set(0,0,0);
      stream.visible=surface.visible=false;
      bird.visible=true;
      bird.rotation.z=0;
      for(const ring of rings)ring.visible=false;
      glug=false;
      return target;
    },
    arrive(){note(330,493,.37)},
    wait(t,mode,glow,seat,car){
      const size=fly(tower,deck,t/3,-1);
      bird.position.copy(tower.position);
      bird.position.y+=.281*size;
      bird.scale.copy(tower.scale);
      flutter(t);
      can.position.copy(seat);
      can.quaternion.copy(car.quaternion);
      can.scale.setScalar((car.userData.roof?.6:1)*ease(t,0,1.4));
      lever.rotation.x=.21+.19*Math.sin(6*t);
    },
    resolve(hit){
      note(523,392,.2,hit?0:.61);
    },
    send(t,hit,seat,from,glow,passed,car){
      // A quick tip latches the handle until the wagon draws alongside.
      const age=hit?Math.min(t,Math.max(0,(passed+.115)*10)):t-.62;
      const tipDown=ease(age,0,.35);
      const pour=ease(age,.38,1.31);
      const leave=ease(age,1.4,4.37);
      lever.rotation.x=hit?.38+tipDown:1.39*tipDown;
      arm.rotation.x=-.84*(1-tipDown);
      fly(tower,deck,1-leave);
      // The stowaway rides home on the roof if we help. Otherwise it
      // swoops to the handle and gets caught under the falling water.
      bird.position.copy(tower.position);
      bird.position.y+=.281*tower.scale.x;
      bird.scale.copy(tower.scale);
      if(!hit){
        const u=ease(t,0,.62),v=ease(age,1.3,2.26);
        tip.set(0,-.085,.231).applyQuaternion(arm.quaternion).add(arm.position).add(tower.position);
        level.copy(target);
        level.y+=.026-.04*tipDown;
        level.lerp(tip,ease(age,0,.38));
        bird.position.lerp(level,u*(1-ease(age,1.36,2.3)));
        bird.position.y+=.065*Math.sin(Math.PI*u)+.13*Math.sin(Math.PI*v);
        bird.rotation.z=2*Math.PI*v;
      }
      flutter(t);
      if(age>.35&&!glug){
        glug=true;
        sfx.noise({f:1240,f2:530,d:.94,peak:.041});
        for(let j=0;j<4;j++)note(305+64*j,510+65*j,.128,j*.198);
        if(!hit)note(1580,752,.19,.22);
      }
      // The stream stretches between the actual spout tip and the water
      // level in the wagon. This also works on banked or sloping approaches.
      can.position.copy(seat);
      can.quaternion.copy(car.quaternion);
      surface.visible=hit&&pour>0;
      surface.scale.set(30,1,30);
      surface.position.y=.005+.042*pour;
      stream.visible=age>.35&&age<1.34;
      if(stream.visible){
        tip.set(0,-.035,.231).applyQuaternion(arm.quaternion).add(arm.position).add(tower.position);
        if(hit)level.set(0,surface.position.y*can.scale.x,0).applyQuaternion(can.quaternion).add(seat);
        else level.copy(bird.position);
        aim.subVectors(tip,level);
        stream.position.copy(level);
        const r=7+1.5*Math.sin(39*t);
        stream.scale.set(r,aim.length()*500,r);
        stream.quaternion.setFromUnitVectors(up,aim.normalize());
        for(let j=0;j<9;j++){
          const v=(j/9+t*2)%1;
          glow(level.x+.047*Math.sin(9*j)*v,level.y+.057*Math.sin(v*Math.PI),
            level.z+.047*Math.cos(9*j)*v,.013*(1-v));
        }
      }
      if(!hit)can.scale.setScalar((car.userData.roof?.6:1)*(1-ease(age,1.4,2.5)));
      if(leave===1)tower.visible=bird.visible=stream.visible=false;
      return leave===1;
    },
    ride(seat,car,t,glow){
      can.position.copy(seat);
      can.quaternion.copy(car.quaternion);
      glow(seat.x,seat.y+.05,seat.z,.044+.01*Math.sin(9*t));
    },
    payoff(t,seat,wharf,glow){
      can.position.copy(seat);
      can.scale.setScalar((car.userData.roof?.6:1)*(1-ease(t,.11,.57)));
      for(const [i,ring] of rings.entries()){
        const age=t-i*.39;
        if(age<0)continue;
        if(!ring.visible)note(392+130*i,615+130*i,.21);
        ring.visible=true;
        const u=ease(age,0,4);
        ring.position.lerpVectors(seat,wharf,ease(age,0,.72));
        ring.position.y+=.07+.93*u+.075*i;
        ring.position.z-=2.9*u;
        ring.position.x+=(i-1)*.37*u;
        ring.rotation.set(.35*Math.sin(age*3),.32*Math.cos(age*2),age*.2);
        ring.scale.setScalar(ease(age,0,.42)*(.52+1.45*u)*(1-ease(u,.68,1)));
        glow(ring.position.x,ring.position.y,ring.position.z,.12*ring.scale.x);
      }
      return t>=4.8;
    }
  };
}
