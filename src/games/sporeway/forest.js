import { TAU,random } from './craft.js';
import { V,clamp,ease } from './layout.js';
import { cushion } from './moss.js';
import { gust } from './landscape.js';

export const BARK=3,MOSS=4,HOLLOW=5,BLADE=6,CLOVER=7;
export const oak=0xe3c4a3;
const {sin,cos,PI}=Math;

// One height field on both sides of the glass. The last strip curls
// onto the room floor. Reserve the space directly under the loose log.
function hillside(l,x,home){
  const side=Math.sign(x),floor=l.floor-l.y,w=l.radius;
  const reach=Math.min(.215,l.sill*.93);
  const border=X=>{
    const bank=X*side/w;
    if(!home){
      const room=ease((1-Math.abs(bank))*9);
      const lane=ease((Math.abs(X-l.stageX)-.083)/.134);
      const wave=.62+.143*sin(11*bank)+.11*cos(24*bank)+.069*sin(47*bank);
      return reach*room*wave*(.34+.66*lane);
    }
    return reach*(.68+.164*sin(bank*7)+.125*cos(bank*19)+.029*sin(bank*42))
      *ease((1-Math.abs(bank))*7)*(.29+.71*ease(Math.abs(X-x+side*.16)/.22));
  };
  // Put the low saddle in front of the foot of the painted stream. Leave
  // a sightline through the ferns to the distant bend even for a tall eye.
  const distance=clamp(l.depth*.5,.68,1.1);
  const far=clamp(distance*((l.eye.y-l.floor-.16)/Math.max(.1,l.eye.y+.81*l.height)-1),.78,2.1);
  const bed=(X,Z)=>{
    const d=-Z,a=X*side;
    const cover=ease(d/.21);
    const rise=ease((d+.22)/(home?.58:.88));
    const knoll=ease(1-Math.abs(X-x+.039*side)/.65)*rise;
    const hill=ease((-a-.12)/.66)*ease(d/.61)*.32;
    const humps=.032*sin(11*a+sin(13*d))+.018*cos(d*22+a*13)+.01*sin(a*32+d*16);
    const slope=(.09+hill+knoll*(-floor-(home?.4:.29))+humps)*cover;
    const hem=(home?.059+.016*sin(a*22)+.014*cos(a*36):
      .067+.023*sin(a*18+d*15)+.016*cos(a*39-d*28)+.01*sin(a*71+d*36))*ease((w-Math.abs(X))*6);
    const top=floor+hem+Math.max(0,slope);
    if(Z<=0)return Math.min(home?-.268:-.159,top);
    const t=1-Z/Math.max(.001,border(X));
    return floor+hem*(home?ease(t):Math.sqrt(Math.max(0,t))*(1+.16*sin(PI*t)));
  };
  return {border,floor,bed,far,home,islands:[],columns:home?52:76};
}

function soil(g,l,h,room){
  const {floor,bed,border,far}=h;
  const w=l.radius,n=h.columns,extra=room?0:8;
  g.tag=MOSS;
  // The approach and forest share all columns along Z=0. Extra
  // columns beyond the sides close the view at very shallow angles.
  g.grid(n+extra*2,room?6:22,(u,v,i)=>{
    const col=i-extra;
    const p=2*col/n-1;
    const X=p*w+Math.sign(p)*Math.max(0,Math.abs(p)-1)*5;
    const Z=room?border(X)*(1-v):-far*v*(1+.077*sin(X*8)+.139*cos(X*4));
    const height=bed(X,Z);
    const edge=room?.41+.59*ease(v*3):1;
    const shade=ease((Math.abs(X-l.x+l.sign*.116)-.21)/.36);
    const dark=h.home?edge:edge*(.54+.46*shade);
    g.vertex(X,height,Z,0xfffdeb,dark*(.76+.19*sin(X*13-Z*6)+.12*cos(Z*12)));
  },false);
  // Hide the underside when looking across the threshold at floor level.
  if(room)g.grid(n,1,(u,v)=>{
    const X=(2*u-1)*w;
    g.vertex(X,v?bed(X,0):floor,0,0x586433,.32);
  },false);
  g.tag=0;
}

function fern(g,p,a,r,count){
  g.tag=BLADE;
  for(let i=0;i<count;i++){
    const angle=a+2.4*i,k=r*(.52+.47*cos(i*4.8)**2),spread=k*(.44+.49*sin(i*9)**2);
    g.leaf(p.x,p.y,p.z,angle,spread,.15*k,k*(i%2?.47:.83),[0x7dba28,0x509e50,0xbace43][i%3]);
  }
  g.tag=0;
}

