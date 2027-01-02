import { causeway } from './approaches.js';
import { Group,Mesh } from 'three';
import { ease } from './layout.js';
import { group } from './craft.js';
import { carved } from './joinery.js';
import { SEAT,TREAD,crown,doorstep } from './parts.js';

// Where every bridge meets its banks. Kas: this joint is seen every time, so
// no bridge may just stop at the edge of a platform.
const caps=[0xd6402c,0xf0a02c,0x8d4fc4,0x2f8fd0,0x4f9f3c];
function plan(t,inward){
  const both=o=>[o,o];
  if(t.chain)return both({ties:true});
  if(t.pieces.length)return both({half:.100,arms:true});
  if(t.scales)return [{},{ties:true}];
  if(t.draw)return both({half:.098});
  if(t.boat)return both({half:.076});
  // The dish and the bollard need their side of the far bank.
  if(t.fern)return [{crown:true},{half:.062,posts:[],shift:-inward*.030}];
  if(t.stones)return both({});
  if(t.fan)return both({posts:[]});
  if(t.winder)return [{half:.072},{posts:[],half:.066}];
  if(t.zip)return both({half:.070,posts:[]});
  if(t.rope)return [{half:.066,posts:[]},t.trail?{posts:[]}:null];
  if(t.vine)return both({posts:[]});
  // The path of a turning crossing is laid on top of the beam.
  if(t.wheels)return both({half:.098,sink:.0055});
  return [null,null];
}
export function docks(parent,s,u){
  const t=s.track,l=s.layout,root=group(parent),mat=carved(u).mat,cap=caps[s.level%caps.length],made=new Map();
  plan(t,-l.sign).forEach((o,i)=>{
    if(!o)return;
    const path=i?t.trail:t.lead;
    const {shift=0,sink=0,...shape}=o,key=JSON.stringify([shape,path?.length]);
    if(o.crown){
      const hold=group(root);hold.position.copy(t.nodes[0]);
      const g=crown(),n=g.pos.length;causeway(g,path);
      for(let j=n;j<g.pos.length;j+=3){
        const x=g.pos[j];g.pos[j]=-g.pos[j+2];g.pos[j+1]-=TREAD-.003;g.pos[j+2]=x-SEAT+.004;
      }
      g.mesh(hold,mat);return;
    }
    if(!made.has(key)){
      const g=doorstep({...shape,cap,seed:s.level});
      causeway(g,path,shift,i?-1:1);
      made.set(key,g.geometry());
    }
    const end=i?t.nodes.at(-1):t.nodes[0],out=i?-1:1,m=new Mesh(made.get(key),mat),hold=new Group();
    // Its front stands just proud of the lip, its top level with the path.
    hold.position.set(end.x+shift,end.y+.003-TREAD-sink,end.z-out*(SEAT-.0045));hold.rotation.y=-out*Math.PI/2;
    hold.add(m);root.add(hold);
  });
  return k=>{
    root.visible=k>.001;
    for(const h of root.children){
      h.scale.setScalar(k);
      h.children[0].position.y=-.06*(1-ease(k));
    }
  };
}
