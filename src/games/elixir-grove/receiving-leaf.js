// The blade, its petiole and the flowering junction share a draw. The
// blade curls around a fixed drinking groove, the stem around a fixed path.
import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Mesh, ShaderMaterial, Vector3,
} from 'three';
import { HOME_FRAGMENT, HOME_VERTEX } from './room-garden.js';
import { SUN_DIRECTION } from './lighting.js';

const {PI,sin,cos,pow,abs,max}=Math,tau=2*PI;
const up=new Vector3(0,1,0);

export function leafGeometry({heart,scale,stalk,soil}) {
  const xyz=[],opening=[],ink=[],st=[],idx=[];
  const tone=new Color();
  const lime=new Color(0xaacb39),cream=new Color(0xfff2c7);
  function patch(m,n,kind,phase,paint) {
    const base=xyz.length/3;
    for(let j=0;j<=n;j++) for(let i=0;i<=m;i++) {
      const s=i/m,t=j/n;
      const [p,c,q=p]=paint(s,t);
      xyz.push(p.x,p.y,p.z);
      opening.push(q.x-p.x,q.y-p.y,q.z-p.z);
      ink.push(c.r,c.g,c.b);
      st.push(2*s-1,t,kind,phase);
      const k=base+j*(m+1)+i;
      if(i && j) idx.push(k-m-2,k-m-1,k,k-m-2,k,k-1);
    }
  }

  // Scalloped shoulders behind the bead. The central rib lies exactly on
  // the first path knot at t=0 and the jet at t=1/2.
  patch(32,42,0,0,(u,t)=>{
    const a=2*u-1,s=abs(a), wave=sin(t*PI),r=t*2-1;
    const width=pow(wave,.64)*(1.25-.66*t)*(1+.039*sin(34*t+2*a));
    const x=.155*r-.041*s*s*width*(1-t)+.014*t**8;
    const z=.132*a*width+.018*t**6;
    const lift=.008*r*r+.023*t**7+.042*s*s*wave+.004*sin(31*t+a*3)*s**3;
    const pose=b=>new Vector3(x,-.013+(lift-z*.14+.028*b*s*s*wave)*Math.min(1,.2+1.05*s),z*(1-.24*b*s))
      .multiplyScalar(scale).add(heart);
    tone.setHex(0x286b3d).lerp(lime,.19+.42*t+.3*s*s)
      .multiplyScalar((.88+.17*cos(13*t+2*a))*(1-.19*a));
    return [pose(0),tone,pose(1)];
  });

  function tube(curve,radius,rings) {
    const frames=curve.computeFrenetFrames(rings,false);
    patch(10,rings,1,0,(u,t)=>{
      const i=Math.round(t*rings),a=tau*u+.29*sin(t*9);
      const r=radius*scale*(.72+.42*t)*(.94+.08*sin(3*a+11*t));
      const p=curve.getPointAt(t).addScaledVector(frames.normals[i],r*cos(a))
        .addScaledVector(frames.binormals[i],r*sin(a));
      return [p,tone.setHex(0x63912d).multiplyScalar(.77+.23*cos(4*a+8*t))];
    });
  }
  tube(stalk,.018,40);
  function shoot(origin,dir,size,phase) {
    const axis=dir.clone().normalize(),across=axis.clone().cross(up).normalize();
    patch(8,11,2,phase,(u,t)=>{
      const a=2*u-1,l=sin(PI*t),r=pow(l,.69);
      const p=origin.clone().addScaledVector(axis,t*size)
        .addScaledVector(across,size*.32*a*r)
        .addScaledVector(up,size*(.24*l+.09*r*a*a+.05*t**6));
      return [p,tone.setHex(0x417535).lerp(lime,t*.87).multiplyScalar(.89+.14*a)];
    });
  }
  shoot(stalk.getPointAt(.48),new Vector3(.8,.46,-.2),.076*scale,0);
  // Start under the ground. Offset every bell from a real arcing stalk,
  // opening from the pedicel downwards when the colour arrives here.
  const local=(x,y,z)=>new Vector3(x,y,z).multiplyScalar(scale).add(soil);
  const crown=new CatmullRomCurve3([local(0,-.037,0),soil,local(-.022,.098,0),local(.006,.175,-.012)]);
  tube(crown,.012,14);
  for(let i=0;i<6;i++) {
    shoot(crown.getPointAt(.16+.115*i),new Vector3(i%2?-1:1,.27+.18*sin(i*6),.55*cos(i*4)),
      scale*(.14-.011*i),i*.13);
  }
  for(let i=0;i<3;i++) {
    const base=crown.getPointAt(.53+i*.2);
    const d=(i===1?-1:1)*(.102-.013*i)*scale;
    const neck=base.clone().add(new Vector3(d,.054*scale,.025*scale));
    tube(new CatmullRomCurve3([base,base.clone().add(new Vector3(.58*d,.071*scale,.008*scale)),
      neck.clone().addScaledVector(up,.018*scale),neck]),.0036,10);
    patch(20,10,3,i*.13,(u,t)=>{
      const a=u*tau,lobe=cos(5*a);
      const flare=t**4*(1+.25*lobe);
      const radius=(.004+.014*sin(t*2.7)+.014*flare)*scale;
      const pose=open=>neck.clone().add(new Vector3(
        radius*cos(a)*open+.13*d*t,-scale*t*(.045+.006*t**3*lobe)*(.74+.26*open),
        radius*sin(a)*open+.017*t*scale));
      tone.setHex(0x6359c7).lerp(cream,.16+.83*t**5);
      return [pose(.39),tone,pose(1)];
    });
  }
  const geo=new BufferGeometry();
  for(const [name,data,n] of [['position',xyz,3],['release',opening,3],['tint',ink,3],['organ',st,4]])
    geo.setAttribute(name,new Float32BufferAttribute(data,n));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=.05;
  return geo;
}

