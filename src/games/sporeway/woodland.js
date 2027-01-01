import { MeshBasicMaterial,EqualStencilFunc,ReplaceStencilOp } from 'three';
import { group } from './craft.js';
import { lilyOcean } from './ocean.js';
import { cloudMap } from './ocean-light.js';
import { bluebellHollow } from './hollow.js';
import { dandelionMeadow } from './meadow.js';
import { honeycombHeights } from './hive.js';
import { lanternGrove } from './grove.js';
import { frostlightLake } from './frost.js';
import { V,ease } from './layout.js';
import { mapFor,nextLevel } from './landscape.js';
import { lonely } from './lonely.js';
import { oneWorld } from '../kit.js';

// One for each entry of `maps`, in the same order.
const worlds=[lilyOcean,honeycombHeights,bluebellHollow,dandelionMeadow,lanternGrove,frostlightLake];

// Is any part of the window at depth z within 75 degrees of the gaze? Each
// eye of the headset sees about 55, so a bank is only left out once it is
// well behind the player. That halves the frame on most crossings.
const probe=V();
function inSight(l,z,eye,gaze){
  if(!gaze)return true;
  const high=Math.max(1.6,l.height+.3),wide=l.radius+.4;
  for(let i=-2;i<=2;i++)for(let j=0;j<=4;j++){
    probe.set(i*wide/2,l.floor+(high-l.floor)*j/4,z).sub(eye);
    if(probe.dot(gaze)>.26*probe.length())return true;
  }
  return false;
}
// Front-facing, parallel apertures in opposite directions cannot overlap
// on a view ray from between them. Each writes ONLY bit 7. Behind either
// portal its whole recessed layer is culled.
function portal(root,l,b,u,alone=false){
  const stage=group(root,0,0,b?l.depth:0);
  if(b) stage.rotation.y=Math.PI;
  const interior=group(stage);
  const mask=new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,stencilRef:128,
    stencilWriteMask:128,stencilZPass:ReplaceStencilOp});
  const test=alone?{}:{stencilWrite:true,stencilRef:128,stencilFunc:EqualStencilFunc,stencilFuncMask:128,stencilWriteMask:0};
  const jobs=[],shown=[];
  // One small part of a world, or all that is left of it.
  function build(map,whole){
    const job=jobs[map]??=worlds[map](stage,interior,l,b,u,mask,test);
    do{
      const {done,value}=job.next();
      if(done){shown[map]=value;if(alone)lonely(interior.children.at(-1),stage.children.at(-1),l,mask)}
    }while(whole&&!shown[map]);
  }
  return {
    // True while there was still something to do.
    prepare(map){
      if(shown[map])return false;
      build(map,false);return true;
    },
    update(s,quality){
      const {map,time}=s.world;
      if(!shown[map])build(map,true);
      shown.forEach((world,i)=>world(i===map,quality,s));
      const k=ease((time-(b?3.06:0))/.78);
      stage.visible=k>.004;
      stage.scale.setScalar(Math.max(.001,k));
      interior.visible=(alone||(b?s.eye.z<l.depth:s.eye.z>0))&&inSight(l,b?l.depth:0,s.eye,s.gaze);
    },
  };
}
export function woodland(root,layout,uniforms){
  // One small noise picture serves every world.
  const u={...uniforms,veil:{value:0},wind:{value:0},cloudy:{value:cloudMap()}};
  const a=portal(root,layout,false,u),b=portal(root,layout,true,u,oneWorld());
  return {update(s,quality,scene){
    u.veil.value=scene.mist;u.wind.value=s.world.wind;
    a.update(s,quality);b.update(s,quality);
    // Once a crossing has its first arrival, the next valley grows a little
    // each frame, so the change never holds one up.
    const next=mapFor(nextLevel(s.level));
    if(s.arrived&&next!==s.world.map)a.prepare(next)||b.prepare(next);
  },dispose(){
    u.cloudy.value.dispose();
  }};
}
