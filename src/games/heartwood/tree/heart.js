// A drop of sap held inside the hollow. Opaque far surface, a real sprout
// inside, then a thin reflective skin before the transparent bottle passes.
// All three have stereo depth. No screen copy, transmission or bloom pass.
import {
  BackSide, CatmullRomCurve3, DoubleSide, Group, LatheGeometry, Mesh,
  PlaneGeometry, ShaderMaterial, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHARGE, EMPTY, IMPACT } from '../harvest-cycle.js';
import { bladePoint, SEED_HALF, seedRadius } from './shape.js';

const { sin, cos, PI, max, exp } = Math;

// Batch the two curved blades, stem, root hairs and suspended bubbles.
// The second UV coordinate separates the three surfaces in one draw.
function sproutGeometry() {
  const parts=[];
  function thread(knots,radius) {
    const path=new CatmullRomCurve3(knots.map(p=>new Vector3(...p)));
    const tube=new TubeGeometry(path,knots.length*4,radius,6,false);
    const {position,uv}=tube.attributes;
    const centre=new Vector3(), p=new Vector3();
    for(let i=0;i<position.count;i++) {
      const t=uv.getX(i);
      path.getPointAt(t,centre);
      p.fromBufferAttribute(position,i).lerp(centre,.82*t*t);
      position.setXYZ(i,p.x,p.y,p.z);
      uv.setY(i,2+uv.getY(i));
    }
    parts.push(tube);
  }
  thread([[0,-.075,0],[.012,-.058,.006],[.011,-.039,.008],[-.003,-.012,0],[.001,.005,0]],.006);
  for(const sign of [-1,1]) {
    const leaf=new PlaneGeometry(1,1,10,22);
    const {uv,position}=leaf.attributes;
    const p=new Vector3();
    for(let i=0;i<uv.count;i++) {
      bladePoint(sign,uv.getX(i)*2-1,uv.getY(i),p);
      position.setXYZ(i,p.x,p.y,p.z);
    }
    leaf.computeVertexNormals();
    parts.push(leaf);
  }
  for(let i=-3;i<=3;i++) {
    const x=i*.022,y=-.162+.0058*i*i, z=.023*sin(i*2.3);
    const mid=[x*.62-.006+.005*cos(i*4),-.06+.56*(y+.06),z*.68];
    const fork=i<0 ? -1 : 1;
    thread([[.01,-.06,.006],[.003+x*.29,-.077,z*.24],mid,
      [x*.81-.005,y+.012,z],[x,y,z*.82]],i===0?.0036:.0022);
    thread([mid,[mid[0]+fork*.009,mid[1]-.003,z],[x+fork*.009,y+.006,z+.006]],.0012);
  }
  for(let i=0;i<33;i++) {
    const u=-.84+1.53*((i*.618)%1);
    const r=seedRadius(u)*(.69+.22*cos(7*i)), a=2.4*i;
    const bubble=new SphereGeometry(.0016+.0034*(.5+.5*cos(1.7*i))**4,7,5);
    bubble.translate(r*sin(a),SEED_HALF*u,r*cos(a));
    const uv=bubble.attributes.uv;
    for(let j=0;j<uv.count;j++) uv.setY(j,4+uv.getY(j)+2*i);
    parts.push(bubble);
  }
  const merged=mergeGeometries(parts);
  for(const part of parts) part.dispose();
  return merged;
}

const vertex = /* glsl */ `
  uniform float time, beat;
  varying vec3 pos, norm, eye;
  varying vec2 st;
  void main() {
    st=uv;
    pos=position;
    #ifdef SPROUT
      if(uv.y>3.5) {
        float seed=floor(uv.y*.5);
        pos.y+=.006*sin(1.1*time+seed*3.);
        pos.x+=.003*cos(.74*time+seed);
      } else if(uv.y<1.5) {
        pos.x*=1.+.09*beat;
        pos.y+=st.y*(.003*sin(time*1.8+sign(pos.x))+.011*beat);
      }
    #endif
    vec4 mv=modelViewMatrix*vec4(pos,1.);
    norm=normalMatrix*normal;
    eye=-mv.xyz;
    gl_Position=projectionMatrix*mv;
  }
`;

