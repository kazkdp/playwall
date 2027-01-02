import { Vector3 } from '@iwsdk/core';
import { group, oval, lathe, rounded, ring, disc } from './toys.js';
import { helmet, notes, yellow, butter, honey, orange, tangerine, navy, seal, slate,
  aqua, ivory, biscuit } from './helmet.js';
import { backpack } from './backpack.js';
import { workshop } from './enamel.js';

// Bop is modelled in millimetres. The root is in wall metres, right between the soles.
function suit(kit,body){
  const {add}=kit;
  add(body,lathe([[0,-17],[43,-17],[58,-8],[60,8],[54,21],[0,21]]),navy);
  add(body,lathe([[46,-6],[61,1],[62,9],[61,15]]),orange);
  add(body,lathe([[0,8],[57,8],[63,14],[66,37],[72,67],[71,78],
    [66,88],[53,94],[32,94],[0,94]],32).scale(1,1,.91),yellow);
  add(body,lathe([[42,87],[58,91],[59,96],[55,103],[49,104],[46,116],[0,119]],32),seal);
  add(body,ring(54,3,32).rotateX(Math.PI/2),aqua,0,101,0,.3,.4);
  add(body,ring(58,3,32).rotateX(Math.PI/2),honey,0,91,0);
  // Enamel music pin, stamped surround and the two webbing clasps.
  add(body,disc(28,12,32),honey,0,52,58);
  add(body,ring(25,3,32),butter,0,52,64);
  add(body,disc(23,9,32),navy,0,52,61);
  notes(kit,body,-2,51,67,1.22,aqua);
  for(const s of [-1,1]){
    add(body,rounded(14,37,16,6,2).rotateY(s*.72),honey,s*45,74,39,.36,0,0,s*.21);
    add(body,rounded(12,31,17,5).rotateY(s*.72),orange,s*45,76,40,.34,0,0,s*.21);
    add(body,rounded(16,8,14,3).rotateY(s*.72),ivory,s*43,62,44);
    add(body,disc(3,6,10),honey,s*33,24,50);
  }
}

function glove(kit,body,s){
  const {joint,add}=kit;
  const hand=joint(body,'wrist');
  const fingers=[];
  add(hand,lathe([[0,-14],[18,-14],[24,-9],[26,2],[23,10],[0,10]],18),orange);
  add(hand,lathe([[22,-12],[24,-11],[25,-6],[24,-4]],18),navy);
  add(hand,ring(24,2.5).rotateX(Math.PI/2),aqua,0,0,0,.22,.32,s);
  add(hand,rounded(61,51,39,19,3),ivory,0,28,0,.3,0,s*.55);
  add(hand,oval(16,13,2.5,18),0xffd699,0,28,19.5,.18);
  add(hand,disc(14,5,18),biscuit,0,29,-18);
  add(hand,disc(12,5,18),orange,0,29,-20,.5,0,s);
  add(hand,ring(7.5,1.6,18),ivory,0,29,-23,.27,.1,s);
  for(let i=-1;i<=1;i++){
    const finger=joint(hand,'knuckle',s*i*18.7,44,0);
    finger.rotation.z=-s*i*.17;
    const h=i===0?37:i===-1?34:30;
    add(finger,rounded(19,h,24,9.4,2),ivory,0,h*.32,0,.27,0,s*.55);
    add(finger,oval(8.7,3,10.5,10),0xf3ce96,0,9,1.5,.17);
    fingers.push(finger);
  }
  const thumb=joint(hand,'thumb',s*23,20,8);
  add(thumb,rounded(23,39,25,11.3,2),ivory,0,12,0,.27,0,s*.55);
  thumb.rotation.z=-s*.96;
  return {hand,fingers,thumb};
}

function boot(kit,base,s){
  const {joint,add}=kit;
  const foot=joint(base,'boot',s*46,0,0);
  add(foot,rounded(81,24,106,12,2),seal,0,12,12,.21);
  add(foot,rounded(82,16,106,8,2),honey,0,19,12);
  add(foot,rounded(81,48,105,23,3),yellow,0,33,13);
  add(foot,oval(38,21,34,16),yellow,0,39,26);
  add(foot,lathe([[36,36],[39,48],[39,56],[37,60],[28,60],[25,52]],20),orange,0,0,-1);
  add(foot,ring(34,3).rotateX(Math.PI/2),tangerine,0,59,-1);
  add(foot,rounded(35,10,6,3),honey,0,35,-39);
  add(foot,rounded(26,5,5,2.5),aqua,0,35,-41,.29,.38);
  for(let i=-1;i<=1;i++)add(foot,rounded(77,5,8,3),navy,0,10,15+i*20,.2);
  return foot;
}

