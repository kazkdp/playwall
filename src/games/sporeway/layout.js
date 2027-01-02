import { Box3, Vector3, MathUtils } from 'three';

export const V = (x=0,y=0,z=0) => new Vector3(x,y,z);
export const clamp = MathUtils.clamp;
export const ease = x => (x=clamp(x,0,1), x*x*(3-2*x));

export function furnitureInGlass(boxes, inverse) {
  return boxes.map(b=>new Box3(V().fromArray(b.min),V().fromArray(b.max)).applyMatrix4(inverse));
}

// The head in crossing space, from where the root stands now. A Quest recentre
// turns the room's coordinates under a running game: an inverse kept from the
// start then points the gaze away and hides the world in front of the player.
export function viewer(head,root,eye,gaze){
  head.getWorldPosition(eye);
  gaze.setFromMatrixColumn(head.matrixWorld,2).negate().add(eye);
  root.worldToLocal(eye);root.worldToLocal(gaze);
  gaze.sub(eye).normalize();
}

// All dimensions in metres from the glass. Freeze the survey once, even when
// a plane disappears or the player moves around to inspect the other side.
export function survey(w,h,eye,room={},boxes=[],glassZ=0) {
  const floor=Number.isFinite(room.floorY)? room.floorY : -1.3;
  const high=Math.min(room.ceilY??2,eye.y-.18);
  const y=clamp(eye.y-.43,floor+.55,Math.max(floor+.55,high));
  const reach=Math.min(2,(room.z1??2)-glassZ-.08,room.scanned?2:1.72);
  const side=eye.x>=0?-1:1;
  const flank=Math.min(.43,Math.max(.24,w*.5-.105));
  // The wall reserves hands within 22 cm of its right return ring in
  // screen space, even at the far dock. Leave room for the wrist beside
  // the pinch and survey furniture at the actual inset lane centre.
  const laneX=sign=>sign<0?-flank:Math.min(flank,Math.max(.08,w*.5-.29));
  const overlaps=(b,x,z0,z1,pad)=> b.max.x>x-pad && b.min.x<x+pad && b.max.z>z0 && b.min.z<z1;
  // Back edge available along the full width of a room leaf. Ignore a
  // low table when the lane is high enough to pass over it.
  function backEdge(x,sign,deck){
    let limit=(room.z1??2)-glassZ-.08;
    for(const b of boxes)if(overlaps(b,x,0,limit,.18)&&b.min.y<deck+.37&&b.max.y>deck-.12)
      limit=Math.min(limit,b.min.z-.025);
    return limit;
  }
  let best,score=-Infinity;
  for(const sign of [side,-side]) for(const depth of [reach,reach-.25,reach-.5,1.03]){
    if(depth<.96 || depth>reach+.001) continue;
    const x=laneX(sign);
    let deck=y,unsafe=false;
    for(const b of boxes) if(overlaps(b,x,.06,depth,.24) && b.min.y<y+.37) {
      if(b.max.y+.17<=high) deck=Math.max(deck,b.max.y+.17);
      else unsafe=true;
    }
    const canDock=backEdge(x,sign,deck)>=.96*.86+.4;
    const rank=depth-(unsafe?10:0)-(canDock?0:2)-Math.abs(deck-y)*2+Math.min(.4,Math.abs(x-eye.x))*.65;
    if(rank>score) {best={x,sign,depth,y:deck,unsafe};score=rank}
  }
  if(!best) best={x:laneX(side),sign:side,depth:Math.max(.85,reach),y,unsafe:true};
  // When both long lanes are obstructed, try a shorter clear pocket.
  // In a fully occupied scan keep the reach on the player's side.
  if(best.unsafe){
    const depth=Math.max(.46,Math.min(.86,reach));
    best={...best,depth};
    outer: for(const d of [depth,.7,.54]) for(const sign of [side,-side]){
      if(d>depth)continue;
      const x=laneX(sign);
      if(boxes.every(b=>!overlaps(b,x,0,d,.18)||b.max.y<y-.16||b.min.y>y+.37)){
        best={x,y,sign,depth:d,compact:true,unsafe:false};break outer;
      }
    }
  }
  // Reserve the strip *behind* the room socket too. Keep the original span
  // whenever the small leaf fits. A fully blocked scan is still assisted.
  const {x,sign}=best;
  const limit=backEdge(x,sign,best.y),fit=limit-.4;
  // In a small room use the same compact pocket as an obstructed lane.
  // An impossible scan keeps the existing minimum and assisted play.
  if(!best.unsafe&&fit<.96*.86)best.compact=true;
  const shortest=best.unsafe?.46:best.compact?.54:.96;
  best.depth=Math.min(best.depth,Math.max(shortest,fit+Math.min(.21,fit*.14/.86)));
  const {depth}=best;
  const sill=Math.min(.21,depth*.14),span=depth-2*sill;
  const available=limit-depth+sill;
  const roomLength=.4;
  const stageX=best.unsafe?clamp(eye.x,-.18,.18):x-sign*.16;
  const raised=best.unsafe || best.compact || boxes.some(b=>overlaps(b,stageX,sill,depth-sill,.17) && b.min.y<best.y);
  // Both banks use one set of models. Only mirror when the return-ring
  // inset works at the same height and depth on *both* sides.
  const bounds={left:room.x0??-2.2,right:room.x1??2.2,front:Math.max(0,(room.z0??0)-glassZ),back:(room.z1??3.5)-glassZ,
    ceiling:room.ceilY??floor+2.7};
  const offset=laneX(1);
  const clearDock=center=>boxes.every(b=>!overlaps(b,center,depth-sill,depth-sill+roomLength,.27)||
    b.min.y>best.y+.37||b.max.y<best.y-.17);
  const mirror=!best.unsafe&&offset>=.24&&[-offset,offset].every(center=>
    center-.18>=bounds.left&&center+.18<=bounds.right&&
    backEdge(center,Math.sign(center),best.y)>=depth-sill+roomLength&&
    clearDock(center)&&(raised||boxes.every(b=>!overlaps(b,center-Math.sign(center)*.16,sill,depth-sill,.17)||b.min.y>=best.y))&&
    boxes.every(b=>!overlaps(b,center,0,depth,.24)||b.min.y>best.y+.37||b.max.y<best.y-.17));
  const roomClear=mirror||clearDock(x);
  return {...best,bounds,roomClear,mirror:mirror?offset:0,w,h,sill,span,floor,stageX,raised,roomLength,glassZ,eye:eye.clone(),
    radius:Math.max(w*.5,flank+.16), height:Math.max(h*.5,Math.abs(best.y)+.17),
    assist:available<.3999 || !room.scanned || best.unsafe || !!best.compact};
}

// Survey, furniture and the return ring belong to the glass. From here on
// the positive crossing axis runs from the room to that glass.
export function turned(l){
  const x=l.mirror?-l.sign*l.mirror:-l.x;
  const {left,right,back,front,ceiling}=l.bounds;
  return {...l,turned:true,x,sign:-l.sign,stageX:x+l.x-l.stageX,
    bounds:{left:-right,right:-left,front:l.depth-front,back:l.depth-back,ceiling},eye:V(-l.eye.x,l.eye.y,l.depth-l.eye.z)};
}
