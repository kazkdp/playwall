import { EqualStencilFunc,Vector4 } from 'three';
import { group } from './craft.js';
import { lilyOcean } from './ocean.js';
import { cloudMap } from './ocean-light.js';
import { bluebellHollow } from './hollow.js';
import { dandelionMeadow } from './meadow.js';
import { honeycombHeights } from './hive.js';
import { lanternGrove } from './grove.js';
import { frostlightLake } from './frost.js';
import { V } from './layout.js';
import { mapFor,nextLevel } from './landscape.js';
import { windowMask,rippleEdge,rimMaterial } from './ripple.js';

// One for each entry of `maps`, in the same order.
const worlds=[lilyOcean,honeycombHeights,bluebellHollow,dandelionMeadow,lanternGrove,frostlightLake];

// Is any part of the window at depth z within 75 degrees of the gaze? Each
// eye sees about 55. Keep a margin when looking along the glass.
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
// Only the arrival bank exists. World generators keep their departure
// branches until the room version has been tried on a headset.
function portal(root,l,u,renderer){
  const stage=group(root,0,0,l.depth),interior=group(stage);
  stage.name='Hidden world';stage.rotation.y=Math.PI;stage.visible=false;
  const iris={value:new Vector4()},mask=windowMask(iris);
  const test={stencilWrite:true,stencilRef:128,stencilFunc:EqualStencilFunc,stencilFuncMask:128,stencilWriteMask:0};
  const jobs=[],shown=[],textures=new Set();
  function* build(map){
    // Each generator owns its opening, even when a developer jump
    // interrupts a partially prepared world. Only the material is shared.
    const view={material:mask};
    const draw=yield* worlds[map](stage,interior,l,true,u,view,test);
    const {opening,front}=view,edge=rippleEdge(opening,iris);
    const materials=new Set(front.children.map(o=>o.material));
    for(const m of materials)rimMaterial(m,iris);
    // The loading pass takes care of the ocean. Upload later generated
    // pictures a frame apart while the player is crossing.
    for(const m of materials)for(const uniform of Object.values(m.uniforms)){
      const tx=uniform.value;
      if(tx?.isTexture&&!textures.has(tx)){
        textures.add(tx);
        if(map&&renderer?.initTexture){yield;renderer.initTexture(tx)}
      }
    }
    return {draw,edge};
  }
  function prepare(map,whole=false){
    if(shown[map])return;
    const job=jobs[map]??=build(map);
    do{
      const {done,value}=job.next();
      if(done){shown[map]=value;jobs[map]=null}
    }while(whole&&!shown[map]);
  }
  let active;
  return {
    update(s,quality){
      const {map,time}=s.world;
      if(!shown[map])prepare(map,true);
      const home=shown[map];
      stage.visible=s.reveal>0;
      interior.visible=stage.visible&&s.eye.z<l.depth&&inSight(l,l.depth,s.eye,s.gaze);
      if(active&&(!stage.visible||active!==home)){active.draw(false,quality,s);active=null}
      if(stage.visible){
        active=home;
        const x=l.sign*s.origin.x,y=s.origin.y-l.y;
        const far=Math.hypot(Math.max(1.05,l.radius+.24)+Math.abs(x),Math.max(l.y-l.floor+y,1.55,l.height-l.y+.22));
        iris.value.set(x,y,s.reveal*(far+.12),time);
        home.edge.visible=s.reveal<1;
        home.draw(true,quality,s);
      }
      if(s.phase==='crossing')prepare(mapFor(nextLevel(s.level)));
    },
    dispose(){
      for(const job of jobs)job?.return();
      u.cloudy.value.dispose();
      u.frozen?.value.dispose();
    },
  };
}
export function woodland(root,layout,uniforms,renderer){
  const u={...uniforms,veil:{value:0},wind:{value:0},cloudy:{value:cloudMap()}};
  const home=portal(root,layout,u,renderer);
  return {update(s,quality){
    u.wind.value=s.world.wind;
    home.update(s,quality);
  },dispose:home.dispose};
}
