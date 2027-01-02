import { Mesh } from 'three';
// The room furniture of the Lily Ocean. All detail, even underneath, is
// part of the same indexed surface per object. Metres from each socket.
import { Clay,TAU,group,paint } from './craft.js';
import { widthAt,center,height } from './berths.js';
import { film } from './film.js';
import { V,ease } from './layout.js';
import { blend,GREEN,BRASS,PETAL,LAMP,CUT } from './joinery.js';
import { blade } from './parts.js';
import { WATER,BOAT } from './ocean-light.js';
import { petalBoat } from './ocean-garden.js';

const {sin,cos,abs,PI}=Math;

// A continuous rolled edge, from a level, veined pad round to its fluted
// belly. Only the tendrils and dew move. Never displace the walking lane.
function island(l){
  const g=new Clay();
  // The rim curls over into the underside, with a rib down the keel.
  const section=[[-1,-.006,0xe58545],[-1,0,0xfacd5d],[-.94,0,0xa8d95a],[-.48,0,0x61b875],
    [0,0,0x93c965],[.48,0,0x61b875],[.94,0,0xa8d95a],[1,0,0xfacd5d],[1,-.006,0xe58545],
    [.94,-.016,0x812340],[.33,-.033,0xbc4562],[0,-.042,0xffac50],[-.33,-.033,0xbc4562],[-.94,-.016,0x812340]];
  const rows=[0,0,.025,.05,.075,.1,.13,.15,.175,.2,.225,.25,.275,.3,.325,.34,.35,.375,.4,.4];
  g.grid(section.length,rows.length-1,(u,v,i,j)=>{
    const [x,y,color]=section[i],d=rows[j],end=!j||j===rows.length-1;
    g.tag=y<-.012?23:y<0||abs(x)===1?22:21;
    g.vertex(center(l,d)-l.x+(end?0:x*widthAt(l.dock,d)),height(l,d)-l.y+(end?-.009:y),
      .2-d,color,.91+.09*cos(48*d));
  });
  return g.geometry();
}
function padMaterial(u){
  return paint(u,'','if(part==24.)p.y+=.0025*sin(clock*1.7+position.z*24.);',`
    float kind=floor(id+.5),day=1.-.6*night;
    vec3 sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
    if(kind==21.){
      float a=abs(local.x)*36.+sin(local.z*18.)*.6;
      float vein=sin(2.7*a+local.z*68.);
      float mid=exp(-abs(local.x)*260.);
      float wear=hash(floor(local.xz*610.));
      c*=.98+.055*vein+.035*sin(a*8.+local.z*210.);
      c+=vec3(.32,.19,.05)*(mid+.15*pow(max(0.,vein),12.)+.4*step(.973,wear)*day);
      c+=vec3(.04,.09,.09)*pow(max(0.,dot(normalize(n+vec3(.1*vein,0.,.08*cos(a))),sun)),8.);
    }else if(kind==10.)c=pigment*(1.+.5*night);
    else if(kind==22.)c+=pigment*.30;
    else if(kind==23.)c+=pigment*(.3+.24*pow(.5+.5*sin(local.z*82.+abs(local.x)*33.),3.));
  `);
}
function pad(parent,u,{width,depth}){
  const g=new Clay(),X=width/2,Z=depth/2,r=Math.min(X*.34,Z*.49);
  const outline=(a,k,y)=>{
    const x=sin(a),z=cos(a);
    return V(k*(Math.sign(x)*(X-r)+r*x),y,k*(Math.sign(z)*(Z-r)+r*z));
  };
  const rows=[[0,0,0x489576],[.46,0,0x5fb881],[.87,0,0x90ca67],[.978,0,0x6fab4e],
    [.997,.001,0xc5da5f],[1,-.004,0xf6cd61],[1,-.009,0x9f422e],[.987,-.014,0x672539],
    [.96,-.019,0x613052],[.7,-.032,0x9b4461],[.32,-.041,0xc55a66],[0,-.044,0xf5af69]];
  g.grid(36,rows.length-1,(t,v,i,j)=>{
    const [k,y,col]=rows[j],a=TAU*(t+1/72),p=outline(a,k,y);
    g.tag=j<4?21:j<8?22:23;
    g.vertex(p.x,y,p.z,col,.9+.1*cos(a*8));
  });
  // Radial ribs meet in a golden bud. The ribs run right round the ends.
  g.tag=GREEN;
  for(let i=0;i<12;i++){
    const a=(i+.5)*TAU/12;
    const path=rows.slice(7).map(([k,y])=>outline(a+.21*(1-k),k,y));
    g.cord(path,[.001,.002,.003,.005,.003],0xf3a44b,5);
  }
  g.tag=BRASS;g.bean(0,-.044,0,.022,.012,.022,0xe69539,10,5);
  for(const side of [-1,1]){
    const x=side*(X-.032),z=side*(Z-.03);
    for(let i=0;i<3;i++)blade(g,V(x,-.019,z),side*(1+i*.48),.039+.014*i,.012,0x58ac74,{rise:.13,fall:.65,tag:24});
    g.tag=LAMP;g.bean(x,-.027,z,.007,.012,.007,0xffbd42,6,4);
  }
  const mat=padMaterial(u);
  return g.mesh(parent,mat);
}

