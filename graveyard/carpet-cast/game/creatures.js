import * as T from 'three';
import { sculpt, section, mix, tint, tau } from './geometry.js';
import { skin } from './skin.js';
import { vertexShader, fragmentShader } from './swimming.js';

// Length = one, +Z nose. Stations: distance aft, half-beam, half-height, spine.
const profiles={
  clown:[[0,.004,.008,-.034],[.018,.054,.057,-.023],[.057,.097,.112,-.007],[.153,.139,.187,.012],[.292,.148,.199,.01],[.46,.123,.18,.018],[.61,.082,.123,.008],[.744,.039,.067,0],[.81,.024,.057,0]],
  tang:[[0,.005,.006,-.048],[.07,.048,.081,-.019],[.2,.091,.174,.016],[.37,.107,.205,.023],[.54,.092,.172,.018],[.7,.043,.081,0],[.82,.021,.046,0]],
  angel:[[0,.004,.007,-.012],[.076,.039,.078,.001],[.16,.072,.207,.012],[.35,.091,.285,.025],[.51,.078,.259,.016],[.69,.037,.127,0],[.8,.017,.052,0]],
  puff:[[0,.009,.014,-.022],[.04,.115,.118,-.015],[.18,.199,.217,-.005],[.34,.215,.229,.002],[.52,.176,.202,.012],[.704,.074,.093,.013],[.826,.025,.051,0]],
  whale:[[0,.012,.018,.02],[.011,.064,.047,.024],[.045,.111,.096,.014],[.132,.148,.139,.006],[.29,.149,.155,.003],[.48,.12,.12,-.014],[.63,.079,.083,-.018],[.8,.025,.034,-.006],[.88,.018,.019,0]],
  turtle:[[0,.003,.007,.015],[.03,.064,.061,.025],[.104,.091,.085,.032],[.181,.071,.071,.021],[.247,.062,.058,-.005],[.35,.115,.065,-.035],[.76,.122,.054,-.04],[.93,.029,.03,-.023],[1,.001,.002,-.018]],
  manta:[[.055,.02,.006,0],[.108,.115,.044,.007],[.23,.134,.065,.01],[.39,.089,.052,0],[.56,.023,.022,-.015],[.71,.009,.009,-.023],[1,.001,.003,-.012]],
};
export const lengths={clown:.281,tang:.257,angel:.242,puff:.216,turtle:.34,manta:.4,whale:.69};

// Joint codes used by swimming.js. The beam axis is X. Longitudinal
// stations are reused by the cheeks, smile and fin roots to avoid gaps.
const BODY=1, FIN=2, EYE=3, MOUTH=4, PADDLE=5, REAR=6, SPINE=7, SHELL=8, WING=9;

function fan(g,point,base,tip,part=FIN,rows=7,cols=9){
  g.patch(rows,cols,(u,v)=>{
    const [x,y,z]=point(u,v);
    return [x,y,z,tint(base,tip,u*u),u,v,part,u];
  });
}

function face(g,kind,profile){
  const [at,r,spread,tilt]=({
    clown:[.103,.049,.057,.56],tang:[.138,.039,.041,.45],
    angel:[.118,.037,.029,.47],puff:[.115,.058,.044,.55],
    whale:[.175,.024,.124,.28],turtle:[.071,.034,.047,.47],manta:[.151,.022,.068,.27]
  })[kind];
  const [width,height,cy]=section(profile,at);
  const eyeY=cy+.19*height, lateral=Math.sqrt(1-tilt*tilt);
  for(const sign of [-1,1]){
    g.patch(6,16,(u,v)=>{
      const a=u*1.98,dx=Math.sin(a)*Math.cos(tau*v),dy=Math.sin(a)*Math.sin(tau*v);
      const z=Math.cos(a)*.76;
      return [sign*(width*.955+r*(z*lateral-dx*tilt)),eyeY+r*dy,.5-at+r*(z*tilt+dx*lateral),
        0xffffff,dx,dy,EYE,eyeY];
    },true);
  }
  // Follow the actual snout cross sections, rather than placing a flat
  // mouth in front of the nose. The corners stay fixed when it opens.
  const first=profile[0][0];
  g.patch(4,16,(u,v)=>{
    const b=v*2-1;
    const y=profile[0][3]+.022*b*b-.006;
    let lo=first,hi=first+.17;
    for(let j=0;j<10;j++){
      const t=(lo+hi)*.5,[w,h,o]=section(profile,t);
      if((b*spread/w)**2+((y-o)/h)**2>1)lo=t;
      else hi=t;
    }
    const curl=1-b*b;
    return [b*spread,y+.016*(2*u-1)*curl,.505-hi,0xffffff,u,v,MOUTH,curl];
  });
}

