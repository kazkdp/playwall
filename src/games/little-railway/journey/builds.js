// Track playtest. Freight mode still has its own level berth and mine clearance.
import {adventure} from './adventure.js';
import {clearance,fitWings,hasRoomBounds} from './room-route.js';
import {measure,route} from './route.js';
import {furnitureBoxes} from './envelope.js';
import {radius} from './valley-route.js';

const gallery={bridge:'gallery',bays:7,span:.11};
const chimes={bridge:'chimes',bays:9,span:.088};
const cables={bridge:'suspension',bays:9,span:.126};

// Compose the two approaches independently. Widths are fractions of available
// space beyond the sockets. Crests, bends and extra decks are in travel order.
const bend=(width,crest=0,weave=0,deck=false)=>({width,crest,weave,deck});
const pair=(name,left,right,height,deck,depth=1.16)=>({name,wings:[left,right],height,depth,...deck});
const flight=(name,shape,deck,options)=>({name,shape,...deck,...options});
export const builds=[
  pair('Meadow Loop',bend(0),bend(0),0,null,.74),
  flight('Flying Eight','eight',gallery),
  pair('Cedar Cape',bend(1,.44),bend(.04,-.44),0,gallery),
  flight('Corkscrew','spiral',chimes,{coil:1,narrowEntry:true}),
  pair('River Slalom',bend(0,-.42,1),bend(0,.42,-1),0),
  pair('High Suspension',bend(1),bend(1),.44,cables),
  flight('Twin Spirals','spiral',chimes,{twin:true}),
  pair('Sunken Steps',bend(.06),bend(.87),-.43,chimes),
  flight('Lantern Crossing','eight',cables,{reverse:true}),
  pair('Roller Coaster',bend(.86,.47,0,true),bend(.86,-.47,0,true),0,gallery),
  flight('Spiral Stair','spiral',chimes,{coil:-1}),
  pair('Needle Eye',bend(0,.39,-1),bend(0,.39,-1),-.07,gallery),
  flight('Summit Express','summit',cables),
  pair('Three Arches',bend(1,.41,0,true),bend(1,.41,0,true),-.04,chimes)
];

// Set scale only at entry. Reserve enough room for the compact crossing
// without shrinking the entire railway whenever the player leans forward.
export function buildScale(scale,space,glass){
  if(!hasRoomBounds(space))return scale;
  const {x0,x1,z1}=space;
  const side=Math.min(Number.isFinite(x0)?-x0:Infinity,Number.isFinite(x1)?x1:Infinity);
  const reach=Number.isFinite(z1)?(z1-glass)/1.42:Infinity;
  return Math.min(scale,Math.max(.48,Math.min((side-.17)/.76,reach)));
}

// The scan is a bounding rectangle, possibly spanning several rooms.
// Limit centreline reach from the wall centre in rail metres (scale <= .8).
const forward=2.85, normalWing=.90, coilWing=.96, summitWing=1.16;
function bounds({space,scale,glass,y,boxes}){
  const {x0,x1,z1,scanned,tooClose}=space;
  const full=hasRoomBounds(space);
  // Placeholder extents from an incomplete scan are not measured boundaries.
  // Furniture and vertical clearance are still checked in every mode.
  const sides=full?[-x0,x1].map(v=>Math.min(summitWing,(v-.17)/scale)):[summitWing,summitWing];
  const maxDepth=full?Math.min((z1-glass)/scale-.26,forward):1.16;
  // A cabinet along an entire flank cannot be bypassed by shortening
  // the trip. Trim just that side before trying dozens of coil widths.
  for(const {min,max} of boxes){
    if(min.z>glass+.1*scale||max.z<glass+maxDepth*scale||
       min.y>y-.18*scale||max.y<y+.54*scale)continue;
    if(min.x>0)sides[1]=Math.min(sides[1],min.x/scale-.11);
    if(max.x<0)sides[0]=Math.min(sides[0],-max.x/scale-.11);
  }
  return {sides,maxDepth,mode:full?'scanned':tooClose?'near wall':scanned?'partial':'compact'};
}

