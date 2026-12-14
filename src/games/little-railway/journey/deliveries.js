import {Group,MathUtils,Vector3} from 'three';
import {mouse} from './balloon.js';

const ease=MathUtils.smoothstep;
const arc=u=>Math.sin(Math.PI*u);
function hop(item,from,to,u,h){
  item.position.lerpVectors(from,to,u);
  item.position.y+=h*arc(u);
}

export function moth({part,note,puff}){
  const item=part('Parcel'),courier=part('Postmaster');
  const wings=[part('LeftWing',courier),part('RightWing',courier)];
  const house=part('PostHouse'),windows=part('LitWindows',house);
  const target=new Vector3(),door=new Vector3();
  let delivered;
  function flutter(t){
    wings.forEach((wing,i)=>wing.rotation.z=(i?1:-1)*(.35+.72*Math.sin(37*t)));
  }
  return {
    item,atWharf:true,
    setup(site){
      target.copy(site.deck);
      target.y+=.062;
      item.rotation.set(0,0,0);
      courier.rotation.set(0,0,0);
      house.visible=windows.visible=delivered=false;
      courier.visible=item.visible=true;
      return target;
    },
    arrive(){note(784,1046,.36)},
    wait(t,mode,glow){
      const u=ease(t,0,.73);
      courier.position.copy(target);
      courier.position.x+=.15*(1-u);
      courier.position.y+=.069+.2*(1-u)+.012*Math.sin(5*t);
      courier.scale.setScalar(u);
      courier.rotation.z=.13*Math.sin(4*t);
      flutter(t);
      item.scale.setScalar(u);
      if(mode==='arrive'||mode==='invite'){
        item.position.copy(courier.position);
        item.position.y-=.069;
      }
      glow(courier.position.x,courier.position.y,courier.position.z,.061);
    },
    resolve(hit){note(880,hit?1320:330,.39)},
    send(t,hit,seat,from){
      const u=ease(t,0,hit?.65:1.55);
      flutter(t);
      courier.position.copy(target);
      courier.position.y+=.069+.24*u;
      courier.position.x+=.14*arc(u);
      courier.scale.setScalar(1-ease(u,.66,1));
      if(hit){
        hop(item,from,seat,u,.11);
        courier.rotation.z=.4*arc(u);
      }else{
        // The ribbon snags. The parcel turns the postmaster upside down.
        courier.rotation.z=-Math.PI*2*ease(u,.12,.86);
        item.position.set(0,-.069,0).applyQuaternion(courier.quaternion).add(courier.position);
        item.position.lerp(from,1-ease(u,0,.16));
        item.rotation.z=courier.rotation.z;
        item.scale.copy(courier.scale);
      }
      if(u===1)courier.visible=false;
      return u===1;
    },
    ride(seat,car){
      item.position.copy(seat);
      item.quaternion.copy(car.quaternion);
    },
    payoff(t,seat,wharf,glow){
      house.visible=true;
      house.position.copy(wharf);
      house.position.x-=.26;
      house.position.y+=.24+.01*Math.sin(4*t);
      house.scale.setScalar(ease(t,0,.43)*(1-ease(t,2.65,3.25)));
      door.copy(house.position);
      door.y+=.022;
      door.z+=.061;
      const u=ease(t,.48,1.6);
      hop(item,seat,door,u,.15);
      item.rotation.set(0,2*Math.PI*u,0);
      item.scale.setScalar(1-ease(u,.81,1));
      if(u===1){
        if(!delivered){
          delivered=true;
          note(988);note(1318,1318,.53,.18);
          const chimney=house.position.clone().add(new Vector3(.049,.15,-.023));
          puff(chimney,0,true);
        }
        windows.visible=true;
        for(const x of [-.041,.041])glow(door.x+x,door.y+.027,door.z,.098*house.scale.x);
      }
      return t>=3.25;
    }
  };
}

export function stationVisit({root,source,part,note}){
  const building=new Group();
  root.add(building);
  part('Halt',building);
  const awning=part('Shelter',building);
  const {body:item,right,left,face}=mouse(root,source);
  const friend=mouse(root,source,true);
  const hanky=part('Hanky',friend.right);
  hanky.position.set(.009,-.016,.006);
  hanky.rotation.z=Math.PI;
  const target=new Vector3(),exit=new Vector3();
  let yaw;
  return {
    item,atWharf:true,
    setup(site,track,eye){
      building.position.copy(site.deck);
      yaw=eye?Math.atan2(eye.x-site.deck.x,eye.z-site.deck.z):0;
      building.rotation.y=yaw;
      target.set(0,0,.022).applyQuaternion(building.quaternion).add(site.deck);
      item.rotation.set(0,yaw,0);
      friend.body.visible=false;
      building.visible=true;
      left.rotation.z=0;
      return target;
    },
    arrive(){note(622);note(831,831,.32,.21)},
    wait(t,mode){
      building.scale.setScalar(ease(t,0,.39));
      awning.scale.y=ease(t,.24,.68);
      item.scale.setScalar(ease(t,.42,.73));
      if(mode==='arrive'||mode==='invite'){
        item.position.copy(target);
        item.position.y+=.012*Math.max(0,Math.sin(8*t));
      }
      right.rotation.z=1.86+.54*Math.sin(t*12);
      face.rotation.x=-.3+.12*Math.sin(t*5);
    },
    resolve(hit){note(660,hit?880:330,.31)},
    send(t,hit,seat,from){
      const u=ease(t,0,hit?.65:1.64);
      awning.scale.y=1-ease(u,.38,.73);
      building.scale.setScalar(1-ease(u,.64,1));
      if(hit){
        hop(item,from,seat,u,.13);
        item.scale.setScalar(1-.1*u);
        right.rotation.z=1-u;
      }else{
        // The suitcase takes off first, dragging its owner by one paw.
        left.rotation.z=-2.56*ease(u,0,.3);
        right.rotation.z=1.2+.84*Math.sin(t*25);
        item.rotation.z=.64*arc(u);
        item.position.copy(from);
        item.position.x-=.11*arc(u);
        item.position.y+=.37*ease(u,.22,1);
        item.scale.setScalar(1-ease(u,.66,1));
      }
      if(u===1)building.visible=false;
      return u===1;
    },
    ride(seat,car,t){
      item.position.copy(seat);
      item.quaternion.copy(car.quaternion);
      item.rotateY(Math.PI/2);
      right.rotation.z=.5+.1*Math.sin(8*t);
    },
    payoff(t,seat,wharf){
      const u=ease(t,1.67,2.16),fade=1-ease(t,3,3.56);
      friend.body.visible=true;
      friend.body.position.copy(wharf);
      friend.body.position.x-=.024;
      friend.body.rotation.y=.82;
      friend.body.scale.setScalar(.87*ease(t,0,.35)*fade);
      friend.right.rotation.z=2.53+.54*Math.sin(t*12);
      hanky.rotation.y=.55*Math.sin(t*16);
      exit.copy(wharf);
      exit.x+=.058;
      hop(item,seat,exit,u,.127);
      item.rotation.set(0,-u,0);
      item.scale.setScalar(.9*fade);
      right.rotation.z=2+.53*Math.sin(13*t);
      return t>=3.56;
    }
  };
}
