import {hitch} from './route.js';
import {Group,Vector3,MathUtils} from 'three';
import {boarding} from './waystop.js';

const ease=MathUtils.smoothstep;
const arc=u=>Math.sin(Math.PI*u);

export function mouse(parent,source,friend=false){
  const body=new Group();
  body.name=friend?'Pip':'Pippin';
  parent.add(body);
  const add=name=>{
    const mesh=source.getObjectByName(name).clone();
    body.add(mesh);
    return mesh;
  };
  const coat=add('Coat'),face=add('Face'),cap=add('Cap'),left=add('Port'),right=add('Wave');
  face.attach(cap);
  if(friend){
    coat.material=coat.material.clone();
    coat.material.color.setRGB(1,.56,1.5);
    cap.visible=false;
  }else left.attach(add('Valise'));
  return {body,face,left,right,cap};
}

// Everything lives under the moving train's per-eye pane clip. No second
// world, clock or physics body for the passenger while crossing the glass.
export function balloon(parent,source,car,sfx,scale,cross){
  const group=new Group();
  group.name='Balloon Halt';
  group.visible=false;
  parent.add(group);
  const [ship,halt,chute,watch]=['Balloon','Halt','Chute','Watch'].map(name=>{
    const mesh=source.getObjectByName(name).clone();
    group.add(mesh);
    return mesh;
  });
  const {body,face,left,right,cap}=mouse(group,source);
  const friend=mouse(group,source,true);
  const seat=new Vector3(),from=new Vector3(),dock=new Vector3(),jump=new Vector3();
  const chime=(f,f2=f,d=.22)=>sfx.tone({type:'sine',f,f2,d,a:.014,peak:.042});
  let site,mode,age,elapsed,gesture,arrival;
  function enter(name){
    mode=name;
    age=0;
    from.copy(body.position);
  }
  function plan(path,selected){
    group.visible=false;
    site=selected;
    enter(site?'approach':'quiet');
    if(site){
      dock.copy(path.at(path.drop-hitch));
      dock.y+=.052;
      dock.z+=.243;
      dock.x-=.059;
      halt.position.copy(site.deck);
      elapsed=0;
      arrival=0;
      friend.body.rotation.z=friend.left.rotation.y=friend.right.rotation.y=0;
      halt.visible=ship.visible=true;
    }

  }
  function resetGesture(){
    gesture=boarding(site.deck,seat,scale);
  }
  function fly(to,u,height){
    body.position.lerpVectors(from,to,u);
    body.position.y+=height*arc(u);
  }
  function update(dt,state,path,distance,samples,eye,glow){
    if(!site||mode==='done')return;
    if(mode==='approach'){
      if(state.phase!=='lap'&&state.phase!=='gold')return;
      if(distance<site.stop-2.35)return;
      group.visible=true;
      enter('arrive');
      sfx.noise({f:320,f2:870,d:.76,peak:.04});
    }
    elapsed+=dt;
    age+=dt;
    const t=elapsed,{deck,lift}=site;
    const wave=Math.sin(t*14);
    const riding=car.userData.roof?.4:.91;
    seat.set(0,car.userData.roof?.154:.056,0).applyQuaternion(car.quaternion).add(car.position);
    const passed=distance-site.stop;
    // The balloon brings the little floating jetty with it, then flies
    // home empty. Pippin can still wave while the engine is approaching.
    const landing=Math.min(1,t/3.2),away=MathUtils.clamp((t-3.91)/3.79,0,1);
    const size=cross(ship,deck,landing-away,-1);
    // Keep the crown within the pane as the basket crosses the sill.
    ship.scale.multiplyScalar(.83);
    ship.position.y-=.105*(1-landing+away);
    ship.position.y+=.006+.029*Math.sin(3*t)*(1-landing+away);
    ship.rotation.z=.09*Math.sin(3*t)*(1-landing+away);
    ship.rotation.y=.31*Math.sin(1.6*t);
    ship.visible=size>0;
    if(mode==='arrive'&&t<3.2){
      halt.position.copy(ship.position);halt.position.y-=.008;
      halt.scale.setScalar(size);
    }else if(mode==='ride'||mode==='farewell'){
      cross(halt,deck,1-ease(age,0,2.7));
    }else if(mode==='reunion')halt.visible=false;
    else{
      halt.position.copy(deck);
      halt.scale.setScalar(1);
    }
    chute.visible=watch.visible=friend.body.visible=false;
    body.scale.setScalar(1);
    body.rotation.set(0,eye?Math.atan2(eye.x-deck.x,eye.z-deck.z):0,0);
    const look=eye&&mode==='invite'?MathUtils.clamp(Math.atan2(eye.y-deck.y,
      Math.hypot(eye.x-deck.x,eye.z-deck.z)),0,.53):.16;
    face.rotation.set(-look+.05*Math.sin(t*4),.13*Math.sin(t*3),0);
    left.rotation.z=0;
    right.rotation.set(0,0,.12,'YXZ');
    cap.position.y=.035;

    if(mode==='arrive'){
      const u=ease(t,3.1,3.89);
      body.position.lerpVectors(ship.position,deck,u);
      body.position.y+=.007*(1-u)+.122*arc(u);
      body.position.z+=.099*arc(u);
      body.scale.setScalar(u===1?1:size);
      if(u===1){
        right.rotation.z=1.9+.52*wave;
        body.position.y+=.018*Math.max(0,Math.sin(t*6));
      }
      if(u===1&&passed>=-.25){
        chime(660,880);
        enter('invite');
        resetGesture();
      }
    }else if(mode==='invite'||mode==='carry'){
      const result=gesture(samples,eye,dt);
      if(mode==='invite'){
        body.position.copy(deck);
        const bounce=Math.max(0,Math.sin(age*6))**2;
        body.position.y+=.033*bounce;
        cap.position.y+=.007*bounce;
        right.rotation.z=1.93+.54*wave;
        if(result.pickup){
          enter('carry');
          chime(740,987);
        }
      }else{
        if(result.pos)body.position.lerp(result.pos,1-Math.exp(-dt*25));
        right.rotation.z=1.08;
        if(result.board){
          enter('board');
          chime(880,1175);
        }else if(result.drop){
          enter('recover');
          chime(760,390,.36);
        }
      }
      if(passed>=(mode==='carry'?.3:.21)&&mode!=='board'){
        if(mode==='carry'||mode==='recover')enter('recover');
        else enter('watch');
      }
    }else if(mode==='recover'){
      const u=ease(age,0,.84);
      fly(deck,u,.112);
      chute.visible=true;
      chute.position.copy(body.position);
      chute.scale.setScalar(ease(age,0,.16)*(1-ease(age,.62,.84)));
      if(u===1){
        enter(passed>=.21?'watch':'invite');
        resetGesture();
      }
    }else if(mode==='watch'){
      body.position.copy(deck);
      const check=ease(age,0,.22)*(1-ease(age,.65,.9));
      const shrug=arc(ease(age,.75,1.24));
      face.rotation.x+=.68*check;
      face.rotation.z=.32*shrug;
      right.rotation.z=1.13*check+1.45*shrug;
      left.rotation.z=-.68*shrug;
      watch.visible=true;
      watch.scale.setScalar(check);
      watch.position.set(.032,.042,.029).applyQuaternion(body.quaternion).add(deck);
      watch.rotation.copy(body.rotation);
      if(age-dt<.22&&age>=.22)chime(1180,1180,.08);
      if(age-dt<.49&&age>=.49)chime(920,920,.08);
      if(age>=1.24){
        enter('farewell');
        sfx.noise({f:1750,f2:460,d:.28,peak:.042});
        chime(392,1046,.54);
        return true;
      }
    }else if(mode==='farewell'){
      // A gust catches the chute. The valise stays in the mouse's paw.
      const u=ease(age,0,3.75);
      cross(body,deck,1-u,-1);
      body.position.x+=.098*Math.sin(u*Math.PI*2);
      body.position.y+=(.13+lift*.16)*arc(Math.min(1,u*2));
      body.rotation.z=.28*Math.sin(8*age);
      right.rotation.z=2+.65*wave;
      chute.visible=true;
      chute.position.copy(body.position);
      chute.scale.setScalar(ease(age,.05,.3)*body.scale.x);
      if(u===1)finish();
    }else if(mode==='board'){
      const u=ease(age,0,.45);
      fly(seat,u,.115);
      body.scale.setScalar(MathUtils.lerp(1,riding,u));
      if(u===1){
        chime(1318,1318,.38);
        enter('ride');
        return true;
      }
    }else if(mode==='ride'||mode==='reunion'){
      const remaining=path.drop-distance;
      if(mode==='ride'){
        body.position.copy(seat);
        body.quaternion.copy(car.quaternion);
        body.rotateY(Math.PI/2);
        body.scale.setScalar(riding);
        right.rotation.z=1.52+.52*wave;
        if(remaining<1.18){
          if(!arrival)chime(784,988,.36);
          arrival+=dt;
        }
        if(remaining<=.19){
          jump.copy(dock);
          jump.x+=.054;
          enter('reunion');
        }
      }
      if(arrival){
        const other=friend.body;
        other.visible=true;
        other.position.copy(dock);
        other.position.x-=.023;
        const run=ease(arrival,0,.93);
        other.position.z-=.27*(1-run);
        other.position.x-=.19*(1-run);
        other.position.y+=.023*Math.max(0,Math.sin(9*arrival));
        other.rotation.y=1.04;
        other.scale.setScalar(.87*ease(arrival,0,.34));
        friend.right.rotation.z=1.94+.47*wave;
        friend.left.rotation.z=-1.7;
        glow(dock.x,dock.y+.07,dock.z,.099);
      }
      if(mode==='reunion'){
        const u=ease(age,0,.49),run=ease(age,.49,.91);
        fly(jump,u,.13);
        body.position.x-=.038*run;
        body.position.y+=.013*Math.abs(Math.sin(run*2*Math.PI));
        body.rotation.y=-1.2*run;
        body.scale.setScalar(MathUtils.lerp(riding,.91,u));
        right.rotation.z=1.53;
        const hug=ease(age,.83,1.04);
        friend.body.position.y=dock.y;
        friend.right.rotation.z=1.53;
        body.rotation.z=.18*hug;
        friend.body.rotation.z=-.18*hug;
        right.rotation.y=friend.right.rotation.y=-1.16*hug;
        friend.left.rotation.y=1.16*hug;
        if(age-dt<.91&&age>=.91){
          chime(988);
          sfx.tone({f:1318,at:.13,d:.54,peak:.045});
        }
        for(let i=0;i<7;i++){
          const v=ease(age,.9+i*.066,1.68+i*.066);
          if(v>0&&v<1)glow(dock.x+.11*Math.sin(5*i)*v,dock.y+.08+.18*v,dock.z,.028*arc(v));
        }
        // After the hug they walk away side by side towards the lights.
        const home=ease(age,2.05,4.35);
        for(const passenger of [body,friend.body]){
          passenger.position.z-=.44*home;
          passenger.position.x-=.29*home;
          passenger.position.y+=.016*Math.abs(Math.sin(6*Math.PI*home));
          passenger.rotation.y=MathUtils.lerp(passenger.rotation.y,-2.6,ease(home,0,.24));
          passenger.scale.multiplyScalar(1-ease(home,.68,1));
        }
        if(home===1)finish();
      }
    }
    if(mode==='invite'||mode==='carry'){
      const u=t*1.45%1;
      glow(deck.x,deck.y+.04,deck.z,.056+.014*wave);
      glow(seat.x,seat.y+.057,seat.z,.071);
      glow(MathUtils.lerp(deck.x,seat.x,u),MathUtils.lerp(deck.y,seat.y,u)+.065+.064*arc(u),
        MathUtils.lerp(deck.z,seat.z,u),.025*arc(u));
    }
  }
  function finish(){
    group.visible=false;
    enter('done');
  }
  return {plan,update,get mode(){return mode}};
}
