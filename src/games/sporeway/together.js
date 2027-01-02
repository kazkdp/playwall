import { V,clamp } from './layout.js';
import { sunk } from './stones.js';

// Take up slack only on a new pull. A child can still fetch the hull,
// raise the cap, or move the swing by hand at any point.
function haul(t){
  const {rope,winder,boat,stones,fern,vine,lantern,ice,chimes,arch,prism,dew}=t;
  // The arch pulls the roots taut, the buds share light and the gutter
  // waters the next stem. Never finish a neighbour's lock.
  const growth=arch?1-arch.left/arch.blocks.length:prism?1-prism.left/prism.buds.length:dew?.open;
  // Warmth lifts a cap. Meltwater or a ringing bar coaxes the fiddlehead
  // out of its coil. Leave the twist and the last push to the player.
  if(stones&&(lantern||ice||growth)){
    const cap=stones.list[0];
    const progress=growth||(lantern?lantern.open:1-ice.left/ice.floes.length);
    if(!cap.held&&!cap.fixed)cap.up=Math.max(cap.up,.65*progress);
  }
  if(fern&&(ice||chimes||growth)&&!fern.grasp?.held&&!fern.pinned){
    const progress=growth||(ice?1-ice.left/ice.floes.length:1-chimes.left/chimes.keys.length);
    fern.open=Math.max(fern.open,.36*progress);
  }
  if(boat&&(rope||winder||lantern)){
    const out=rope?clamp((rope.ring.z-rope.rest.z)/rope.span,0,1):lantern?lantern.open:winder.out;
    const by=out-(boat.paid??0);
    if(by>0&&!boat.held)boat.z=Math.min(boat.z,boat.high-out*(boat.high-boat.low));
    boat.paid=Math.max(boat.paid??0,out);
  }
  if(winder&&stones){
    const cap=stones.list[0];
    if(!cap.held&&!cap.fixed)cap.up=Math.max(cap.up,winder.out*.84);
  }
  if(fern&&vine){
    const pod=vine.list[0];
    if(!pod.held&&!pod.moored&&fern.open>(pod.paid??0)){
      pod.speed-=3*(fern.open-(pod.paid??0));
      pod.paid=fern.open;
    }
  }
}

export function playRow(s,dt){
  const t=s.track;
  for(const part of t.row){
    // The same grip cannot own a piece on the rack and a passing handle.
    // Keep the hand with its owner through tracking loss and release.
    const {scene}=part;
    scene.palms.length=0;
    for(const h of s.palms)if(!h.owner||h.owner===part)scene.palms.push(h);
    part.spec.play(scene,dt);
    for(const h of scene.palms)h.owner=h.held?part:null;
    if(part===t.row[0])haul(t);
  }
  const next=t.row.find(p=>p.spec.carrier||!p.ready());
  t.next=next;t.point=null;
  t.guide=null;
  if(!next)return;
  const p=next.spec.point(next.state);
  if(!p)return;
  const target=t.cursor??=V();t.point=target;
  target.copy(p);
  for(const a of s.folk)if(a.wait>.15&&a.mode==='walk'&&!a.roam&&(!t.guide||a.p.z>t.guide.p.z))t.guide=a;
  if(next.kind==='stones')target.y-=sunk(next.state.list.find(f=>!f.fixed));
}