// A freestanding door with planks on both faces, a raised arch, petal
// scales, brass bosses and a keyhole lit from the other side.
function door(parent,u){
  const g=new Clay(),wood=25,light=26;
  const arch=(r,z)=>{
    const p=[V(-r,0,z)];
    for(let i=0;i<=28;i++)p.push(V(-r*cos(i*PI/28),.104+r*sin(i*PI/28),z));
    p.push(V(r,0,z));return p;
  };
  g.tag=wood;
  for(const side of [-1,1])g.grid(36,7,(t,v)=>{
    const x=.094*(t*2-1),y=v*(.104+Math.sqrt(Math.max(0,.094**2-x*x)));
    g.vertex(x,y,side*(.007+.005*sin(t*PI)),blend(0x633344,0xb96a43,t),.71+.29*v);
  },false);
  g.tag=CUT;g.cord(arch(.109,0),.016,0x843741,9);
  for(const side of [-1,1]){
    g.tag=light;g.cord(arch(.094,side*.009),.0037,0xffaf38,6);
    g.tag=BRASS;g.cord(arch(.1,side*.014),.0027,0xffc456,5);
    for(let i=0;i<=14;i++){
      const a=PI*i/14,x=.111*cos(a),y=.104+.111*sin(a);
      g.tag=PETAL;
      g.grid(6,6,(t,v)=>{
        const d=.037*v,w=(2*t-1)*.015*sin(PI*v);
        g.vertex(x+d*cos(a)-w*sin(a),y+d*sin(a)+w*cos(a),
          side*(.01+.014*sin(v*PI)-abs(w)*.42),blend(0xb5264c,0xffbc82,v));
      },false);
      g.tag=BRASS;g.bean(x,y,side*.016,.004,.004,.004,0xffca5e,6,3);
    }
    for(const dx of [-1,1]){
      g.tag=BRASS;
      for(const y of [.035,.113])g.bean(dx*.078,y,side*.011,.022,.006,.004,0xffb348,7,4);
    }
    g.tag=BRASS;g.bean(0,.084,side*.012,.02,.026,.003,0x713023,12,6);
    g.tag=light;g.bean(0,.089,side*.016,.007,.007,.003,0xffdc65,9,5);
    g.lathe(0,.079,side*.016,[[-.009,.006,.002],[.007,.002,.002]],0xffd652,8);
  }
  g.tag=CUT;g.cord([V(-.12,0,0),V(.12,0,0)],.01,0x763440,9);
  const call={value:0},wave={value:9};
  const mat=paint({...u,call,wave},'','',`
    float kind=floor(id+.5);
    if(kind==1.)c+=pigment*(.16+.38*max(0.,-n.y))+.12*rim;
    if(kind==12.)c+=vec3(1.,.8,.51)*(.04+.25*rim);
    float radius=length(local.xy-vec2(0.,.077));
    if(wave<1.&&radius<wave*.19+.004*sin(local.x*146.+local.y*74.))discard;
    float gleam=.1+.9*call;
    if(kind==25.){
      float x=local.x*34.+.5;
      float seam=1.-smoothstep(.006,.036,abs(fract(x)-.5));
      float grain=sin(x*25.+4.*sin(43.*local.y+sin(9.*x)));
      c*=.91+.10*grain-.53*seam;
      float edge=abs(length(vec2(local.x,max(0.,local.y-.104)))-.094);
      c+=vec3(1.,.37,.04)*gleam*(.18*seam+.68*exp(-edge*96.)+.7*exp(-radius*52.));
    }else if(kind==26.)c=gleam*vec3(1.65,.73,.12);
    if(wave<1.)c+=vec3(1.,.53,.13)*exp(-abs(radius-wave*.19)*66.);
  `,{},'uniform float call,wave;');
  const mesh=g.mesh(parent,mat);mesh.name='Petal door';
  return (s,l)=>{
    mesh.position.set(l.x,l.y,l.depth-.032);
    mesh.visible=s.phase!=='enter'&&s.phase!=='close'&&s.phase!=='next'&&(s.phase!=='open'||s.elapsed<.46);
    call.value=s.arrived/s.folk.length*(.94+.06*sin(s.world.time*3));
    wave.value=s.phase==='open'?Math.min(.999,ease(s.elapsed/.46)):9;
  };
}