const down=new Vector3(0,-1,0);
function limb(kit,parent,s,leg){
  const {joint,add}=kit;
  const a=joint(parent,leg?'hip':'shoulder',s*(leg?35:76),leg?0:70,0);
  const b=joint(parent,leg?'knee':'elbow');
  const cap=joint(parent,leg?'knee pivot':'elbow pivot');
  const r=leg?22:17;
  for(const segment of [a,b]){
    const profile=[[0,-60],[r-2,-60]];
    for(let i=0;i<3;i++){
      const y=-60+20*i;
      profile.push([r,y+3],[r+1,y+6],[r+1,y+14],[r,y+17],[r-2,y+19]);
    }
    profile.push([r-2,0],[0,0]);
    const g=add(segment,lathe(profile,14),navy,0,0,0,.23);
    const {position,color}=g.attributes;
    for(let i=0;i<position.count;i++){
      const k=1-.58*Math.pow(Math.cos(position.getY(i)*Math.PI/20),4);
      color.setXYZ(i,color.getX(i)*k,color.getY(i)*k,color.getZ(i)*k);
    }
  }
  add(cap,oval(r+3,r+3,r+3,18),seal,0,0,0,.26);
  add(cap,disc(r*.68,6,14).rotateY(s*Math.PI/2),slate,s*(r-1),0,0);
  add(cap,disc(r*.41,7,12).rotateY(s*Math.PI/2),honey,s*r,0,0);
  let hub;
  if(!leg){
    hub=joint(parent,'shoulder socket',a.position.x,70,0);
    add(hub,oval(27,27,27,18),navy);
    add(hub,lathe([[24,-10],[28,-4],[29,4],[27,12],[22,17],[13,21],[0,22]],18)
      .rotateZ(-s*Math.PI/2),yellow,s*8,0,0,.55,0,s*.36);
    add(hub,ring(27,2.6,18).rotateY(Math.PI/2),aqua,s*12,0,0,.2,.28,s);
  }
  // Two banks of nested enamel sleeves slide out of the original flexible
  // upper and lower cuffs. The rims stay round at full travel.
  const banks=leg?null:[a,b].map(()=>Array.from({length:5},(_,i)=>{
    const tube=joint(parent,'telescoping sleeve'),rim=joint(parent,'collar');
    const r=17-1.8*i;
    add(tube,lathe([[r,-61],[r,-1],[r-1,0]],14),i%2?slate:navy,0,0,0,.63);
    add(rim,lathe([[r-2,-4],[r+1,-4],[r+3,-2],[r+3,4],[r,6],[r-2,6]],14),
      i%2?tangerine:yellow);
    add(rim,ring(r+1,1.5,14).rotateX(Math.PI/2),aqua,0,5,0,.34,.52);
    return {tube,rim};
  }));
  const d=new Vector3();
  function span(part,end){
    d.subVectors(end,part.position);
    const length=d.length(),travel=banks?Math.max(0,length-94):0;
    part.scale.y=(length-travel)/60;
    part.quaternion.setFromUnitVectors(down,d.normalize());
    if(!banks)return;
    const bank=banks[part===a?0:1],unit=travel/bank.length;
    for(let i=0;i<bank.length;i++){
      const {tube,rim}=bank[i],k=Math.min(1,unit/6);
      tube.position.copy(part.position).addScaledVector(d,94+unit*i-3);
      rim.position.copy(part.position).addScaledVector(d,94+unit*i);
      tube.quaternion.copy(part.quaternion);rim.quaternion.copy(part.quaternion);
      tube.scale.set(k,(unit+5)*k/60,k);rim.scale.setScalar(k);
    }
  }
  function solve(end,dx,dy,dz){
    if(hub)hub.position.copy(a.position);
    b.position.lerpVectors(a.position,end,.5);
    b.position.x+=dx;b.position.y+=dy;b.position.z+=dz;
    cap.position.copy(b.position);
    span(a,b.position);span(b,end);
  }
  return {a,b,solve};
}

export function bop(parent){
  const root=group(parent);
  const base=group(root);base.scale.setScalar(.001);
  const kit=workshop(base),body=kit.joint(base,'waist',0,137,0);
  suit(kit,body);
  const {head,face,ears}=helmet(kit,body),{drivers,meters}=backpack(kit,body);
  const sides=[-1,1].map(s=>({
    s,leg:limb(kit,base,s,true),foot:boot(kit,base,s),
    arm:limb(kit,body,s,false),...glove(kit,body,s),
  }));
  const coat=kit.build();
  const ankle=new Vector3();
  function settle(bass,cue,bands,accent,side){
    coat.bass.value=bass;coat.light.value=cue;
    // Bop faces the reef, so the pack's own left is the player's left.
    const low=bands?.[0]??bass,mid=bands?.[1]??bass;
    coat.stereo.value.set(
      Math.min(1,.76*low+.24*(bands?.[2]??bass)+(side<=0?accent:0)),
      Math.min(1,.65*mid+.35*low+(side>=0?accent:0)));
    for(let i=0;i<meters.length;i++)meters[i].scale.y=.14+.86*(bands?.[i]??bass);
    for(let i=0;i<drivers.length;i++){
      const force=.86*bass+.14*(i?mid:low);
      drivers[i].position.z=-2+7.5*force;
    }
    body.updateMatrix();
    for(const {s,leg,foot} of sides){
      leg.a.position.set(s*35,-4,0).applyMatrix4(body.matrix);
      ankle.copy(foot.position);ankle.y+=51;
      const bend=Math.max(0,85-ankle.distanceTo(leg.a.position));
      leg.solve(ankle,s*3,0,9+bend*.47);
    }
  }
  return {root,base,body,head,face,ears,sides,settle,drivers,dispose:coat.dispose};
}
