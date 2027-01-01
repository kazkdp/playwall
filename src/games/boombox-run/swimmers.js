import { ShaderMaterial, MeshBasicMaterial, DoubleSide, Vector2, TubeGeometry, CatmullRomCurve3, Vector3 } from '@iwsdk/core';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {loft,painted,mesh,group,finish,oval,ring,stencil} from './toys.js';
import {crossingVertex,crossingFragment} from './bay.js';

// Nose at the origin, flukes down -Z. Radius, height, lift are splined
// separately so the melon, jaw, peduncle and fin tips have different tapers.
const whale=[
  [-5.7,.01,.01,.08],[-5.42,.23,.097,.08],[-5,.17,.135,.052],
  [-4.2,.275,.25,.04],[-3.45,.46,.39,.01],[-2.5,.72,.56,-.03],
  [-1.72,.93,.723,-.04],[-1.08,1,.805,-.015],[-.67,.94,.768,.002],
  [-.4,.825,.706,.01],[-.22,.643,.602,.009],[-.09,.42,.404,.02],[-.024,.21,.223,.018],[0,0,0,0],
];
const shark=[
  [-2.36,.004,.004,.012],[-2.17,.064,.078,.044],[-1.88,.074,.11,.01],[-1.42,.19,.219,0],
  [-.94,.323,.323,0],[-.66,.374,.337,0],[-.39,.357,.289,-.011],
  [-.18,.242,.154,-.019],[-.07,.118,.079,0],[-.016,.043,.032,.01],[0,0,0,.01],
];
function skin(rows){
  const curve=new CatmullRomCurve3(rows.map(([z,x,y])=>new Vector3(x,y,z)));
  const centre=new CatmullRomCurve3(rows.map(([z,,,y])=>new Vector3(0,y,z)));
  const sections=Array.from({length:68},(_,i)=>{
    const t=i/67,p=curve.getPoint(t);
    return [p.x,p.y,p.z,centre.getPoint(t).y];
  });
  return loft(sections,([w,h,z,y],c,s)=>[w*c,y+h*s,z],52);
}

// Sweep an airfoil along a curved leading edge. Pectorals and horizontal
// flukes feather into the current. The shark has a vertical asymmetric tail.
function foil(rows,side,vertical=false){
  const path=new CatmullRomCurve3(rows.map(([x,y,z])=>new Vector3(x,y,z)));
  const shape=new CatmullRomCurve3(rows.map(([,,,w,h],i)=>new Vector3(w,h,i)));
  const slices=Array.from({length:23},(_,i)=>{
    const p=path.getPoint(i/22),v=shape.getPoint(i/22);
    return [p.x,p.y,p.z,v.x,v.y];
  });
  const g=loft(slices,([x,y,z,w,h],c,s)=>vertical?
    [y+h*c,side*x,z+w*s]:[side*x,y+h*s,z+w*c],14);
  return g;
}

function sculpture(predator){
  const pieces=[];
  const add=(g,c)=>pieces.push(painted(g,c,0,0,0));
  add(skin(predator?shark:whale),0xffffff);
  for(const s of [-1,1]){
    if(predator){
      add(foil([[.19,-.08,-.79,.24,.062],[.42,-.094,-.92,.2,.053],
        [.68,-.135,-1.135,.106,.033],[.83,-.14,-1.346,.003,.002]],s),0x82caed);
      const k=s>0?1.22:.61;
      add(foil([[.02,0,-2.07,.105,.058],[.23*k,0,-2.151,.13,.046],
        [.42*k,0,-2.287,.081,.028],[.6*k,0,-2.476,.002,.001]],s,true),0x5798cb);
    }else{
      add(foil([[.63,-.22,-1.33,.335,.127],[1,-.29,-1.42,.337,.099],
        [1.43,-.48,-1.78,.28,.091],[1.84,-.66,-2.25,.185,.059],
        [2.03,-.75,-2.61,.079,.032],[2.08,-.76,-2.75,.002,.002]],s),0x59cee4);
      add(foil([[.015,.08,-5.23,.19,.085],[.26,.077,-5.351,.37,.117],
        [.72,.108,-5.47,.399,.092],[1.22,.177,-5.74,.268,.069],
        [1.53,.268,-6.04,.122,.034],[1.63,.33,-6.19,.003,.001]],s),0x51c8ec);
    }
  }
  if(predator)add(foil([[.212,0,-.96,.37,.083],[.41,0,-.979,.218,.064],
    [.72,0,-1.07,.158,.044],[1.01,0,-1.244,.066,.021],[1.09,0,-1.311,.002,.002]],1,true),0xaee4fa);
  return mergeGeometries(pieces);
}

