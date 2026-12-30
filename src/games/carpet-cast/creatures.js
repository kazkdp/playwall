import * as T from 'three';
import { sculpt, section, mix, tint, tau } from './geometry.js';
import { vertexSpace, fragmentSpace } from './portals.js';
import { clamp } from './placement.js';

// Length = one, +Z nose. Stations: distance aft, half-beam, half-height, spine.
const profiles={
  clown:[[0,.004,.008,-.034],[.035,.067,.095,-.012],[.13,.119,.166,.009],[.28,.137,.198,.016],[.46,.123,.18,.018],[.61,.082,.123,.008],[.744,.039,.067,0],[.81,.024,.057,0]],
  tang:[[0,.005,.006,-.048],[.07,.048,.081,-.019],[.2,.091,.174,.016],[.37,.107,.205,.023],[.54,.092,.172,.018],[.7,.043,.081,0],[.82,.021,.046,0]],
  angel:[[0,.004,.007,-.012],[.076,.039,.078,.001],[.16,.072,.207,.012],[.35,.091,.285,.025],[.51,.078,.259,.016],[.69,.037,.127,0],[.8,.017,.052,0]],
  puff:[[0,.009,.014,-.022],[.04,.115,.118,-.015],[.18,.199,.217,-.005],[.34,.215,.229,.002],[.52,.176,.202,.012],[.704,.074,.093,.013],[.826,.025,.051,0]],
  whale:[[0,.012,.018,.02],[.026,.083,.075,.022],[.125,.143,.132,.006],[.29,.149,.155,.003],[.48,.12,.12,-.014],[.63,.079,.083,-.018],[.8,.025,.034,-.006],[.88,.018,.019,0]],
  turtle:[[0,.003,.007,.015],[.03,.064,.061,.025],[.104,.091,.085,.032],[.181,.071,.071,.021],[.247,.062,.058,-.005],[.35,.115,.065,-.035],[.76,.122,.054,-.04],[.93,.029,.03,-.023],[1,.001,.002,-.018]],
  manta:[[.055,.02,.006,0],[.108,.115,.044,.007],[.23,.134,.065,.01],[.39,.089,.052,0],[.56,.023,.022,-.015],[.71,.009,.009,-.023],[1,.001,.003,-.012]],
};
export const lengths={clown:.281,tang:.257,angel:.242,puff:.216,turtle:.34,manta:.4,whale:.69};

const palette={
  clown:[0xffcf76,0xff7012,0xe73809],tang:[0x86eaff,0x1662f6,0x09208c],angel:[0xfff6cf,0xffdf52,0xf28414],
  puff:[0xfff8d9,0xffc535,0x9c6428],whale:[0xfff6d9,0x438bb8,0x173c73],
  turtle:[0xf8dd86,0x8cc86a,0x357a65],manta:[0xffefcc,0x3362a0,0x14244f],
};

