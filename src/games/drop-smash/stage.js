import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { limits, floorY, span } from './layout.js';

export const pane = { stencilWrite: true, stencilRef: 0x80, stencilFuncMask: 0x80,
  stencilFunc: T.EqualStencilFunc };
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  parent.add(m);
  m.position.set(x, y, z);
  return m;
}

function opening(root, L) {
  const verts = [], indices = [];
  for (const [x, y, d, w] of L.sections) {
    const i = verts.length / 3;
    verts.push(x - w, y, -d, x + w, y, -d);
    if (i) indices.push(i - 2, i, i + 1, i + 1, i - 1, i - 2);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setIndex(indices);
  const mask = mesh(root, g, new T.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false, side: T.DoubleSide,
    stencilWrite: true, stencilWriteMask: 0x80, stencilRef: 0x80,
    stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp,
  }));
  mask.renderOrder = -90;
  mask.name = 'Balcony aperture';
  return mask;
}

// One batch per rigid piece. Material codes select limestone, glaze, end grain,
// brass and painted trim in a single sunlit finish.
export function batch() {
  const parts = [];
  function add(geometry, c, x, y, z, kind = 0, rx = 0, ry = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const rgb = new T.Color(c), n = g.attributes.position.count;
    const col = new Float32Array(4 * n);
    for (let i = 0; i < n; i++) {
      col[4*i] = rgb.r; col[4*i+1] = rgb.g; col[4*i+2] = rgb.b; col[4*i+3] = kind;
    }
    g.setAttribute('pigment', new T.BufferAttribute(col, 4));
    g.deleteAttribute('uv');
    parts.push(g);
  }
  return {
    add,
    box(c, x, y, z, w, h, d, k = 0, bevel = 0, ...angles) {
      add(bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new T.BoxGeometry(w,h,d),
        c,x,y,z,k,...angles);
    },
    pin(c,x,y,z,r,h,k=3,rx=0,rz=0) {
      add(new T.CylinderGeometry(r,r,h,16),c,x,y,z,k,rx,0,rz);
    },
    ball(c,x,y,z,r,k=1) { add(new T.SphereGeometry(r,14,10),c,x,y,z,k); },
    finish(parent, material) {
      const g = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      parts.length = 0;
      return mesh(parent,g,material);
    },
  };
}

