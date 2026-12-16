// Curled petals leave the painted windows in stereo, riding the updraft at
// the sill and then fluttering down the sides of the play space.
import {
  Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Object3D, PlaneGeometry,
  ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { WINDOW_LIGHT } from './lighting.js';
import { gustAt } from './breeze.js';
import { brush } from './proximity.js';
import { trunkRadius } from './tree-shape.js';
import { BLADE } from './vine-botany.js';
import { clearView } from './vines.js';

const {sin,cos,min,max,PI} = Math;
const clamp = x=>min(1,max(0,x));

export function createDrift(room,w,h,space,magic) {
  const base=22, bloomStart=106, iceStart=bloomStart+10, count=iceStart+8;
  const geo=new PlaneGeometry(1,1,4,6);
  const material=new ShaderMaterial({
    side:DoubleSide, uniforms:magic,
    defines:magic.grotto.value ? {GROTTO:1} : {},
    vertexShader:`
      ${WINDOW_LIGHT}
      ${HOME_VERTEX}
      varying vec3 colour;
      varying vec2 blade;
      void main() {
        float x=uv.x*2.-1., y=uv.y;
        float vein=1.-abs(x);
        bool ice=gl_InstanceID>=${iceStart};
        bool leaf=gl_InstanceID<${bloomStart} && gl_InstanceID%3==0;
        float a=float(gl_InstanceID)*2.39996;
        float arch=sin(y*3.14159);
        float broad, fold;
        blade=vec2(x,-1.);
        if(ice) {
          broad=.33*(1.-abs(y*2.-1.));
          fold=.14*vein;
        } else if(leaf) {
          blade.y=y;
          broad=(.285+.044*cos(a))*arch*(1.19-.47*y);
          fold=arch*(.22-.125*abs(x)+.11*x*sin(a))-.09*y*y;
        } else {
          // A narrow heel, two curled shoulders and a scalloped upper lip.
          float width=.34+.058*cos(a);
          broad=width*(.84*sin(2.42*y)+.08*y)*(.55+.71*y);
          fold=arch*(.17+.13*x*x)+.15*x*y*cos(a)-.21*y*y*y;
        }
        vec3 tip=vec3(x*broad,y-.5,fold);
        if(!leaf && !ice) tip.y-=y*y*y*(.13*x*x+.074*vein*vein);
        vec3 p=(instanceMatrix*vec4(tip,1.)).xyz;
        colour=instanceColor*windowLight(p)*(.49+.42*y+.20*x*x);
        if(ice) colour+=vec3(.37,.61,.84)*step(.5,x);
        else if(!leaf) colour+=vec3(.22,.13,.055)*(.46*vein+y*y)*y;
        gl_Position=gardenProjection(modelViewMatrix*vec4(p,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      ${BLADE}
      uniform float frost;
      varying vec3 colour;
      varying vec2 blade;
      void main() {
        if(inHomeView()) discard;
        vec3 c=blade.y<0. ? colour : bladeColour(colour,blade,frost);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new InstancedMesh(geo,material,count);
  mesh.name='Petals on the breeze';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled=false;
  room.add(mesh);
  const pose=new Object3D(), p=new Vector3();
  const palette=[0xffba65,0xfc6796,0xffdfb9,0xb89df9,0xdd61ab].map(hex=>new Color(hex));
  const leafTints=[0x9dc54e,0x63ac64,0xe6a643].map(hex=>new Color(hex));
  const deep=space?.scanned ? min(2.44,space.z1-.14) : 1.36;
  const limit=side=>space?.scanned ? min(w*.5+1,(side<0 ? -space.x0 : space.x1)-.06) : w*.5+.79;
  const low=(space?.floorY ?? -1.4)+.10, high=(space?.ceilY ?? 1.2)-.075;
  const middle=(trunkRadius(w)+w*.5)*.5;
  const petals=Array.from({length:count},(_,i)=>{
    const a=i*2.39996, side=i%2 ? 1 : -1;
    const leaf=i<bloomStart && i%3===0;
    mesh.setColorAt(i,i>=iceStart ? new Color(0x8eefff) : i>=bloomStart ? palette[1] :
      leaf ? leafTints[(i/3)%3] : palette[i%5]);
    return {side,a,reach:deep*(.74+.26*cos(a*4)),edge:limit(side),rate:.083+.022*sin(a)};
  });

  function update(t) {
    const {wind,focus,celebrate,frost,bloom,season}=magic;
    const density=magic.grotto.value
      ? (1-.77*focus.value+.18*celebrate.value)*(1-.79*magic.harvestFocus.value)
      : (1-.58*focus.value+.18*celebrate.value)*(1-.52*magic.harvestFocus.value);
    const active=base+(bloomStart-base)*season.value;
    mesh.count=frost.value>.01 ? count : bloom.value>.01 ? iceStart : Math.ceil(active);
    for(let i=0;i<mesh.count;i++) {
      const {side,a,reach,edge,rate}=petals[i];
      const u=(t*rate+i*.618034)%1;
      const z=-.23+(reach+.23)*u;
      const travel=clamp(z/.54);
      const leaf=i<bloomStart && i%3===0;
      const angle=a+t*(1.27+.47*cos(a));
      const drift=sin(u*PI);
      const width=middle+(edge-middle)*(.62+.25*sin(a*7))*travel;
      p.set(side*width+.055*sin(angle)+wind.value*.11*drift,
        h*(.16+.12*sin(a*9))+.14*drift+.061*sin(angle*1.27)-(.59+.45*cos(a))*u*u,
        z);
      // Once the branches reach the room, shed leaves from above them.
      // Longer flights tumble to the floor, shorter ones spiral back up.
      const local=i>=base && i<bloomStart;
      if(local) {
        const sweep=angle*.64+u*4;
        const outer=max(.43,edge-.15);
        const inner=min(.49,outer);
        const radius=(outer-inner)*(.56+.36*cos(sweep)+.08*sin(3*a));
        p.x=side*(inner+radius)+.12*sin(sweep*2)+.09*wind.value;
        const top=min(high,.31+h*.38+.21*sin(a));
        const end=i%4<2 ? low : -.17+.19*cos(a);
        // Start light, then settle into a glide. Ease at the end so a
        // falling leaf never bounces off an invisible floor.
        const fall=u*u*(2.34-1.34*u);
        p.y=top+(end-top)*fall+.104*drift*sin(sweep);
        p.z=.16+(.86*reach-.12)*(.44+.54*sin(a+u*2.7))+.23*u;
      }
      const gust=gustAt(magic.front.value,p.x,p.z)*clamp(p.z/.28);
      p.x+=gust*(.14+.048*sin(a));
      p.y+=Math.abs(gust)*(.12+.072*cos(angle));
      p.z+=.063*Math.abs(gust)*sin(angle+a);
      brush(p,magic,.126);
      p.z=min(deep,local?max(.12,p.z):p.z);
      p.x=side*min(edge,max(.405*clamp((p.z+.065)/.128),side*p.x));
      p.y=max(low,min(high,p.y));
      const extra=i>=iceStart ? frost.value : i>=bloomStart ? bloom.value :
        local ? clamp(active-i) : 1;
      const visible=clamp(min(u,1-u)*7)*clearView(p,magic)*extra*density;
      pose.position.copy(p);
      // Heavier leaves slip sideways on a rocking axis. Lighter petals
      // turn edge-on as they tumble through the moving front.
      const rock=angle+.34*sin(2*angle)+gust;
      pose.rotation.set(leaf ? 1.16+.64*cos(rock) : .41+1.09*cos(rock),
        (leaf?.57:1)*angle+.55*gust,a+.69*sin(1.7*rock)+1.28*gust);
      pose.scale.setScalar((.021+.008*cos(a*3))*visible*(local && leaf ? 1.53 : 1));
      pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return {update,dispose(){mesh.dispose();}};
}