// Try different families before repeating the previous build. Only accepted
// geometry gets a name. No headset positions or room data leave this game.
export function buildRoute(index,context,interior,recent=[]){
  const ctx={...context,space:context.space??{}};
  ctx.boxes=furnitureBoxes(context.boxes,ctx.space,ctx.glass,ctx.y);
  const counts={raw:context.boxes.length,kept:ctx.boxes.length};
  const {sides,maxDepth,mode}=bounds(ctx),clear=clearance(ctx);
  const requested=builds[index],rejected=[];
  // All recipes share the gate centres. Avoid a full search when a solid
  // intersects the same fixed segment in every candidate.
  const blocked=[-radius,radius].some(x=>!clear({x,y:0,z:0},.11,.045,.195));
  // Rotate alternatives with the round instead of falling back to Meadow
  // every time. Sort the most recently played shapes to the end.
  const options=builds.slice(index).concat(builds.slice(0,index));
  options.sort((a,b)=>recent.lastIndexOf(a.name)-recent.lastIndexOf(b.name));
  // If a single coil is pinched, try its opposite before unrelated shapes.
  if(requested.coil){
    const opposite=options.findIndex(b=>b.coil===-requested.coil);
    if(!recent.includes(options[opposite].name))options.splice(1,0,...options.splice(opposite,1));
  }
  if(index!==0)options.push(...options.splice(options.indexOf(builds[0]),1));
  for(const recipe of options){
    const {name,shape}=recipe;
    // The introductory loop stays within reach. Expand subsequent builds.
    // At 80% the turn sits at 1.97 m. Keep a long run when the
    // approaches already carry their own arches or slalom.
    const extended=recipe.wings?.some(w=>w.deck||(!recipe.bridge&&w.weave));
    const depth=Math.min(maxDepth,recipe===builds[0]?recipe.depth:extended?forward:2.46);
    const limits=sides.map((v,i)=>{
      const coil=recipe.twin||recipe.coil===(i?1:-1);
      const cap=mode==='scanned'?(coil?coilWing:normalWing):.84;
      return Math.min(v,cap);
    });
    if(recipe.narrowEntry)limits[0]=Math.min(.58,limits[0]);
    clear.reason=null;
    let plan;
    if(!blocked&&Math.min(...limits)>=radius){
      if(shape==='summit'){
        // Only the crossed coil needs 1.15 m. Try each side, keeping the
        // opposite lobe within the ordinary wing limit.
        for(const i of [0,1]){
          if(sides[i]<1.15)continue;
          const trial=limits.slice();
          trial[i]=sides[i];
          plan=adventure(recipe,trial,depth,clear);
          if(plan)break;
        }
      }else if(shape){
        plan=adventure(recipe,limits,depth,clear);
        if(!plan&&depth<maxDepth)plan=adventure(recipe,limits,maxDepth,clear);
      }else{
        plan=fitWings(recipe,limits,depth,clear);
        if(recipe.height<0&&(!plan||plan.depth<depth)){
          // A sofa may only leave space to descend on one wing.
          const adapted=fitWings({...recipe,height:0,wings:recipe.wings.map(w=>({...w,crest:w.crest||recipe.height}))},limits,depth,clear);
          if(adapted&&(!plan||adapted.depth>plan.depth))plan=adapted;
        }
      }
    }
    if(!plan){
      const widthBlocked=Math.min(...limits)<radius||
        (shape==='summit'&&Math.max(...sides)<1.15)||
        (recipe.twin&&Math.min(...limits)<.72)||
        (recipe.coil&&limits[recipe.coil<0?0:1]<.72);
      const reason=blocked?'gate clearance':widthBlocked?'width':depth<(shape?1.14:.62)?'depth':clear.reason??'turn geometry';
      rejected.push({name,reason});
      continue;
    }
    const {height,width,depth:actualDepth,variant}=plan;
    const {bridge,bays,span}=recipe;
    const spec={name,shape,bridge,bays,span,height,width,depth:actualDepth};
    if(name!==requested.name&&!rejected.some(entry=>entry.name===requested.name)){
      rejected.unshift({name:requested.name,reason:'recently built'});
    }
    const diagnostics={...counts,lifted:!!plan.lifted,requested:requested.name,actual:name,mode,variant,fallback:false,rejected};
    return {path:measure(spec,plan,interior),diagnostics};
  }
  // The classic loop keeps both gates and the chosen world. Its clearance
  // is unconfirmed, so allow the whole build from a stationary chest sweep.
  const path=route(0,undefined,interior);
  return {path,diagnostics:{...counts,requested:requested.name,actual:path.spec.name,mode,
    variant:'compact assist',fallback:true,rejected}};
}
