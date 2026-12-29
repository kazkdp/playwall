import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { garden } from './garden.js';
import { near, tread, shelf } from './layout.js';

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
          // Pale, warm aggregate with cool contact shade at the joints.
          float d=-p.z, margin=side-abs(p.x);
          float pores=grain(uv*235.);
          float wear=grain(uv*14.);
          c*=.9+.14*wear+.09*pores-.19*smoothstep(.83,.96,pores);
          if(margin>.0001 && face.y>.6){
            c*=mix(vec3(.56,.62,.69),vec3(1.),smoothstep(0.,.116,margin));
            if(d<${near.toFixed(3)}){
              float t=fract(d/${tread.toFixed(3)});
              c*=.53+.47*smoothstep(.0,.39,t);
              c*=1.+.13*smoothstep(.867,.944,t)-.4*smoothstep(.93,.974,t+.033*wear);
              // Soft sunlight along the right side. Keep the centre pale.
              float sunEdge=p.x+side*.53+.037*sin(4.*d)+.041*wear;
              c*=mix(vec3(.72,.78,.86),vec3(1.),smoothstep(-.02,.018,sunEdge));
            }else{
              float seam=abs(fract((d-${near.toFixed(3)})/.875)-.5);
              c*=1.-.29*smoothstep(.49,.5,seam);
            }
          }else{
            float joint=abs(fract(d/.81)-.5);
            c*=1.-.27*smoothstep(.493,.5,joint);
            c*=.83+.19*grain(vec2(d*47.,p.y*2.));
          }
        }else if(k<1.5){
          spec=.49; power=52.;
          c*=.9+.16*grain(uv*30.);
        }else if(k<2.5 || k>5.5){
          // Quarter-sawn boards. Carry grain lengthwise around the edges.
          float along=k>5.5 && k<7.5?p.y:p.x;
          float across=k>5.5 && k<7.5?p.x+p.z:p.y+p.z;
          vec2 cut=vec2(along*3.,across*48.);
          float bend=grain(cut*vec2(.78,.15))+.47*grain(cut);
          float rings=sin(3.7*cut.y+7.*bend);
          float fibre=grain(vec2(cut.x*2.,cut.y*4.+bend));
          c*=.8+.16*bend+.18*fibre-.19*smoothstep(.49,1.,rings);
          if(k>6.5 && k<7.5){
            float h=fract(p.y/${shelf.toFixed(3)});
            c*=.51+.52*smoothstep(.0,.36,min(h,1.-h));
          }
          if(k>7.5 || (k>5.5 && k<6.5 && abs(face.x)>.5))
            c*=.52+.48*smoothstep(-.42,.2,p.z);
          if(k>7.5 && face.y>.5){
            // Contact shade centred under each of the two pickup inlays.
            vec2 base=vec2(abs(p.x)-side*.5,p.z-.15);
            c*=.53+.47*smoothstep(.031,.137,length(base*vec2(.87,1.)));
          }
          spec=.053; power=30.;
        }else if(k<3.5){
          spec=.74; power=60.;
          float stripe=reflect(-V,N).y;
          c*=.47+.48*smoothstep(-.35,.3,stripe)+.54*smoothstep(.85,.99,abs(stripe));
        }else if(k>4.5){
          c*=.68+.27*grain(uv*101.)+.28*grain(uv*7.)+.11*grain(uv*25.);
          spec=.0;
        }
        float a=max(0.,dot(N,sun));
        float rim=pow(max(0.,1.-abs(dot(N,V))),3.);
        vec3 light=vec3(.57,.56,.58)+a*vec3(.62,.56,.45);
        vec3 col=c*light+spec*(pow(max(0.,dot(normalize(V+sun),N)),power)+.32*rim);
        col=mix(col,vec3(.66,.83,1.),smoothstep(5.,16.,length(eye))*.27);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
}

// One sunny flight between two solid walls, then a paved landing and a lawn.
// Everything here is scenery: the solver has its own boxes in physics.js.
export function stage(root,court,s){
  const {L}=s, b=batch();
  opening(root,L);
  const sky=mesh(root,new T.PlaneGeometry(48*L.size,38*L.size),new T.ShaderMaterial({...pane,
    vertexShader:`varying vec3 ray;
      void main(){ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 ray;
      void main(){
        vec3 u=normalize(ray);
        vec3 c=mix(vec3(.71,.92,1.),vec3(.085,.48,.98),smoothstep(-.24,.48,u.y));
        c+=.16*pow(max(0.,dot(u,normalize(vec3(-.48,.35,-1.)))),12.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`}),L.origin.x,L.origin.y,L.glassZ-15*L.size);
  sky.name='Summer sky';
  garden(b,L);
  b.finish(court,finish(true,L.max)).name='Garden staircase';
}