// Curled leaves have a ridged centre and pointed tips. The crease
// catches the same grazing light as the much larger blades at the rim.
function leaf(g,p,a,len,rise,col){
  const rib=[];
  g.grid(6,12,(u,t,i)=>{
    const h=Math.sin(PI*t);
    const breadth=len*.29*h**.77*(1+.059*sin(t*36));
    const s=(u*2-1)*breadth,d=len*t;
    const X=p.x+sin(a)*d+cos(a)*s,Z=p.z+cos(a)*d-sin(a)*s;
    const Y=p.y+rise*t+.18*len*h-Math.abs(s)*.45;
    g.vertex(X,Y,Z,col,.66+t*.31+.18*sin(20*t+Math.abs(s)*32));
    if(i===3)rib.push(V(X,Y+.001,Z));
  },false);
  g.cord(rib,.0018,0xe2d271,4);
}

function sprout(g,p,r){
  g.lathe(p.x,p.y,p.z,[[0,r*.24],[.4*r,.31*r],[1.15*r,.17*r]],0xe8d397,7);
  g.lathe(p.x,p.y+r,p.z,[[0,0],[0,.76*r],[.13*r,r],[.45*r,.88*r],[.69*r,.5*r],[.75*r,0]],0xe99724,10,.06);
}

function pasture(g,l,h,x,home,rand,plant){
  const side=Math.sign(x),w=l.radius;
  const ground=(X,Z)=>V(X,h.bed(X,Z),Z);
  if(home){
    // Pull the roots into the knoll, out of the travel lane. Both the
    // arch and this bank stay put while the little landing moves.
    for(const dir of [-1,1]){
      const root=[],radii=[];
      for(let i=0;i<=12;i++){
        const t=i/12;
        const X=x+dir*(.179+.37*t+.047*sin(9*t));
        const Z=-.092-.202*(1-t);
        const y=h.bed(X,Z);
        root.push(V(X,y+(.02-y)*(1-ease(t*1.85))-.025*t,Z));
        radii.push(.012+.082*(1-t)+.018*sin(t*PI));
      }
      g.tag=BARK;g.cord(root,radii,oak,10);
    }
    // Two rooted posts meet the sleeves under the moving platform.
    for(const dir of [-1,1]){
      const X=x-side*.116+dir*.14,Z=-.129;
      const top=-.192;
      const p=ground(X+dir*.106,Z-.025);
      g.tag=BARK;
      g.cord([p,V(X+dir*.018,top-.229,Z-.016),V(X,top-.1,Z),V(X,top,Z)],
        [.083,.051,.043,.041],oak,9);
    }
  }
  if(home)for(let j=0;j<28;j++){
    const X=(rand()-.5)*2.38*w,Z=-.1-rand()*(h.far-.18);
    const p=ground(X,Z),r=.048+rand()*.123;
    // Keep isolated cushions out of the trunk and its flared roots.
    if(Math.abs(X-x)<.32+r && Z>-.84)continue;
    if(Math.abs(X-x+side*.116)<.35 && p.y+r>-.245)continue;
    g.tag=MOSS;
    g.bean(X,p.y-.019,Z,r,r*.54,r*.88,0xedfbab,8,5,.15);
    fern(g,p,rand()*TAU,r,5);
    if(j%3===0){
      g.tag=0;
      for(let i=0;i<4;i++){
        const stem=p.clone().add(V((rand()-.5)*.083,r*(.71+.54*rand()),.03*rand()));
        g.cord([p,stem],.0018,0xb0ad36,4);
        g.bean(stem.x,stem.y,stem.z,.004,.009,.004,0xffce50,5,3);
      }
    }
  }
  if(!home){
    // Low cushions continue behind the glass without a fringe of grass.
    g.tag=MOSS;
    for(let j=0;j<22;j++){
      const X=-side*w*(.54+.84*rand()),Z=-.1-rand()*.86,r=.058+.116*rand();
      cushion(g,X,h.bed(X,Z)-.024,Z,r,.62*r,.92*r,TAU*rand());
    }
  }
  // A few large, separate silhouettes give a scale reference and
  // parallax without crowding the painted mill or the waiting Scouts.
  const a=ground(-side*w*.89,-.32);
  g.tag=BLADE;
  leaf(g,a,side*.65,.25,.24,0x95bc2c);
  leaf(g,a,-side*.39,.18,.42,0x4b9935);
  if(!home){
    const bud=a.clone().add(V(side*.114,.46,.062));
    plant.flower.copy(bud);
    plant.flower.y+=l.y;
    g.cord([a,a.clone().add(V(.04*side,.314,.02)),bud],[.007,.005,.004],0x86a530,6);
    for(let i=0;i<14;i++){
      const phi=i*TAU/14;
      g.grid(2,5,(u,t)=>{
        const d=.011+.073*t,s=.015*(u*2-1)*sin(t*PI)**.56;
        const dx=cos(phi)*d+sin(phi)*s,dy=sin(phi)*d-cos(phi)*s;
        g.vertex(bud.x+dx,bud.y+dy*.76-.018*t*t,bud.z-dy*.62+.008*t,0xfff8d2,.75+.5*t);
      },false);
    }
    g.bean(bud.x,bud.y+.006,bud.z+.007,.022,.021,.019,0xffbe13,10,6);
  }
}

