import { Mesh,MeshBasicMaterial,Shape,ShapeGeometry,EqualStencilFunc,ReplaceStencilOp,
  CanvasTexture,SRGBColorSpace,CylinderGeometry,DoubleSide,Color } from 'three';
import { Clay,TAU,group,paint,random } from './craft.js';
import { V,ease } from './layout.js';

const wood=0x995331,honey=0xe5a059,rope=0xe4b368;
function plank(g,x,y,z,w,d,h=.038){
  const c=0xbf7640;
  g.lathe(x,y,z,[[-h,0],[-h,w*.66,d*.67,wood],[-h*.8,w*.707,d*.707,c],
    [-.004,w*.707,d*.707,c],[0,w*.67,d*.68,honey],[0,0,0,honey]],c,4);
}
// A four-sided lathe has vertices on the axes. Map each diamond section
// to square corners, keeping the bevel integral to the board.
function board(g,x,y,z,w,d,h){
  const first=g.pos.length;plank(g,x,y,z,w,d,h);
  for(let i=first;i<g.pos.length;i+=3){
    const a=(g.pos[i]-x)/w,b=(g.pos[i+2]-z)/d;
    g.pos[i]=x+(a+b)*w*.7071;g.pos[i+2]=z+(b-a)*d*.7071;
  }
}
function distancePainting(seed){
  const rand=random(seed),canvas=document.createElement('canvas');
  canvas.width=1536;canvas.height=768;
  const g=canvas.getContext('2d'),sky=g.createRadialGradient(803,275,6,768,410,520);
  sky.addColorStop(0,'#fffee2');sky.addColorStop(.45,'#d5e5b5');sky.addColorStop(1,'#5c9982');
  g.fillStyle=sky;g.fillRect(0,0,1536,768);
  for(let l=0;l<4;l++){
    g.globalAlpha=.13+l*.043;
    for(let j=0;j<32;j++){
      const x=rand()*1536,w=3+rand()*28,y=rand()*246;
      g.fillStyle=['#447975','#60927c','#40786d','#225050'][l];
      g.beginPath();g.moveTo(x-w,827);g.quadraticCurveTo(x+w,370,x,y);
      g.lineTo(x+w*.36,y);g.lineTo(x+w*1.6,827);g.fill();
      for(let k=0;k<27;k++){
        g.beginPath();g.ellipse(x+(rand()-.5)*w*7,y+rand()*65,rand()*24+3,rand()*21+3,0,0,TAU);g.fill();
      }
    }
  }
  for(let i=0;i<2200;i++){
    g.globalAlpha=rand()*.2;g.fillStyle=i%2?'#ecf79b':'#305f58';
    g.beginPath();g.ellipse(rand()*1536,510+rand()*280,rand()*25,rand()*13,rand(),0,TAU);g.fill();
  }
  for(let i=0;i<16;i++){
    const x=500+rand()*590;g.globalAlpha=rand()*.085;g.fillStyle='#fff8c3';
    g.beginPath();g.moveTo(x,0);g.lineTo(x+14,0);g.lineTo(x-227,768);g.lineTo(x-366,768);g.fill();
  }
  const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;return t;
}
function bough(g,x,y,z,r,rand){
  g.cord([V(x,y-.2,z),V(x,y+.15,z),V(x+r*.42,y+.63,z),V(x-r*.31,y+1.43,z),V(x,y+3.4,z)],
    [r*1.8,r*1.2,r,r*.83,r*.5],wood,15);
  for(let i=0;i<6;i++){
    const a=i*2.4,X=x+Math.sin(a)*r*2.8,Z=z+Math.cos(a)*r*2.8;
    g.cord([V(x,y+.54,z),V(x*.4+X*.6,y+.05,z*.4+Z*.6),V(X,y-.04,Z)],[r*.61,r*.47,.015],wood,7);
    g.cord([V(x,y+.8,z),V(X,y+1.35,Z),V(X*1.12,y+2,Z)],[r*.67,r*.4,.04],wood);
    g.tag=1;g.bean(X,y+1.47+rand(),Z,.6,.37,.58,i%2?0x688635:0x9ab943,9,5,.15);g.tag=0;
  }
}
function lamp(g,x,y,z,k=1){
  g.lathe(x,y,z,[[0,0],[.01*k,.021*k],[.013*k,.012*k],[.043*k,.011*k],[.046*k,.023*k],[.057*k,0]],0x633930,6);
  g.tag=2;g.bean(x,y+.027*k,z,.022*k,.018*k,.022*k,0xffba50,7,4);g.tag=0;
}
function house(g,x,y,z,b){
  g.lathe(x,y,z,[[-.06,0],[-.045,.34],[0,.36],[0,0]],wood,16);
  g.lathe(x,y,z,[[0,.218],[.295,.22],[.31,0]],b?0xffd793:0xd79154,12);
  for(let j=0;j<4;j++){
    const r=.31-j*.066;
    g.lathe(x,y+.276+j*.06,z,[[0,0],[0,r],[.026,r],[.097,r-.1]],b?0xab4932:0x387c71,13,.056);
  }
  board(g,x+.112,y+.56,z-.074,.056,.08,.17);
  board(g,x,y+.16,z+.22,.09,.028,.16);
  for(const side of [-1,1]){
    const X=x+side*.151;
    g.bean(X,y+.166,z+.155,.057,.068,.028,wood);
    g.tag=2;g.bean(X,y+.166,z+.174,.044,.057,.024,0xffc35d);g.tag=0;
    g.cord([V(X,y+.11,z+.199),V(X,y+.22,z+.199)],.005,wood);
    g.cord([V(X-.046,y+.166,z+.199),V(X+.046,y+.166,z+.199)],.005,wood);
  }
  for(let i=0;i<8;i++){
    const a=i*TAU/8,X=x+.33*Math.sin(a),Z=z+.33*Math.cos(a);
    g.cord([V(X,y,Z),V(X,y+.11,Z)],.013,wood);
    g.cord([V(X,y+.09,Z),V(x+.325*Math.sin(a+.39),y+.06,z+.325*Math.cos(a+.39)),
      V(x+.33*Math.sin(a+.785),y+.09,z+.33*Math.cos(a+.785))],.005,rope);
  }
}
function forest(g,b){
  const rand=random(b?53:169);
  for(let i=0;i<12;i++) {
    const x=(rand()-.5)*9,z=-2.6-rand()*3;
    bough(g,x,-.55,z,.13+rand()*.36,rand);
  }
  g.tag=1;
  g.grid(44,25,(u,v)=>{
    const x=(u-.5)*15,z=-.04-v*8;
    const y=-.39+.105*Math.cos(x*3+z)+.055*Math.sin(6*z+3*x);
    g.vertex(x,y,z,0x67923a,.65+.34*rand());
  },false);
  g.tag=0;
  for(let i=0;i<48;i++){
    const x=rand()*3-1.5,z=-.24-rand()*.93,y=-.38+.055*Math.sin(i);
    g.bean(x,y-.049,z,.19,.114,.143,i%2?0x685745:0x897354,8,5,.17);
    g.tag=1;
    g.bean(x,y+.043,z,.16,.063,.126,i%2?0x759938:0x507430,8,5,.13);
    for(let j=0;j<5;j++)g.leaf(x,y+.081,z,j*2.4,.088,.022,.02+rand()*.108,0x86ae34);
    g.tag=0;
  }
  bough(g,-.83,-.32,-1.43,.235,rand);bough(g,.91,-.42,-1.73,.32,rand);
  house(g,-.69,b?.11:.34,-1.08,b);house(g,.76,b?.39:.15,-1.4,b);
  const ropes=[[],[],[]];
  for(let i=0;i<=15;i++){
    const t=i/15,x=t*1.45-.69,z=-.92-.26*t,y=(b?.11+.28*t:.34-.19*t)-.166*Math.sin(t*Math.PI);
    board(g,x,y,z,.099,.19,.027);
    for(let j=0;j<3;j++){
      const p=V(x,y+(j===2?.54:.083),z+(j===0?.09:-.09));ropes[j].push(p);
      if(i%3===0 && j<2) g.cord([V(x,y,p.z),p],.008,wood,5);
      if(j===2){
        g.tag=3;g.grid(1,1,(u,v)=>g.vertex(x+.076*(u-.5)*v,y+.43+.11*v,z,
          [0xe34932,0xfabc33,0x239384][i%3]),false);g.tag=0;
      }
    }
  }
  for(const l of ropes) g.cord(l,.005,rope,5);
  for(let i=0;i<75;i++){
    const x=(rand()-.5)*6,z=-.68-rand()*3.4;
    g.tag=1;g.bean(x,-.25-rand()*.26,z,.23+rand()*.24,.24,.31,i%2?0x80a13b:0x457444,8,5,.18);
    g.tag=0;
  }
}
function landing(g,b,l){
  const x=b?-l.x:l.x,side=Math.sign(x);
  for(let j=0;j<12;j++){
    board(g,x-side*.116,-.002,l.sill-.043-j*.085,.491+.014*Math.sin(j*7),.084,.055);
  }
  for(const sign of [-1,1]){
    const rail=x-side*.116+sign*.221;
    const line=[];
    for(let k=0;k<=8;k++){
      const z=l.sill-.02-.086*k;
      if(k%2===0) {
        g.cord([V(rail,-.09,z),V(rail,.096,z)],[.016,.012],wood);
        if(!k)lamp(g,rail,.091,z,.85);
      }
      line.push(V(rail,k%2?.053:.078,z));
    }
    g.cord(line,.004,rope);
  }
  for(let i=0;i<2;i++){
    const x0=x-side*.116+(i-.5)*.28;
    g.cord([V(x0,-.048,.158),V(x0,-.068,-.46)],.042,wood,10);
    g.cord([V(x0,-.053,.13),V(x0,-.29,-.1)],[.024,.036],wood);
  }
}
function door(g,x,b){
  const z=b?-.24:-.76;
  g.cord([V(x,-.23,z-.23),V(x,.165,z-.2),V(x-.061,.54,z-.22),V(x+.24,1.2,z-.45)],
    [.326,.255,.208,.156],b?0x8b4628:0x68412b,17);
  for(let j=-1;j<=1;j+=2){
    g.cord([V(x,.41,z-.17),V(x+.16*j,.17,z-.03),V(x+.22*j,-.015,z+.04),V(x+.35*j,-.09,z+.077)],
      [.115,.074,.06,.018],wood,10);
    for(let k=0;k<6;k++)g.leaf(x+j*.176,.118,z+.062,k*1.7,.069,.019,.084,0x699438);
  }
  for(let i=0;i<9;i++){
    g.tag=1;g.bean(x+(i-4)*.049,.248+.044*Math.cos(i*.85),z-.01,.064,.056,.079,i%2?0x7d9f31:0x68943c,9,6,.12);
    g.tag=0;
  }
  g.bean(x,.046,z+.046,.104,.153,.017,0x231a23,18);
  for(let j=0;j<2;j++){
    const arch=[];
    for(let i=0;i<=16;i++){
      const a=Math.PI*i/16;
      arch.push(V(x+(.12+j*.046)*Math.cos(a),-.029+(.226+j*.027)*Math.sin(a),z+.047));
    }
    g.cord(arch,j?.034:.021,b?0xd68c47:wood,9);
  }
  for(const sign of [-1,1]) lamp(g,x+sign*.144,.082,z+.094);
}
function trim(g,l,edge,seed){
  const rand=random(seed);
  g.cord(edge,.038,0x673d2a,10);
  for(let j=0;j<edge.length;j+=2){
    const p=edge[j],x=p.x,y=p.y;
    g.bean(x,y,.003,.072,.054,.052,j%4?0x815844:0x694932,7,5,.15);
    if(rand()>.25) {
      g.tag=1;
      g.bean(x,y+.02,.03,.071,.045,.049,0x6d902f,8,5,.14);
      for(let k=0;k<6;k++) g.leaf(x,y,.047,rand()*TAU,.043+rand()*.058,.016,rand()*.097-.033,k%2?0x98bd43:0x4b7f30);
      g.tag=0;
    }
    if(j%6===0){
      g.cord([V(x,y,.054),V(x+.016,y+.05,.076)],.0023,0x60803d);
      for(let i=0;i<5;i++)g.bean(x+.016+.011*Math.sin(i*1.26),y+.05+.011*Math.cos(i*1.26),.077,.008,.008,.005,j%12?0xffde5e:0xffeee6,5,3);
    }
  }
}

