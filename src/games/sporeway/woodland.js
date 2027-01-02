import { EqualStencilFunc,Vector4 } from 'three';
import { group } from './craft.js';
import { lilyOcean } from './ocean.js';
import { cloudMap } from './ocean-light.js';
import { bluebellHollow } from './hollow.js';
import { dandelionMeadow } from './meadow.js';
import { honeycombHeights } from './hive.js';
import { lanternGrove } from './grove.js';
import { frostlightLake } from './frost.js';
import { village } from './village.js';
import { passage } from './bank.js';
import { V } from './layout.js';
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
// A visit owns both halves of its window. Mirrors reuse the prepared meshes.
function portal(root,l,u,renderer){
  const stage=group(root,0,0,l.depth),interior=group(stage);
  stage.name='Hidden world';stage.rotation.y=Math.PI;stage.visible=false;
  const iris={value:new Vector4()},mask=windowMask(iris);
  const test={stencilWrite:true,stencilRef:128,stencilFunc:EqualStencilFunc,stencilFuncMask:128,stencilWriteMask:0};
  const jobs=[],shown=[],views=[],textures=new WeakSet();

  function retire(i){
    jobs[i]?.return();
    const view=views[i],owned=new Set();
    for(const part of [view.opening.parent,view.front]){
      part.removeFromParent();
      part.traverse(o=>{
        if(o.geometry)owned.add(o.geometry);
        if(o.material&&o.material!==mask)owned.add(o.material);
      });
    }
    // Texture uniforms belong to the shared sky and live until dispose.
    for(const resource of owned)resource.dispose();
    views[i]=jobs[i]=shown[i]=null;
  }
  function* build(map,world){
    // Each generator owns its opening, even when a developer jump
    // interrupts a partially prepared world. Only the material is shared.
    const view=views[map]={material:mask};
    const draw=yield* worlds[map%6](stage,interior,l,map<6,u,view,test);
    const {opening,front}=view,edge=rippleEdge(opening,iris);
    if(map>=6)passage(opening.parent,Math.abs(l.x),u,test);
    const welcome=yield* village(opening.parent,u,test,map%6,Math.abs(l.x),map>=6,world.villages[map%6]);
    const materials=new Set(front.children.filter(o=>o.name!=='Room seeds').map(o=>o.material));
    for(const m of materials)rimMaterial(m,iris);
    // The loading pass takes care of the first bank. Upload later generated
    // pictures a frame apart while the player is crossing.
    for(const m of materials)for(const uniform of Object.values(m.uniforms)){
      const tx=uniform.value;
      if(tx?.isTexture&&!textures.has(tx)){
        textures.add(tx);
        if(loaded&&renderer?.initTexture){yield;renderer.initTexture(tx)}
      }
    }
    return {draw,edge,welcome};
  }
  function prepare(map,world,whole=false){
    if(shown[map])return;
    const job=jobs[map]??=build(map,world);
    do{
      const {done,value}=job.next();
      if(done){shown[map]=value;jobs[map]=null}
    }while(whole&&!shown[map]);
  }
  let active,loaded=false;
  return {
    update(s,quality){
      const {time}=s.world,map=s.view;
      if(!shown[map]){
        for(let i=0;i<views.length;i++)if(i!==map&&views[i])retire(i);
        prepare(map,s.world,true);
      }
      loaded=true;
      const home=shown[map];
      stage.visible=s.reveal>0;
      interior.visible=stage.visible&&s.eye.z<l.depth&&inSight(l,l.depth,s.eye,s.gaze);
      if(active&&(!stage.visible||active!==home)){active.draw(false,quality,s);active=null}
      if(stage.visible){
        active=home;
        const {opening,front}=views[map];
        front.scale.x=opening.parent.scale.x=-s.layout.sign;
        const x=s.layout.sign*s.origin.x,y=s.origin.y-l.y;
        const far=Math.hypot(Math.max(1.05,l.radius+.24)+Math.abs(x),Math.max(l.y-l.floor+y,1.55,l.height-l.y+.22));
        iris.value.set(x,y,s.reveal*(far+.12),time);
        home.edge.visible=s.reveal<1;
        home.welcome(s);home.draw(true,quality,s);
      }
      if(s.phase==='crossing'){
        const next=(map+1)%12;
        for(let i=0;i<views.length;i++)if(views[i]&&i!==map&&i!==next)retire(i);
        prepare(next,s.world);
      }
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
