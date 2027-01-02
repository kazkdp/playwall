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
  // The wall leaf keeps its full depth even when the room leaf moves in.
  const sill=.21,roomLength=.4,normal=.86;
  const reach=Math.min(normal+2*sill,(room.z1??2)-glassZ-.08-roomLength+sill);
  const shortest=.388+2*sill,longest=Math.max(shortest,reach);
  const sides=[1,-1];
  const fits=x=>x-.18>=(room.x0??-Infinity)&&x+.18<=(room.x1??Infinity);
  const flank=Math.min(.43,Math.max(.24,w*.5-.105));
  // The wall reserves hands within 22 cm of its right return ring in
  // screen space, even at the far dock. Leave room for the wrist beside
  // the pinch and survey furniture at the actual inset lane centre.
  const laneX=sign=>sign<0?-flank:Math.min(flank,Math.max(.08,w*.5-.29));
  const overlaps=(b,x,z0,z1,pad)=> b.max.x>x-pad && b.min.x<x+pad && b.max.z>z0 && b.min.z<z1;
  // Sweep the bridge and the whole landing, including the sideways drift
  // of the room leaf. Try a shorter clear lane before assuming assistance.
  const lengths=[shortest,longest,...boxes.map(b=>b.min.z-.025-roomLength+sill)];
  let best,score=-Infinity;
  for(const sign of sides){
    const x=laneX(sign);
    for(const depth of lengths){
      if(depth>longest||depth<shortest)continue;
      const lip=depth-sill;
      let deck=y,unsafe=!fits(x);
      for(const b of boxes){
        if(!overlaps(b,x,0,lip+roomLength,.24))continue;
        if(b.min.y>=deck+.37||b.max.y<=deck-.12)continue;
        if(b.max.y+.17<=high)deck=Math.max(deck,b.max.y+.17);
        else unsafe=true;
      }
      if(boxes.some(b=>overlaps(b,x,0,lip+roomLength,.24)&&b.min.y<deck+.37&&b.max.y>deck-.12))unsafe=true;
      const rank=(unsafe?-20-2*depth:0)+(sign===1?3:0)+depth-Math.abs(deck-y)*2;
      if(rank>score){best={x,sign,depth,y:deck,unsafe:unsafe||depth>reach};score=rank}
    }
  }
  const {x,sign,depth}=best,span=depth-2*sill;
  best.compact=span<.69;
  const stageX=best.unsafe?clamp(eye.x,-.18,.18):x-sign*.16;
  const raised=best.unsafe || best.compact || boxes.some(b=>overlaps(b,stageX,sill,depth-sill,.17) && b.min.y<best.y);
  const bounds={left:room.x0??-2.2,right:room.x1??2.2,front:Math.max(0,(room.z0??0)-glassZ),back:(room.z1??3.5)-glassZ,
    ceiling:room.ceilY??floor+2.7};
  const clearDock=center=>boxes.every(b=>!overlaps(b,center,depth-sill,depth-sill+roomLength,.27)||
    b.min.y>best.y+.37||b.max.y<best.y-.17);
  const roomClear=clearDock(x)&&x-.27>=bounds.left&&x+.27<=bounds.right;
  return {...best,bounds,roomClear,w,h,sill,span,floor,stageX,raised,roomLength,glassZ,eye:eye.clone(),
    radius:Math.max(w*.5,flank+.16), height:Math.max(h*.5,Math.abs(best.y)+.17),
    assist:!room.scanned || best.unsafe || !!best.compact};
}

// Survey, furniture and the return ring belong to the glass. From here on
// the positive crossing axis runs from the room to that glass.
export function turned(l){
  const x=-l.x;
  const {left,right,back,front,ceiling}=l.bounds;
  return {...l,turned:true,x,sign:-l.sign,stageX:-l.stageX,
    bounds:{left:-right,right:-left,front:l.depth-front,back:l.depth-back,ceiling},eye:V(-l.eye.x,l.eye.y,l.depth-l.eye.z)};
}
