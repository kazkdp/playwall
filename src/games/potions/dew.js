// A bead grows from a real leaf vertex. Freeze its release position once,
// so a moving hand or stem cannot steer the drop after it separates.
import {
  Color, DynamicDrawUsage, InstancedMesh, Object3D, ShaderMaterial,
  SphereGeometry, Vector3,
} from '@iwsdk/core';
import { branchDrop } from './breeze.js';
import { clearView, sway } from './vines.js';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';

const {min,max,sin,cos}=Math;
const clamp=x=>min(1,max(0,x));
export const SPARKS=7;

export function createDew(room,leaves,magic) {
  const mat=new ShaderMaterial({
    uniforms:magic,transparent:true,depthWrite:false,
    vertexShader:`
      ${HOME_VERTEX}
      varying vec3 n, dye;
      void main() {
        vec3 local=position;
        local.xz*=.91-.30*local.y;
        local.y-=1.;
        n=normalMatrix*normalize(vec3(normal.x,normal.y*.78+.14,normal.z));
        dye=instanceColor;
        gl_Position=gardenProjection(modelViewMatrix*instanceMatrix*vec4(local,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      varying vec3 n, dye;
      void main() {
        if(inHomeView()) discard;
        vec3 normal=normalize(n), eye=normalize(-toFragment);
        float edge=pow(1.-clamp(dot(normal,eye),0.,1.),2.);
        vec3 ray=reflect(-eye,normal);
        float glint=pow(max(0.,dot(ray,normalize(vec3(-.57,.84,.42)))),24.);
        float lens=smoothstep(-.12,-.01,-ray.y);
        vec3 c=mix(vec3(.07,.25,.43),dye,.18+.69*lens);
        c+=vec3(.53,.85,1.)*(edge+.39*pow(max(0.,-normal.y),4.))+1.25*glint;
        gl_FragColor=vec4(c,min(1.,.43+.47*edge+.63*glint+.22*lens));
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new InstancedMesh(new SphereGeometry(1,10,8),mat,leaves.length);
  mesh.name='Dew on the leaf tips';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // Prewarm sees the mesh before the first leaf opens. Declare the
  // instanced colour attribute now so the first draw uses the same shader.
  mesh.setColorAt(0,new Color(0xffffff));
  mesh.instanceColor.setUsage(DynamicDrawUsage);
  mesh.frustumCulled=false;
  room.add(mesh);
  const beads=leaves.map((leaf,i)=>({
    ...leaf,period:9.6+3.75*sin(i*2.4),offset:i*.618034%1,
    start:new Vector3(),tint:new Color(),fall:-1,released:-1,
  }));
  const pose=new Object3D(), p=pose.position, spark=new Vector3();
  const silver=new Color(0x9aefff);
  function update(t,dt,light) {
    mesh.count=0;
    const quiet=magic.grotto.value ? (1-.73*magic.focus.value)*(1-.76*magic.harvestFocus.value)
      : 1-.65*magic.focus.value;
    for(let i=0;i<beads.length;i++) {
      const b=beads[i];
      const growth=b.slot>=0 ? magic.unfurled.value[b.slot] : b.season ? magic.season.value : magic.growth.value;
      if(growth<=b.ready) continue;
      const age=t/b.period+b.offset;
      const phase=age%1;
      const k=clamp((growth-b.ready)*8);
      // Withdraw the bead before a leaf retracts near a hand or the
      // Home pull. After release only the drop's own position matters.
      const attached=b.fall<0 ? clamp((clearView(b.joint,magic)-.74)*4) : 1;
      if(b.fall<0) {
        if(!attached || phase<.27 || Math.floor(age)===b.released) continue;
        p.copy(b.tip);
        sway(p,t,b.wind,magic,b.joint);
        if(b.slot>=0) p.y-=branchDrop(magic,b.slot,b.weight);
        const colour=magic.keepsakes.value[i%6];
        b.tint.copy(silver).lerp(colour.r+colour.g+colour.b>.01 ? colour : magic.enchant.value,.61);
        // Keep the attached droplet on the moving tip and carry a
        // trace of this particular stream after the bead breaks away.
        if(magic.grotto.value && b.slot>=0) {
          const light=magic.sap.value[b.slot];
          if(light.w>=0) {
            const d=light.w-b.distance-.029;
            const u=clamp(1-Math.abs(d-.022)/.068);
            p.y+=.004*b.wind*u*u*(3-2*u);
            const catchLight=clamp(1-Math.abs(d-.027)/.092);
            b.tint.r+=(light.x*1.43-b.tint.r)*catchLight;
            b.tint.g+=(light.y*1.43-b.tint.g)*catchLight;
            b.tint.b+=(light.z*1.43-b.tint.b)*catchLight;
          }
        }
        if(phase>.94 && k===1) {
          b.released=Math.floor(age);
          b.start.copy(p);
          b.fall=0;
        }
      }
      const radius=.007+.0016*sin(i*9);
      let size=k*clamp((phase-.27)/.6), stretch=1+.47*size;
      if(b.fall>=0) {
        b.fall+=min(dt,.06);
        const u=b.fall;
        const drop=max(0,min(.50,b.start.y-magic.floorY.value-.10));
        const hit=Math.sqrt(drop/4.905);
        p.copy(b.start);
        p.y-=min(drop,4.905*u*u);
        p.x+=.047*min(hit,u)*cos(i*5);
        size=1-clamp((u-hit+.033)/.052);
        stretch=1.45-.42*clamp(u*12);
        if(u>hit) {
          const a=(u-hit)/.48;
          if(a>=1) { b.fall=-1; continue; }
          for(let j=0;j<SPARKS;j++) {
            const angle=j*2.39996+i;
            const r=a*(.046+.038*sin(3*angle));
            spark.set(p.x+r*cos(angle),p.y+a*(.058+.081*cos(angle))-.064*a*a,p.z+r*sin(angle));
            light(spark,b.tint,.021+.019*(1-a),(1-a)**2*(1-.75*magic.focus.value),1,angle+2*a);
          }
        }
      }
      const scale=size*radius*clearView(p,magic)*attached*quiet;
      if(scale<.0002) continue;
      pose.scale.set(scale,scale*stretch,scale);
      pose.updateMatrix();
      mesh.setColorAt(mesh.count,b.tint);
      mesh.setMatrixAt(mesh.count++,pose.matrix);
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
  return {update,dispose(){mesh.dispose();}};
}
