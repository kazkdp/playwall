import { ShaderMaterial, Vector3 } from '@iwsdk/core';
import { Sculpt } from './sculpt.js';
import { TAU, damp } from './flight.js';

const brass=0xffac39, vermilion=0xcf3734;
const LAMP=2, LEAF=3, ICE=4, CLOUD=5, BIRD=6, SERPENT=7;

// An old guardian just under the cloud shelf. The whole silhouette rises
// on a single breath. It has its own batch to cull it between sightings.
function dreamer(b) {
  const fur=0x8697d4;
  b.sweep([[-.57,0,0,.28],[-1.94,.11,-.93,.39],[1.58,.53,-.69,.43],[1.15,-.14,-.02,.21]],fur,0,13,36);
  b.sweep([[1.15,-.14,-.02,.21],[.69,-.56,.28,.27],[-.12,.087,.33,.13],[-.37,.2,.49,.014]],fur,0,12,21);
  b.oval([-.49,.067,.1],[.43,.34,.32],0x9daee3,0,[0,0,-.12],18);
  b.oval([-.39,-.05,.29],[.32,.17,.23],0xffdab6,0,[0,0,0],14);
  b.oval([-.36,.022,.499],[.078,.039,.038],0xab7085);
  for(const side of [-1,1]) {
    const x=-.47+side*.197;
    b.sweep([[x-.071,.123,.383,.009],[x-.024,.056,.413,.014],[x+.04,.065,.402,.014],
      [x+.078,.127,.381,.006]],0x312651);
    b.sweep([[x,.319,.084,.073],[x+.084*side,.59,-.09,.054],
      [x+.27*side,.48,-.264,.032],[x+.265*side,.681,-.282,0]],brass);
    b.sweep([[x,.016,.445,.012],[x+.52*side,.142,.479,.012],
      [x+.66*side,-.42,.34,.008],[x+.72*side,.014,.33,0]],0xffd97a);
    b.oval([x+side*.219,.17,0],[.214,.073,.073],0xffb2a7,0,[0,0,.25*side],9);
  }
}
function lantern(b,x,y,z,r) {
  b.sweep([[x,y+r*3.5,z,.002],[x,y+r*3,z,.003],[x,y+r,z,.003],[x,y,z,.002]],brass,LAMP,4,3);
  b.oval([x,y,z],[r,r*1.34,r],0xff772e,LAMP,[0,0,0],8);
  for(const s of [-1,1]) b.oval([x,y+s*r*1.25,z],[r*.64,r*.22,r*.64],0x752443,LAMP,[0,0,0],6);
}

function garden(b,moon) {
  // Arched red footbridge with individually carved steps and lanterns.
  const z=-1.83, y=-1.378, width=1.18;
  const deck=new Vector3(), normal=new Vector3();
  const cross=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]];
  for(let i=0;i<32;i++) {
    b.grid(1,4,(u,v,k,j)=>{
      const t=(i+k)/16-1, [side,top]=cross[j];
      deck.set(width*t,y+.184*(1-t*t)+top*.038,z+side*.127);
      normal.set(.368*t*top,.9*top,side).normalize();
      b.vertex(deck,normal,i%2 ? 0x9b3b38 : 0xae5439,0,u,v);
    });
  }
  for(let i=0;i<=32;i+=2) {
    const t=(i-16)/16,x=t*width,h=y+.184*(1-t*t);
    for(const s of [-1,1]) {
      b.oval([x,h+.083,z+s*.106],[.012,.117,.012],vermilion,0,[0,0,0],6);
      if(i%4===0)b.oval([x,h+.183,z+s*.106],[.018,.021,.018],brass,LAMP,[0,0,0],5);
    }
  }
  for(const s of [-1,1]) {
    const d=z+s*.106;
    b.sweep([[-width,y+.17,d,.014],[-width/3,y+.415,d,.014],[width/3,y+.415,d,.014],[width,y+.17,d,.014]],vermilion,0,6,24);
    const x=s*(width+.024);
    b.oval([x,y-.162,z],[.326,.26,.263],0x40777c,0,[0,0,0],10);
    b.oval([x,y-.018,z],[.327,.078,.28],0x82a548);
    // Wide branch silhouettes that reach into the aperture.
    b.sweep([[x,y,z,.079],[x+s*.177,y+.26,z,.064],[x-s*.063,y+.53,z,.04],[x+s*.274,y+.82,z,.008]],0x523042,0,8,13);
    for(let i=0;i<6;i++) {
      const dx=.279*Math.sin(i*2.36),a=x+dx, h=y+.55+i*.062;
      b.sweep([[x+s*.082,y+.389,z,.033],[x,y+.42,z,.021],[a,h-.26,z,.017],[a,h,z,.004]],0x613144);
      for(let j=0;j<7;j++) {
        const u=TAU*j/7;
        const tint = moon ? (j%2?0x6ca1f2:0x9dd9ee) : [0xffb9c5,0xec628e,0xffd1bf][j%3];
        b.oval([a+.123*Math.cos(u),h+.073*Math.sin(u),z+.09*Math.sin(2*u)],
          [.11,.076,.103],tint,LEAF,[0,0,u*.3],6);
      }
      if(i%2===0) lantern(b,a,h-.147,z+.068,.031);
    }
  }
}