function shell(g){
  g.patch(16,24,(u,v)=>{
    const a=u*Math.PI,b=v*tau,x=.31*Math.sin(a)*Math.cos(b),z=.36*Math.sin(a)*Math.sin(b);
    const y=Math.cos(a), scallop=1+.019*Math.cos(12*b)*Math.sin(a)**4;
    const plastron=y<0;
    return [x*(1+z*.31)*scallop,-.023+(plastron?.096:.209)*y,-.084+z*scallop,
      plastron?0xffd093:0xffffff,.65+z*.9,.5+x*1.57,SHELL,plastron?0:1];
  },true);
  for(const sign of [-1,1])for(const rear of [false,true]){
    // Lenticular paddles with a broad leading edge and tapered tip.
    g.patch(9,8,(u,v)=>{
      const b=v*tau,t=Math.cos(b),w=1-u**3;
      const x=rear?.115+.22*u:.11+.404*Math.sin(1.39*u);
      return [sign*(x+.032*w*t*u),-.044-.09*u+.047*Math.sin(u*4)+.03*t*u*w+.024*w*Math.sin(b),
        (rear?-.25:.123)-(rear?.205:.298)*u*u+t*w*(.086+.033*Math.sin(u*5)),
        tint(0x2d805b,0xbdda75,u),u,v,rear?REAR:PADDLE,u];
    },true);
  }
}

function wings(g){
  for(const sign of [-1,1]){
    g.patch(16,18,(u,v)=>{
      const a=v*tau,span=(1-u)**1.42,w=Math.cos(a);
      const z=.158+.238*span*w-.226*u*u+.083*Math.sin(u*3.14);
      const y=.004+.055*span*Math.sin(a)+.047*u*u;
      return [sign*(.047+.548*u),y,z,0xffffff,.2+.799*u,.5+.498*w,WING,Math.sin(a)];
    },true);
    g.patch(7,8,(u,v)=>{
      const b=tau*v,r=.035*(1-u**5);
      return [sign*(.078+.044*Math.sin(u*2.4)+r*Math.cos(b)),.046*u*u+r*Math.sin(b)*.6,
        .334+.166*u,tint(0x21487b,0xd4f7f5,u*u),u,v,0];
    },true);
  }
}

function spines(g,profile){
  for(let j=0;j<44;j++){
    const t=.191+.443*(j%7)/6,[w,h,y]=section(profile,t),a=j*2.4;
    const c=Math.cos(a),s=Math.sin(a);
    g.patch(2,5,(u,v)=>{
      const b=tau*v,r=[.018,.012,.001][u*2],length=-.016+.05*u;
      return [(w+length)*c-r*Math.cos(b)*s,y+(h+length)*s+r*Math.cos(b)*c,
        .5-t+r*Math.sin(b)-.009*u,tint(0xf89121,0xfff3ac,u),u,v,SPINE,u];
    },true);
  }
}