const fragment = /* glsl */ `
  uniform float time, beat, wet;
  uniform vec4 dose;
  varying vec3 pos, norm, eye;
  varying vec2 st;
  float bell(float x) { return exp(-x*x); }
  void main() {
    vec3 V=normalize(eye), N=normalize(norm);
    float facing=min(1.,abs(dot(V,N)));
    float age=time-dose.w;
    float y=pos.y/${SEED_HALF.toFixed(3)};
    // Only a live pour colours the seed. The meniscus passes the roots
    // just as the stored light leaves for the bark.
    float wash=smoothstep(0.,.19,age-.26*max(0.,.41-y))*wet;
    vec3 elixir=dose.rgb;
    vec3 sap=mix(vec3(.92,.96,1.),elixir,wash);
    float shimmer=.5+.5*sin(1.7*time+16.*y);
    float alpha=1.;
    vec3 c;
    #ifdef SPROUT
      if(st.y>3.5) {
        c=sap*(.24+1.24*pow(1.-facing,2.))+.09;
        c+=vec3(1.)*pow(max(0.,dot(N,normalize(vec3(-.56,.58,.65)))),8.);
      } else if(st.y>1.5) {
        c=sap*(.45+.48*facing+.28*beat)+.28*facing*facing+.13*shimmer;
      } else {
        float x=2.*st.x-1.;
        float branch=st.y*5.4-.83*abs(x)-.16*x*x;
        float rib=1.-smoothstep(.01,.09+fwidth(x),abs(x));
        float vein=1.-smoothstep(.01,.05+.43*fwidth(branch),abs(fract(branch)-.5));
        float edge=smoothstep(.81,.995,abs(x));
        c=sap*(.33+.21*shimmer+.19*st.y+.37*wash+.33*beat);
        c+=(.42+.58*sap)*(rib+.56*vein+.76*edge);
      }
    #elif defined(CORE)
      // Keep the sprout legible against a dark band inside the rim.
      float focus=bell(pos.x*17.)*bell((pos.y+.026)*11.);
      float edge=1.-facing;
      float curve=sin(y*24.+pos.x*26.+time*.8);
      float caustic=bell((y+.923+.017*curve)*41.)+bell((edge-.49)*18.)*.19;
      c=vec3(.006)+sap*(.009+.087*focus+.18*edge*edge+.13*beat+.25*wash);
      c+=sap*caustic*(.21+.28*shimmer)+sap*pow(max(0.,-y),9.)*.33;
      // A compressed reflection of the rings in the back of the hollow.
      float rings=length(pos.xy*vec2(1.,.67)+V.xy*.02);
      c+=vec3(.024,.021,.018)*pow(.5+.5*sin(426.*rings+curve),3.)*(1.-wash);
    #else
      // A ribbon catches on the shoulder then winds around the surface.
      // Use a direction field so there is no seam down the back.
      vec2 around=pos.xz/max(.0001,length(pos.xz));
      float angle=-1.04+9.2*(.41-y)+.18*sin(time*5.+y*12.);
      float phase=dot(around,vec2(sin(angle),cos(angle)));
      float spiral=wet*smoothstep(.02,.39,y)*(1.-smoothstep(.4,.48,y))
        *smoothstep(.0,.14,age-.5*(.41-y));
      float stream=spiral*(.36*smoothstep(.88,.99,phase)+smoothstep(.985,1.,phase));
      float contact=wet*bell(length(pos-vec3(-.057,.076,.033))*48.);
      float rim=pow(1.-facing,2.);
      float edge=bell((facing-.30)*13.)+.62*bell((facing-.12)*22.);
      vec3 ray=reflect(-V,N);
      float sky=max(0.,dot(ray,normalize(vec3(-.78,.49,.35))));
      float key=pow(sky,23.)*.15+pow(sky,176.)*.82;
      float strip=bell((ray.x+.86)*20.)*smoothstep(.08,.63,ray.y);
      float glint=pow(max(0.,dot(ray,normalize(vec3(.79,.13,.57)))),84.);
      float light=key*.64+.32*strip+.52*glint;
      float base=pow(max(0.,-y),6.);
      c=sap*(.002+.72*rim*rim+edge*(.65+.32*shimmer)+.048*base);
      c+=vec3(1.)*(light+.24*edge+.16*base*rim);
      c+=elixir*(stream*1.33+contact)+vec3(.86)*(contact+stream*.29);
      alpha=clamp(.048+.69*rim+.59*stream+.38*light+.41*edge,0.,1.);
    #endif
    gl_FragColor=vec4(c,alpha);
    #include <colorspace_fragment>
  }
`;

export function createHeart(parent,magic,place) {
  const group=new Group();
  group.name='Sap seed';
  parent.add(group);
  const profile=Array.from({length:53},(_,i)=>{
    const u=-cos(PI*i/52);
    return new Vector2(seedRadius(u),SEED_HALF*u);
  });
  const shell=new LatheGeometry(profile,56);
  const uniforms={time:magic.time,dose:magic.dose,wet:{value:0},beat:{value:0}};
  function layer(name,geometry,options) {
    const mesh=new Mesh(geometry,new ShaderMaterial({
      uniforms,vertexShader:vertex,fragmentShader:fragment,...options,
    }));
    mesh.name=name;
    group.add(mesh);
    return mesh;
  }
  layer('Crystal depth',shell,{side:BackSide,defines:{CORE:1}});
  layer('Living sprout',sproutGeometry(),{side:DoubleSide,defines:{SPROUT:1}});
  layer('Sap surface',shell,{transparent:true,premultipliedAlpha:true,depthWrite:false}).renderOrder=.5;

  // Scale about the impact point so the stream stays in contact when
  // the drop draws in and rebounds. Everything is in wall metres.
  const pivot=place.seed.clone().sub(place.landing);
  function update() {
    const t=magic.time.value, d=magic.dose.value, age=t-d.w;
    const clear=Math.min(1,max(0,(age-(EMPTY-IMPACT))/.55));
    const wet=uniforms.wet.value=age<0 ? 0 : Math.min(1,age*15)*(1-clear*clear*(3-2*clear));
    const dt=age-CHARGE;
    const beat=uniforms.beat.value=exp(-(((dt-.125)/.15)**2));
    const inhale=exp(-(((dt+.09)/.16)**2));
    const breath=.014*sin(t*1.8);
    const width=1+breath+.104*beat-.09*inhale;
    const height=1-breath*.5+.05*beat-.046*inhale;
    group.scale.set(width,height,width);
    group.position.copy(pivot).multiply(group.scale).add(place.landing);
    group.scale.multiplyScalar(place.seedScale);
    magic.nectarLight.value.set(d.x,d.y,d.z).multiplyScalar(wet*(.72+1.42*beat));
  }
  update();
  return {update};
}
