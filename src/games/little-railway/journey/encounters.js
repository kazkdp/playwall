import {passage} from './passage.js';
import {skyFamily} from './sky-family.js';
import {water} from './water-tower.js';
import {express} from './sky-visitors.js';
import {moth,stationVisit} from './deliveries.js';
import {Group,Vector3,MathUtils} from 'three';
import {hitch} from './route.js';
import {balloon} from './balloon.js';
import {boarding,brush,deck,landing} from './waystop.js';
import {sheep} from './sheep.js';

const ease=MathUtils.smoothstep;
const stories={sheep,moth,station:stationVisit,whale:skyFamily,express,water};

// Only one active story. Construct all pivot groups before the railway
// installs its shared per-eye window shader, then hide the unused groups.
export function encounters(parent,source,car,sfx,scale,puff,draw=deck(),centre=.3,height=.8){
  const fly=passage(centre,height);
  const balloonRide=balloon(parent,source,car,sfx,scale,fly);
  const scenes={};
  for(const [name,create] of Object.entries(stories)){
    const root=new Group();
    root.name='Waystop '+name;
    root.visible=false;
    parent.add(root);
    function part(name,base=root){
      const mesh=source.getObjectByName(name).clone();
      base.add(mesh);
      return mesh;
    }
    function note(f,f2=f,d=.26,at=0){
      sfx.tone({type:'sine',f,f2,d,at,a:.015,peak:.041});
    }
    scenes[name]={root,...create({root,part,source,note,sfx,puff,fly,car})};
  }
  let active,story,mode,t,age,gesture,accepted,marker;
  let release=0;
  const seat=new Vector3(),wharf=new Vector3(),from=new Vector3();
  function enter(next){
    mode=next;
    age=0;
    if(story?.item)from.copy(story.item.position);
  }
  function plan(round,path,context,fallback){
    if(story)story.root.visible=false;
    const site=round>1&&!fallback?landing(path,context):null;
    active=site&&draw(round,site);
    release=0;
    marker=active?site.stop:undefined;
    balloonRide.plan(path,active==='balloon'?site:null);
    story=scenes[active];
    if(!story){
      enter('quiet');
      return;
    }
    const track=path.at(site.stop-hitch);
    const target=story.setup(site,track,context.eye);
    wharf.copy(path.at(path.drop-hitch));
    wharf.z+=.25;
    wharf.y+=.052;
    wharf.x-=.051;
    story.target=target;
    t=0;
    accepted=false;
    enter('approach');
  }
  // A roughly five-second passing window. Smooth both shoulders of the
  // speed change. The unstaffed express bell is played at full speed.
  function pace(distance,dt){
    if(marker===undefined||story?.express)return 1;
    // Once a passenger is safely aboard there is no reason to crawl
    // past an empty landing. Ease back up to speed over two seconds.
    const aboard=active==='balloon'?balloonRide.mode==='ride':accepted&&active!=='water';
    if(aboard||release)release+=dt;
    return .17+.83*Math.max(ease(Math.abs(distance-marker),.29,.74),ease(release,.5,2.5));
  }
  function advance(dt,state,path,distance,samples,eye,glow){
    if(active==='balloon')return balloonRide.update(dt,state,path,distance,samples,eye,glow);
    if(!story||mode==='done')return;
    const {target,item,express}=story;
    const passed=distance-marker;
    if(mode==='approach'){
      if(state.phase!=='gold'&&state.phase!=='lap')return;
      if(passed<(express?-3.15:-2.15))return;
      story.root.visible=true;
      enter('arrive');
      story.arrive?.();
    }
    t+=dt;
    age+=dt;
    seat.set(0,car.userData.roof?.154:.056,0).applyQuaternion(car.quaternion).add(car.position);
    function invite(){
      gesture=item?boarding(target,seat,scale):brush(target,scale);
      enter('invite');
    }
    function resolve(hit){
      accepted=hit;
      enter(hit?'board':'miss');
      story.resolve(hit);
    }
    if(mode==='arrive'&&age>=(express?2.15:3.05)&&passed>=(express?-1.55:-.25))invite();
    if(mode==='invite'||mode==='carry'){
      if(item){
        const move=gesture(samples,eye,dt);
        if(move.pickup)enter('carry');
        if(move.pos)item.position.lerp(move.pos,1-Math.exp(-dt*24));
        if(move.drop)enter('recover');
        if(move.board)resolve(true);
      }else if(gesture(samples,eye))resolve(true);
      // Once the car has passed, let a lift already in progress finish.
      if(!accepted&&passed>=(express?-.08:mode==='carry'?.30:.21))resolve(false);
    }
    if(mode==='recover'){
      const u=ease(age,0,.64);
      item.position.lerpVectors(from,target,u);
      item.position.y+=.09*Math.sin(u*Math.PI);
      if(u===1){if(passed>=.21)resolve(false);else invite()}
    }
    const waiting=['arrive','invite','carry','recover'].includes(mode);
    if(waiting){
      story.wait(t,mode,glow,seat,car);
      if(mode==='invite'||mode==='carry'){
        glow(target.x,target.y+.035,target.z,.065+.015*Math.sin(t*6));
        if(item){
          const u=t*1.37%1;
          glow(MathUtils.lerp(target.x,seat.x,u),MathUtils.lerp(target.y,seat.y,u)+.06+.08*Math.sin(Math.PI*u),
            MathUtils.lerp(target.z,seat.z,u),.026);
          glow(seat.x,seat.y+.05,seat.z,.066);
        }
      }
      return;
    }
    if(mode==='board'||mode==='miss'){
      if(!story.send(age,accepted,seat,from,glow,passed,car))return;
      enter(accepted?'ride':'done');
      story.root.visible=accepted;
      return !express;
    }
    if(mode==='ride'){
      story.ride(seat,car,t,glow);
      // Meet a wharf-bound delivery on the final approach. The sky
      // effects can begin earlier, once the wagon is through the gate.
      if(story.atWharf?path.drop-distance>1.18:
        distance<path.room+hitch+.65||age<(express?1.8:3.35))return;
      enter('payoff');
    }
    if(mode==='payoff'&&story.payoff(age,seat,wharf,glow)){
      enter('done');
      story.root.visible=false;
    }
  }
  return {plan,update:advance,get active(){return !!active&&this.mode!=='done'},
    pace,get listening(){return this.mode==='invite'||this.mode==='carry'},
    get mode(){return active==='balloon'?balloonRide.mode:mode}};
}
