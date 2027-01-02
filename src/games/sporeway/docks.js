import { V,ease } from './layout.js';
import { center,height } from './berths.js';
import { spread,sunk } from './stones.js';
import { Clay,group } from './craft.js';
import { carved,ring,BRASS } from './joinery.js';
import { clasp,crown,stump,whipping,laid } from './parts.js';

const colours={petals:0xffda80,fan:0x25a89d,prism:0xdc7be4,ice:0x86d9fe,
  lantern:0xff902c,dew:0x54bcdf,stones:0xed593b,rope:0xe5ac51,mat:0x86a744};
export function docks(parent,s,u){
  const t=s.track,root=group(parent),mat=carved(u).mat;
  for(const i of [0,1]){
    const edge=i?t.edges.at(-1):t.edges[0],kind=edge.kind;
    const g=kind==='frond'&&!i?crown():clasp(kind,colours[kind]??s.def.colour??0xe59943);
    // Follow the sideways sweep and rise of the leaf behind its lip.
    if(!i)for(let j=0;j<g.pos.length;j+=3){
      const d=-g.pos[j+2];
      if(d<=0)continue;
      g.pos[j]+=center(s.layout,d)-s.layout.x;
      g.pos[j+1]+=height(s.layout,d)-s.layout.y;
    }
    const hold=group(root);hold.position.copy(i?edge.end:edge.start);
    hold.rotation.y=i?Math.PI:0;
    g.mesh(hold,mat);
  }
  return k=>{
    root.visible=k>.001;
    for(const h of root.children){
      h.scale.setScalar(k);
      h.children[0].position.y=-.06*(1-ease(k));
    }
  };
}

// The last tread and the next root share a single patch of end grain.
// Keep the binding below the walking line and the eye on the player's side.
export function joint(parent,s,at,u){
  const {floor,sign}=s.layout,h=at.y-floor-.004;
  const g=stump(h,.068,s.level%5,true),inward=-sign;
  whipping(g,V(0,h-.039,0),V(0,1,0),.074,4,s.def.colour,.0055);
  g.tag=BRASS;
  ring(g,V(inward*.077,h-.041,0),.018,.0036,0xf7bb49,18,false);
  const m=g.mesh(parent,carved(u).mat);
  m.position.set(at.x,floor,at.z);
  return k=>{m.scale.y=k};
}

// From the ring to the moving handle, a three-strand painter. Scale along
// its own axis so the strands keep their thickness as the slack comes in.
export function painter(parent,s,u){
  const {boat,winder,rope,stones}=s.track;
  if(!(boat&&(rope||winder)||winder&&stones))return;
  const g=new Clay(),axis=V(0,0,1),delta=V(),end=V();
  laid(g,Array.from({length:49},(_,i)=>V(0,0,i/48)),.0036,0xe5b25a,3,.12,5);
  const line=g.mesh(parent,carved(u).mat);
  const start=rope?.post??winder.shell;
  return k=>{
    if(boat)end.copy(boat.knob);
    else{
      const f=stones.list[0];
      end.copy(f.c);end.y-=sunk(f)+.014;end.x-=s.layout.sign*f.r*spread(f)*.84;
    }
    line.position.copy(start);
    delta.subVectors(end,start);
    line.scale.set(k,k,delta.length());
    line.quaternion.setFromUnitVectors(axis,delta.normalize());
  };
}
