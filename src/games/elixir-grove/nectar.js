// A little emerald hummingbird and four jewel damselflies. The bodies, eyes,
// tail and wing membranes share one indexed mesh per species. Local +Z is
// the beak. Dimensions in the sculpt below are millimetres.
import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  InstancedMesh, Object3D, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { clearView, sway } from './vines.js';
import { brush } from './proximity.js';

const {sin,cos,min,max,PI}=Math;
const ease=x=>{const t=min(1,max(0,x));return t*t*(3-2*t);};

function sculpt(bird) {
  const xyz=[],colours=[],hinges=[],indices=[];
  const colour=new Color();
  function patch(cols,rows,paint) {
    const start=xyz.length/3;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const [x,y,z,hex,light,hinge=0,lag=0]=paint(i/cols,j/rows);
      xyz.push(x*.001,y*.001,z*.001);
      colour.setHex(hex).multiplyScalar(light);
      colours.push(colour.r,colour.g,colour.b);
      hinges.push(hinge,lag);
      const k=start+j*(cols+1)+i;
      if(i && j) indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
  }
  // Revolved sections share a tilted backbone. The lower facets carry
  // reflected green and the upward-facing facets catch the key light.
  function spindle(x,y,z,rx,ry,rz,tilt,hex,cone=false) {
    patch(9,cone?1:6,(u,v)=>{
      const a=2*PI*u, t=2*v-1, r=cone?1-v:Math.sqrt(max(0,1-t*t));
      return [x+rx*r*cos(a),y+ry*r*sin(a)+tilt*t,z+rz*t,hex,.84+.32*sin(a)+.11*t];
    });
  }
  if(bird) {
    spindle(0,-2,-3,8,8,15,7,0x087d70);
    spindle(0,-4,1,6.8,6,10,5,0xf5db98);
    spindle(0,6,9,7.3,7.6,8,1,0x12a996);
    spindle(0,2,12,5.9,4.9,4,1,0xfc4861);
    spindle(0,6.5,24,1.2,1.25,10,.4,0x241735,true);
  } else {
    spindle(0,0,-10,1.25,1.25,14,.5,0x16a2aa);
    spindle(0,0,3,2.5,2.3,5,0,0x175c86);
    for(let j=0;j<5;j++) spindle(0,-j*.14,-4-j*4.1,1.32,1.32,.58,0,0xffbd48);
  }
  for(const side of [-1,1]) {
    if(bird) {
      spindle(side*6,8,11,1.85,2,2,0,0xffe29f);
      spindle(side*6.7,8,11.4,1.55,1.76,1.72,0,0x101429);
      spindle(side*7.65,8.68,12,.57,.55,.57,0,0xffffff);
      patch(3,6,(u,v)=>[side*(1+6*v+(u-.5)*4),-7-9*v+sin(v*PI),
        -11-17*v,v>.82?0xffda82:0x155a74,.7+.5*u]);
    } else {
      spindle(side*1.7,.8,7,1.8,1.85,2.1,0,0x32d5d7);
      spindle(side*2.2,1.7,8,.77,.8,.8,0,0xfff6b1);
    }
    for(let j=0;j<(bird?4:2);j++) {
      // Offset the primary feathers into a tapered fan. The two pairs
      // on a damselfly alternate their stroke and have amber wing tips.
      patch(4,8,(u,v)=>{
        const r=sin(PI*v)**.65;
        const span=bird ? 33-3.2*j : 21-2*j;
        const sweep=bird ? 4-j*2-v*(10+j*4) : 5-j*4+v*(3-j*11);
        const ink=bird ? (v>.84?0x9be2d7:[0x37b996,0x248ea5,0x286491,0x393d76][j]) :
          v>.8?0xffb343:u===0||u===1?0x397ca1:0xa2f6ff;
        return [side*((bird?5:1)+span*v),(bird?2:0)+r*(2-u),sweep+(u-.5)*r*(bird?9:5),
          ink,.63+.44*u+.23*v,side,j];
      });
    }
  }
  const geo=new BufferGeometry();
  for(const [key,values,n] of [['position',xyz,3],['ink',colours,3],['hinge',hinges,2]])
    geo.setAttribute(key,new Float32BufferAttribute(values,n));
  geo.setIndex(indices);
  return geo;
}