function gates(b,moon) {
  for(const s of [-1,1]) {
    const x=s*(moon?1.78:1.39),y=moon?-1.24:-1.16,z=moon?-2.64:-1.72;
    const w=moon ? .352:.208;
    b.oval([x,y,z],[w*1.17,.133,w*.87],moon?0x444784:0x42926e);
    b.oval([x,y-.19,z],[w*.85,.326,w*.69],0x795489);
    const color=moon?0x485295:vermilion;
    for(const j of [-1,1]) {
      const a=x+.61*w*j;
      b.oval([a,y+.67*w,z],[w*.076,w*.773,w*.071],color,0,[0,0,j*.079],8);
      b.oval([a,y+.264*w,z],[w*.095,w*.156,w*.092],brass,0,[0,0,0],8);
      lantern(b,x+.839*w*j,y+1.06*w,z,w*.097);
    }
    for(const j of [1.04,1.43,1.53]) {
      const h=y+w*j,l=j===1.04 ? .87:1.19,r=w*(j===1.43 ? .102:.053);
      b.sweep([[x-w*l,h+.103*w,z,r],[x-.23*w,h-.056*w,z,r],[x+.23*w,h-.056*w,z,r],[x+w*l,h+.103*w,z,r]],
        j===1.53?0x294983:j===1.43?brass:color,0,8,12);
    }
  }
}

function crystal(b) {
  const p=new Vector3(), n=new Vector3();
  for (const s of [-1,1]) for(let i=0;i<21;i++) {
    const z=-.72-(i%4)*.51, x=s*(-z*.45+.34+.31*Math.cos(i*2.4));
    const y=-.34+z*.36, height=.44+.323*Math.cos(i*1.713);
    b.grid(6,3,(u,h,k,j)=>{
      const r=[.021,.108,.066,.002][j], a=u*TAU;
      p.set(x+r*Math.sin(a)+s*h*.094,y+height*h,z+r*Math.cos(a));
      n.set(Math.sin(a),.3,Math.cos(a)).normalize();
      b.vertex(p,n,[0x234b8f,0x3fcada,0x8fffec,0xf0feff][j],ICE,u,h);
    });
  }
}

// Sculpt small silhouettes into one animated batch beyond the gardens.
function cloudSea(b) {
  for(let i=0;i<36;i++){
    const x=(i%12-5.5)*.61, y=-1.44-.66*Math.floor(i/12)+.124*Math.cos(4.6*i), z=-1.512-1.34*Math.floor(i/12);
    for(let j=0;j<4;j++) {
      const size=.149+.126*Math.sin(i*2+j)**2;
      b.oval([x+.275*Math.cos(j*2),y+.126*Math.sin(j*2+i),z+.228*Math.sin(j*2)],
        [size*1.83,size,size],0xffebd3,CLOUD,[0,0,0],7);
    }
  }
  for(let i=0;i<9;i++){
    const x=-1.74+i*.22,y=.043+.069*Math.sin(i*1.41),z=-3.19-.166*(i%4);
    for(const s of [-1,1])
      b.sweep([[x,y,z,.012],[x+s*.031,y+.038,z,.017],[x+s*.059,y+.044,z,.01],[x+s*.099,y+.037,z,.001]],0x594084,BIRD,4,5);
  }
  const v=new Vector3(), n=new Vector3();
  b.grid(8,51,(u,h)=>{
    const r=.059*(1-h*.9), a=u*TAU;
    n.set(0,Math.sin(a),Math.cos(a));
    v.set(-h*2.58,n.y*r,-4.53+n.z*r);
    b.vertex(v,n,0x617aab,SERPENT,u,h);
  });
  b.oval([0,0,-4.53],[.142,.097,.095],0x739999,SERPENT);
  for(const s of [-1,1])
    b.sweep([[0,.07,-4.53+s*.03,.026],[-.054,.12,-4.53,.021],[-.089,.123,-4.53,.014],[-.106,.183,-4.53,.001]],brass,SERPENT);
}

