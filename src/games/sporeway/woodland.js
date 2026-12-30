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
  sky.addColorStop(0,'#fffbd2');sky.addColorStop(.43,seed===17?'#bbe6ee':'#dcf2a1');sky.addColorStop(1,'#537f86');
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
  // Painted canopy silhouettes leave a band of sunlight between trunks.
  for(let i=0;i<145;i++){
    const x=rand()*1536,y=219+82*rand()+34*Math.cos(x*.026),w=16+rand()*59;
    for(let j=0;j<30;j++){
      const a=rand()*TAU,d=w*Math.sqrt(rand());
      g.globalAlpha=.20+rand()*.32;
      g.fillStyle=['#216460','#188066','#86b947','#e0df63'][Math.floor(rand()*4)];
      g.beginPath();g.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d*.61,rand()*9+2,rand()*5+1,a,0,TAU);g.fill();
    }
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
function windowpane(g,x,y,z,r){
  g.bean(x,y,z,r,r,.015,0x512924,12,5);
  g.tag=2;g.bean(x,y,z+.012,r*.8,r*.8,.011,0xffbe52,12,5);g.tag=0;
  for(let i=0;i<2;i++){
    const dx=i?r:0,dy=i?0:r;
    g.cord([V(x-dx,y-dy,z+.023),V(x+dx,y+dy,z+.023)],r*.082,wood,5);
  }
}
function cottage(g,x,y,z,village){
  const timber=0x693b27,wall=village?0xffdf9f:0xf9ae5f;
  g.lathe(x,y,z,[[-.068,.19,.22,timber],[-.026,.397,.34],[0,.39,.34],[0,0]],wood,19,.03);
  const front=z+.18;
  board(g,x,y+.278,z,.446,.36,.278);
  // Ochre plaster, inset gable and oak truss.
  g.grid(1,2,(u,v)=>g.vertex(x+(u-.5)*.444*(v<=.5?1:0),y+v*.536,front+.002,wall),false);
  for(const side of [-1,1]){
    const X=x+side*.204;
    g.cord([V(X,y,front),V(X,y+.263,front),V(x,y+.502,front)],[.014,.019,.016],timber);
    g.cord([V(X,y+.14,front),V(x+side*.075,y+.271,front)],.012,timber);
    windowpane(g,x+.132*side,y+.128,front,.05);
    g.cord([V(X,y-.02,z+.136),V(x,y-.37,z-.07)],[.036,.054],timber);
    for(let j=0;j<5;j++)for(let i=0;i<7;i++){
      const base=(j-.12)*.062;
      g.grid(3,2,(u,v)=>{
        const d=base+.101*v-.012*Math.sin(Math.PI*u)*(1-v);
        g.vertex(x+side*(.306-d),y+.248+d*.9+.04*(d/.35)**3-.011*v,
          z-.254+(i+u)*.074,(village?[0xb33f22,0xd9532b,0x983121]:[0x225959,0x36827a,0x216b6a])[(i+2*j)%3],
          .6+v*.31+.2*Math.sin(u*Math.PI));
      },false);
    }
    g.cord([V(x+side*.329,y+.223,z+.27),V(x+side*.149,y+.367,z+.27),V(x,y+.565,z+.27)],[.018,.019,.022],timber);
  }
  g.cord([V(x-.248,y+.27,front),V(x+.248,y+.27,front)],.015,timber);
  g.cord([V(x,y+.554,z-.267),V(x,y+.554,z+.277)],.024,timber);
  board(g,x+.13,y+.582,z-.071,.059,.085,.206);
  board(g,x+.13,y+.598,z-.071,.076,.101,.03);
  windowpane(g,x,y+.367,front,.057);
  g.bean(x,y+.096,front+.023,.07,.108,.018,timber);
  board(g,x,y+.107,front+.023,.139,.036,.115);
  g.bean(x+.037,y+.077,front+.047,.012,.012,.012,0xffc450);
  for(let i=0;i<=8;i++){
    const a=(i-4)*.405,X=x+.37*Math.sin(a),Z=z+.324*Math.cos(a);
    g.cord([V(X,y,Z),V(X,y+.091,Z)],.009,timber);
    if(i<8)g.cord([V(X,y+.073,Z),V(x+.37*Math.sin(a+.2),y+.049,z+.324*Math.cos(a+.2)),
      V(x+.37*Math.sin(a+.405),y+.073,z+.324*Math.cos(a+.405))],.004,rope,4);
    if(i===2||i===6)lamp(g,X,y+.085,Z,.78);
  }
}
function garland(g,from,to,height){
  const line=[];
  for(let i=0;i<=16;i++){
    const t=i/16,p=from.clone().lerp(to,t);p.y-=height*Math.sin(t*Math.PI);line.push(p);
    if(i%2 && i<16){
      g.tag=3;
      g.grid(1,2,(u,v)=>g.vertex(p.x+.089*(u-.5)*v,p.y-.105*(1-v),p.z,
        [0xdc472d,0xffad2e,0x31a79b,0xffde87][i>>1&3]),false);
      g.tag=0;
    }
  }
  g.cord(line,.003,rope,4);
}
function forest(g,b,sign){
  const rand=random(b?53:169),m=sign;
  // Keep the sight line across the valley clear at child eye height.
  for(let i=0;i<9;i++){
    const x=(i%2?1:-1)*(1.1+rand()*3.6);
    bough(g,x,-.81,-2.42-rand()*3.5,.12+rand()*.285,rand);
  }
  const path=z=>m*(.38+.41*Math.sin(z*2.46));
  const bed=(x,z)=>-.344+.043*Math.sin(x*6+z*2.5)+.033*Math.cos(z*4.2)+.085*Math.abs(x)+.093*Math.sin(z*.88);
  g.tag=5;
  g.grid(48,32,(u,v)=>{
    const x=(u-.5)*8,z=-.022-v*5.8,d=Math.abs(x-path(z));
    g.vertex(x,bed(x,z),z,b&&d<.29?0x397e79:d<.24?0xb79149:d<.46?0x8aab35:0x416f32,
      .44+.37*rand()+.15*Math.cos(x*9+z*3));
  },false);
  // Match the terrain's front row exactly. This dark cut bank remains
  // behind the spill and the gaps between stones on oblique sight lines.
  g.tag=7;
  g.grid(48,1,(u,v)=>{
    const x=(u-.5)*8;
    g.vertex(x,bed(x,-.022)-2.5*v,-.022-.016*v,0x48382c,.82-.57*v);
  },false);
  // Close the cross-section at the aperture, including the river spill.
  // Cover the full height visible from above the sill at grazing angles.
  for(let j=0;j<21;j++){
    const x=(j-10)*.103,y=bed(x,-.022),r=.095+rand()*.052;
    if(b && Math.abs(x-path(-.022))<.155)continue;
    g.tag=7;
    g.lathe(x,y,-.141,[[-1.3,.06],[-.41,r*.74],[-.126,r],[-.042,r*.93],[.014,r*.68],[.015,0]],
      [0x5b5149,0x726349,0x685448][j%3],7,.087);
    g.tag=1;
    g.bean(x,y-.012,-.127,r*.81,.041,r*.76,j%2?0x759832:0x436f2e,7,4,.18);
  }
  const bank=(z,u)=>path(z)+(u-.5)*(.34+.071*Math.sin(z*5));
  if(b){
    g.tag=6;
    g.grid(8,7,(u,v)=>{
      const x=bank(-.023,u);
      g.vertex(x,bed(x,-.023)+.024-1.31*v,-.023+.021*Math.sin(v*Math.PI),0x397f79,
        (.64+.14*Math.sin(19*u))*(1-.85*v));
    },false);
  }
  g.tag=b?6:5;
  g.grid(8,48,(u,v)=>{
    const z=-.023-v*4.14,x=bank(z,u);
    g.vertex(x,bed(x,z)+.024,z,b?0x418e8c:0xe2ad57,.47+.56*Math.sin(Math.PI*u)+rand()*.11);
  },false);
  if(b){
    g.tag=6;
    g.grid(14,7,(u,v)=>{
      const x=m*(.32+u*.37),z=-2.57+.14*(1-v)**3;
      g.vertex(x,-.532+v*.64,z,u<.2?0x55ada8:0xa1e8db,.62+rand()*.37);
    },false);
    for(let i=0;i<12;i++)g.bean(m*(.3+i*.035),-.422,-2.41,.04+rand()*.06,.043,.073,0xd8ffed,6,4);
  }
  for(let i=0;i<65;i++){
    const z=-.43-rand()*3.22,x=path(z)+(i%2?1:-1)*(.24+rand()*.88),y=bed(x,z);
    if(Math.abs(x-m*.43)<.31 && z>-.95)continue;
    const r=.055+rand()*.177;
    g.tag=7;g.bean(x,y,z,r,r*.86,r*.86,i%2?0x746951:0x554735,7,4,.23);
    g.tag=1;
    g.bean(x,y+r*.54,z,r*.97,r*.52,r*.91,i%2?0x719b37:0x4d7939,7,4,.24);
    if(z>-1.6)for(let j=0;j<5;j++)g.leaf(x,y+r*.88,z,j*2.4,.075,.023,.02+rand()*.087,j%2?0xb6cf45:0x79af37);
  }
  g.tag=0;
  const X=m*(b?-.14:-.72),Y=b?-.047:.063,Z=b?-1.14:-1.51;
  bough(g,X,-.58,Z-.28,.226,rand);
  cottage(g,X,Y,Z,b);
  // Root footings descend through the bed under the elevated houses.
  function footing(x,y,z){
    g.cord([V(x,y-.026,z),V(x,y-.31,z-.06),V(x,-.82,z-.09)],[.128,.092,.18],0x603d28,10);
  }
  footing(X,Y,Z);
  bough(g,m*.98,-.43,-1.92,.314,rand);
  if(b){cottage(g,m*.96,.216,-1.67,true);footing(m*.96,.216,-1.67)}
  else {
    // The old hollow tree forks over the path on the departure side.
    g.cord([V(m*.86,-.37,-1.72),V(m*.716,.39,-1.68),V(m*.25,.56,-1.51),V(-m*.39,.76,-1.64)],
      [.18,.152,.104,.032],0x653e26,11);
    for(let j=0;j<4;j++){
      const x=m*(.73-j*.075),y=-.092+j*.014;
      g.cord([V(x,-.64,-1.46),V(x,y+.004,-1.46)],.012,wood);
      lamp(g,x,y,-1.46,.8);
    }
  }
  const lines=[[],[]];
  for(let i=0;i<=18;i++){
    const t=i/18,x=X+(m*.99-X)*t,z=Z+.17+(-1.41-Z-.17)*t,y=Y+((b?.216:.018)-Y)*t-.167*Math.sin(t*Math.PI);
    board(g,x,y,z,Math.abs(m*.99-X)/18-.003,.175,.023);
    if(i===5||i===14)g.cord([V(x,y-.012,z),V(x,-.72,z-.04)],[.031,.061],wood,7);
    for(let j=0;j<2;j++){
      const p=V(x,y+.077,z+(j?.079:-.079));lines[j].push(p);
      if(!(i%3))g.cord([V(x,y-.034,p.z),p],.008,wood,5);
    }
  }
  for(const line of lines)g.cord(line,.004,rope,4);
  garland(g,V(X,Y+.43,Z+.24),V(m*.96,b?.61:.47,-1.42),.158);
  if(b)garland(g,V(X,.38,Z+.19),V(-m*1.21,.52,-1.04),.136);
}
function canopyDetail(g,b){
  const rand=random(b?82:23);
  g.tag=1;
  for(let i=0;i<24;i++){
    const x=(rand()-.5)*5,z=-.65-3.54*rand(),y=.59+rand()*.47;
    const w=.14+rand()*.32;
    g.bean(x,y,z,w,.146,w,i%2?0x517b33:0x86a437,7,4,.3);
    for(let j=0;j<13;j++){
      const a=j*2.4;
      g.leaf(x+.8*w*Math.sin(a),y-.097,z+.8*w*Math.cos(a),a,.106,.046,-.06-rand()*.04,j%2?0x668f32:0xb1c944);
    }
  }
}
function landing(g,b,l){
  const x=b?-l.x:l.x,side=Math.sign(x);
  for(let j=0;j<(b?6:12);j++){
    board(g,x-side*.116,0,l.sill-.043-j*.085,.491+.014*Math.sin(j*7),.084,.055);
  }
  for(const sign of [-1,1]){
    const rail=x-side*.116+sign*.221;
    const line=[];
    for(let k=0;k<=(b?4:8);k++){
      const z=l.sill-.02-.086*k;
      if(k%2===0) {
        g.cord([V(rail,-.09,z),V(rail,.096,z)],[.016,.012],wood);
        if(!k)lamp(g,rail,.091,z,.85);
      }
      line.push(V(rail,k%2?.053:.078,z));
    }
    g.cord(line,.004,rope);
  }
  g.cord([V(x-side*.116-.158,-.153,.036),V(x-side*.116+.158,-.153,.036)],.034,wood,9);
  for(let i=0;i<2;i++){
    const x0=x-side*.116+(i-.5)*.28;
    const lip=l.sill-.05;
    g.cord([V(x0,-.057,lip),V(x0,-.068,b?-.29:-.79)],.042,wood,10);
    // Return the braces into a transverse beam in front of the stencil
    // plane, so their ends remain joined even from the back of the bank.
    g.cord([V(x0,-.053,lip),V(x0,-.158,.036)],[.024,.032],wood);
    g.cord([V(x0,-.158,.036),V(x0,-.064,.036)],.037,wood,8);
    g.cord([V(x0,-.064,-.1),V(x0,-.84,-.1)],[.047,.083],0x633923,9);
  }
}
function door(g,x,b){
  const z=b?-.24:-.76;
  g.cord([V(x,-.23,z-.23),V(x,.165,z-.2),V(x-.061,.54,z-.22),V(x+.24,1.2,z-.45)],
    [.326,.255,.208,.156],b?0x8b4628:0x68412b,17);
  for(let j=-1;j<=1;j+=2){
    g.cord([V(x,.41,z-.17),V(x+.16*j,.17,z-.03),V(x+.22*j,-.015,z+.04),V(x+.35*j,-.09,z+.077)],
      [.115,.074,.06,.018],wood,10);
    for(let k=0;k<6;k++)g.leaf(x+j*.176,.118,z+.062,j*(.55+.34*k),.059,.016,.069,0x699438);
  }
  for(let i=0;i<9;i++){
    g.tag=1;g.bean(x+(i-4)*.049,.293-.004*(i-4)**2+.017*Math.cos(i*.85),z-.01,.061,.041,.067,i%2?0x7d9f31:0x68943c,9,6,.12);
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
  for(const sign of [-1,1]){
    const X=x+sign*.161;
    g.cord([V(X,.064,z+.042),V(X,.073,z+.104)],.013,wood,7);
    lamp(g,X,.074,z+.1);
    for(let i=0;i<4;i++){
      const Z=z+.137+.031*i;
      g.bean(X+sign*.026,.001,Z,.056,.025,.042,0x587933,7,4,.21);
      for(let j=0;j<3;j++)g.leaf(X+sign*.034,.023,Z,sign*(.61+j*.65),.033,.01,.024,0x8dad42);
      if(i%2){
        g.cord([V(X,.01,Z),V(X,.052,Z)],.002,0x467237,4);
        g.bean(X,.054,Z,.011,.008,.011,i===1?0xffc033:0xfff5cb,7,4);
      }
    }
    if(b)windowpane(g,x+sign*.103,.306,z+.041,.041);
  }
  if(b){
    for(let j=0;j<3;j++){
      const r=.26-.048*j;
      g.lathe(x-.036,.37+j*.046,z-.196,[[0,r-.02],[.009,r],[.065,r-.076]],j%2?0xa23922:0xbf4424,19,.054);
    }
  }else{
    for(let i=0;i<8;i++){
      const a=i*.42;
      g.cord([V(x+.175*Math.cos(a),.216*Math.sin(a),z+.045),
        V(x+.196*Math.cos(a),.253*Math.sin(a),z+.084),V(x+.222*Math.cos(a),.289*Math.sin(a),z+.009)],
        [.018,.029,.042],i%2?0x83522e:0x775034,8);
    }
  }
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
    if(part==6.)p.y+=.004*sin(p.z*29.+clock*3.+p.x*14.);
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
      float angle=local.x*72.+local.z*46.+4.*sin(local.y*5.+local.x*9.+local.z*3.)+sin(local.z*17.-local.y*12.);
      float furrow=pow(.5+.5*sin(angle+sin(angle*.28)+sin(local.y*12.)),5.);
      c*=.915-.29*furrow+.068*sin(angle*4.)+.113*hash(floor(local.xy*365.+local.z*92.));
    }
    float lightPatch=.5+.5*sin(local.x*12.+local.z*7.+sin(local.x*32.+local.y*19.)+sin(local.z*19.+clock*.33));
    if(tag==1.||tag==5.||tag==7.){
      c*=.65+.32*lightPatch+.19*hash(floor(local.xz*190.));
      c+=vec3(.138,.113,.021)*pow(lightPatch,3.)*(1.-night);
    }
    if(tag==6.){
      float wave=sin(local.z*73.+local.x*31.+local.y*65.+clock*3.+sin(local.x*42.+clock));
      float fleck=smoothstep(.61,.96,lightPatch)*smoothstep(.8,1.,wave);
      c=c*(.68+.19*lightPatch)+vec3(.056,.091,.087)*fleck;
    }
    if(tag==2.) c=pigment*(.81+welcome*1.46+.064*sin(clock*3.+local.x*12.));
    ${b?'':'c*=mix(vec3(.69,.75,.81),vec3(1.),smoothstep(-.62,.02,local.z));'}
    float fog=smoothstep(1.4,6.6,-local.z);
    c=mix(c,mix(vec3(.58,.76,.55),vec3(.045,.13,.22),night),fog*.87);
  `;
  const inner=paint(u,'',vert,frag,test),outer=paint(u,'',vert,frag);
  const back=new Clay();forest(back,b,Math.sign(x));const backMesh=back.mesh(interior,inner);
  const leaves=new Clay();canopyDetail(leaves,b);
  const canopy=leaves.mesh(interior,inner);
  const surround=new Clay();trim(surround,l,edge,b?15:48);surround.mesh(stage,outer);
  const dock=group(stage),sill=new Clay();landing(sill,b,l);
  // Split at the physical aperture. Recessed boards, including their
  // rope ends, cannot appear beyond the rim at grazing angles.
  const sillGeo=sill.geometry();
  dock.add(new Mesh(sillGeo,paint(u,'',vert,'if(local.z<0.) discard;'+frag)));
  const recess=group(interior),tree=new Clay();door(tree,x,b);tree.mesh(recess,inner);
  recess.add(new Mesh(sillGeo,paint(u,'',vert,'if(local.z>=0.) discard;'+frag,test)));
  const panel=new Clay();
  for(let i=0;i<7;i++){
    const h=.103+.069*Math.sqrt(1-((i-3)/3.3)**2);
    board(panel,.013+i*.026,h,.011,.025,.025,h);
  }
  board(panel,.09,.061,.027,.172,.012,.015);
  panel.bean(.147,.079,.036,.011,.011,.009,0xffbd52,9,5);
  const hinge=group(recess,x-.09,0,-.144);
  if(b) panel.mesh(hinge,inner);
  const smoke=new Clay();
  smoke.tag=4;
  for(let i=0;i<5;i++) smoke.bean(-.14*Math.sign(x)+.13,.56+i*.073,-1.211,.035,.033,.033,0xffecd6,7,5,.17);
  const chimney=smoke.mesh(interior,inner);
  const rotor=group(interior,-.14*Math.sign(x)-.237,.261,-.847);
  if(b){
    const blades=new Clay();
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      blades.grid(1,3,(u,v)=>blades.vertex((.067+.152*v)*Math.cos(a)-u*.052*Math.sin(a),(.067+.152*v)*Math.sin(a)+u*.052*Math.cos(a),.003*u,0xffebbc),false);
      blades.cord([V(),V(.227*Math.cos(a),.227*Math.sin(a),0)],.009,wood);
    }
    blades.cord([V(0,0,-.27),V(0,0,0)],.017,wood,8);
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
  return (s,quality)=>{
    canopy.visible=quality>.51;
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
  return (s,q)=>{a(s,q);b(s,q)};
}
