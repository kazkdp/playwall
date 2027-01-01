import { transition } from './landscape.js';
import { V,ease } from './layout.js';
import { Clay,TAU,group,random,paint } from './craft.js';
import { linkage } from './linkage.js';
import { frond } from './frond.js';
import { coracle } from './coracle.js';
import { sleeper } from './sleeper.js';
import { peapod } from './peapod.js';
import { balance } from './balance.js';
import { daisies } from './daisies.js';
import { bascule } from './bascule.js';
import { sample,settle,readyTime,tapDepth } from './track.js';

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
// Broken branch collars, shelf fungi, fern rosettes and draped moss.
// Leave long quiet stretches of grain between colonies.
function colonies(g,len,rand){
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const z=(j*.217-.36+rand()*.087)*len,branch=j===(side>0?1:2);
      const x=side*.059;
      if(branch){
        const end=V(x*1.72,-.009,z+.04);
        g.cord([V(x*.69,-.04,z),V(x*1.29,-.03,z+.018),end],[.03,.021,.014],bark,11);
        g.cord([end,end.clone().add(V(.002*side,.001,.002))],[.013,0],honeyCut,11);
        g.cord([V(x*1.3,-.032,z+.017),V(x*1.49,-.014,z),V(x*1.48,.012,z-.016)],[.006,.004,.0002],bark);
        for(let i=0;i<3;i++)g.leaf(x*1.47,.006,z-.014,i*2,.036,.011,.019,0x89b550);
      }
      for(let k=0;k<7;k++){
        const u=(k-3)*.018,w=.007+rand()*.013,y=-.019+.011*Math.cos(u*42);
        g.bean(x+side*rand()*.004,y,z+u,w,.007+rand()*.01,w*1.61,k%3?0x658635:0x95b743,7,4,.24);
        if(rand()<.44)g.leaf(x,y+.006,z+u,side*(.66+rand()*1.76),.018+w,.007,.009+rand()*.016,0xafc748);
      }
      if(!branch && j%2)for(let k=0;k<3;k++){
        const r=.012-k*.002;
        g.lathe(x*1.07,-.03-k*.013,z+.012*k,[[0,.004],[.003,r,r,0xffdb96],[.006,r],[.011,.001]],0xc97436,10,.12);
      }
    }
  }
}
const honeyCut=0xffce87;
function deck(g,e){
  const {kind,length,center}=e,log=kind==='log',slide=kind==='chute'||kind==='bank';
  const rand=random(871),r=e.width/2;
  const rows=Math.ceil(length*(log?48:30)),n=log?56:24;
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
      const k=1+.034*Math.sin(i*7+v*5)+rand()*.023+
        (log?.039*Math.sin(17*a+2*Math.sin(v*9+a))+.034*Math.sin(6*a+v*7):0);
      const x=-r*s*k+(log?.004*Math.sin(7*v)*Math.sin(v*Math.PI):0);
      // Split, worn walking surface over an unsawn half-round of bark.
      const y=c>.42?(slide?.047*(s**4):-.003*s*s):(c-.42)*(log?.067:.038)*k;
      ring.push(p.clone().addScaledVector(right,x).addScaledVector(up,y));
    }
    sides.push(ring);
    for(let f=0;f<2;f++) lines[f].push(ring[f?n-4:4]);
    if(!log && j%2===0 && rand()>.26){
      const side=rand()>.5?1:-1;
      const q=p.clone().addScaledVector(right,r*side);
      if(kind==='split'){
        for(let i=0;i<3;i++) g.bean(q.x,q.y-.022+rand()*.011,q.z+rand()*.048,.016,.009+rand()*.014,.026,i%2?0x709730:0x93b13a,7,4,.17);
        if(rand()>.67) for(let i=0;i<5;i++) g.leaf(q.x,q.y-.018,q.z,side*1.54+rand()-.5,.054,.013,rand()*.047,0x79ab38);
      }else if(!slide){
        g.cord([q.clone().add(V(0,-.031,0)),q.clone().add(V(0,.018,0))],.007,bark);
        g.bean(q.x,q.y+.018,q.z,.008,.004,.008,wood,6,3);
      }
    }
  }
  if(log)colonies(g,length,rand);
  g.tag=1;
  g.grid(n,rows,(u,v,i,j)=>{
    const q=sides[j][i],top=Math.cos(u*TAU)>.42;
    const lip=Math.abs(Math.cos(u*TAU)-.42)<.096;
    const flake=Math.sin(i*3.16+Math.sin(v*12))+.46*Math.cos(v*19-i);
    g.vertex(q.x,q.y,q.z,lip?honeyCut:top?wood:flake>.24?0x995533:0x673520,
      top?.86+.11*Math.cos(v*16+i*.22):.66+rand()*.16+.16*flake);
  });
  for(const j of [0,rows]){
    const p=sample(e,j/rows,V(),false).sub(center);
    if(kind==='seesaw') p.y=0;
    p.y-=.026;
    g.tag=2;
    g.grid(n,log?4:10,(u,v,i,k)=>{
      const q=sides[j][i].clone().lerp(p,v);
      g.vertex(q.x,q.y,q.z,log?honeyCut:k%2?0xc07a3b:wood);
    });
    if(log){
      for(const dir of [-1,1]){
        const x=dir*(.028+.009*rand());
        const z=p.z+Math.sign(p.z)*.00045;
        g.cord([V(x,-.077,z),V(x*.92,-.064,z),V(x*(.37+rand()*.42),-.059,z),V(x*.4,-.052+.016*rand(),z)],[.002,.0016,.00086,.00014],0x753b1c,4);
      }
    }
    const band=sides[j?j-1:1].map(q=>q.clone());
    // Sink the bindings flush into the worn tread.
    if(log)for(const q of band)q.y-=.0038*(1-ease((Math.abs(q.x)-.031)/.022));
    band.push(band[0]);g.tag=0;g.cord(band,.0037,rope,6);
    if(log){
      for(const q of band)q.z+=j?-.008:.008;
      g.cord(band,.0036,0xbc8140,6);
    }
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
  const model=g.mesh(root,material);
  // Share one program and upload the per-timber load before each draw.
  model.onBeforeRender=()=>{
    material.uniforms.tap.value=e.kind==='log'?tapDepth*e.pulse:0;
    material.uniforms.flex.value=root.userData.flex??0;
    material.uniforms.span.value=e.end.z-e.start.z;
    material.uniforms.focus.value=root.userData.focus??0;
    material.uniformsNeedUpdate=true;
  };
  return root;
}
const motion=`
  float along=clamp(.5+p.z/max(span,.001),0.,1.);
  p.y-=flex*sin(along*3.14159265)+tap*(1.-smoothstep(.021,.076,p.z+.5*span));
  pigment+=vec3(.22,.103,.019)*focus*(.63+.19*sin(clock*5.+p.z*11.)+.18*cos(p.x*42.));
  if(part==3.)p.y+=.0023*sin(clock*5.+p.z*18.);
`;
const grain=`
  if(id>.5&&id<1.5){
    vec2 q=local.xy+vec2(.0,.03);
    float z=local.z;
    float knot=length(vec2(local.x-.018,.48*(z-.223)));
    float swirl=sin(knot*407.)*exp(-knot*54.);
    float line=local.x*410.+local.y*96.+1.8*sin(z*11.+local.x*17.)+swirl*8.;
    float streak=sin(line+sin(line*.26)+z*7.3);
    float fine=sin(line*4.+streak*2.);
    float top=.98+.062*fine+.13*streak-.41*exp(-knot*122.);
    float angle=atan(q.y,q.x);
    float rib=angle*29.+2.3*sin(z*9.+angle*4.)+sin(z*23.+angle*6.);
    float crease=pow(.5+.5*cos(rib),6.);
    float bark=.99-.46*crease+.106*sin(rib*3.5)+.09*sin(rib*7.+z*57.);
    c*=mix(bark,top,smoothstep(-.011,-.001,local.y));
    c*=.91+.16*hash(floor(local.xy*1920.+vec2(local.z*133.,0.)));
  }
  if(id>1.5&&id<2.5){
    vec2 v=local.xy+vec2(.007+.006*sign(local.z),.044);
    float a=atan(v.y,v.x);
    float r=length(v)*(1.+.023*sin(a*5.)+.043*sin(a*3.));
    float ring=sin(r*947.+sin(193.*r)+.19*sin(a*9.)+.42*sin(316.*r+a*4.));
    c*=.95-.36*pow(.5+.5*ring,4.)-.28*exp(-r*85.);
  }
`;
const puzzles=[['chain',linkage],['fern',frond],['draw',bascule],['boat',coracle],['wheels',daisies],
  ['scales',balance],['vine',peapod],['sleeper',sleeper]];
