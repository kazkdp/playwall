// A single indexed botanical mesh. Each petal has a curled rest pose and
// an open pose. Both share the same heel, so the liquid never leaves its cup.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from 'three';
import { CUP_TILT, lilyFit } from './lily-fit.js';
import { HOME_FRAGMENT, HOME_VERTEX } from './room-garden.js';
import { SUN_DIRECTION } from './lighting.js';

const {PI,sin,cos,pow,min,max}=Math, tau=2*PI;
const tiltAxis=new Vector3(1,0,0);

export function lilyGeometry(w,h) {
  const {heart,scale,water}=lilyFit(w,h);
  const xyz=[],opening=[],ink=[],st=[],idx=[];
  const tone=new Color();
  const gold=new Color(0xffac36),lime=new Color(0x7ab447);

  // st.xy runs across and along each blade. z identifies the tissue
  // and w phases the spread of light from the well towards the tips.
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
  function cup(x,y,z) {
    return new Vector3(x,y,z).applyAxisAngle(tiltAxis,CUP_TILT).multiplyScalar(scale).add(heart);
  }
  // Swept ridges on three alternating whorls. The near petals roll
  // downwards so the player can see into the pool from a seated angle.
  for(const [layer,count,reach,width,tip,base,edge] of [
    [0,12,.198,.063,.074,0x632863,0xff6a9e],
    [1,10,.164,.058,.087,0xb53768,0xffbdca],
    [2,8,.119,.039,.066,0xf68144,0xfff1c7],
  ]) for(let j=0;j<count;j++) {
    const a=j*tau/count+layer*.37+.042*cos(j*7), x=cos(a),z=sin(a);
    const near=max(0,z),roll=sin(3.6*j+layer);
    const end=reach*(1+.063*roll), phase=.052*(2-layer)+.018*roll;
    const blush=new Color(edge).lerp(new Color(0xffe5bd),.12+.11*cos(8*a));
    patch(10,14,0,phase,(u,t)=>{
      const s=2*u-1, curve=sin(PI*t);
      const flare=pow(max(0,curve),.72)*(.81+.26*t)+.15*(1-t);
      const across=width*flare*s, twist=.016*t*roll;
      const r=.049+.005*layer;
      const keel=.006*curve*(1-Math.abs(s));
      const lip=.017*s*s*curve+.005*s*roll*curve+keel;
      const height=tip*(1-.82*near)*(1+.12*roll);
      const root=-.048+.011*layer;
      const blade=k=>{
        const d=r+(end-r)*t*(.86+.18*k)+.013*curve;
        const y=root*(1-t)+(height-.027*k)*t*t+
          (.012-.026*k)*curve+.026*t**6+lip;
        const p=cup(d*x-(across+twist)*z,y,(d*z+(across+twist)*x)*.91);
        p.y=max(water+.004,p.y);
        return p;
      };
      tone.setHex(base).lerp(blush,.12+.88*t**.87).multiplyScalar(
        (.47+.56*t)*(.90+.15*s+.11*cos(a+2.)+.14*curve*(1-s*s)));
      return [blade(0),tone,blade(1)];
    });
  }
  // Fluted calyx. The last ring follows the rolled edge of the liquid
  // surface from orchard-flower, with a little overlap under the meniscus.
  patch(60,9,1,0,(s,t)=>{
    const a=tau*s, r=.29+.72*sin(1.76*t)+.035*sin(12*a)*sin(PI*t);
    return [cup(.078*r*cos(a),-.074+.061*t,.060*r*sin(a)),
      tone.setHex(0x376053).lerp(gold,t*t).multiplyScalar(.56+.26*cos(20*a)+.34*t)];
  });
  function drop(origin,radius,stretch,colour,kind) {
    patch(7,5,kind,0,(s,t)=>{
      const a=tau*s,r=sin(t*PI)*radius;
      return [origin.clone().add(new Vector3(r*cos(a),-stretch*radius*cos(PI*t),r*sin(a))),
        tone.setHex(colour).multiplyScalar(.46+.8*t)];
    });
  }
  for(let i=0;i<27;i++) {
    const a=i*tau/27,x=cos(a),z=sin(a);
    const height=(.025+.009*sin(7*a))*(1-.42*max(0,z));
    patch(4,3,1,0,(s,t)=>{
      const b=tau*s, r=.0016*(1-.36*t);
      return [cup((.079+.009*t)*x+r*cos(b),-.021+height*t,(.061+.012*t)*z+r*sin(b)),
        tone.setHex(0xffad37)];
    });
    drop(cup(.088*x,height-.021,.073*z),.0039*scale,1.32,0xffda54,2);
  }

  // Split pads float inside the gold lip of the bowl. The two distant
  // colonies are planted in the meadow, in the valley's coordinates.
  function bank(origin,x,z) {
    return new Vector3(origin.x+x*scale,water,origin.z+z*scale);
  }
  function pad(o,r,a,seed) {
    patch(40,6,3,seed,(u,t)=>{
      const b=.12+(tau-.24)*u;
      const d=r*t*(1+.046*sin(5*b+.9*seed)+.02*sin(13*b));
      const p=bank(o,d*cos(b+a),d*.79*sin(b+a));
      p.y+=scale*(.006+.009*t*t*(1+.39*sin(6*b+seed))+.012*t*cos(a+b));
      tone.setHex(seed%2 ? 0x126269 : 0x216464).lerp(lime,.41*t*t);
      return [p,tone.multiplyScalar((.56+.34*t)*(.87+.14*sin(b*9)))];
    });
  }
  pad(bank(heart,-.096,.004),.106,2.45,0);
  pad(bank(heart,.099,-.014),.105,.68,1);
  pad(bank(heart,-.023,.057),.079,1.16,2);
  const geo=new BufferGeometry();
  for(const [name,data,n] of [['position',xyz,3],['release',opening,3],['tint',ink,3],['organ',st,4]])
    geo.setAttribute(name,new Float32BufferAttribute(data,n));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=.12;
  return geo;
}

