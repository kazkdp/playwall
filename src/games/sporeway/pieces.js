import { transition } from './landscape.js';
import { V,ease } from './layout.js';
import { Clay,TAU,group,random,paint } from './craft.js';
import { linkage } from './linkage.js';
import { frond } from './frond.js';
import { coracle } from './coracle.js';
import { peapod } from './peapod.js';
import { balance } from './balance.js';
import { daisies } from './daisies.js';
import { bascule } from './bascule.js';
import { sample,settle,readyTime,tapDepth } from './track.js';

const bark=0x79422a,wood=0xefaf61,rope=0xdfac63;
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
  const {length,center}=e,r=e.width/2,rand=random(871),rows=Math.ceil(length*48),n=56,sides=[];
  for(let j=0;j<=rows;j++){
    const v=j/rows,p=sample(e,v,V(),false).sub(center),ring=[];
    for(let i=0;i<n;i++){
      const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a);
      const k=1+.034*Math.sin(i*7+v*5)+rand()*.023+.039*Math.sin(17*a+2*Math.sin(v*9+a))+.034*Math.sin(6*a+v*7);
      const x=-r*s*k+.004*Math.sin(7*v)*Math.sin(v*Math.PI);
      // Split, worn walking surface over an unsawn half-round of bark.
      ring.push(V(p.x-x,p.y+(c>.42?-.003*s*s:(c-.42)*.067*k),p.z));
    }
    sides.push(ring);
  }
  colonies(g,length,rand);
  g.tag=1;
  g.grid(n,rows,(u,v,i,j)=>{
    const q=sides[j][i],top=Math.cos(u*TAU)>.42,lip=Math.abs(Math.cos(u*TAU)-.42)<.096;
    const flake=Math.sin(i*3.16+Math.sin(v*12))+.46*Math.cos(v*19-i);
    g.vertex(q.x,q.y,q.z,lip?honeyCut:top?wood:flake>.24?0x995533:0x673520,
      top?.86+.11*Math.cos(v*16+i*.22):.66+rand()*.16+.16*flake);
  });
  for(const j of [0,rows]){
    const p=sample(e,j/rows,V(),false).sub(center);p.y-=.026;
    g.tag=2;
    g.grid(n,4,(u,v,i)=>{const q=sides[j][i].clone().lerp(p,v);g.vertex(q.x,q.y,q.z,honeyCut)});
    for(const dir of [-1,1]){
      const x=dir*(.028+.009*rand()),z=p.z+Math.sign(p.z)*.00045;
      g.cord([V(x,-.077,z),V(x*.92,-.064,z),V(x*(.37+rand()*.42),-.059,z),V(x*.4,-.052+.016*rand(),z)],[.002,.0016,.00086,.00014],0x753b1c,4);
    }
    const band=sides[j?j-1:1].map(q=>q.clone());
    // Sink the bindings flush into the worn tread.
    for(const q of band)q.y-=.0038*(1-ease((Math.abs(q.x)-.031)/.022));
    band.push(band[0]);g.tag=0;g.cord(band,.0037,rope,6);
    for(const q of band)q.z+=j?-.008:.008;
    g.cord(band,.0036,0xbc8140,6);
  }
}
function buildPiece(parent,e,material){
  const g=new Clay(),root=group(parent);deck(g,e);
  const model=g.mesh(root,material);
  // Upload the load on the log before each draw.
  model.onBeforeRender=()=>{
    material.uniforms.tap.value=tapDepth*e.pulse;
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
  ['scales',balance],['vine',peapod]];
export function construction(root,u){
  const mat=paint({...u,tap:{value:0},span:{value:1},flex:{value:0},focus:{value:0}},
    'uniform float span,flex,focus,tap;',motion,grain);
  const still=paint(u);
  let track,stage,models,reed,rack,links;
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
    reed=null;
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
    for(const {base:{x,y,z}} of track.pieces){
      // One short, broad stump holds the long log at grab height.
      const h=y-l.floor-.093,cut=[];if(h<.05)continue;
      for(let i=0;i<=13;i++)cut.push([h+.0012*(i%2),.10*(1-i/13),undefined,i%2?0xc98a48:0xe9b46d]);
      g.lathe(x,l.floor,z,[[0,.15],[.06,.112],[h*.5,.088],[h-.04,.092],[h-.006,.105],[h,.104],...cut],bark,34,.045);
      for(let i=0;i<14;i++){const a=i*2.4;g.leaf(x+.1*Math.sin(a),l.floor,z+.1*Math.cos(a),a,.09,.016,.05,i%2?0x538d3d:0x71982f)}
    }
    rack=g.mesh(stage,still);
    for(const e of track.edges){
      if(e.kind==='hand'){
        const m=new Clay();m.leaf(0,0,-e.length/2,0,e.length,.082,0,0x7dc243);
        reed=m.mesh(stage,still);reed.position.copy(e.center);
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
      if(e.piece||e.temporary)m.userData.flex=.008*e.load;
    }
    if(reed) reed.visible=!!track.edges[1].assist;
  };
}
