// One wall-local contract for the game and the sculpt guides. Metres, Y up.
// The locked opening owns the sill. The tracked floor only bounds room effects.
const {min,max}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));

export const trunkRadius=w=>w<=1.1 ? min(.23*w,.164*w+.0396)
  : .22+(w-1.1)*(.113/.75);

export const boughY=(x,w,h)=>.477*h+.009*Math.cos(Math.PI*x/trunkRadius(w))+.003*Math.sin(x*43);

export function heartSeat(w,h) {
  // Keep the entire rigid nectar lip on the wood even on the smallest wall.
  return [-min(w*.5-.146,.16*w+.083),-h*.5+max(.111,.192*h),.17];
}

// Share the lantern's true resting position with the permanent leaves.
export function lanternSeat(side,w,h,home) {
  const scale=Math.min(1.48,Math.max(.94,w*1.29),Math.max(.95,2.16*h));
  const mount=side*.40*w;
  const x=side*Math.max(.321,Math.abs(mount));
  const z=.119;
  const neck=.042*scale, chain=.024;
  let y=Math.min(h*.39,h*.5-neck-.009);
  if(side>0 && Math.abs(x-home.x)<.135 && Math.abs(y-home.y)<.14) {
    y=home.y+.14;
  }
  return {scale,mount,x,y,z,neck,chain};
}

export function wallFit(w,h) {
  const sill=-h*.5;
  const crown=h*.48;
  const crest=min(.38,.255*h,.216*w);
  return {w,h,sill,crown,crest,radius:trunkRadius(w),heart:heartSeat(w,h)};
}

// Reference rack at 1.20 x .90 m. Glass keeps its proportions. Short
// windows use smaller glass but retain the 64 mm radius hand targets.
export const TIER_DROP=.19, TIER_STEP=.20, SLOT_STEP=.17, BACK_Z=.13;
export function rackFit(w,h) {
  const {sill,heart}=wallFit(w,h);
  const shallow=h<.64;
  const narrow=w<.82;
  const rows=shallow && !narrow ? 2 : 3;
  const scale=clamp(min(.70+1.12*(h-.4),.78+.48*(w-.6)),.70,1);
  const bottom=sill+.114*scale+.058;
  const highest=-sill-(.136*scale+min(.088,.017+.21*(h-.4)));
  const drop=min((highest-bottom)/(rows-1),TIER_DROP*(h/.9)**.68,.237);
  // Short windows put the back ledge in front of the wood and the
  // entire hollow. Taller ones leave vertical space for the incoming jet.
  const lowest=max(bottom+(rows-1)*drop,shallow ? bottom : heart[1]+.262);
  const step=shallow ? (narrow ? .151 : .182) : clamp(TIER_STEP*(h/.9)**.32,.18,.212);
  const pitch=clamp(SLOT_STEP*(w/1.2)**.73,.132,.266);
  const pad=clamp(.085*(w/1.2)**.64,.066,.134);
  const back=shallow ? .341 : BACK_Z;
  return {rows,narrow,scale,lowest,highest,drop,step,pitch,pad,back};
}