// Paint in anatomical coordinates, symmetric on both flanks, independent
// of tessellation. The shell uses an overhead projection in the same atlas.
function skin(kind) {
  const width=256,height=128, data=new Uint8Array(width*height*4);
  const [lo,mid,hi]=palette[kind].map(n=>new T.Color(n)), c=new T.Color();
  const dark=new T.Color(0x171d3c),cream=new T.Color(0xfff7dc);
  for(let j=0;j<height;j++) for(let i=0;i<width;i++){
    const x=i/width,y=j/height,v=y*2-1;
    c.copy(lo).lerp(mid,clamp(y*2.3)).lerp(hi,clamp((y-.54)*2));
    const w=x+.015*Math.sin(6*y+x*22);
    if(kind==='clown'){
      const d=Math.min(Math.abs(w-.219+.045*v)-.046,
        Math.abs(w-.462+.047*Math.exp(-v*v*9))-.054,
        Math.abs(w-.719-.016*v)-.036);
      if(d<.014)c.copy(d<0?cream:dark);
      else if(x<.16)c.lerp(cream,.28*Math.exp(-42*(v+.32)**2));
    }else if(kind==='tang'){
      const line=.56+.27*Math.sin(x*5.5);
      if((x>.15 && Math.abs(y-line)<.076) || (x>.3 && Math.abs(y-.51+.12*Math.sin(x*5))<.06+.11*x)
        || ((x-.62)**2*4+(y-.65)**2<.027))c.copy(dark);
      if(x>.765)c.setHex(0xffd324);
    }else if(kind==='angel'){
      if(Math.abs(w-.123+.016*v)<.032 || Math.abs(w-.358-.045*v)<.059 || Math.abs(w-.603-.036*v)<.057)
        c.copy(dark).lerp(mid,.25*Math.abs(v));
      if(y>.94 || y<.055)c.lerp(new T.Color(0x55edef),.63);
    }else if(kind==='turtle' && x>.29){
      const row=Math.floor(y*5),a=Math.abs((x*7+row*.5)%1-.5),b=Math.abs(y*5%1-.5);
      const hex=Math.max(a*1.93,b*1.67+a*.82);
      c.setHex(0x873718).lerp(mid,.08);
      c.lerp(cream,hex>.91?.73:.28*(1-hex)+.06*Math.cos(27*hex));
    }else{
      if((kind==='whale'||kind==='manta') && y<.39+.055*Math.sin(x*8)){
        c.copy(cream);
        if(kind==='whale' && x<.49)c.multiplyScalar(.91+.08*Math.sin(88*y+7*x));
      }
      const row=Math.floor(y*9),dots=((x*17+row*.55)%1-.5)**2+(y*9%1-.5)**2;
      if(y>.43 && dots<.042+.02*Math.sin(x*43) && (kind!=='whale'||x>.32))
        c.lerp(kind==='puff'?dark:cream,kind==='whale'?.12:.54);
    }
    c.multiplyScalar(.966+.026*Math.sin(x*74+y*9)*Math.cos(y*69));
    const k=4*(j*width+i);
    data[k]=255*c.r;data[k+1]=255*c.g;data[k+2]=255*c.b;data[k+3]=255;
  }
  const map=new T.DataTexture(data,width,height);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

// Curved, rayed fan. Each section specifies the leading and trailing edge,
// centre height and camber. Weight is zero at the root of every moving fin.
function fan(g,point,base,tip,part=2,rows=7,cols=10){
  g.patch(rows,cols,(u,v)=>{
    const [x,y,z]=point(u,v);
    const c=tint(base,tip,u**1.6).multiplyScalar(.9+.1*Math.cos(v*tau*4));
    if(u>.97)c.lerp(new T.Color(0xfff6d4),.44);
    return [x,y,z,c,u,v,part,u];
  });
}

function face(g,kind,profile){
  const [at,r]=({clown:[.104,.043],tang:[.139,.036],angel:[.123,.033],puff:[.119,.054],
    whale:[.177,.021],turtle:[.073,.029],manta:[.154,.019]})[kind];
  const [width,height,cy]=section(profile,at);
  const eyeY=cy+.23*height;
  for(const sign of [-1,1]){
    // Eye caps face slightly forward. Paint pupil, limbus and glint on
    // the cap itself so even the smallest highlights follow the blink.
    g.patch(6,12,(u,v)=>{
      const a=u*1.98, dx=Math.sin(a)*Math.cos(tau*v),dy=Math.sin(a)*Math.sin(tau*v);
      const z=Math.cos(a)*.57;
      return [sign*(width*.918+r*(z*.86-dx*.5)),eyeY+r*dy,.5-at+r*(z*.5+dx*.86),
        0xffffff,dx,dy,3,eyeY];
    },true);
  }
  const y=profile[0][3],z=.5-profile[0][0];
  g.patch(5,12,(u,v)=>{
    const b=v*2-1, w=kind==='whale'?.084:kind==='manta'?.065:.044;
    return [b*w,y+.014*b*b+.009*(2*u-1)*Math.sqrt(1-b*b),z+.004-.011*b*b,
      u===0||u===1?0xda7652:0x451e34,u,v,4,y];
  });
}

export function anatomy(kind){
  const g=sculpt(), profile=profiles[kind], end=profile.at(-1)[0];
  g.patch(26,18,(u,v)=>{
    const t=mix(profile[0][0],end,u),[w,h,cy]=section(profile,t),a=tau*v;
    return [w*Math.cos(a),cy+h*Math.sin(a),.5-t,0xffffff,t,.5+.497*Math.sin(a),1];
  },true);
  face(g,kind,profile);
  const angel=kind==='angel',puff=kind==='puff',whale=kind==='whale';
  const [base,tip]=({clown:[0xff7910,0x271829],tang:[0xffed34,0xffa811],angel:[0xffbe22,0x224e83],
    puff:[0xf5af16,0xa05533],turtle:[0x4a9563,0xc0d265],whale:[0x25538a,0x77c6da],manta:[0x102959,0x4295b1]})[kind];
  if(kind==='turtle'){
    g.patch(16,24,(u,v)=>{
      const a=u*Math.PI,b=v*tau,x=.317*Math.sin(a)*Math.cos(b),z=.36*Math.sin(a)*Math.sin(b);
      const y=Math.cos(a);
      return [x*(1+z*.24),-.024+(y>0?.21:.098)*y,-.084+z,y<.05?0xffcc74:0xffffff,
        .31+(z+.36)*.92,.5+x*1.49,y<.05?0:1];
    },true);
    for(const sign of [-1,1])for(const rear of [false,true]){
      fan(g,(u,v)=>{
        const t=v-.5;
        return [sign*(rear?.125+.21*u:.12+.41*u),-.04-.094*u+.04*Math.sin(u*4)+.058*t*u,
          (rear?-.248:.136)-(rear?.207:.29)*u*u+t*(.181-.164*u**3)];
      },base,tip,rear?6:5,9,8);
    }
  }else if(kind==='manta'){
    for(const sign of [-1,1]){
      g.patch(16,16,(u,v)=>{
        const a=v*tau,span=(1-u)**1.47;
        const z=.167+.236*span*Math.cos(a)-.24*u*u;
        const y=.002+.055*span*Math.sin(a)+.044*u*u;
        return [sign*(.048+.535*u),y,z,0xffffff,u,.5+.495*Math.sin(a),1];
      },true);
      fan(g,(u,v)=>[sign*(.07+.047*Math.sin(u*2.4)+.048*(v-.5)),.014*Math.sin(v*5)+.04*u*u,.333+.17*u-.023*(v-.5)**2],base,tip);
    }
  }else{
    if(whale){
      for(const sign of [-1,1])fan(g,(u,v)=>[sign*.218*u,.014*Math.sin(u*5)+.018*v,
        -.345-.098*u+(v-.5)*(.113+.045*Math.sin(u*4))*(1-u**4)],base,tip);
    }else{
      fan(g,(u,v)=>{
        const a=v*2-1;
        return [.018*Math.cos(a*2)*u,(.04+u*(puff?.044:.123))*a,
          -.272-u*(.225+(kind==='tang'?.01:-.072)*a*a-(kind==='tang'?.06*(1-a*a):0))];
      },base,tip,2,10,14);
    }
    for(const sign of [-1,1]){
      const reach=whale?.21:puff?.086:.112;
      fan(g,(u,v)=>[sign*((whale?.109:puff?.17:.082)+reach*u),-.032+u*(.152*(v-.5)-.093*u),
        .21-(whale?.284:.144)*u+.056*(v-.5)*(1-u*u)],kind==='tang'?0x367cf2:base,tip,5);
      if(!whale&&!puff)fan(g,(u,v)=>[sign*(.02+.034*u),-.11-(angel?.27:.096)*u,
        .17-.129*u+.074*(v-.5)*(1-u)],base,tip);
    }
    for(const sign of whale?[1]:[1,-1]){
      fan(g,(u,v)=>{
        const t=(puff?.52:whale?.49:.193)+v*(puff||whale?.193:.526);
        const [,h,cy]=section(profile,t), peak=Math.sin(Math.PI*v)**.69;
        return [.017*u*Math.sin(v*7),cy+sign*(h*.81+u*peak*(angel?.245:puff||whale?.077:.113)),
          .5-t-u*(angel?.293:.068)];
      },kind==='tang'?0x2168ef:base,kind==='tang'?0x172052:tip,2,6,14);
    }
    if(puff)for(let j=0;j<36;j++){
      const t=.205+.41*(j%6)/5,[w,h,y]=section(profile,t),a=j*2.4;
      g.patch(1,5,(u,v)=>[(w-.012+.041*u)*Math.cos(a),y+(h-.012+.041*u)*Math.sin(a)+.015*Math.cos(tau*v)*(1-u),
        .5-t+.014*Math.sin(tau*v)*(1-u),u?0xfffda8:0xfca724,u,v,7,u],true);
    }
  }
  return g.finish();
}

const vertexShader=vertexSpace+`
  attribute vec2 joint;
  uniform vec4 motion; // phase, thrust, surprise, attention
  uniform float species;
  varying vec2 st;
  varying float part;
  varying vec3 pigment, n, view;
  void main(){
    vec3 p=position;
    part=joint.x; st=uv; pigment=color;
    float t=motion.x, u=clamp(.5-p.z,0.,1.);
    float wave=sin(t-u*6.4);
    float bend=smoothstep(.13,1.,u)*(.036+.075*motion.y)*wave;
    if(part==3.){
      float blink=pow(max(0.,cos(t*.092)),440.);
      p.y=joint.y+(p.y-joint.y)*(1.-.89*blink+.18*motion.z);
    }
    if(part==4.)p.y+=(uv.x-.5)*(.004*sin(t)+motion.w*.024);
    if(species==3.){
      if(part==7.) p.xy*=1.-.19*joint.y*(1.-motion.z);
      float bulge=motion.z*smoothstep(0.,.19,u)*(1.-smoothstep(.42,.8,u));
      p.xy*=vec2(1.+.53*bulge,1.+.38*bulge);
    }
    if(species==4.){
      if(part==5. || part==6.){
        float stroke=sin(t-joint.y*.86+(part==6.?1.8:0.));
        float angle=stroke*(part==6.?.32:.67);
        float reach=abs(p.x)-.12;
        p.x=sign(p.x)*(.12+reach*cos(angle));
        p.y+=reach*sin(angle);
        p.z+=.073*joint.y*stroke;
      }
      p.y+=(1.-smoothstep(.08,.31,u))*(.018*sin(t)+.039*motion.w);
    }else if(species==5.){
      p.y+=pow(abs(p.x)*1.73,1.55)*.196*sin(t-abs(p.x)*3.5+p.z*3.);
      p.x+=bend*.36;
    }else{
      if(part==5.) p.y+=joint.y*(species==6.?.062:.029)*sin(t*(species==3.?2.8:1.)-joint.y);
      if(species==6.) p.y+=bend;
      else p.x+=bend;
    }
    projectPoint(p);
    view=-(modelViewMatrix*vec4(p,1.)).xyz;
    n=normalMatrix*normal;
  }`;
const fragmentShader=fragmentSpace+`
  uniform sampler2D paint;
  uniform vec4 motion;
  uniform vec3 variation;
  varying vec2 st;
  varying float part;
  varying vec3 pigment,n,view;
  void main(){
    aperture();
    vec3 c=pigment;
    if(abs(part-1.)<.1)c*=texture2D(paint,st).rgb;
    vec3 N=normalize(n), V=normalize(view);
    if(dot(N,V)<0.)N=-N;
    float rim=1.-max(dot(N,V),0.);
    float light=.79+.36*dot(N,vec3(-.38,.78,.36));
    c=c*variation*light+vec3(.12,.21,.23)*rim*rim;
    if(abs(part-3.)<.1){
      vec2 q=st-vec2(.09*motion.w,.045*sin(motion.x*.45));
      float d=length(q);
      c=mix(vec3(.014,.013,.032),vec3(.39,.154,.028),smoothstep(.52,.67,d));
      c=mix(c,vec3(.037,.018,.032),smoothstep(.68,.80,d));
      c=mix(c,vec3(1.,.91,.73),smoothstep(.82,.88,d));
      c=mix(c,vec3(1.),1.-smoothstep(.125,.2,length(q-vec2(.22,.34))));
      c+=.57*(1.-smoothstep(.044,.1,length(q+vec2(.29,.23))));
    }
    float depth=basin>.5?hole.y-localP.y:pane.z-localP.z;
    c=mix(c,vec3(.009,.23,.42),smoothstep(.02,basin>.5?2.95:5.9,depth)*.93);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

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