export function construction(root,u){
  const mat=paint({...u,tap:{value:0},span:{value:1},flex:{value:0},focus:{value:0}},
    'uniform float span,flex,focus,tap;',motion,grain);
  const still=paint(u);
  let track,stage,models,flag,reed,rack,links;
  function rebuild(s){
    if(stage){
      stage.traverse(o=>{
        o.geometry?.dispose();
        if(o.material!==mat&&o.material!==still)o.material?.dispose();
      });
      stage.removeFromParent();
    }
    stage=group(root);track=s.track;
    models=track.pieces.map(p=>buildPiece(stage,p.design,mat));
    flag=reed=null;
    links=puzzles.find(([key])=>track[key])?.[1](stage,s,u);
    const l=s.layout,g=new Clay();
    // Fresh-cut tops with growth rings, for pieces seen this close.
    for(const p of track.chain?.pieces??(track.fern?[track.fern.acorn]:track.draw?[{base:track.draw.peg}]:track.scales?track.scales.nuts:[])){
      const {x,y,z}=p.base,h=y-l.floor-.034,cut=[];
      for(let i=0;i<=13;i++)cut.push([h+.0012*(i%2),.079*(1-i/13),undefined,i%2?0xc98a48:0xe9b46d]);
      g.lathe(x,l.floor,z,[[0,.119],[.08,.082],[h*.5,.056],[h*.83,.053],[h-.05,.068],[h-.008,.084],[h,.083],...cut],bark,30,.03);
      for(let i=0;i<11;i++){
        const a=i*2.4,r=.071+.011*(i%3);
        g.bean(x+r*Math.sin(a),l.floor+h-.022-.011*(i%4),z+r*Math.cos(a),.019,.008,.019,i%2?0x6f9a34:0x93b944,8,5,.2);
        g.leaf(x+.072*Math.sin(a),l.floor+h-.03,z+.072*Math.cos(a),a,.07,.012,-.028,0x5d8f38);
      }
    }
    for(const p of track.pieces){
      const {x,y,z}=p.base;
      if(y<l.floor+.12) continue;
      // Short, broad, fluted stumps support the pieces at grab height.
      const h=y-l.floor-(p.kind==='log'?.093:.053)*p.restScale;
      g.lathe(x,l.floor,z,[[0,.119],[.08,.084],[h*.83,.047],[h-.04,.066],[h,.089],[h,0]],bark,12,.065);
      for(let i=0;i<8;i++)g.leaf(x,y-.118,z,i*.79,.095,.026,.042,i%2?0x538d3d:0x71982f);
    }
    rack=g.mesh(stage,still);
    for(const e of track.edges){
      if(e.kind==='hand'){
        const m=new Clay();m.leaf(0,0,-e.length/2,0,e.length,.082,0,0x7dc243);
        reed=m.mesh(stage,still);reed.position.copy(e.center);
      }
      if(e.kind==='gate'){
        const m=new Clay();m.leaf(0,0,0,-Math.PI/2,.133,.057,0,0xdf6029);
        flag=m.mesh(stage,still);flag.position.copy(e.end).add(V(.068,.096,-.025));
      }
    }
  }
  return (s,scene=transition(s))=>{
    if(track!==s.track) rebuild(s);
    const k=scene.timber*ease((s.clock-readyTime(s.level)+.62)/.62);
    stage.visible=k>.001;
    links?.(k);
    rack.scale.y=k;rack.position.y=s.layout.floor*(1-k);
    for(let i=0;i<models.length;i++){
      const p=track.pieces[i],m=models[i],e=p.slot??p.design;
      m.position.copy(p.pos);
      m.position.y+=settle(p)-.084*(1-scene.timber);
      m.scale.setScalar(k*p.scale);
      m.userData.focus=p.focus;
      m.userData.flex=0;
      m.rotation.set(p.tilt,p.rotation,0,'YXZ');
      if(e.piece||e.temporary){
        m.userData.flex=.008*e.load;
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