export function finish(inside = true) {
  return new T.ShaderMaterial({
    ...(inside ? pane : {}),
    vertexShader: `
      attribute vec4 pigment;
      varying vec4 paint;
      varying vec3 n, p, eye;
      void main(){
        p=position; paint=pigment;
        n=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(p,1.);
        eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec4 paint;
      varying vec3 n,p,eye;
      float hash(vec2 a){vec3 q=fract(a.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float grain(vec2 v){
        vec2 a=floor(v), b=fract(v); b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
      }
      void main(){
        vec3 N=normalize(n), V=normalize(eye);
        vec3 sun=mat3(viewMatrix)*normalize(vec3(-.54,.83,.29));
        vec3 c=paint.rgb;
        float spec=.035, power=16., k=paint.w;
        vec2 uv=p.xz+p.y*vec2(.542,1.);
        if(k<.5){
          c*=.81+.14*grain(uv*13.)+.08*grain(uv*187.);
          float shade=smoothstep(-.06,.16,p.z+p.x*.62+3.05);
          c*=mix(vec3(.61,.69,.85),vec3(1.),shade);
          float archShade=smoothstep(.11,.42,p.x-.49*p.z+.21*sin(4.*p.z)-1.09);
          c*=mix(vec3(1.),vec3(.7,.77,.93),archShade*.63);
          float joints=smoothstep(.485,.5,abs(fract((p.z+.025)*2.87)-.5));
          if(abs(p.x)>1.52) c*=1.-.18*joints;
        }else if(k<1.5){
          spec=.49; power=52.;
          c*=.9+.16*grain(uv*30.);
        }else if(k<2.5){
          float u=p.y*164.+p.x*71.+p.z*5.;
          float rings=sin(u+grain(uv*16.)*4.+grain(uv*3.)*8.);
          c*=.83+.11*rings+.15*grain(uv*72.)+.14*grain(uv*7.);
          spec=.17; power=36.;
        }else if(k<3.5){
          spec=1.55; power=76.;
          c*=.62+.58*smoothstep(-.4,.7,reflect(-V,N).y);
        }
        if(k>4.5){
          // Satin slate. Mineral streaks break up the broad sky reflection.
          float vein=grain(uv*vec2(4.,17.)+grain(uv*6.)*.74);
          c*=.79+.23*vein+.12*grain(uv*145.);
          float shade=smoothstep(-.1,.2,p.z+p.x*.62+3.05);
          c*=mix(vec3(.6,.7,.83),vec3(1.),shade);
          // A dark contact strip just behind each pale lip makes the
          // height change visible from above, even with the lift raised.
          if(k>5.5){
            float run=fract((-p.z-.72)/.214);
            c*=.71+.34*smoothstep(.025,.52,run);
          }
          spec=.072+.052*vein;
          power=23.;
        }
        float a=max(0.,dot(N,sun));
        float rim=pow(1.-abs(dot(N,V)),3.);
        vec3 light=vec3(.53,.59,.72)+a*vec3(.69,.61,.43);
        vec3 col=c*light+spec*(pow(max(0.,dot(normalize(V+sun),N)),power)+.32*rim);
        col=mix(col,vec3(.66,.83,1.),smoothstep(4.,14.,length(eye))*.72);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
}

export const stone = 0xffedc8, ivory = 0xfff6dd, cobalt = 0x1855a4, gold = 0xe5a04b;
const tread=0x435d70, landing=0x354d60, nosing=0x90acb7, slate=5;
// Form two equal, uninterrupted floors. The two sides share their x=0
// seam and use the same near/far extents and side geometry as collision.
function lane(b,L,side,y,near,far,step=false) {
  const depth=far-near, mid=-(near+far)/2;
  function slab(colour,top,height,width=1,k=5,bevel=0,z=mid,d=depth) {
    const geo=new RoundedBoxGeometry(width,height,d,1,bevel);
    const v=geo.attributes.position;
    for(let i=0;i<v.count;i++){
      const x=v.getX(i)+side*.5;
      v.setX(i,x*span(L,-v.getZ(i)-z));
    }
    geo.computeVertexNormals();
    b.add(geo,colour,0,top-height/2,z,k);
  }
  slab(landing,y-.021,.23,1,5,.006);
  slab(step?tread:0x3b586d,y,.032,1,step?6:5,.006);
  // Brass corner markers and paired side rails follow the true outer edge.
  for(const inset of [.023,.057]) {
    const a=span(L,near)-inset, c=span(L,far)-inset;
    b.box(inset<.03?gold:0x2789a9,side*(a+c)/2,y+.0006,mid,.012,.001,
      Math.hypot(c-a,depth)-.006,3,0,0,-side*Math.atan(L.flare));
  }
  b.box(0x58a7c6,side*.013,y+.0006,mid,.015,.001,depth-.004,1);
  if(step){
    slab(nosing,y+.001,.001,.975,5,0,-far+.017,.013);
    slab(0x263e51,y+.0007,.001,.965,5,0,-near-.012,.016);
    for(const x of [.048,span(L,far)-.077])
      b.box(gold,x,y+.0014,-far+.017,.048,.001,.018,3);
  }
}
export function stage(root, L, wall, frame) {
  const trim=batch();
  // The stencil and trim stay on the wall, independent of the court tilt.
  const edge=(row,sign)=>new T.Vector3(row[0]+sign*row[3],row[1],-row[2]);
  function rail(a,b) {
    const dir=b.clone().sub(a);
    const geo=new T.CylinderGeometry(.012,.012,dir.length(),12);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    trim.add(geo,cobalt,...a.clone().lerp(b,.5).toArray(),1);
  }
  for(const side of [-1,1]) {
    for(let i=0;i<L.sections.length;i++) {
      const a=edge(L.sections[i],side);
      trim.ball(gold,...a.toArray(),.018,3);
      if(i) rail(edge(L.sections[i-1],side),a);
    }
  }
  for(const row of [L.sections[0],L.sections.at(-1)]) rail(edge(row,-1),edge(row,1));
  const border=trim.finish(frame,finish(false));
  border.name='Cobalt window surround';
  const mask = opening(frame,L), run = batch(), lift = batch();
  for(const step of L.steps) lane(run,L,1,step.y,step.near,step.far,true);
  lane(run,L,1,L.bottom,L.end,limits.far);
  lane(lift,L,-1,0,L.deck.near,limits.far);
  // Flush tile joints and two thin guide lines run into the distance.
  // The platform stays flat, including beneath the joints.
  for(let i=1;i<=6;i++) {
    const d=limits.near+.40*i, w=span(L,d);
    lift.box(0x263e51,-w/2,.00045,-d,w-.08,.0008,.008,5);
  }
  for(const ratio of [.36,.7]) {
    const x=-L.half*ratio;
    lift.box(0x324e65,x,.0005,-2.12,.008,.0008,2.78,5);
  }
  // The edge of the lift is solid throughout its travel.
  lift.box(0x21394d,-.016,-.47,-2.12,.03,.85,2.79,5);
  for(let j=0;j<8;j++) {
    const d=limits.near+.174+j*.35;
    for(const x of [-.055,-span(L,d)+.13])
      lift.box(gold,x,.001,-d,.035,.001,.012,3);
  }
  // Wrap the inside of the window in slate. No scenery, third lane or
  // background picture competes with the two playing surfaces.
  const w=span(L,limits.far);
  for(const side of [-1,1]) {
    run.box(side<0 ? 0x233d51:0x243749,side*(w/2+.2),L.bottom,-limits.far-.09,w+.4,9,.16,5);
    const y=side<0 ? L.low:L.bottom;
    for(let j=0;j<4;j++) {
      const c=side<0 ? 0x159e9a:0xe89a36;
      run.box(c,side*w/2,y+.12+j*.15,-limits.far-.008,w-.03,.013,.012,1);
    }
  }
  for(const side of [-1,1]) {
    const a=span(L,limits.near), c=span(L,limits.far);
    run.box(0x243d50,side*((a+c)/2+.045),L.bottom,-2.12,.076,8,
      Math.hypot(c-a,2.8)+.22,5,0,0,-side*Math.atan(L.flare));

  }
  run.box(0x223449,0,L.bottom-.54,-2.1,2*w,.8,4,5);
  run.finish(root,wall).name='Nine slate treads';
  const deck = lift.finish(root,wall);
  deck.name='Receiving platform';
  return { update(level, eye) {
    deck.position.y = floorY(L,level);
    border.visible = mask.visible = eye.z > L.glassZ+.05;
  } };
}
