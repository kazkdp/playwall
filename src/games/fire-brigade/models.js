// A small construction kit. Repeated pieces share one instanced draw per
// primitive. Only articulated assemblies upload matrices during play.
import {
  BoxGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  InstancedBufferAttribute,
  Matrix4,
  Object3D,
  Vector3,
  Quaternion,
  Euler,
  Color,
  ShaderMaterial,
  DynamicDrawUsage,
} from '@iwsdk/core';

export const PI = Math.PI,
  TAU = 2 * PI;
export const vec = (x, y, z) => new Vector3(x, y, z);
export const turn = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
// Finish IDs used by the instance shader: 0 plain, 1 emissive, 2 brick,
// 3 tile, 4 paving, 5 brass, 6 wood, 7 enamel, 8 contact shade, 9 spill.
export const gold = 0xffbb50,
  bronze = 0x9e5225,
  red = 0xe12423,
  ink = 0x19223b,
  oak = 0x884129;

export function pivot(x = 0, y = 0, z = 0, parent) {
  const o = new Object3D();
  o.position.set(x, y, z);
  parent?.add(o);
  return o;
}

export function batch(root, uniforms, room = false) {
  const shapes = {
    box: () => new BoxGeometry(),
    round: () => new SphereGeometry(1, room ? 14 : 8, room ? 9 : 5),
    leaf: () => new IcosahedronGeometry(1),
    post: () => new CylinderGeometry(1, 1, 1, room ? 28 : 10),
    cone: () => new CylinderGeometry(0.06, 1, 1, 8),
    rim: () => new TorusGeometry(1, 0.115, room ? 10 : 5, room ? 36 : 20),
    nut: () => new CylinderGeometry(1, 1, 1, 6),
  };
  const bins = new Map(),
    moving = [],
    joints = new Set();
  function part(type, c, x, y, z, w, h, d, style = 0, q = null, parent = null) {
    const key = type + (parent ? 'Live' : '');
    if (!bins.has(key)) bins.set(key, { type, items: [], live: !!parent });
    const local = new Matrix4().compose(vec(x, y, z), q || new Quaternion(), vec(w, h, d));
    bins.get(key).items.push({ local, c, style, parent });
    if (parent) {
      while (parent.parent) parent = parent.parent;
      joints.add(parent);
    }
  }
  const box = (...args) => part('box', ...args);
  const ball = (c, x, y, z, r, style = 0, parent) =>
    part(!room && r < 0.017 ? 'leaf' : 'round', c, x, y, z, r, r, r, style, null, parent);
  const post = (c, x, y, z, r, h, style = 0, q, parent) => part('post', c, x, y, z, r, h, r, style, q, parent);
  const rim = (c, x, y, z, r, style = 0, q, parent) => part('rim', c, x, y, z, r, r, r, style, q, parent);
  function beam(c, a, b, width, style = 0, parent) {
    const v = b.clone().sub(a),
      p = a.clone().lerp(b, 0.5);
    box(
      c,
      p.x,
      p.y,
      p.z,
      width,
      v.length(),
      width,
      style,
      new Quaternion().setFromUnitVectors(vec(0, 1, 0), v.normalize()),
      parent,
    );
  }
  const mat = new ShaderMaterial({
    uniforms,
    defines: room ? { EQUIPMENT: 1 } : {},
    vertexShader,
    fragmentShader,
  });
  const m = new Matrix4();
  function update() {
    for (const o of joints) o.updateMatrixWorld(true);
    for (const b of moving) {
      let i = 0;
      for (const a of b.items) b.mesh.setMatrixAt(i++, m.multiplyMatrices(a.parent.matrixWorld, a.local));
      b.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function finish() {
    const color = new Color();
    for (const b of bins.values()) {
      const g = shapes[b.type](),
        count = b.items.length;
      const style = new InstancedBufferAttribute(new Float32Array(count), 1);
      g.setAttribute('finish', style);
      const mesh = (b.mesh = new InstancedMesh(g, mat, count));
      mesh.name = (room ? 'Brigade hose ' : 'Canal town ') + b.type;
      b.items.forEach((a, i) => {
        mesh.setMatrixAt(i, a.local);
        mesh.setColorAt(i, color.setHex(a.c));
        style.setX(i, a.style);
      });
      if (b.live) {
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        moving.push(b);
      }
      root.add(mesh);
    }
    bins.clear();
    update();
  }
  return { part, box, post, ball, beam, rim, finish, update };
}

// Local normal and eye direction survive wall yaw and both XR eyes.
const vertexShader = /* glsl */ `
attribute float finish;
varying vec3 P,N,V,C,U;
varying float F;
void main(){
  mat3 m=mat3(instanceMatrix);
  vec3 size2=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  N=normalize(m*(normal/max(size2,vec3(1.e-12))));
  P=(instanceMatrix*vec4(position,1.)).xyz;
  vec4 world=modelMatrix*vec4(P,1.);
  V=(cameraPosition-world.xyz)*mat3(modelMatrix);
  C=instanceColor;
  F=finish;
  U=position*sqrt(size2);
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

const fragmentShader = /* glsl */ `
uniform float time, day;
uniform vec4 fire, secondFire;
uniform sampler2D damp;
varying vec3 P,N,V,C,U;
varying float F;
float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float glow(vec4 source){
  vec3 v=source.xyz-P;
  return source.w/(1.+dot(v,v)*58.);
}
void main(){
  vec3 n=normalize(N), v=normalize(V), r=reflect(-v,n);
  vec3 base=C;
  float lit=max(dot(n,normalize(vec3(-.45,.85,.45))),0.);
  float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
  float spec=pow(max(dot(r,vec3(-.52,.75,.405)),0.),30.);
  float wet=0.;
  #ifndef EQUIPMENT
    if(F>1.5 && F<4.5){
      vec2 tex=F<2.5?vec2(P.x+P.z,P.y)*vec2(17.,40.):F<3.5?U.zy*vec2(26.,28.):P.xz*vec2(17.,24.);
      tex.x+=.5*mod(floor(tex.y),2.);
      vec2 cell=fract(tex);
      float variation=hash(floor(tex));
      float mortar=smoothstep(.015,.075,min(cell.y,min(cell.x,1.-cell.x)));
      base*=mix(.76,1.19,variation)*mix(.58,1.,mortar)*(.85+.23*cell.y);
    }
    if(F>5.5 && F<6.5) base*=.95+.055*sin(300.*(P.y+U.x)+sin(P.z*50.)*3.);
    vec2 st=vec2(P.x/3.+.5,(P.y+.6)/1.5);
    vec4 wd=texture2D(damp,clamp(st,.001,.999));
    vec4 floorWet=texture2D(damp,clamp(vec2(st.x,-P.z/2.),.001,.999));
    wet=max(wd.r*(1.-smoothstep(.035,.12,abs(wd.g*2.+P.z))),floorWet.b*(1.-smoothstep(.035,.12,abs(floorWet.a*1.5-P.y-.6))));
    base*=1.-.42*wet;
    vec3 ambient=mix(vec3(.20,.265,.52),vec3(.76,.72,.78),day);
    vec3 key=mix(vec3(.29,.34,.59),vec3(.66,.55,.35),day);
    float shade=.66+.34*smoothstep(-.37,.06,P.y);
    // Contact darkening under the eaves, a cool edge from the vault,
    // amber light falling on the plaster between window reveals.
    float facade=smoothstep(.72,.81,-P.z)*(1.-smoothstep(1.12,1.31,-P.z));
    float eaves=1.-.44*exp(-abs(P.y-.048)*29.)*facade;
    float sill=1.-.22*exp(-abs(P.y+.31)*36.);
    vec3 col=base*(ambient+lit*key)*shade*eaves*sill;
    float windows=exp(-abs(P.y+.046)*13.)+exp(-abs(P.y+.197)*15.)*.64;
    col+=vec3(.87,.37,.088)*windows*facade*(.072+.44*base);
    col+=vec3(.06,.10,.23)*edge*max(n.y+.2,0.);
    float pools=1./(1.+96.*dot(vec2(abs(P.x)-.235,P.z+.47),vec2(abs(P.x)-.235,P.z+.47)));
    col+=vec3(.34,.16,.029)*pools*smoothstep(-.47,-.21,P.y);
    if(F>7.5 && F<8.5) col*=.22;
    // A glossy patch gathers on low paving where water comes to rest.
    if(F>3.5 && F<4.5 && P.y<-.29) {
      float pool=smoothstep(.21,.68,wet+sin(P.x*173.)*.052+sin(P.z*97.)*.06);
      col=mix(col,vec3(.044,.122,.235)+vec3(.16,.23,.41)*edge,pool*.72);
    }
    col+=(glow(fire)+glow(secondFire))*vec3(1.,.235,.026)*(.3+base);
    col+=wet*vec3(.26,.59,.85)*(.08+edge*.58+spec+.12*sin(P.y*245.+P.x*46.+time*1.8));
  #else
    vec3 col=base*(.58+.68*lit);
  #endif
  if(F>.5 && F<1.5) col=base*(1.22+.08*sin(time*4.+P.x*12.));
  if(F>4.5 && F<5.5){
    // Curved brass reflects the blue vault, warm quay and two strip lights.
    float strip=smoothstep(.80,.99,cos(11.*r.x+2.*r.y));
    float line=smoothstep(.95,.997,cos(17.*r.y-r.z*4.));
    col=base*(.25+.46*lit+.4*r.y+.42*edge+strip*.37)+vec3(1.,.84,.52)*(spec+line*.42+edge*.34)
      +vec3(.185,.235,.31)*smoothstep(.62,.92,r.y);
    #ifdef EQUIPMENT
      // Fine lathe lines and a chased scallop on the valve collars.
      float etched=smoothstep(.85,.99,cos(3600.*U.z+2.*sin(U.x*510.)));
      col*=.98+.045*sin(8900.*U.z)-.11*etched;
    #endif
  }
  if(F>8.5){
    float run=sin(98.*P.y+time*33.+sin(124.*P.x));
    col=mix(C*.51,vec3(.72,.94,1.),smoothstep(.1,1.,run));
  }
  if(F>6.5 && F<7.5) col+=vec3(.95,.92,.84)*(spec*.8+.14*edge+.22*smoothstep(.91,.99,r.y));
  #ifndef EQUIPMENT
    col=mix(col,mix(vec3(.032,.072,.23),vec3(.58,.72,.89),day),smoothstep(1.05,4.8,-P.z)*.91);
  #endif
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;
