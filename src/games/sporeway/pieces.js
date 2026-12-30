import { V,ease } from './layout.js';
import { Clay,TAU,group,random,paint } from './craft.js';
import { sample,settle } from './track.js';

const bark=0x79422a,wood=0xefaf61,gold=0xffca65,rope=0xdfac63;
function fungus(g,z){
  g.lathe(0,-.126,z,[[0,0],[0,.064],[.02,.055],[.028,.025],[.09,.021]],0xe0ba77,16,.045);
  g.lathe(0,0,z,[[-.05,.017],[-.04,.08],[-.03,.092],[-.016,.082],[-.002,.047],[0,0]],0xe65323,23,.012);
  for(let i=0;i<12;i++) g.bean(.072*Math.sin(i*2.4),-.01,.072*Math.cos(i*2.4)+z,.008,.005,.009,0xffebad);
}
function flower(g,len){
  g.lathe(0,0,0,[[-.08,.014],[-.024,.043],[-.011,.078],[0,.073],[0,0]],gold,16);
  for(let i=0;i<14;i++) g.leaf(0,-.02,0,i*TAU/14,.11,.027,.022,i%2?0x86d8da:0x48acbb);
  g.cord([V(0,-.026,-len/2),V(0,-.026,len/2)],.026,0x54996a,12);
}
function canopy(g,e){
  for(const t of [.21,.8]){
    const p=sample(e,t,V(),false).sub(e.center);
    p.x+=.092;
    g.cord([p,p.clone().add(V(0,.16,0)),p.clone().add(V(-.09,.2,0))],[.014,.009,.004],0x587839);
  }
  for(let i=0;i<9;i++){
    const p=sample(e,.09+.104*i,V(),false).sub(e.center);
    g.leaf(p.x+.092,p.y+.186,p.z,-Math.PI/2,.23,.08,-.04,i%2?0x8ab538:0x56a049);
  }
}
function deck(g,e){
  const {kind,length,center}=e,log=kind==='log',slide=['chute','bank','spiral'].includes(kind);
  const rand=random(871),r=e.width/2;
  const rows=Math.ceil(length*30),n=24;
  const sides=[],lines=[[],[]];
  for(let j=0;j<=rows;j++){
    const v=j/rows;
    const p=sample(e,v,V(),false).sub(center);
    if(kind==='seesaw') p.y=0;
    const d=sample(e,Math.min(1,v+.01),V(),false).sub(sample(e,Math.max(0,v-.01),V(),false)).normalize();
    const right=V(d.z,0,-d.x).normalize(),up=V().crossVectors(d,right);
    if(kind==='bank') up.applyAxisAngle(d,.28*Math.sin(v*Math.PI));
    right.crossVectors(up,d).normalize();
    const ring=[];
    for(let i=0;i<n;i++){
      const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a);
      const k=1+.034*Math.sin(i*7+v*5)+rand()*.023;
      const x=r*s*k;
      // Split, worn walking surface over an unsawn half-round of bark.
      const y=c>.42?(slide?.047*(s**4):-.003*s*s):(c-.42)*(log?.067:.038)*k;
      ring.push(p.clone().addScaledVector(right,x).addScaledVector(up,y));
    }
    sides.push(ring);
    for(let f=0;f<2;f++) lines[f].push(ring[f?20:4]);
    if(j%2===0 && rand()>.26){
      const side=rand()>.5?1:-1;
      const q=p.clone().addScaledVector(right,r*side);
      if(log||kind==='split'){
        for(let i=0;i<3;i++) g.bean(q.x,q.y-.022+rand()*.011,q.z+rand()*.048,.016,.009+rand()*.014,.026,i%2?0x709730:0x93b13a,7,4,.17);
        if(rand()>.67) for(let i=0;i<5;i++) g.leaf(q.x,q.y-.018,q.z,side*1.54+rand()-.5,.054,.013,rand()*.047,0x79ab38);
      }else if(!slide){
        g.cord([q.clone().add(V(0,-.031,0)),q.clone().add(V(0,.018,0))],.007,bark);
        g.bean(q.x,q.y+.018,q.z,.008,.004,.008,wood,6,3);
      }
    }
  }
  g.tag=1;
  g.grid(n,rows,(u,v,i,j)=>{
    const q=sides[j][i],top=Math.cos(u*TAU)>.42;
    g.vertex(q.x,q.y,q.z,top?wood:i%2?bark:0x925739,top?.98:rand()*.32+.55);
  });
  for(let j of [0,rows]){
    const p=sample(e,j/rows,V(),false).sub(center);
    if(kind==='seesaw') p.y=0;
    p.y-=.026;
    g.tag=2;
    g.grid(n,10,(u,v,i,k)=>{
      const q=sides[j][i].clone().lerp(p,v);
      g.vertex(q.x,q.y,q.z,k%2?0xc07a3b:wood);
    });
    const band=sides[j?j-1:1].slice();
    band.push(band[0]);g.tag=0;g.cord(band,.0046,rope,6);
  }
  if(slide) for(const l of lines)g.cord(l,.0085,0x9b532f,7);
  if(kind==='arch'||kind==='curve'){
    for(const l of lines){
      for(let i=0;i<l.length;i++){
        l[i]=l[i].clone();l[i].y+=.041+.009*Math.cos(i*Math.PI/2);
        if(i%4===0)g.cord([l[i],l[i].clone().add(V(0,-.072,0))],.006,bark);
      }
      g.tag=3;g.cord(l,.0038,rope);g.tag=0;
    }
  }
}
function buildPiece(parent,e,material){
  const g=new Clay(),root=group(parent);
  if(e.roof) canopy(g,e);
  else if(e.kind==='flower')flower(g,e.length);
  else deck(g,e);
  if(e.kind==='spring')fungus(g,e.length*.5-.034);
  if(e.kind==='gate'){
    g.cord([V(.068,0,e.length*.44),V(.068,.114,e.length*.44)],.008,bark);
    g.bean(.068,.123,e.length*.44,.016,.02,.016,gold);
  }
  if(e.kind==='seesaw'){
    g.cord([V(-.086,-.022,0),V(.086,-.022,0)],.019,0x9d672e,10);
    g.bean(0,-.074,-e.length*.39,.049,.048,.05,0x965126,12);
  }
  g.mesh(root,material);return root;
}
const motion=`
  if(part==3.)p.y+=.0023*sin(clock*5.+p.z*18.);
`;
const grain=`
  if(id>.5&&id<1.5){
    float x=local.x*1540.+local.y*286.+4.*sin(local.z*12.+local.x*18.);
    vec2 knot=vec2(local.x*.88+.013,mod(local.z+.12,.32)*.41-.06);
    float d=length(knot);
    float streak=sin(x*.29+sin(x*.1)+local.z*9.+sin(d*280.)*exp(-d*69.)*12.);
    float grain=sin(x+streak*6.);
    c*=.98+.075*grain+.092*streak-.38*exp(-d*190.);
    c*=.93+.12*hash(floor(local.xz*vec2(1900.,300.)));
  }
`;
export function construction(root,u){
  const mat=paint(u,'',motion,grain);
  let track,stage,models,flag,reed,rack;
  function rebuild(s){
    if(stage){
      stage.traverse(o=>o.geometry?.dispose());
      stage.removeFromParent();
    }
    stage=group(root);track=s.track;
    models=track.pieces.map(p=>buildPiece(stage,p.design,mat));
    flag=reed=null;
    const l=s.layout,g=new Clay();
    for(const p of track.pieces){
      const {x,y,z}=p.base;
      if(y<l.floor+.12) continue;
      // Short, broad, fluted stumps support the pieces at grab height.
      const h=y-l.floor-.074;
      g.lathe(x,l.floor,z,[[0,.119],[.08,.084],[h*.83,.047],[h-.04,.066],[h,.089],[h,0]],bark,12,.065);
      for(let i=0;i<8;i++)g.leaf(x,y-.118,z,i*.79,.095,.026,.042,i%2?0x538d3d:0x71982f);
    }
    rack=g.mesh(stage,mat);
    for(const e of track.edges){
      if(e.kind==='hand'){
        const m=new Clay();m.leaf(0,0,-e.length/2,0,e.length,.082,0,0x7dc243);
        reed=m.mesh(stage,mat);reed.position.copy(e.center);
      }
      if(e.kind==='gate'){
        const m=new Clay();m.leaf(0,0,0,-Math.PI/2,.133,.057,0,0xdf6029);
        flag=m.mesh(stage,mat);flag.position.copy(e.end).add(V(.068,.096,-.025));
      }
    }
  }
  return s=>{
    if(track!==s.track) rebuild(s);
    const k=ease((s.clock-(s.level===0?3.62:.43))/.62);
    stage.visible=k>.001;
    rack.scale.y=k;rack.position.y=s.layout.floor*(1-k);
    for(let i=0;i<models.length;i++){
      const p=track.pieces[i],m=models[i],e=p.slot??p.design;
      m.position.copy(p.pos);
      m.position.y+=settle(p);
      if(p.home && s.clock>6)m.position.y+=.012*ease(Math.sin(s.clock*1.6)*1.6);
      m.scale.setScalar(k);
      if(p.home && models.length>1)m.scale.multiplyScalar(Math.min(1,.47/e.length));
      m.rotation.set(p.tilt,p.rotation,0,'YXZ');
      if(e.piece||e.temporary){
        m.position.y-=.005*e.load;
        if(e.kind==='seesaw'){
          m.rotation.x=Math.atan2(e.start.y-e.end.y,e.end.z-e.start.z)*e.amount;
          m.position.y+=(e.start.y-e.center.y)*(1-e.amount);
        }
        if(e.kind==='flower')m.position.y+=(e.end.y-e.start.y)*(e.amount-.5);
        if(e.kind==='spring')m.rotation.x=.033*e.pulse;
        if(e.kind==='gate')flag.rotation.y=s.gate?.8:-.8;
      }
    }
    if(reed) reed.visible=!!track.edges[1].assist;
    if(flag) flag.visible=!!track.edges[0].piece;
  };
}
