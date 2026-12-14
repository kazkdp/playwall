// Stage metres here, rail metres in trackClear. Keep unlabeled solids unless
// they actually wrap the play volume. A rotated world AABB can be very wide.
export const wallSkin=.03;
// Use the same bounds for obstacle classification and track clearance.
// Never discard a real cabinet as a ceiling slab on an inverted scan.
export function verticalBounds(space,y){
  const {floorY,ceilY}=space??{};
  const hasFloor=Number.isFinite(floorY);
  return {
    floorY:hasFloor&&floorY<y-.05?floorY:-Infinity,
    ceilY:Number.isFinite(ceilY)&&ceilY>y+.45&&(!hasFloor||ceilY>floorY+1.4)?ceilY:Infinity
  };
}
export function furnitureBoxes(boxes,space={},glass=0,y=0){
  const {x0,x1,z1}=space??{};
  const {floorY,ceilY}=verticalBounds(space,y);
  return boxes.filter(({label='',min,max})=>{
    if(max.z<=glass+wallSkin)return false;
    const kind=String(label).toLowerCase().replace(/[ -]/g,'_');
    if(['global_mesh','globalmesh','room_mesh','floor','ceiling'].includes(kind))return false;
    if(max.y<=floorY+.035||min.y>=ceilY-.035)return false;
    const shell=min.x<=x0&&max.x>=x1&&min.z<=glass+.03&&max.z>=z1&&
      min.y<=floorY+.08&&max.y>=ceilY-.08;
    return !shell;
  });
}

// Sample every 2 cm. Include wheel overhang on a 30 cm bend. Bridge piers,
// crowns and cables only occupy their own bays, never the full approach.
export function trackClear(clear,side,s,spec,extra){
  const p=side.at(s);
  const bridge=spec.bridge&&side.length-s<=spec.bays*spec.span/2+.04;
  const deck=extra&&Math.abs(s-extra)<=.28;
  let r=.11,below=deck?.075:.045,above=.195;
  if(bridge){
    const tower=spec.bridge==='suspension';
    r=tower?.17:.11;
    below=spec.shape==='spiral'?.08:spec.bridge==='stone'?.16:.12;
    above=tower?.35:.195;
    // Mill and flag shelves mounted near the two outer piers.
    if(!tower&&!spec.shape&&Math.abs(side.length-s-(spec.bays/2-2)*spec.span)<.14)r=.22;
  }
  return clear(p,r,below,above);
}
