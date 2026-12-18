import { point, distance } from './heist.js';

// The PlayWall input frame already filters lost hands and the exit ring.
// A rigid OneHandGrabbable would move the whole thief. Keep the feet fixed
// and measure the selected hand's displacement relative to the pinch.
export function readHands(layout) {
  const {s,x,y,z}=layout;
  const closed=new Set();
  function local(p) {
    if(!p || !Number.isFinite(p.x+p.y+(p.z??p.d)))return null;
    return point((p.x-x)/s,(p.y-y)/s,((p.z??p.d)-z)/s);
  }
  return (tips,hands,pressed,body)=>{
    const list=[];
    for(const id of ['left','right']) {
      const h=hands.find(hand=>hand.id===id);
      const shape=h?.shape;
      const tip=local(tips.find(p=>p.id===id));
      const palm=local(shape?.palm),grip=local(shape?.tip);
      const controller=h&&!h.hand?local(h):null;
      const active=h?.active || (shape?.pinch??0)>(closed.has(id) ? .43:.67)
        || (shape?.curl??0)>(closed.has(id) ? .48:.72);
      const anchor=controller??grip??tip??palm;
      if(!anchor) {closed.delete(id);continue;}
      if(active)closed.add(id);else closed.delete(id);
      const points=controller?[controller]:[tip,palm,grip].filter(Boolean);
      // The SDK poke surface is a small independent proxy on Pip. Only
      // associate its press with a real, nearby tip from the same frame.
      if(pressed && tip && distance(tip,body)<.56)points.push(body);
      list.push({id,closed:!!active,point:anchor,points,pad:(palm ? .027:.014)/s,buzz:h?.buzz});
    }
    return list;
  };
}
