import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { copingHeight, count, far, landingY, near, rise, tread } from './layout.js';

export const pane = { stencilWrite: true, stencilRef: 0x80, stencilFuncMask: 0x80,
  stencilFunc: T.EqualStencilFunc };
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  parent.add(m);
  m.position.set(x, y, z);
  return m;
}

function opening(root, L) {
  const g=new T.PlaneGeometry(L.unit-L.left,L.top-L.bottom);
  const mask = mesh(root, g, new T.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false, side: T.DoubleSide,
    stencilWrite: true, stencilWriteMask: 0x80, stencilRef: 0x80,
    stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp,
  }));
  mask.position.set(L.origin.x,(L.top+L.bottom)/2,L.glassZ);
  mask.renderOrder = -90;
  mask.name = 'Staircase opening';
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

export function finish(inside = true, half = 1) {
  return new T.ShaderMaterial({
    ...(inside ? pane : {}),
    uniforms:{side:{value:half}},
    vertexShader: `
      attribute vec4 pigment;
      varying vec4 paint;
      varying vec3 n, p, eye, face;
      void main(){
        p=position; face=normal; paint=pigment;
        n=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(p,1.);
        eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform float side;
      varying vec4 paint;
      varying vec3 n,p,eye,face;
      float hash(vec2 a){vec3 q=fract(a.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float grain(vec2 v){
        vec2 a=floor(v), b=fract(v); b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
      }
      void main(){
        vec3 N=normalize(n), V=normalize(eye);
        vec3 sun=mat3(viewMatrix)*normalize(vec3(-.45,.85,.35));
        vec3 c=paint.rgb;
        float spec=.035, power=16., k=paint.w;
        vec2 uv=p.xz+p.y*vec2(.542,1.);
        if(k<.5){
          c*=.94+.07*grain(uv*11.)+.104*grain(uv*296.);
          // Darker where a tread meets its riser and the side walls. That
          // soft corner shade is what sells depth without real shadows.
          if(abs(p.x)<side-.001){
            c*=mix(vec3(.66,.71,.82),vec3(1.),smoothstep(.0,.16,side-abs(p.x)));
            if(p.z<0. && p.z>-${near.toFixed(3)})
              c*=face.y>.45 ? .74+.3*smoothstep(.0,.13,fract(-p.z/${tread.toFixed(3)})*${tread.toFixed(3)}) : .86;
            else if(face.y>.45)c*=1.-.3*smoothstep(.488,.499,abs(fract((-p.z-${near.toFixed(3)})/.9)-.5));
          }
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
          c*=.78+.27*grain(uv*105.)+.15*grain(uv*16.);
        }
        float a=max(0.,dot(N,sun));
        float rim=pow(1.-abs(dot(N,V)),3.);
        vec3 light=vec3(.53,.59,.72)+a*vec3(.69,.61,.43);
        vec3 col=c*light+spec*(pow(max(0.,dot(normalize(V+sun),N)),power)+.32*rim);
        col=mix(col,vec3(.66,.83,1.),smoothstep(5.,16.,length(eye))*.5);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
}

// One sunny flight between two solid walls, then a paved landing and a lawn.
// Everything here is scenery: the solver has its own boxes in physics.js.
export function stage(root,court,s){
  const {L}=s, b=batch(), w=2*L.max, thick=.17;
  opening(root,L);
  const sky=mesh(root,new T.PlaneGeometry(48,32),new T.ShaderMaterial({...pane,
    vertexShader:`varying vec3 ray;
      void main(){ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
      void main(){
        vec3 u=normalize(ray);
        vec3 c=mix(vec3(.68,.88,1.),vec3(.045,.47,1.),smoothstep(-.45,.4,u.y));
        c+=.16*pow(max(0.,dot(u,normalize(vec3(-.48,.35,-1.)))),12.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`}),0,0,-14);
  sky.name='Summer sky';
  for(const g of L.steps){
    b.box(0xd3cfc6,0,g.y-.25,-g.near-tread/2,w,.5,tread);
    b.box(0xf1ebdd,0,g.y-.012,-g.far+.02,w,.026,.044,0,.004);
  }
  b.box(0xd8d4ca,0,L.landing.y-.2,-(near+far)/2,w,.4,far-near);
  // Side walls follow the flight, level off beside the landing and turn in
  // behind it.
  const pitch=Math.atan2(rise,tread), top=d=>.02+copingHeight-rise-rise/tread*Math.min(d,near);
  const base=landingY-.6;
  for(const side of [-1,1]){
    const x=side*(L.max+thick/2);
    for(const [lo,hi] of [[-.1,near],[near,far+thick]]){
      const depth=hi-lo, mid=(lo+hi)/2, g=new T.BoxGeometry(thick,1,depth), a=g.attributes.position;
      for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)>0?top(mid-a.getZ(i)):base);
      g.computeVertexNormals();
      b.add(g,0xc3bfb6,x,0,-mid);
      const fall=top(lo)-top(hi);
      b.box(0xe9e3d6,x+side*.016,top(mid)+.016,-mid,thick+.03,.034,Math.hypot(depth,fall)+.012,0,.004,-Math.atan2(fall,depth));
    }
    // Handrail on the inner face, clear of the lane by design.
    const run=near-.5, rail=d=>top(d)-.1, r=side*(L.max-.022);
    b.pin(0xb9c6cc,r,rail(near/2),-near/2,.014,run/Math.cos(pitch),3,Math.PI/2-pitch);
    for(let i=0;i<4;i++){
      const d=.45+i*(near-.9)/3;
      b.box(0x87959b,side*(L.max-.008),rail(d)-.012,-d,.03,.012,.012,3);
    }
    // The lawn climbs beside the stairs at the height of the wall.
    const bank=new T.PlaneGeometry(9,near+.1,1,1).rotateX(-Math.PI/2), v=bank.attributes.position;
    for(let i=0;i<v.count;i++)v.setY(i,top(near/2-v.getZ(i))-.03);
    bank.computeVertexNormals();
    b.add(bank,0x7fb04b,side*(L.max+thick+4.5),0,-near/2,5);
    b.box(0x7fb04b,side*(L.max+thick+4.5),top(near)-.08,-(near+far)/2-.1,9,.1,far-near+.4,5);
  }
  b.box(0xc3bfb6,0,(top(near)+base)/2,-far-thick/2,w,top(near)-base,thick);
  b.box(0xe9e3d6,0,top(near)+.016,-far-thick/2,w+.03,.034,thick+.03,0,.004);
  b.box(0x86b851,0,top(near)-.09,-far-thick-3.5,30,.1,7,5);
  for(let i=-18;i<=18;i++)for(let j=0;j<2;j++){
    const h=.42+.13*Math.sin(i*7+j*3);
    b.add(new T.IcosahedronGeometry(h,1),[0x5c8f3d,0x78a947][(i+j)&1],
      i*.72+j*.33,top(near)+.12+.09*Math.sin(i*2.1),-far-5.2-j*.5,5);
  }
  b.finish(court,finish(true,L.max)).name='Garden staircase';
}
