// Three curling calyx arms, fine gold orbits, stem and bellflowers
// share a draw. The suspended liquid is part of the harvest batch.
import {
  AdditiveBlending, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Mesh, ShaderMaterial, Vector3,
} from 'three';
import { HOME_FRAGMENT, HOME_VERTEX } from './room-garden.js';
import { SUN_DIRECTION } from './lighting.js';

const {PI,sin,cos,pow}=Math,tau=2*PI;
const up=new Vector3(0,1,0);

export function heartGeometry({heart,scale,stalk,soil}) {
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

  // Lean the cradle back into the window: from a standing view the
  // outline stays open around the droplet. Its foot is sap distance zero.
  const point=([x,y,z])=>new Vector3(x,y,z).multiplyScalar(scale).add(heart);
  const arms=[
    [[-.056,-.032,.041],[-.098,.024,.005],[-.109,.051,-.042],
      [-.072,.078,-.072],[-.059,.09,-.065],[-.072,.093,-.058]],
    [[.056,-.032,.044],[.085,.013,.017],[.119,.045,-.017],
      [.105,.073,-.055],[.081,.084,-.062]],
    [[.052,-.032,.019],[.081,-.002,-.037],[.055,.028,-.085],
      [.006,.061,-.103],[-.023,.073,-.094]],
  ];
  for(const [j,arm] of arms.entries()) {
    const curve=new CatmullRomCurve3([stalk.getPointAt(0),...arm.map(point)]);
    const frame=curve.computeFrenetFrames(28,false);
    patch(10,28,0,j,(u,t)=>{
      const i=Math.round(t*28),a=tau*u+3.7*t;
      const r=(.012*(1-t)**.75+.0038*sin(PI*t)**2+.004*sin(PI*t**8)+.0006)*scale;
      const p=curve.getPointAt(t).addScaledVector(frame.normals[i],r*cos(a))
        .addScaledVector(frame.binormals[i],r*1.28*sin(a));
      tone.setHex(0x16704f).lerp(lime,.25+.47*t).lerp(cream,t**6);
      const q=p.clone().addScaledVector(new Vector3(j===0?-.014:.013,.008,-.009),scale*t*t);
      return [p,tone,q];
    });
  }
  // Hairline ellipses with staggered inclinations. The bright points
  // travel on these very same curves in the fragment shader.
  for(const side of [-1,1]) {
    patch(4,64,4,side,(u,t)=>{
      const a=tau*t, r=.078+.0012*cos(tau*u);
      return [point([r*cos(a),.011+side*.028*cos(a)+.0012*sin(tau*u),
        .006+.061*sin(a)+side*.014*cos(a)]),tone.setHex(0xffb434)];
    });
  }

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

export function plantHeart(room,plant,magic) {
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
        vec3 p=position+release*(organ.z==3. ? open : bend);
        pigment=tint;
        if(organ.z==3.) pigment=mix(tint*.54,junction.rgb*(.42+.88*organ.y)+.39*tint,open);
        local=p;
        n=normal;
        ray=-(modelViewMatrix*vec4(p,1.)).xyz*mat3(modelViewMatrix);
        gl_Position=gardenProjection(modelViewMatrix*vec4(p,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform vec2 wallSize;
      uniform vec3 nectarLight;
      uniform float time,impactAge;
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
        if(pattern.z>3.5) {
          float knot=pow(.5+.5*cos(31.416*t+pattern.w*2.4*time),18.);
          c=pigment*(.52+2.*knot)+vec3(.9,.65,.28)*knot+nectarLight*.26*wave;
        } else if(pattern.z<1.5) {
          float stripe=cos(6.283*pattern.x);
          float glint=pow(max(0.,dot(reflect(-V,N),normalize(vec3(.58,.76,.34)))),18.);
          c*=.42+.39*sun+.29*stripe;
          c+=vec3(1.,.59,.12)*(smoothstep(.66,1.,stripe)+.94*rim*rim);
          c+=vec3(1.,.88,.64)*glint;
          // At impact light runs from each tip to the heel. The actual
          // sap packet takes over from there, including any queue delay.
          float pulse=1.-smoothstep(.0,.32,abs(1.-t-impactAge*4.9));
          if(pattern.z<.5) c+=nectarLight*(.19+pulse*.64+wave)*smoothstep(.22,.99,-stripe);
        } else if(abs(pattern.z-2.)<.5) {
          float aa=fwidth(s);
          float rib=1.-smoothstep(.008,.038+aa,s);
          float q=7.*t-.78*s-.34*s*s+.065*sin(12.*s+8.*t);
          float fine=(1.-smoothstep(.008,.031+.56*fwidth(q),abs(fract(q)-.5)))
            *(1.-smoothstep(.05,.34,fwidth(q)));
          float edge=smoothstep(.91-aa,1.,s);
          c*=.84+.12*sin(q*6.283)+.28*rim;
          c+=vec3(.64,.43,.071)*(rib*.51+.14*fine+.86*edge+.19*rim);
        } else c+=vec3(.17,.12,.025)*rim*rim;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new Mesh(heartGeometry(plant),mat);
  mesh.name='Heart of the Glassvine';
  room.add(mesh);
  caustics(room,plant,magic);
}

// A tiny view-facing corona and a pool of refracted light only where a
// floor meets the arch. No screen-sized pass or light on a guessed floor.
function caustics(room,{heart,scale},magic) {
  const floor=magic.floorY.value;
  const onFloor=Math.abs(floor+.5*magic.wallSize.value.y)<.045;
  const xyz=[],index=[];
  for(let layer=0;layer<=(onFloor?1:0);layer++) {
    const i=xyz.length/3;
    for(const y of [-1,1]) for(const x of [-1,1]) xyz.push(x,y,layer);
    index.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setIndex(index);
  const m=new ShaderMaterial({
    uniforms:{time:magic.time,home:magic.home,homeReach:magic.homeReach,
      centre:{value:heart},footprint:{value:scale},ground:magic.floorY,nectarLight:magic.nectarLight},
    blending:AdditiveBlending,transparent:true,side:DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      ${HOME_VERTEX}
      uniform vec3 centre;
      uniform float footprint,ground;
      varying vec3 uvw;
      void main() {
        uvw=position;
        vec4 p=modelViewMatrix*vec4(centre,1.);
        if(position.z>.5) {
          vec3 floorPoint=vec3(centre.x,ground+.003,centre.z)+footprint*vec3(.196*position.x,0.,.122*position.y);
          p=modelViewMatrix*vec4(floorPoint,1.);
        } else p.xy+=position.xy*.133*footprint;
        gl_Position=gardenProjection(p);
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      varying vec3 uvw;
      uniform vec3 nectarLight;
      uniform float time;
      void main(){
        if(inHomeView()) discard;
        float r=length(uvw.xy);
        float f=1.-smoothstep(.05,1.,r);
        if(uvw.z>.5) {
          float a=atan(uvw.y,uvw.x+.0001);
          float ray=sin(a*9.+1.3*sin(5.*a+time)+5.*r);
          float lace=1.-smoothstep(.01,.074,abs(r-.53-.11*ray));
          f*=.18+.63*lace+.64*pow(max(0.,ray),8.);
        } else f*=.16*f;
        gl_FragColor=vec4(nectarLight+vec3(.04,.13,.31),f);
      }`,
  });
  const glow=new Mesh(g,m);
  glow.frustumCulled=false;
  glow.name='Light through the Heart';
  room.add(glow);
}
