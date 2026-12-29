import { Color, BoxGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D,
  PlaneGeometry, ShaderMaterial } from 'three';
import { PAD, HEIGHT as H, R, DOOR, ENTRY } from './layout.js';
import { canvasTex } from '../kit.js';

// One batch per independently moving piece of architecture.
function fittings(parent, build) {
  const boxes=[];
  build((...args)=>boxes.push(args));
  const m=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial({toneMapped:false}),boxes.length);
  const part=new Object3D(), tint=new Color();
  boxes.forEach(([x,y,z,w,h,d,col,roll=0],i)=>{
    part.position.set(x,y,z);
    part.scale.set(w,h,d);
    part.rotation.z=roll;
    part.updateMatrix();
    m.setMatrixAt(i,part.matrix);
    m.setColorAt(i,tint.setHex(col));
  });
  parent.add(m);
  return m;
}

const dark=0x081322, edge=0x334961, steel=0x18293a;
export function frame(parent,half,color) {
  return fittings(parent,box=>{
    for (const sign of [-1,1]) {
      const x=sign*half;
      box(x,0,0,.104,H,.12,dark);
      box(x,0,.064,.089,H,.018,edge);
      box(x-sign*.039,0,0,.024,H,.16,color);
      for (const end of [-1,1]) {
        box(x,end*(H/2-.16),0,.146,.32,.17,steel);
        box(x-sign*.1,end*(H/2-.12),0,.075,.32,.14,edge,-sign*end*.76);
        box(x-sign*.117,end*(H/2-.14),0,.014,.25,.15,color,-sign*end*.76);
        for(let i=0;i<3;i++)
          box(x,end*(H/2-.08-i*.042),0,.103,.016,.18,color);
      }
    }
    box(0,H/2-.047,0,half*2,.11,.12,steel);
    box(0,H/2-.101,0,half*2,.016,.13,color);
    box(0,H/2-.038,0,.56,.035,.14,0xe2ffff);
    box(0,.007-H/2,0,half*2,.012,.026,color);
  });
}

// Keep edge warnings in peripheral vision when the player looks up.
export function rails(parent, color) {
  const lamp=fittings(parent,box=>{
    for(const sign of [-1,1]){
      for(let i=0;i<9;i++) box(sign*(R-.061),-.77+.18*i,.079,.021,.133,.012,0xffffff);
    }
  });
  const cold=new Color(color), amber=new Color(0xff801f);
  return (warning,pressure,t)=>{
    const flash=.5+.5*Math.sin(t*7);
    lamp.material.color.copy(cold).multiplyScalar(.32+pressure*(.72+.72*flash))
      .lerp(amber,warning*(.8+.2*flash));
  };
}

export function shutter(parent, color, split) {
  const leaves=[];
  for (const side of [-1,1]) {
    const half=new Group();
    half.position.set(side*R,0,.006);
    parent.add(half);
    const plates=fittings(half,box=>{
      box(R/2,0,0,R+.005,H,.038,dark);
      for (let i=0;i<6;i++) {
        const y=(i-2.5)*H/6;
        box(.51*R,y,.024,.94*R,H/6-.024,.038,i%2 ? steel : 0x152437);
        box(.51*R,y+.174,.045,.86*R,.008,.01,edge);
        for(let k=0;k<5;k++) box(.15+k*.051,y-.10,.046,.027,.095,.008,dark,.35);
        box(.85*R,y,.05,.10,.013,.01,color);
      }
      box(R-.036,0,.052,.04,H,.02,edge);
      box(R-.01,0,.064,.012,H,.018,color);
      for (const end of [-1,1]) {
        box(.65*R,end*.80,.06,.115,.91,.036,edge,end*.75);
        box(.65*R,end*.80,.083,.015,.83,.012,color,end*.75);
      }
      box(.84*R,0,.064,.28,.34,.065,dark);
      for (const end of [-1,1]) box(.86*R,end*.053,.101,.025,.154,.01,color,end*.77);
    });

    // Mirror X while keeping the designed front (+Z) facing into the chamber.
    if(side===1) plates.scale.x=-1;
    leaves.push(half);
  }
  return open=>{
    const gap=split ? open*open*(3-2*open) : 0;
    for (const half of leaves) {
      half.visible=gap<.999;
      half.scale.x=Math.max(.001,1-gap);
    }
  };
}

export function ceiling(parent) {
  const top=new Group();
  top.position.y=H;
  top.rotation.x=Math.PI/2;
  parent.add(top);
  fittings(top,box=>{
    box(0,0,-.026,R*2,R*2,.05,dark);
    for(let i=-3;i<=3;i++) box(i*.31,0,.002,.30,R*2,.015,steel);
    for(const s of [-1,1]) {
      box(0,s*.68,.02,1.72,.12,.06,dark);
      box(0,s*.68,.052,1.6,.043,.008,0xc0f7ff);
      box(s*.92,0,.026,.082,1.76,.04,edge);
      box(s*.92,0,.05,.022,1.76,.012,0x62ccff);
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      box(Math.sin(a)*.36,Math.cos(a)*.36,.026,.153,.033,.036,0x459cc4,-a);
    }
  });
}