function fins(g,kind,profile){
  const angel=kind==='angel',puff=kind==='puff',whale=kind==='whale',tang=kind==='tang';
  const [base,tip]=({
    clown:[0xfc3a05,0xffa329],tang:[0xffaf08,0xfff238],angel:[0xff9203,0xffe574],
    puff:[0xe38912,0xffdf71],whale:[0x183969,0x70b7cb],
  })[kind];
  if(whale){
    // Two horizontal crescent flukes with a trailing notch.
    for(const sign of [-1,1])g.patch(10,8,(u,v)=>{
      const a=tau*v,w=1-u**3;
      return [sign*.235*u,.018*Math.sin(u*4)+.014*Math.sin(a)*w,
        -.352-.137*u*u-.036*u+Math.cos(a)*(.036+.052*Math.sin(u*3.14))*w,
        tint(0x1e487b,0x8ed1db,u*u),u,v,0];
    },true);
  }else{
    fan(g,(u,v)=>{
      const a=v*2-1;
      const curve=tang?.083*(1-a*a):puff?.043*a*a:.066*a*a;
      return [.023*u*Math.cos(a*2.3),(.041+u*(puff?.045:.128))*a,
        -.265-u*(.233-curve-.009*Math.cos(5*a))];
    },base,tip,FIN,9,14);
  }
  for(const sign of [-1,1]){
    const reach=whale?.197:puff?.079:.128;
    const root=section(profile,.275)[0]*.89;
    fan(g,(u,v)=>{
      const a=v*2-1;
      const w=1-.61*u**4;
      return [sign*(root+reach*Math.sin(u*1.73)+.018*a*u),-.021+.071*a*w-u*(whale?.112:.074),
        .239-(whale?.325:puff?.095:.139)*u+.039*a*a*u-.013*a];
    },tang?0x0640cc:base,tang?0xffde2c:tip,PADDLE,7,10);
    if(!whale&&!puff)fan(g,(u,v)=>[sign*(.02+.035*u),-.117-(angel?.268:.102)*u,
      .17-.139*u+.073*(v-.5)*(1-u)],base,tip,FIN,5,6);
  }
  for(const sign of whale?[1]:[1,-1]){
    fan(g,(u,v)=>{
      const t=(puff?.52:whale?.49:sign>0?.174:.381)+v*(puff||whale?.193:sign>0?.544:.332);
      const [,h,cy]=section(profile,t);
      const peak=Math.sin(Math.PI*v)**.67;
      const ridge=kind==='clown'?.119+.031*Math.sin(v*9):angel?.239:puff||whale?.079:.105;
      return [.017*u*Math.sin(v*7),cy+sign*(h*.83+u*peak*ridge),
        .5-t-u*(angel?.261:whale?.099:.054)*peak];
    },tang?0x1e47cf:base,tang?0x38bcff:tip,FIN,6,14);
  }
  if(puff)spines(g,profile);
}

export function anatomy(kind){
  const g=sculpt(),profile=profiles[kind],end=profile.at(-1)[0];
  // Concentrate rings at the snout and peduncle, where curvature is high.
  g.patch(30,20,(u,v)=>{
    const t=mix(profile[0][0],end,u-.094*Math.sin(tau*u));
    const [w,h,cy]=section(profile,t),a=tau*v;
    const chart=kind==='turtle'?t*.302:kind==='manta'?t*.188:t;
    return [w*Math.cos(a),cy+h*Math.sin(a),.5-t,0xffffff,chart,
      .5+Math.asin(Math.sin(a))/Math.PI,BODY];
  },true);
  face(g,kind,profile);
  if(kind==='turtle')shell(g);
  else if(kind==='manta')wings(g);
  else fins(g,kind,profile);
  const geo=g.finish();
  // Allow for animated fins when the rest pose just leaves an eye's frustum.
  geo.boundingSphere.radius+=.055;
  return geo;
}

export function school(root,shared,roster){
  const cache={};
  return roster.map((kind,i)=>{
    const {geo,map}=cache[kind]??={geo:anatomy(kind),map:skin(kind)};
    const uniforms={...shared,paint:{value:map},species:{value:Object.keys(lengths).indexOf(kind)},
      basin:{value:1},variation:{value:new T.Vector3(1,1,1)},motion:{value:new T.Vector4()}};
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      vertexColors:true,side:T.DoubleSide}));
    mesh.name=kind;mesh.visible=false;root.add(mesh);
    return {kind,i,mesh,p:mesh.position,prev:new T.Vector3(),from:new T.Vector3(),dir:new T.Vector3(),
      motion:uniforms.motion.value,basin:uniforms.basin,tint:uniforms.variation.value};
  });
}