function flock(room,magic,bird,n) {
  const mat=new ShaderMaterial({
    uniforms:magic,side:DoubleSide,transparent:!bird,depthWrite:bird,forceSinglePass:true,
    vertexShader:`
      ${HOME_VERTEX}
      attribute vec3 ink;
      attribute vec2 hinge;
      uniform float time;
      varying vec4 tint;
      void main(){
        vec3 p=position;
        float sheen=0.;
        if(hinge.x!=0.){
          float t=time*${bird?'91.':'72.'}+float(gl_InstanceID)*2.35;
          float angle=.31+.77*sin(t-hinge.y*${bird?'.16':'1.7'}-abs(p.x)*10.);
          float reach=abs(p.x)-${bird?'.005':'.001'};
          p.x+=hinge.x*reach*(cos(angle)-1.);
          p.y+=reach*sin(angle);
          p.z+=.17*reach*cos(t);
          sheen=.26*pow(max(0.,cos(angle*2.)),4.);
        }
        tint=vec4(ink+sheen*vec3(.55,.79,1.),${bird?'1.':'hinge.x==0.?1.:.68'});
        gl_Position=gardenProjection(modelViewMatrix*instanceMatrix*vec4(p,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      varying vec4 tint;
      void main(){
        if(inHomeView()) discard;
        gl_FragColor=tint;
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new InstancedMesh(sculpt(bird),mat,n);
  mesh.name=bird?'Emerald hummingbird':'Jewel damselflies';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled=false;
  room.add(mesh);
  return mesh;
}

export function nectarFlights(room,paths,space,magic) {
  const bird=flock(room,magic,true,1), flies=flock(room,magic,false,4);
  const pose=new Object3D(), p=pose.position, target=new Vector3();
  const floor=(space?.floorY??-1.4)+.08, top=(space?.ceilY??1.2)-.08;
  const deep=space?.scanned ? min(2.22,space.z1-.12) : 1.38;
  const habitats=paths.map(({side,shoots})=>({
    side,bloom:shoots.find(s=>s.upper && s.slot<0),reeds:shoots.filter(s=>!s.compact && !s.upper).slice(-2),
  }));
  const hover=new Vector3();
  function stamp(mesh,side,amount) {
    const width=magic.wallSize.value.x;
    const edge=space?.scanned ? (side<0?-space.x0:space.x1)-.065 : width*.5+.89;
    const startled=brush(p,magic,.135);
    p.x=side*max(.415,min(edge,side*p.x));
    p.y=max(floor,min(top,p.y+.07*startled));
    p.z=min(deep,max(.09,p.z));
    const scale=amount*clearView(p,magic)*(1-.5*magic.focus.value)*(1-ease(magic.harvestFocus.value*1.25));
    if(scale<.03) return;
    if(mesh===bird) hover.copy(p);
    pose.scale.setScalar(scale);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count++,pose.matrix);
  }
  function update(t) {
    bird.count=flies.count=0;
    const season=magic.season.value;
    // An occasional stop at a real bellflower, alternating sides. Hover
    // with the beak at the corolla, back away and sweep up out of sight.
    const visit=Math.floor(t/14), u=(t%14)/14;
    const {side,bloom}=habitats[visit%2];
    if(bloom && u<.68 && season>bloom.end+.04) {
      bloom.path.getPointAt(1,target);
      sway(target,t,1,magic);
      const away=1-ease(u/.23)+ease((u-.42)/.26);
      const yaw=-side*2.24;
      p.copy(target);
      p.x-=.034*sin(yaw)+side*.22*away;
      p.y+=-.048+.004*sin(t*8)+away*(.21+.086*sin(t*2));
      p.z+=.01-.034*cos(yaw)+.27*away+.007*sin(t*4);
      pose.rotation.set(-.04+.12*sin(t*4),yaw+away*1.4*side,.11*sin(t*4),'YXZ');
      stamp(bird,side,ease(u/.09)*ease((.68-u)/.1)*ease((season-bloom.end-.04)/.075));
    }
    for(let i=0;i<4;i++) {
      const path=habitats[i%2], host=path.reeds[i<2?0:1];
      if(!host) continue;
      const growth=host.slot>=0 ? magic.unfurled.value[host.slot] : season;
      if(growth<host.begin) continue;
      const a=t*(.57+i*.08)+i*2.4;
      const dash=ease((sin(a)+.4)*1.65);
      const v=.25+.53*dash;
      host.path.getPointAt(v,p);
      p.y+=.091+.021*sin(t*3+i);
      p.x+=.076*cos(a*2);
      p.z+=.094+.057*sin(a);
      pose.rotation.set(.1*sin(t*3),a+path.side*1.2,.31*cos(a*2),'YXZ');
      stamp(flies,path.side,ease((growth-host.begin-v*(host.end-host.begin))/.085)*(.83+.13*cos(i)));
    }
    for(const mesh of [bird,flies]) {
      mesh.visible=mesh.count>0;
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=true;
    }
  }
  update(0);
  return {update,get hover(){return bird.count ? hover : null;},dispose(){bird.dispose();flies.dispose();}};
}