// The path, inset glass pad, proximity warning and threat indicators are a
// single floor draw. Passthrough remains visible underfoot while walking.
export function floor(parent) {
  const uniforms={
    clock:{value:0}, solid:{value:0}, danger:{value:0}, preview:{value:0},
    signal:{value:[0,0,0,0]}, retreat:{value:0},
  };
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,toneMapped:false,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float clock,solid,danger,preview,retreat;
      uniform float signal[4];
      float band(float x,float width) {
        return 1.-smoothstep(width,width+max(.002,fwidth(x)),abs(x));
      }
      void main() {
        vec2 q=abs(p);
        float d=max(q.x,q.y);
        float pad=d-${PAD.toFixed(2)};
        vec3 ice=vec3(.08,.81,1.);
        vec3 mint=vec3(.15,1.,.68);
        vec3 amber=vec3(1.,.34,.024);
        vec3 led=mix(ice,amber,max(danger,preview));
        float lines=band(pad,.009)+.32*band(pad-.045,.0035);
        float corners=step(.33,min(q.x,q.y))*band(pad,.028);
        float waves=exp(-abs(pad)*24.);
        float pulse=.65+.35*sin(clock*4.-d*9.);
        float ticks=band(pad+.028,.009)*step(.68,fract((q.x+q.y)*20.));
        float trim=band(d-1.02,.006);
        float lamps=band(d-.86,.012)*step(.4,fract((q.x+q.y)*6.));
        float seam=min(abs(fract(p.x/.4+.5)-.5),abs(fract(p.y/.4+.5)-.5));
        float light=lines+corners+ticks*.78+waves*.42*pulse;
        float circle=band(length(p.xy)-.23,.003)+band(length(p.xy)-.19,.006);
        vec3 col=vec3(.024,.054,.092)*(.42+.58*smoothstep(.003,.026,seam));
        col+=led*(light+.20*circle)+ice*(trim*.35+lamps*.7);
        col+=led*(.05+.08*pulse)*(1.-smoothstep(-.06,.02,pad));
        float dir=q.x>q.y ? (p.x<0.?signal[1]:signal[2]) : (p.y<0.?signal[0]:signal[3]);
        col+=mix(ice,vec3(1.,.26,.07),dir)*dir*band(d-.60,.019);
        float arrowZ=mix(p.y,-p.y,retreat);
        float arrows=band(fract((arrowZ-q.x*.72+clock*.41)*3.)-.5,.048)
          *(1.-smoothstep(.113,.134,q.x))*step(.56,p.y);
        col+=mix(mint,amber,preview)*arrows;
        float opacity=max(max(light,arrows),.28*circle);
        gl_FragColor=vec4(col,mix(clamp(opacity,0.,1.),1.,solid));
      }`
  });
  const base=new Mesh(new PlaneGeometry(2*R,2*R),mat);
  base.rotation.x=-Math.PI/2;
  base.position.y=.004;
  base.renderOrder=2;
  parent.add(base);
  return uniforms;
}

export function guide(parent) {
  const ghost=fittings(parent,box=>{
    for(const side of [-1,1]){
      box(side*DOOR/2,H/2,R,.012,H,.012,0xffffff);
      box(side*.42,.008,(R+ENTRY)/2,.018,.012,ENTRY-R,0xffffff);
    }
    box(0,H,R,DOOR,.015,.018,0xffffff);
    box(0,.006,R,DOOR,.012,.018,0xffffff);
  });
  let sign, bar, blockedBefore;
  if(typeof document!=='undefined'){
    sign=new Mesh(new PlaneGeometry(.80,.158),new MeshBasicMaterial({transparent:true,toneMapped:false}));
    bar=new Mesh(new PlaneGeometry(.72,.006),new MeshBasicMaterial({color:0x79ffdf}));
    parent.add(sign,bar);
  }
  return (blocked,progress,eyeHeight)=>{
    ghost.material.color.setHex(blocked?0xff7026:0x6bffde);
    if (!sign) return;
    sign.position.set(0,eyeHeight-.18,R-.27);
    bar.position.set((progress-1)*.36,sign.position.y-.063,R-.265);
    bar.scale.x=Math.max(.001,progress);
    if(blocked===blockedBefore) return;
    blockedBefore=blocked;
    sign.material.map?.dispose();
    sign.material.map=canvasTex(960,190,g=>{
      g.fillStyle='rgba(4,16,29,.92)';
      g.beginPath();g.roundRect(0,0,960,190,26);g.fill();
      g.textAlign='center';
      g.fillStyle=blocked?'#ffb659':'#9fffe0';g.font='bold 46px sans-serif';
      g.fillText(blocked?'Turn towards open floor':'Check the path and arm room',480,74);
      g.fillStyle='#f4faff';g.font='34px sans-serif';
      g.fillText(blocked?'Choose a clear space away from the wall':'Hold a pinch or trigger to place the door',480,128);
    });
    sign.material.needsUpdate=true;
  };
}