const vs=`
  ${crossingVertex}
  uniform float phase,breath,shark;
  varying vec3 P,N,V,C;
  void main(){
    P=position;C=color;
    vec3 p=position,n=normal;
    float d=-p.z;
    float flex=smoothstep(.72,5.95,d);
    float q=phase-1.52*d;
    if(shark>.5){
      p.x+=.304*sin(phase-2.41*d)*smoothstep(.4,2.47,d);
    }else{
      p.y+=.79*flex*sin(q);
      p.x+=.18*flex*sin(q*.68);
      p.y+=smoothstep(.91,2.,abs(p.x))*.26*sin(phase*.77+.3);
      p.xy*=1.+breath*.025*smoothstep(.48,1.44,d);
      n.z+=1.07*flex*cos(q)*n.y;
    }
    windowPosition(p);
    N=mat3(modelMatrix)*n;
    V=cameraPosition-(modelMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const fs=`
  ${crossingFragment}
  varying vec3 P,N,V,C;
  uniform float shark,shadow,phase,grin;
  void main(){
    windowClip();
    vec3 n=normalize(N),v=normalize(V);
    if(dot(n,v)<0.)n=-n;
    vec3 p=P*mix(1.,2.32,shark);
    float x=abs(p.x),d=-p.z;
    float surf=sin(6.1*p.z+4.*p.x)+.53*sin(12.*p.x+7.1*p.y);
    float ripple=.25*sin(43.*p.y+22.*x+surf)+.17*cos(48.*p.z-37.*x);
    float smile=-.247+.265*x*x+.064*grin*x;
    float jaw=p.y-smile;
    float belly=1.-smoothstep(-.057,.045,jaw+.024*surf*smoothstep(.3,1.,d));
    float high=smoothstep(-.4,.84,p.y+.058*surf);
    vec3 back=mix(vec3(.022,.37,.52),vec3(.011,.049,.202),high);
    back=mix(back,vec3(.10,.29,.56)+.082*surf,shark*.53);
    float fleck=sin(19.*p.x+9.*p.y)*cos(13.*p.z-7.*p.x)+.39*sin(21.*p.y+8.*p.z);
    back+=vec3(.055,.31,.33)*smoothstep(1.03,1.32,fleck)*smoothstep(.03,.29,p.y);
    back+=vec3(.024,.048,.064)*(ripple+surf*.41);
    vec3 cream=vec3(.76,.91,.83)+.059*ripple;
    float ribs=abs(sin(21.*atan(x,.78+.3*d)+.06*surf));
    cream-=vec3(.21,.17,.09)*(1.-smoothstep(.04,.18,ribs))*smoothstep(.37,.62,-p.y)*(1.-shark);
    vec3 c=mix(back,cream,belly);
    if(C.r<.92)c=mix(C*.41,vec3(.017,.094,.284),smoothstep(.03,.8,p.y+.15))+.022*surf;
    float end=1.-smoothstep(.32,.56,d);
    float mouth=(1.-smoothstep(.015,.022,abs(jaw)+.10*smoothstep(.68,.85,x)))*end;
    c=mix(c,vec3(.017,.011,.048),mouth);
    float freckles=length((vec2(x,p.y)-vec2(.47,-.084))*vec2(.78,1.));
    freckles=min(freckles,length(vec2(x,p.y)-vec2(.555,-.049)));
    freckles=min(freckles,length(vec2(x,p.y)-vec2(.565,-.139)));
    c+=vec3(.29,.44,.31)*(1.-smoothstep(.014,.027,freckles))*end;
    if(shark>.5){
      // A crescent of small scalloped teeth and three swept gill slits.
      float lip=.05+.086*grin;
      float width=lip*(1.-smoothstep(.31,.68,x));
      float grinMask=(1.-smoothstep(width,width+.018,abs(jaw)))*(1.-smoothstep(.57,.82,d));
      float tooth=abs(fract(7.5*x)-.5);
      float ivory=smoothstep(.015,.04,jaw-width+.11-.23*tooth);
      c=mix(c,mix(vec3(.135,.019,.061),vec3(.98,.96,.81),ivory),grinMask);
      float spot=length((vec2(x,p.y)-vec2(.243,.013))*vec2(.61,1.));
      c=mix(c,vec3(.014,.066,.14),end*(1.-smoothstep(.026,.039,spot)));
      float g=abs(fract((d+.29*p.y*p.y)*8.)-.5);
      c*=1.-.72*(1.-smoothstep(.063,.21,g))*step(1.01,d)*step(d,1.37)*(1.-smoothstep(.22,.32,abs(p.y)));
    }
    vec3 key=normalize(vec3(-.39,.84,.44));
    float sun=max(0.,dot(n,key));
    float rim=pow(1.-max(0.,dot(n,v)),2.);
    float water=sin(6.*p.z-5.*p.x+.3*phase)+cos(9.*p.y+2.*p.x-.23*phase)+.41*surf;
    c*=vec3(.59,.68,.81)+vec3(.67,.68,.56)*sun;
    c+=vec3(.11,.34,.37)*(.035/(.043+water*water))*sun;
    c+=vec3(.16,.52,.59)*rim+.26*pow(max(0.,dot(normalize(key+v),n)),38.);
    c+=vec3(.075,.25,.29)*exp(-abs(atGlass.z)*23.)*(.24+rim);
    c=mix(c,vec3(.007,.106,.237),.74*smoothstep(1.,7.,-atGlass.z));
    c=mix(c,vec3(.004,.038,.106)+.038*rim,shadow);
    gl_FragColor=vec4(c,1.);
    ${finish}
  }`;

// One curved, lidded lens per side. The pupil can look down at the robot,
// then up at the child, without turning the entire head.
function lens(root,uniforms,s,predator){
  const geo=loft([1,.92,.79,.62,.4,.22,0],(r,c,q)=>[r*c,r*q,.38*(1-r*r)],36);
  const eye=mesh(root,geo,new ShaderMaterial({
    uniforms:{...uniforms,sideSign:{value:s}},
    vertexShader:`
      ${crossingVertex}
      varying vec2 p;
      void main(){
        p=position.xy;windowPosition(position);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${crossingFragment}
      varying vec2 p;
      uniform float openEye,shark,sideSign,grin,shadow;
      uniform vec2 gaze;
      void main(){
        windowClip();
        float r=length(p);
        float y=p.y-.15*p.x*p.x+.14-.17*grin*(1.-3.*p.x*p.x);
        y+=shark*(.36-.38*sideSign*p.x)*grin;
        float border=abs(y)-openEye*sqrt(max(0.,.81-p.x*p.x));
        vec2 v=p-gaze+vec2(.11*sideSign,0.);
        float d=length(v);
        vec3 iris=mix(vec3(.03,.68,.64),vec3(1.,.46,.053),shark);
        vec3 c=mix(vec3(.008,.029,.09),iris,smoothstep(-.35,.58,-v.y));
        c=mix(c,vec3(.007,.013,.049),1.-smoothstep(.435,.47,d));
        c=mix(c,vec3(.014,.032,.09),smoothstep(.55,.61,d));
        c=mix(c,vec3(.96,1.,.924),smoothstep(.62,.646,d));
        c+=1.-smoothstep(.115,.149,length(v-vec2(-.14,.22)));
        c+=.85*(1.-smoothstep(.046,.071,length(v-vec2(.17,.096))));
        vec3 lid=vec3(.017,.169,.32)+vec3(.036,.16,.16)*p.y;
        c=mix(c,vec3(.003,.015,.064),smoothstep(-.04,0.,border));
        c=mix(c,lid,smoothstep(.046,.074,border));
        c=mix(c,vec3(.008,.056,.171),smoothstep(.89,.99,r));
        c=mix(c,vec3(.004,.038,.106),shadow);
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`,
  }));
  const size=predator?.107:.204;
  eye.scale.set(size,size*.976,size);
  eye.position.set(s*(predator?.256:.70),predator?.047:.054,predator?-.204:-.239);
  eye.rotation.y=s*(predator?.81:.733);
}
// A single painted headband and two concentric padded cups, only visible
// during the distant dance. Its whole swing stays behind the aperture.
function headphones(root){
  const parts=[];
  const band=new CatmullRomCurve3(Array.from({length:25},(_,i)=>{
    const a=i*Math.PI/24;
    return new Vector3(1.075*Math.cos(a),.965*Math.sin(a),-1.09);
  }));
  const add=(g,c,x=0,y=0,z=0)=>parts.push(painted(g,c,x,y,z));
  add(new TubeGeometry(band,28,.094,10),0xff7726);
  for(const s of [-1,1]){
    const tilt=s*1.04;
    add(oval(.22,.415,.402,20),0x191e4f,s*1.015,.015,-1.033);
    add(oval(.375,.401,.196,24).rotateY(tilt),0xff7117,s*1.145,.013,-.948);
    add(oval(.31,.315,.112,22).rotateY(tilt),0x252d61,s*1.242,.013,-.866);
    add(ring(.224,.034,30).rotateY(tilt),0x57ffe7,s*1.338,.013,-.807);
    add(oval(.145,.145,.06,16).rotateY(tilt),0xffc327,s*1.349,.013,-.796);
  }
  return mesh(root,mergeGeometries(parts),new MeshBasicMaterial({...stencil,vertexColors:true}));
}
export function swimmer(parent,pane,predator=false){
  const root=group(parent);
  const uniforms={...pane,phase:{value:0},breath:{value:0},grin:{value:0},shadow:{value:0},
    shark:{value:Number(predator)},gaze:{value:new Vector2()},openEye:{value:1}};
  mesh(root,sculpture(predator),new ShaderMaterial({
    uniforms,vertexColors:true,side:DoubleSide,vertexShader:vs,fragmentShader:fs,
  }));
  for(const s of [-1,1])lens(root,uniforms,s,predator);
  return {root,...uniforms,phones:predator?null:headphones(root)};
}
