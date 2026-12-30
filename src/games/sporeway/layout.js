import { Box3, Vector3, MathUtils } from 'three';

export const V = (x=0,y=0,z=0) => new Vector3(x,y,z);
export const clamp = MathUtils.clamp;
export const ease = x => (x=clamp(x,0,1), x*x*(3-2*x));

export function furnitureInGlass(boxes, inverse) {
  return boxes.map(b=>new Box3(V().fromArray(b.min),V().fromArray(b.max)).applyMatrix4(inverse));
}

// All dimensions in metres from the glass. Freeze the survey once, even when
// a plane disappears or the player moves around to inspect the other side.
export function survey(w,h,eye,room={},boxes=[],glassZ=0) {
  const floor=Number.isFinite(room.floorY)? room.floorY : -1.3;
  const high=Math.min(room.ceilY??2,eye.y-.18);
  const y=clamp(eye.y-.43,floor+.55,Math.max(floor+.55,high));
  const reach=Math.min(2,(room.z1??2)-glassZ-.08,room.scanned?2:1.72);
  const side=eye.x>0?-1:1;
  const flank=Math.min(.43,Math.max(.24,w*.5-.105));
  const overlaps=(b,x,z0,z1,pad)=> b.max.x>x-pad && b.min.x<x+pad && b.max.z>z0 && b.min.z<z1;
  let best,score=-Infinity;
  for(const sign of [side,-side]) for(const depth of [reach,reach-.25,reach-.5,1.03]){
    if(depth<.96 || depth>reach+.001) continue;
    const x=sign*flank;
    let deck=y,unsafe=false;
    for(const b of boxes) if(overlaps(b,x,.06,depth,.24) && b.min.y<y+.37) {
      if(b.max.y+.17<=high) deck=Math.max(deck,b.max.y+.17);
      else unsafe=true;
    }
    const rank=depth-(unsafe?10:0)-Math.abs(deck-y)*2+Math.min(.4,Math.abs(x-eye.x))*.65;
    if(rank>score) {best={x,sign,depth,y:deck,unsafe};score=rank}
  }
  if(!best) best={x:flank*side,sign:side,depth:Math.max(.85,reach),y,unsafe:true};
  const {x,sign,depth}=best;
  const sill=Math.min(.21,depth*.14),span=depth-2*sill;
  const stageX=x-sign*.16;
  const raised=best.unsafe || boxes.some(b=>overlaps(b,stageX,sill,depth-sill,.17));
  // A low wall or a child looking up at a tall one gets a root growing
  // down from the opening, without moving the registered wall.
  return {...best,w,h,sill,span,floor,stageX,raised,glassZ,eye:eye.clone(),
    radius:Math.max(w*.5,flank+.16), height:Math.max(h*.5,Math.abs(best.y)+.17),
    assist:!room.scanned || best.unsafe};
}