export function plantLeaf(room,plant,magic) {
  const mat=new ShaderMaterial({
    uniforms:{...magic},side:DoubleSide,
    vertexShader:`
      ${HOME_VERTEX}
      attribute vec3 release,tint;
      attribute vec4 organ;
      uniform float time,impactAge;
      uniform vec4 junction;
      varying vec3 pigment,n,ray,local;
      varying vec4 pattern;
      varying float wave;
      void main(){
        pattern=organ;
        float age=time-junction.w-organ.w;
        float open=smoothstep(0.,.32,age)*(1.-smoothstep(1.9,3.1,age));
        wave=smoothstep(-.02,.22,impactAge)*(1.-smoothstep(1.52,2.34,impactAge));
        float bend=.07+.05*sin(2.1*time)+.83*wave;
        vec3 p=position+release*(organ.z>2.5 ? open : bend);
        pigment=tint;
        if(organ.z>2.5) pigment=mix(tint*.54,junction.rgb*(.42+.88*organ.y)+.39*tint,open);
        local=p;
        n=normal;
        ray=-(modelViewMatrix*vec4(p,1.)).xyz*mat3(modelViewMatrix);
        gl_Position=gardenProjection(modelViewMatrix*vec4(p,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform vec2 wallSize;
      uniform vec3 nectarLight;
      varying vec3 pigment,n,ray,local;
      varying vec4 pattern;
      varying float wave;
      void main(){
        if(inHomeView()) discard;
        if(local.z<0.){
          vec2 q=local.xy-ray.xy*local.z/max(.001,ray.z);
          if(any(greaterThan(abs(q),.5*wallSize))) discard;
        }
        vec3 V=normalize(ray), N=normalize(n+vec3(.00001));
        if(dot(N,V)<0.) N=-N;
        float t=pattern.y,s=abs(pattern.x);
        float rim=1.-max(0.,dot(N,V));
        float sun=max(0.,dot(N,${SUN_DIRECTION}));
        vec3 c=pigment*(.67+.7*sun);
        if(pattern.z<.5 || abs(pattern.z-2.)<.5) {
          float aa=fwidth(s);
          float rib=1.-smoothstep(.008,.038+aa,s);
          float q=7.*t-.78*s-.34*s*s+.065*sin(12.*s+8.*t);
          float fine=(1.-smoothstep(.008,.031+.56*fwidth(q),abs(fract(q)-.5)))
            *(1.-smoothstep(.05,.34,fwidth(q)));
          float edge=smoothstep(.91-aa,1.,s);
          c*=.84+.12*sin(q*6.283)+.28*rim;
          c+=vec3(.64,.43,.071)*(rib*.51+.14*fine+.86*edge+.19*rim);
          if(pattern.z<.5){
            float vein=(rib*1.72+fine*.41+.12)*(1.-smoothstep(.46,.83,t));
            c+=nectarLight*wave*vein;
          }
        } else c+=vec3(.17,.12,.025)*rim*rim;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new Mesh(leafGeometry(plant),mat);
  mesh.name='Glassvine, drinking leaf and bellflowers';
  room.add(mesh);
}
