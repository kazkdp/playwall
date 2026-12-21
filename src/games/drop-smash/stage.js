import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { limits, floorY } from './layout.js';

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
function dais(b, x, y, near, far, w) {
  const z = -(near + far)/2;
  b.box(landing,x,y-.069,z,w,.138,far-near,slate,.016);
  b.box(cobalt,x,y-.11,z,w+.002,.038,far-near+.002,1,.006);
  b.box(tread,x,y-.38,z,w-.025,.5,far-near-.024,slate);
  for (const s of [-1,1]) {
    const edge = x + s * (w/2-.041);
    for (let i=0; i<15; i++) {
      const l = (far-near-.08)/15;
      b.box(i%2?0x2482b8:cobalt,edge,y+.0006,-near-.04-l*(i+.5),.028,.002,l-.004,1);
    }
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
  const w = limits.right;
  for (const step of L.steps) {
    const {near, far, y, id} = step;
    // Recess the riser behind the cap so their top faces never compete for depth.
    const base=L.bottom-.12;
    run.box(landing,w/2,(y-.034+base)/2,-(near+far)/2,w,y-.034-base,L.tread,slate,.009);
    run.box(tread,w/2,y-.022,-(near+far)/2,w+.012,.044,L.tread+.009,6,.011);
    for (let j=0;j<7;j++) {
      const x = (j+.5)*w/7;
      run.box((id+j)%2?0x1b589e:0x2069b3,x,y-.042-(L.rise-.042)/2,-near+.003,w/7-.003,L.rise-.04,.01,1);
      run.box(0x70bedb,x,y-.042-(L.rise-.042)/2,-near+.009,.016,.016,.002,1,0,0,0,.7854);
    }
    // Inlaid line and a painted contact band at the base of the riser.
    run.box(nosing,w/2,y+.0006,-far+.019,w-.026,.001,.016,slate);
    for(const side of [.041,w-.041]) {
      run.box(0x2482b8,side,y+.0006,-near-.10,.028,.002,.14,1);
      run.box(gold,side,y+.001,-far+.019,.061,.002,.017,3);
    }
    run.box(0x263e51,w/2,y+.0002,-near-.011,w-.02,.001,.019);
  }
  dais(run,w/2,L.bottom,L.end,limits.far,w);
  // Separate the two lanes so even a raised platform leaves the flight
  // visible from the shelf. A recessed drain sits between them.
  const mid=(limits.left+limits.liftEdge)/2;
  dais(lift,mid,0,L.deck.near,limits.far,limits.liftEdge-limits.left);
  run.box(0x193447,limits.liftEdge/2,L.bottom-.03,-2.12,-limits.liftEdge,.06,2.8,5);
  for(let j=0;j<25;j++)
    run.box(0x517487,limits.liftEdge/2,L.bottom,-.78-.111*j,.24,.006,.022,5);
  for(const x of [limits.liftEdge+.025,-.025])
    run.box(gold,x,L.bottom,-2.12,.012,.01,2.8,3);
  // Copper lift guides and vertical grooves give the drop shaft scale.
  for(const z of [-L.deck.near-.09,-3.41]) for(const x of [limits.left+.035,limits.liftEdge-.035]){
    lift.pin(gold,x,-.57,z,.028,1.03,3);
    lift.pin(cobalt,x,-.25,z,.044,.33,1);
  }
  // Oval blue inlays echo ripples on the flat drop surface.
  for(const radius of [.185,.285,.31]) {
    const g=new T.RingGeometry(radius-.011,radius,48).scale(1,.62,1);
    lift.add(g,0x668da5,mid,.001,-2.02,5,-Math.PI/2);
  }
  run.finish(root,wall).name='Nine slate treads';
  const deck = lift.finish(root,wall);
  deck.name='Receiving platform';
  return { update(level, eye) {
    deck.position.y = floorY(L,level);
    border.visible = mask.visible = eye.z > L.glassZ+.05;
  } };
}
