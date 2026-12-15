// Curled petals leave the painted windows in stereo, riding the updraft at
// the sill and then fluttering down the sides of the play space.
import {
  Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Object3D, PlaneGeometry,
  ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { WINDOW_LIGHT } from './lighting.js';
import { brush } from './proximity.js';
import { trunkRadius } from './tree-shape.js';
import { clearView } from './vines.js';

const {sin,cos,min,max,PI} = Math;
const clamp = x=>min(1,max(0,x));

export function createDrift(room,w,h,space,magic) {
  const count=40, geo=new PlaneGeometry(1,1,4,6);
  const material=new ShaderMaterial({
    side:DoubleSide, uniforms:magic,
    vertexShader:`
      ${WINDOW_LIGHT}
      varying vec3 colour;
      void main() {
        float x=uv.x*2.-1., y=uv.y;
        float vein=1.-abs(x);
        bool ice=gl_InstanceID>=32;
        float broad=ice ? .33*(1.-abs(y*2.-1.)) : .37*sin(3.14159*pow(y,1.38));
        float fold=ice ? .14*vein : .19*sin(y*3.14)-.09*vein+.11*x*y;
        vec3 tip=vec3(x*broad,y-.5,fold);
        vec3 p=(instanceMatrix*vec4(tip,1.)).xyz;
        colour=instanceColor*windowLight(p)*(.54+.46*y+.32*x*x)+.08*vein*y;
        if(ice) colour+=vec3(.37,.61,.84)*step(.5,x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 colour;
      void main() {
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new InstancedMesh(geo,material,count);
  mesh.name='Petals on the breeze';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled=false;
  room.add(mesh);
  const pose=new Object3D(), p=new Vector3();
  const palette=[0xffbf50,0xff8995,0xffedd3,0xb7e466,0xf497ff].map(hex=>new Color(hex));
  const deep=space?.scanned ? min(2.15,space.z1-.12) : 1.22;
  const limit=side=>space?.scanned ? min(w*.5+1,(side<0 ? -space.x0 : space.x1)-.06) : w*.5+.49;
  const low=(space?.floorY ?? -1.4)+.10, high=(space?.ceilY ?? 1.2)-.075;
  const middle=(trunkRadius(w)+w*.5)*.5;
  const petals=Array.from({length:count},(_,i)=>{
    const a=i*2.39996, side=i%2 ? 1 : -1;
    mesh.setColorAt(i,i>=32 ? new Color(0x8eefff) : i>=22 ? palette[1] : palette[i%5]);
    return {side,a,reach:deep*(.74+.26*cos(a*4)),edge:limit(side),rate:.083+.022*sin(a)};
  });

  function update(t) {
    const {wind,focus,celebrate,frost,bloom}=magic;
    const density=1-.44*focus.value+.25*celebrate.value;
    mesh.count=frost.value>.01 ? count : bloom.value>.01 ? 32 : 22;
    for(let i=0;i<mesh.count;i++) {
      const {side,a,reach,edge,rate}=petals[i];
      const u=(t*rate+i*.618034)%1;
      const z=-.23+(reach+.23)*u;
      const travel=clamp(z/.54);
      const angle=a+t*(1.45+.6*cos(a));
      const drift=sin(u*PI);
      const width=middle+(edge-middle)*(.62+.25*sin(a*7))*travel;
      p.set(side*width+.055*sin(angle)+wind.value*.11*drift,
        h*(.16+.12*sin(a*9))+.14*drift+.061*sin(angle*1.27)-(.59+.45*cos(a))*u*u,
        z);
      brush(p,magic,.126);
      p.x=side*min(edge,max(.405*clamp((p.z+.065)/.128),side*p.x));
      p.y=max(low,min(high,p.y));
      const extra=i>=32 ? frost.value : i>=22 ? bloom.value : 1;
      const visible=clamp(min(u,1-u)*7)*clearView(p,magic)*extra*density;
      pose.position.copy(p);
      pose.rotation.set(.54+1.13*cos(angle),angle,.84*sin(angle*1.7)+a);
      pose.scale.setScalar((.021+.008*cos(a*3))*visible);
      pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return {update,dispose(){mesh.dispose();}};
}
