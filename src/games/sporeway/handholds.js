// One grip per handle. Never spend motion across a tracking gap. Keep
// progress on the handle, not in the hand, so either hand can take over.
export function grasp(h,f){
  if(h.held===f&&!h.grip)release(h,f);
  if(!h.seen||h.passenger||h.locked)return false;
  if(!f.held&&!h.held&&h.press&&h.contact.distanceTo(f.p)<.058){
    h.held=f;f.held=h.bit;f.recover=true;
  }
  if(h.held!==f)return false;
  if(f.recover){
    f.recover=false;
    h.origin.copy(h.contact);
  }
  h.offset.subVectors(h.contact,h.origin);
  h.origin.copy(h.contact);
  return true;
}
export function release(h,f){
  h.held=null;h.press=false;f.held=0;
  h.buzz?.(.2,24);
}