// Golden seed heads catch the low sun just beyond the rim. Keep
// the motion pinned to the stem bases and the heads on the last ring.
function seedHeads(g,p,dir,rand){
  const gold=0xf4bc43;
  for(let i=0;i<5;i++){
    const k=.119+rand()*.131;
    const base=p.clone().add(V(.019*dir*i,0,.004*i));
    const tip=base.clone().add(V(dir*(.012+.09*rand()),k,.024));
    const bend=base.clone().lerp(tip,.54);
    bend.x-=dir*.031;
    const first=g.parts.length;
    g.tag=CLOVER;
    g.cord([base,bend,tip],[.0025,.0018,.0013],0x99ad43,4);
    for(let j=first;j<g.parts.length;j++)g.parts[j]+=.105*Math.floor((j-first)/4);
    g.tag=CLOVER+.21;
    g.bean(tip.x,tip.y+.008,tip.z,.005,.013,.005,gold,6,4,.07);
    g.bean(tip.x,tip.y+.019,tip.z,.003,.005,.003,0xffe795,5,3);
  }
  g.tag=0;
}

// A low, branching carpet. Sink the large pillows through the slope,
// breaking into smaller, isolated colonies with their own contact shade.
function carpet(g,l,h,rand){
  g.tag=MOSS;
  for(let i=0;i<28;i++){
    const x=l.sign*l.radius*((i+rand()*.66)/28*1.9-.95);
    const z=h.border(x),lane=Math.abs(x-l.stageX)<.157;
    const r=.038+rand()*.052;
    const k=Math.min(1,z/.112);
    cushion(g,x,h.floor,z*.39,r,(.077+.044*rand())*k,Math.min(z*.39,r),rand()*TAU,10);
    if(lane || z<.034)continue;
    const reach=Math.min(l.sill*.95-z,.089);
    const count=2+i%3;
    for(let j=0;j<count;j++){
      const t=(j+1)/count;
      const X=x+.037*t*sin(i*3+j*.41),Z=z+reach*(t-.25);
      const w=(.011+.036*(1-t))*(.71+.61*rand())*Math.min(1,l.sill/.14);
      const d=Math.min(w*.84,l.sill*.98-Z);
      if(Math.abs(X-l.stageX)<.117+w || d<.004)continue;
      cushion(g,X,h.floor,Z,w,w*(.39+.29*rand()),d,i+j,7);
      h.islands.push({x:X,z:Z,w,d});
    }
  }
}

