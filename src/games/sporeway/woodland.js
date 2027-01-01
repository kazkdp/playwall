import { MeshBasicMaterial,EqualStencilFunc,ReplaceStencilOp } from 'three';
import { group } from './craft.js';
import { lilyOcean } from './ocean.js';
import { cloudMap } from './ocean-light.js';
import { bluebellHollow } from './bluebell-hollow.js';
import { dandelionMeadow } from './dandelion-meadow.js';
import { lanternGrove } from './lantern-grove.js';
import { horizons } from './horizons.js';
import { mossVolume } from './moss.js';
import { V,ease } from './layout.js';

// Is any part of the window at depth z within 75 degrees of the gaze? Each
// eye of the headset sees about 55, so a bank is only left out once it is
// well behind the player. That halves the frame on most crossings.
const probe=V();
export function inSight(l,z,eye,gaze){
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
function portal(root,l,b,u){
  const stage=group(root,0,0,b?l.depth:0);
  if(b) stage.rotation.y=Math.PI;
  const interior=group(stage);
  const mask=new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,stencilRef:128,
    stencilWriteMask:128,stencilZPass:ReplaceStencilOp});
  const test={stencilWrite:true,stencilRef:128,stencilFunc:EqualStencilFunc,stencilFuncMask:128,stencilWriteMask:0};
  const {cloudy,...shared}=u;
  let ocean,lantern,hollow,field;
  return (s,scene,quality)=>{
    const {map,time}=s.world;
    const height=b?scene.destination:scene.departure;
    if(!ocean && map===0)ocean=lilyOcean(stage,interior,l,b,u,mask,test);
    ocean?.(map===0,quality,s);
    // Each later valley is built during the celebration before it.
    if(!lantern && (map===1 || s.level===4 && s.cheer>(b?.22:.06)))
      lantern=lanternGrove(stage,interior,l,b,shared,mask,test);
    lantern?.(map===1,height,quality,s.door);
    if(!hollow && (map===2 || s.level===9 && s.cheer>(b?.32:.09)))
      hollow=bluebellHollow(stage,interior,l,b,shared,mask,test);
    hollow?.(map===2,quality,s);
    if(!field && (map===3 || s.level===14 && s.cheer>(b?.32:.09)))
      field=dandelionMeadow(stage,interior,l,b,shared,mask,test);
    field?.(map===3,height,quality,s);
    const k=ease((time-(b?3.06:0))/.78);
    stage.visible=k>.004;
    stage.scale.setScalar(Math.max(.001,k));
    interior.visible=(b?s.eye.z<l.depth:s.eye.z>0)&&inSight(l,b?l.depth:0,s.eye,s.gaze);
  };
}
export function woodland(root,layout,uniforms){
  const skies=horizons();
  // One small noise volume for moss and stone, one noise picture for the sea.
  const u={...uniforms,...skies.uniforms,growth:{value:mossVolume()},cloudy:{value:cloudMap()}};
  const a=portal(root,layout,false,u),b=portal(root,layout,true,u);
  return {update(s,quality,scene){
    skies.update(s,scene);
    a(s,scene,quality);b(s,scene,quality);
  },dispose(){
    skies.dispose();u.growth.value.dispose();u.cloudy.value.dispose();
  }};
}