// Front-facing, parallel apertures in opposite directions cannot overlap
// on a view ray from between them. Each writes ONLY bit 7. Behind either
// portal its whole recessed layer is culled, including the painted drum.
function portal(root,l,b,u){
  const stage=group(root,0,0,b?l.depth:0);
  if(b) stage.rotation.y=Math.PI;
  const interior=group(stage),edge=[],shape=new Shape(),x=b?-l.x:l.x;
  const h=l.height,w=l.radius;
  for(let i=0;i<=80;i++){
    const a=i*TAU/80,round=v=>Math.sign(v)*Math.abs(v)**(b?.68:.38);
    const p=V(w*round(Math.sin(a))*(1+.018*Math.sin(a*7)),
      h*round(Math.cos(a))*(1+.022*Math.cos(a*9)),0);
    edge.push(p);i?shape.lineTo(p.x,p.y):shape.moveTo(p.x,p.y);
  }
  const mask=new Mesh(new ShapeGeometry(shape),new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,stencilRef:128,
    stencilWriteMask:128,stencilZPass:ReplaceStencilOp}));
  mask.renderOrder=-90;interior.add(mask);
  const test={stencilWrite:true,stencilRef:128,stencilFunc:EqualStencilFunc,stencilFuncMask:128,stencilWriteMask:0};
  const skyMat=new MeshBasicMaterial({map:distancePainting(b?17:85),side:DoubleSide,...test});
  const sky=new Mesh(new CylinderGeometry(7,7,16,36,1,false),skyMat);interior.add(sky);
  const vert=`
    if(part==1.) {
      p.x+=.009*sin(clock*1.7+p.x*8.+p.y*13.)*min(1.,abs(p.y));
      pigment=mix(pigment,pigment.grb*vec3(1.9,.98,.51),harvest);
    }
    if(part==4.){
      float phase=fract((p.y-.755)*2.64+clock*.39);
      p.y+=.22*phase;
      p.x+=.046*sin(p.y*12.+clock*2.);
    }
    if(part==3.) p.z+=.026*sin(clock*4.+p.x*10.+p.y*22.);
  `;
  const frag=`
    float tag=floor(id+.5);
    if(tag==0.) {
      float grain=local.x*242.+8.*sin(local.z*14.+local.y*1.4)+sin(local.x*55.+local.y*12.);
      c*=.91+.058*sin(grain)+.06*sin(.38*grain)+.066*hash(floor(local.xy*420.));
    }
    if(tag==1.) c*=.84+.12*sin(local.x*16.+sin(local.z*21.))+.13*hash(floor(local.xz*170.));
    if(tag==2.) c=pigment*(.26+welcome*1.8+.12*sin(clock*4.+local.x*12.));
    float fog=smoothstep(1.4,6.6,-local.z);
    c=mix(c,mix(vec3(.58,.76,.55),vec3(.045,.13,.22),night),fog*.87);
  `;
  const inner=paint(u,'',vert,frag,test),outer=paint(u,'',vert,frag);
  const back=new Clay();forest(back,b);const backMesh=back.mesh(interior,inner);
  const surround=new Clay();trim(surround,l,edge,b?15:48);surround.mesh(stage,outer);
  const dock=group(stage),sill=new Clay();landing(sill,b,l);
  // Split at the physical aperture. Recessed boards, including their
  // rope ends, cannot appear beyond the rim at grazing angles.
  const sillGeo=sill.geometry();
  dock.add(new Mesh(sillGeo,paint(u,'',vert,'if(local.z<0.) discard;'+frag)));
  const recess=group(interior),tree=new Clay();door(tree,x,b);tree.mesh(recess,inner);
  recess.add(new Mesh(sillGeo,paint(u,'',vert,'if(local.z>=0.) discard;'+frag,test)));
  const panel=new Clay();
  board(panel,.09,.144,0,.174,.02,.151);
  for(let i=0;i<5;i++) board(panel,.019+i*.036,.139,.011,.031,.009,.139);
  const hinge=group(recess,x-.09,0,-.114);
  if(b) panel.mesh(hinge,inner);
  const smoke=new Clay();
  smoke.tag=4;
  for(let i=0;i<5;i++) smoke.bean(.872,.79+i*.073,-1.474,.035,.033,.033,0xffecd6,7,5,.17);
  const chimney=smoke.mesh(interior,inner);
  const rotor=group(interior,-.69,.51,-.812);
  if(b){
    const blades=new Clay();
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      blades.grid(1,3,(u,v)=>blades.vertex(.28*v*Math.cos(a)-u*.067*Math.sin(a),.28*v*Math.sin(a)+u*.067*Math.cos(a),.003*u,0xffebbc),false);
      blades.cord([V(),V(.29*Math.cos(a),.29*Math.sin(a),0)],.009,wood);
    }
    blades.bean(0,0,.016,.04,.04,.032,honey);
    blades.mesh(rotor,inner);
  }
  // The scenery is stencil constrained. Its visible bounds never exceed
  // the aperture, even though the forest itself extends several metres.
  const visible=mask.geometry;
  visible.computeBoundingSphere();
  const aperture=visible.boundingSphere;
  backMesh.geometry.boundingSphere=aperture.clone();
  sky.geometry.boundingSphere=aperture.clone();
  const tint=new Color();
  return s=>{
    const height=b?s.track.exit.start.y:s.track.entry.end.y;
    dock.position.y=recess.position.y=height;
    const k=ease((s.clock-(b?(s.level===0?3.06:.2):0))/.78);
    stage.visible=k>.004;
    stage.scale.set(Math.max(.001,k),Math.max(.001,k),1);
    interior.visible=b?s.eye.z<l.depth:s.eye.z>0;
    chimney.visible=b && s.arrived>0;
    rotor.rotation.z=s.clock*.57;
    hinge.rotation.y=-1.49*ease(s.door*2);
    skyMat.color.set(s.def.mood==='rain'?0xaccbec:s.def.mood==='autumn'?0xffd49c:0xffffff)
      .lerp(tint.set(0x35569a),u.night.value);
  };
}
export function woodland(root,layout,u){
  const a=portal(root,layout,false,u),b=portal(root,layout,true,u);
  return s=>{a(s);b(s)};
}