// The sail stores its coordinates
// in the colour channels. Keep them for the silk, use real pigments below.
function ship(parent,u){
  const g=new Clay();
  petalBoat(g,false,true);
  for(let i=0;i<g.parts.length;i++){
    const j=3*i;
    g.pos[j]*=1.36;g.pos[j+1]=(g.pos[j+1]-WATER-.008)*.85;g.pos[j+2]*=.87;
    g.parts[i]=Math.round((g.parts[i]-BOAT)*20);
  }
  // Closed keel below the overlapping strakes.
  g.tag=0;
  g.grid(12,28,(t,v)=>{
    const k=v*2-1,w=.045*(1-abs(k)**2.5)**.72+.003;
    g.vertex(w*cos(TAU*t),-.029+.062*abs(k)**3+.009*sin(TAU*t),.261*k,0x783925);
  });
  // A little bank of mist breaks round the bow. Same draw as the ship.
  g.tag=10;
  for(let i=0;i<7;i++)g.bean(sin(i*8)*.08,.035+.05*sin(i*13),-.21+i*.07,.115,.083,.113,0xe2f8fa,9,6);
  // Dark hatch, rolled brass lip and a hinged, veined leaf. Mirror just
  // the deck fittings, so the lantern and the sail keep their winding.
  g.tag=11;
  g.lathe(.049,.003,-.084,[[0,.039],[.002,.039],[.002,0]],0x351b33,14);
  g.cord(Array.from({length:17},(_,i)=>V(.049+.04*cos(i*PI/8),.005,-.084+.04*sin(i*PI/8))),.004,0xf8ac38,5);
  g.tag=12;
  g.grid(6,10,(u,v)=>{
    const w=2*u-1;
    g.vertex(v,.004*w*w,-.09+w*(.038+.016*sin(v*PI)),abs(w)<.1?0xfbe576:0x96cb50,.84+.16*cos(27*v-abs(w)*3));
  },false);
  // Lower the rail at the gangway, on either tack.
  for(let i=0;i<g.parts.length;i++)if(!g.parts[i]&&abs(g.pos[i*3+2]+.09)<.055&&g.pos[i*3+1]>.001)
    g.pos[i*3+1]*=.08;
  // Curl the last few centimetres back over the stern. The gangway
  // stays centred on the hatch even with only 48 cm behind the joint.
  for(let j=2;j<g.pos.length;j+=3)if(g.pos[j]<-.18)g.pos[j]=-.18+.69*(g.pos[j]+.18);
  const fog={value:0},gang={value:V()};
  const mat=paint({...u,fog,gang},'uniform vec3 gang;',
    `if(part==11.)p.x*=gang.x;
     if(part==12.){p.y+=gang.z*p.x+.002;p.x=-gang.x*(.048+p.x*gang.y);}
     if(part==3.)p.z+=.015*sin(clock*3.+position.x*12.)*sin(color.y*3.14159);
     if(part==10.)p.y+=.022*sin(clock*2.+position.z*13.);`,
    `float band=floor(id+.5);
     if(band==3.){
       float vein=pow(.5+.5*cos(82.*pigment.x+sin(7.*pigment.y)),8.);
       c=mix(vec3(.79,.035,.13),vec3(1.,.82,.48),pigment.y)*(.8+.18*vein+.27*rim);
       c+=vec3(.18,.12,.065)*pow(abs(2.*pigment.x-1.),6.);
     }else if(band==6.)c=vec3(1.,.61,.16);
     else if(band==10.){
       if(fog<.01)discard;
       c=vec3(.73,.9,.99);
     }else c*=.97+.06*sin(local.z*196.+sin(local.y*165.)*3.);`,
    {alphaToCoverage:true},'uniform float fog;');
  mat.fragmentShader=mat.fragmentShader.replace('vec4(c,1.)','vec4(c,band==10.?fog*(1.-rim)*.63:1.)');
  const mesh=g.mesh(parent,mat);mesh.name='Petal ship';
  // The leaf is authored at unit length and extended by the vertex shader.
  const bound=mesh.geometry.boundingSphere;
  bound.center.set(0,.12,0);
  return f=>{
    mesh.visible=f.scale>.001;
    mesh.position.copy(f.p);mesh.rotation.y=f.yaw;mesh.scale.setScalar(f.scale);
    gang.value.set(f.side,(f.length-.04)*f.plank,.16*(1-f.plank));
    bound.radius=Math.max(.44,f.length*f.plank+.16);
    fog.value=ease(1-f.time/1.33)+ease((f.leaving-1)/1.1);
  };
}

const lily={pad,door,ship};
// Same order as landscape.maps. A new style can replace any one row.
const styles=[lily,lily,lily,lily,lily,lily];
export function harbour(root,u){
  const stage=group(root);stage.name='Floating docks';
  const glow=film(stage);
  let style,room,wall,sail,latch;
  return s=>{
    const l=s.layout,next=styles[s.world.map];
    if(!style){
      style=next;
      sail=style.ship(stage,u);latch=style.door(stage,u);
      wall=style.pad(stage,u,s.wallLeaf);wall.name='Wall dock';
    }
    if(room?.userData.dock!==l.dock){
      if(!room){
        room=new Mesh(island(l),padMaterial(u));room.name='Room dock';stage.add(room);
      }else{
        room.geometry.dispose();room.geometry=island(l);
      }
      room.userData.dock=l.dock;
    }
    room.position.set(l.x,l.y,l.sill-l.roomLength*.5);
    room.scale.setScalar(s.fold);room.visible=s.fold>0;
    wall.position.set(l.x+l.sign*(s.wallLeaf.lo+s.wallLeaf.hi)/2,l.y+.0003,l.depth-l.sill/2);
    sail(s.ship);latch(s,l);glow(s);
  };
}