export function landmarks(parent,uniforms,stencil) {
  function batch(build,weight) {
    const b=new Sculpt();
    build(b);
    if(build===dreamer) for(let i=0;i<b.xyz.length;i+=3) {
      b.xyz[i+1]-=1.13; b.xyz[i+2]-=2.45;
    }
    const presence={value:weight};
    const m=b.mesh(parent,new ShaderMaterial({
      ...stencil,vertexColors:true,uniforms:{...uniforms,presence},
      vertexShader:`
        uniform float clock,night,festival,presence,north,blossom,plunge;
        attribute vec3 surface;
        varying vec3 tint;
        void main(){
          vec3 p=position;
          float kind=surface.z;
          p.y-=(1.-presence)*3.+festival*.52;
          vec3 c=color*(.66+.42*dot(normal,normalize(vec3(-.52,.84,.43))));
          c*=mix(vec3(1.),vec3(.43,.59,.97),night);
          if(kind>6.5){
            p.y+=.283*sin(clock*2.2+position.x*4.)-.26;
            p.x+=mod(clock*.66+18.,25.)-11.;
            c=mix(c,vec3(.62,.53,.78),.53);
          } else if(kind>5.5){
            p.x+=mod(clock*.46+2.,12.)-5.;
            p.y+=.061*sin(position.x*31.+clock*6.)*surface.y+.18*sin(clock+position.x*.68);
          } else if(kind>4.5){
            p.x+=.23*sin(clock*.23+p.z);
            p.y+=.42*plunge-.47*festival;
            c=mix(vec3(.65,.368,.559),vec3(1.,.878,.696),smoothstep(-.6,.86,normal.y));
            c*=mix(vec3(1.),vec3(.224,.356,.67),night);
            c+=.106*blossom*vec3(1.,.1,.28)+plunge*vec3(1.,.61,.11)*exp(-abs(p.x)*1.4);
          } else if(kind>3.5){
            p.y-=festival*.41;
            p.x+=sign(p.x)*festival*.22;
            c+=vec3(.076,.356,.442)*surface.y*(.59+.35*cos(clock+position.x*7.));
          } else if(kind>2.5){
            p.x+=.023*sin(clock*1.9+p.x*2.)*surface.y;
            c+=vec3(.136,.061,.053)*surface.y;
            c+=vec3(.236,.117,.104)*pow(max(0.,normal.y),4.);
            c+=night*vec3(.042,.134,.207)*surface.y*surface.y;
          } else if(kind>1.5){
            p.x+=.012*sin(clock*2.+position.x*8.);
            c+=color*(.74+.23*sin(clock*2.+position.z));
          }
          tint=mix(c,mix(vec3(.836,.471,.587),vec3(.141,.144,.35),night),.056+.55*smoothstep(.7,4.2,-p.z));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec3 tint;
        void main(){
          gl_FragColor=vec4(tint,1.);
          #include <colorspace_fragment>
        }`,
    }));
    m.frustumCulled=false;
    return (on,dt)=>{
      presence.value+=(Number(on)-presence.value)*damp(2.3,dt);
      m.visible=presence.value>.02;
    };
  }
  batch(cloudSea,1);
  const guardian=batch(dreamer,0);
  const places=[batch(b=>gates(b,false),1),batch(b=>{gates(b,true); garden(b,true);},0),
    batch(b=>garden(b,false),0),batch(crystal,0)];
  return (state,dt)=>{
    for(let i=0;i<4;i++)places[i](state.sky===i,dt);
    guardian(state.play.secret==='dreamer' && state.play.secretTime<5.3?
      .98+.018*Math.sin(state.time*2):0,dt);
  };
}
