// Twin strands of moving light around the growing stems. Follow the
// same rings as the living vine from the first frame. No per-frame
// resampling, texture, point lights or post-processing.
import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute,
  Mesh, ShaderMaterial, Vector3,
} from 'three';
import { HOME_FRAGMENT, HOME_VERTEX, VINE_COUNT } from './room-garden.js';

const steps=88, count=steps*6*2;

export function sapCurrent(room,paths,magic) {
  const lanes=paths.flatMap(p=>p.shoots.filter(s=>s.route));
  const geo=new BufferGeometry(),xyz=[],st=[],strips=[],index=[];
  for(const {slot,route} of lanes) for(const strand of [-1,1]) {
    for(let i=0;i<=steps;i++) {
      const k=xyz.length/3;
      for(const side of [-1,1]) {
        xyz.push(0,0,0);
        st.push(side,i/steps);
        strips.push(slot,strand,0,0);
      }
      if(i) index.push(k-2,k-1,k,k-1,k+1,k);
    }
  }
  const positions=new Float32BufferAttribute(xyz,3), bands=new Float32BufferAttribute(strips,4);
  geo.setAttribute('position',positions);
  geo.setAttribute('uv',new Float32BufferAttribute(st,2));
  geo.setAttribute('band',bands);
  geo.setIndex(index);
  const material=new ShaderMaterial({
    uniforms:{...magic},transparent:true,depthWrite:false,blending:AdditiveBlending,
    side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      ${HOME_VERTEX}
      uniform vec4 sap[${VINE_COUNT}];
      uniform float time,leafScale,focus;
      uniform vec3 head,left,right;
      uniform vec2 wallSize;
      attribute vec4 band;
      varying vec3 dye;
      varying vec2 glow;
      float sight(vec3 hand) {
        if(hand.z==10.) return 1.;
        vec3 ray=position-head;
        float d=clamp(dot(hand-head,ray)/max(.001,dot(ray,ray)),0.,1.);
        return smoothstep(.084,.175,length(hand-head-ray*d));
      }
      void main() {
        vec4 packet=sap[int(band.x)];
        float u=uv.y, front=packet.w/band.w;
        float behind=front-u;
        float trail=smoothstep(-.025,.039,behind)*(1.-smoothstep(.25,.72,behind));
        float crest=1.-smoothstep(.02,.115,abs(behind-.086));
        float echo=1.-smoothstep(.0,.125,abs(behind-.41));
        float fade=smoothstep(-.045,.015,u)*(1.-smoothstep(.76,1.,u));
        float rising=smoothstep(.01,.14,u);
        float energy=trail*fade*(.45+.63*crest+.43*echo)*(.30+.70*rising);
        float angle=band.z;
        vec2 across=vec2(cos(angle),sin(angle));
        float twist=17.6*u-3.6*time+band.x*1.57;
        float radius=(.003+.007*leafScale)*fade*rising*(.75+.25*crest);
        vec3 p=position;
        p.xy+=across*(band.y*radius*sin(twist)+uv.x*(.006+.009*leafScale));
        p.z+=radius*(.68+.48*band.y*cos(twist));
        if(p.z<0.) {
          vec2 hit=mix(head.xy,p.xy,head.z/max(.001,head.z-p.z));
          vec2 gap=.5*wallSize-abs(hit);
          energy*=smoothstep(.002,.025,min(gap.x,gap.y));
        }
        dye=packet.rgb;
        glow=vec2(uv.x,energy*sight(left)*sight(right)*(1.-.74*focus));
        gl_Position=gardenProjection(modelViewMatrix*vec4(p,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      varying vec3 dye;
      varying vec2 glow;
      void main(){
        float r=abs(glow.x);
        float width=min(.42,.44*fwidth(glow.x));
        if(glow.y<.005 || inHomeView()) discard;
        float core=1.-smoothstep(.05,.24+width,r);
        float halo=(1.-r)*(1.-r);
        gl_FragColor=vec4(dye+vec3(.55,.43,.23)*core,glow.y*(.76*core+.44*halo));
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new Mesh(geo,material);
  mesh.name='Rising sap';
  mesh.visible=false;
  room.add(mesh);

  {
    const p=new Vector3(),tangent=new Vector3();
    let k=0;
    for(const {route} of lanes) for(let j=0;j<2;j++) {
      for(let i=0;i<=steps;i++) {
        const u=i/steps, d=route.riseEnd*u;
        route.getPointAt(d,p);
        route.getTangentAt(d,tangent);
        // Ride on the upper face of the petiole when seen from above.
        const low=Math.min(1,d/route.soil);
        p.y+=.013*magic.leafScale.value*(1-low**8);
        p.z+=.011*magic.leafScale.value+.006*low;

        const angle=Math.atan2(-tangent.x,tangent.y);
        for(let n=0;n<2;n++,k++) {
          positions.setXYZ(k,p.x,p.y,p.z);
          bands.setZ(k,angle);
          bands.setW(k,route.riseEnd);
        }
      }
    }
    positions.needsUpdate=bands.needsUpdate=true;
    geo.computeBoundingSphere();
    geo.boundingSphere.radius+=.12;
  }
  function update() {
    let first=lanes.length,last=-1;
    if(magic.sapActive.value) for(let i=0;i<lanes.length;i++) {
      const {slot,route}=lanes[i],d=magic.sap.value[slot].w;
      if(d<=0 || d>route.riseEnd*1.72) continue;
      first=Math.min(first,i);
      last=i;
    }
    mesh.visible=last>=first;
    if(mesh.visible) geo.setDrawRange(first*count,(last-first+1)*count);
  }
  return {update};
}