export function plantLily(room,w,h,magic) {
  const mat=new ShaderMaterial({
    uniforms:{...magic},side:DoubleSide,
    vertexShader:`
      ${HOME_VERTEX}
      attribute vec3 release,tint;
      attribute vec4 organ;
      uniform float time,impactAge,lilyScale;
      uniform vec3 heartCentre,nectarLight;
      varying vec3 pigment,normalAtRest,ray,emission;
      varying vec4 pattern;
      varying float wave;
      void main() {
        float t=organ.y;
        float age=impactAge-organ.w-.31*t;
        float envelope=smoothstep(-.08,.57,age)*(1.-smoothstep(1.46,2.52,age));
        float breath=.14+.11*sin(1.65*time+organ.w*6.);
        vec3 p=position+release*(breath+(1.-breath)*envelope);
        vec3 d=(p-heartCentre)/lilyScale;
        float nearness=1.-smoothstep(.105,.315,length(d));
        pattern=organ;
        pigment=tint;
        normalAtRest=normal;
        ray=-(modelViewMatrix*vec4(p,1.)).xyz*mat3(modelViewMatrix);
        wave=nearness*envelope*(.77+.23*cos(10.6*age));
        emission=nectarLight*nearness;
        gl_Position=gardenProjection(modelViewMatrix*vec4(p,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      varying vec3 pigment,normalAtRest,ray,emission;
      varying vec4 pattern;
      varying float wave;
      void main() {
        if(inHomeView()) discard;
        vec3 V=normalize(ray), N=normalize(normalAtRest+vec3(.00001));
        if(dot(N,V)<0.) N=-N;
        float t=pattern.y, s=abs(pattern.x);
        float rim=1.-max(0.,dot(N,V));
        float light=max(0.,dot(N,${SUN_DIRECTION}));
        vec3 c=pigment*(.70+.47*light);
        if(pattern.z<.5) {
          float rib=1.-smoothstep(.01,.074+fwidth(s),s);
          float riblets=sin(26.*s+2.*sin(6.*t)+t*7.);
          float flank=1.-smoothstep(.04,.36,fwidth(s));
          float side=smoothstep(.81,1.,s)*sin(3.14159*t);
          float edge=smoothstep(.75,1.,t);
          float lines=.81*rib+.31*side+.26*pow(max(0.,riblets),4.)*flank;
          c*=.84+.21*lines+.28*rim*rim+.054*riblets*flank;
          c+=vec3(.39,.16,.081)*(.21*lines+.29*edge+.43*side);
          c+=emission*(.05*(1.-t)+wave*(.14+.68*lines+.19*edge));
          c+=vec3(.17,.072,.027)*wave*lines;
          // Compress the brightest ribs, keeping the pink tips distinct
          // even when a complementary potion lights the inner whorl.
          c*=1./(.97+.36*c);
        } else if(pattern.z<2.5) {
          c+=emission*(.14+.21*wave);
          if(pattern.z>1.5) c+=vec3(.49,.24,.035)*(.54+rim+wave);
        } else {
          float edge=smoothstep(.88,1.,t);
          float q=fract(9.*s+.04*sin(t*4.));
          float rib=(1.-smoothstep(.012,.09,min(q,1.-q)))*(1.-smoothstep(.01,.05,fwidth(s)));
          c+=vec3(.063,.094,.024)*(.47*edge+rib*.75);
          c+=vec3(.013,.061,.094)*rim*rim;
          c+=emission*(.13+.46*wave)*(.3+rib+.62*edge);
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new Mesh(lilyGeometry(w,h),mat);
  mesh.name='Receiving water lily';
  room.add(mesh);
}
