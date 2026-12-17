// The midrib runs from 0 to 1. Rows specify distance, half-width and
// optional setback at the margin. Silhouettes are solid geometry in both
// eyes. The tissue map carries only relief, chlorophyll and capillaries.
import { Float32BufferAttribute, InstancedBufferGeometry } from 'three';
import { POTION_COLORS } from './levels.js';

const {sin,PI,abs}=Math;
export const species=[
  {name:'Silver willow',potion:'cyan',base:0x28725e,tip:0x8fc585,gloss:.57,flex:1,
    rows:[[0,.007],[.066,.009],[.12,.039],[.23,.084],[.36,.116],[.51,.111],
      [.64,.087],[.75,.066],[.84,.052],[.918,.025],[.961,.013],[1,0]]},
  {name:'Oak',potion:'amber',base:0x386624,tip:0xb6c539,gloss:.65,flex:.54,
    rows:[[0,.009],[.106,.011],[.15,.139,.023],[.198,.197,.011],[.242,.211],
      [.278,.193],[.321,.122],[.372,.246],[.42,.299],[.471,.314],[.513,.299],
      [.543,.257],[.566,.156],[.636,.24],[.678,.255],[.721,.24],[.752,.198],
      [.77,.105],[.831,.143],[.875,.141],[.928,.115],[.977,.061],[1,0]]},
  {name:'Heart ivy',potion:'magenta',base:0x145434,tip:0x83b95c,gloss:.91,flex:.73,
    rows:[[0,.007],[.16,.01],[.19,.149,.131],[.253,.254,.146],[.34,.285,.102],
      [.396,.245],[.525,.327,.064],[.58,.202],[.673,.154],[.798,.113],[.91,.043],[1,0]]},
  {name:'Plantain',potion:'emerald',base:0x105336,tip:0x82bb43,gloss:1,flex:.34,
    rows:[[0,.008],[.109,.013],[.152,.12,.031],[.224,.208],[.338,.256],[.446,.287],
      [.557,.286],[.663,.265],[.781,.201],[.866,.121],[.903,.071],[.968,.022],[1,0]]},
  {name:'Eucalyptus',potion:'coral',base:0x36877b,tip:0xdb7947,gloss:.26,flex:.62,
    rows:[[0,.008],[.13,.01],[.155,.091],[.201,.186],[.28,.251],[.39,.302],
      [.515,.319],[.637,.314],[.765,.273],[.864,.205],[.941,.126],[.98,.061],[1,0]]},
  {name:'Fern',potion:'violet',base:0x1a6147,tip:0x9bbf58,gloss:.46,flex:.82},
];
export const potionSpecies=new Map(species.map(({potion},i)=>
  [POTION_COLORS.find(p=>p.id===potion).hex,i]));

export function bladeGeometry(kind) {
  const {rows}=species[kind];
  const position=[],uv=[],index=[];
  function strip(profile,cols,write) {
    const first=position.length/3;
    for(const [j,row] of profile.entries()) {
      for(let i=0;i<=cols;i++) {
        const s=2*i/cols-1;
        write(s,...row);
        if(!j || !i) continue;
        const d=first+j*(cols+1)+i,b=d-cols-1;
        index.push(b-1,b,d);
        if(row[1]>0) index.push(b-1,d,d-1);
      }
    }
  }
  if(rows) {
    // The broader, waxy blades roll down each side of the central ridge.
    // Willow twists along its length. Oak has individually lifted lobes.
    const wide=kind===2 || kind===3;
    strip(rows,wide?4:2,(s,t,w,back=0)=>{
      const edge=abs(s);
      const roll=kind===0 ? .39*sin(6*t) : .09*sin(10*t);
      const fold=(wide?.215:.146)*(.42*edge+.58*s*s);
      const flute=kind===1?.043:.019;
      const z=w*(roll*s-fold+flute*edge*sin(t*31+s));
      const offset=kind===1 ? .094*s*w*sin(9*t) : 0;
      position.push(w*s,t-back*edge+offset,z);
      uv.push(w?s:0,t);
    });
  } else {
    // A real rachis and thirteen tapered, separately arched leaflets.
    // Keep the leaflets joined to the moving spine throughout unfurl.
    const pairs=6;
    const spine=Array.from({length:pairs+2},(_,i)=>[i===0?0:.124*i,.009-.00084*i]);
    strip(spine,1,(s,t,r)=>{
      position.push(s*r,t,0);
      uv.push(.004*s,t);
    });
    const pinna=[[0,.003],[.25,.037],[.53,.042],[.765,.028],[1,0]];
    function leaflet(joint,dx,dy,scale) {
      const len=Math.hypot(dx,dy);
      strip(pinna,1,(s,t,w)=>{
        const offset=s*w*scale;
        position.push(dx*t+dy*offset/len,joint+dy*t-dx*offset/len,
          ((.019+.007*s)*sin(PI*t)-.012*t*t)*scale);
        uv.push(w?s:0,t);
      });
    }
    for(let i=1;i<=pairs;i++) for(const side of [-1,1]) {
      const t=i/(pairs+1),length=.281-.154*t*t+.014*side*sin(i*4);
      leaflet(.124*i,side*length,.124+.041*t+.02*side*sin(2*i),1.17-.49*t);
    }
    leaflet(spine.at(-1)[0],0,1-spine.at(-1)[0],.72);
  }
  const geometry=new InstancedBufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(position,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The first vertex of a collapsed tip has no incident triangle.
  // Give unused and edge-on normals a stable local up direction.
  const normals=geometry.attributes.normal;
  for(let i=0;i<normals.count;i++) if(normals.getZ(i)<.001) normals.setXYZ(i,0,0,1);
  return geometry;
}

// The atlas is authored root first, with eight pixels of edge padding.
// A missing download leaves the 3D shape intact and uses a simple midrib.
export const LAMINA=/* glsl */ `
  uniform sampler2D tissue;
  uniform bool tissueReady;
  vec3 lamina(vec2 st,float species) {
    vec2 tile=vec2(mod(species,3.),floor(species/3.));
    vec2 local=vec2(.5+.5*st.x,st.y);
    vec2 p=(tile+(vec2(8.)+vec2(304.,432.)*local)/vec2(320.,448.))/vec2(3.,2.);
    if(!tissueReady) return vec3(.5,1.-smoothstep(.0,.045,abs(st.x)),.5);
    return texture2D(tissue,p).rgb;
  }
`;