// A small footprint beyond the stencil. Side clusters stay below the
// boards even in compact rooms and leave the centre of the room clear.
function fringe(g,l,h,x,home,rand,plant){
  const side=Math.sign(x),w=l.radius;
  if(!home)carpet(g,l,h,rand);
  for(const dir of [-1,1]){
    if(home){
      const X=dir*w*.83,Z=h.border(X)*.25;
      const p=V(X,h.bed(X,Z)-.017,Z);
      fern(g,p,rand()*TAU,dir===side?.137:.196,9);
      if(dir===side)seedHeads(g,p,dir,random(476));
      for(let i=0;i<6;i++){
        const Y=X-dir*i*.049,d=h.border(Y)*(.22+rand()*.4);
        const r=.021+.038*rand();
        g.tag=i%3?MOSS:0;
        g.bean(Y,h.bed(Y,d)-r*.24,d,r,r*.75,r*.74,i%3?0xdafaab:0x927857,8,5,.16);
      }
    }
    if(dir===side)continue;
    g.tag=0;
    for(let j=0;j<3;j++){
      const Y=dir*(w*.7-.049*j),d=h.border(Y)*.67;
      sprout(g,V(Y,h.bed(Y,d)-.006,d),[.031,.022,.014][j]);
    }
  }
  const root=[],radii=[];
  for(let i=0;i<=12;i++){
    const t=i/12,X=side*w*(-.91+.64*t);
    const Z=(.24+.66*t)*h.border(X);
    root.push(V(X,h.bed(X,Z)-.013+.015*sin(PI*t),Z));
    radii.push(.043*(1-t)+.003);
  }
  g.tag=BARK;
  g.cord(root,radii,oak,9);
  // A clover leaning out across the room-side corner. Keep its tip
  // well outside the path of even the shortest loose log.
  const {k,foot,tip}=plant,angle=home?.6:.16;
  g.tag=CLOVER;
  const first=g.parts.length;
  g.cord([foot,foot.clone().add(V(-side*.06,.117,.004).multiplyScalar(k)),tip],
    [.006*k,.005*k,.003*k],0x689329,7);
  // Encode a bend weight in the fractional part of the tag. Keep the
  // root still, flex the middle ring, carry the entire leaf at the tip.
  for(let i=first;i<g.parts.length;i++)g.parts[i]+=[0,.11,.4][Math.floor((i-first)/7)];
  g.tag=CLOVER+.4;
  for(let i=0;i<3;i++){
    const phi=angle+TAU*i/3;
    g.grid(8,10,(u,t)=>{
      const wave=2*u-1;
      const r=.113*k*(1-.13*Math.exp(-wave*wave*25));
      const d=r*t,f=wave*.048*k*sin(PI*t)**.57;
      const dx=cos(phi)*d+sin(phi)*f,dz=sin(phi)*d-cos(phi)*f;
      const y=.023*k*sin(t*PI)+Math.abs(f)*.28-dz*.53;
      const vein=.21*Math.exp(-(((t-.42+.24*Math.abs(wave))/.079)**2));
      g.vertex(tip.x+dx,tip.y+y,tip.z+dz*.83,wave===0?0xadc744:0x8ec231,
        .47+.52*t+vein+.29*(wave===0)+.081*cos(42*t+wave*4));
    },false);
  }
  g.tag=0;
  // The right-hand lane can move inwards to clear the return ring.
  const a=home?-.68:Math.min(-.49,(side*l.stageX-.135-Math.min(.131,l.sill*.66))/w);
  leaf(g,V(side*w*a,h.floor+.003,l.sill*.81),side*1.38,Math.min(.131,l.sill*.66),.004,0xe8a432);
  // Keep the floor cut flush and confine projecting leaves in short rooms.
  for(let i=0;i<g.pos.length;i+=3){
    g.pos[i+1]=Math.max(h.floor,g.pos[i+1]);
    g.pos[i+2]=clamp(g.pos[i+2],0,l.sill*.99);
  }
}

// The nod drives the stem in its local space and the insect in room
// space. The far bank has the same half-turn as the portal.
export function clover(l,home){
  const dir=home?-1:1,side=dir*l.sign,k=Math.min(1,l.sill/.175);
  const foot=V(-side*l.radius*.93,l.floor-l.y+.009,.031*k);
  const tip=foot.clone().add(V(-side*.082*k,(home?.206:.265)*k,.074*k));
  const contact=V(),nod=V();
  return {foot,tip,k,contact,nod,flower:V(),rest:{value:0},wind:0,update(time){
    const t=time-(home?1.1:0);
    this.wind=gust(t);
    const flex=(.005+.024*this.wind)*k;
    nod.set(dir*sin(t*2.1),-.37+.35*cos(t*2.2),dir*.42*sin(t*2.8)).multiplyScalar(flex);
    contact.copy(tip).add(nod);
    contact.y+=l.y;
    if(home){contact.x*=-1;contact.z=l.depth-contact.z}
  }};
}

export function forestFloor(inside,outside,l,x,home,rand,plant){
  const hill=hillside(l,x,home);
  soil(inside,l,hill,false);
  soil(outside,l,hill,true);
  pasture(inside,l,hill,x,home,rand,plant);
  // Bark uses red for value and blue for moss coverage. Bake contact
  // with the actual ground here, so growth follows the fluted roots.
  for(let i=0;i<inside.pos.length;i+=3){
    inside.pos[i+1]=Math.max(inside.pos[i+1],hill.floor);
    inside.pos[i+2]=Math.min(inside.pos[i+2],0);
    if(inside.parts[i/3]===BARK){
      const X=inside.pos[i],Z=inside.pos[i+2];
      inside.colors[i+2]=ease((hill.bed(X,Z)-inside.pos[i+1]+.135+.038*sin(32*X+Z*13))/.164);
    }
  }
  fringe(outside,l,hill,x,home,rand,plant);
  return hill;
}
