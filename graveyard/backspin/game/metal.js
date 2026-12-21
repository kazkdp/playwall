import {
  Color, Matrix4, Euler, Float32BufferAttribute, SphereGeometry, CylinderGeometry,
  TorusGeometry, BoxGeometry, ExtrudeGeometry, ShaderMaterial, InstancedMesh,
  DynamicDrawUsage, Object3D,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Model dimensions are millimetres. Bake the pieces belonging to each
// moving part into one buffer. The last paint channel controls the finish.
export const gold = 0xe6a049, brass = 0xb97532, gilt = 0xffd888;
export const iron = 0x463540, night = 0x263955, blue = 0x244c94;
export const ivory = 0xffe6ba, leather = 0x583521, red = 0xf12818;
export const pi = Math.PI;

export function parts() {
  const list = [];
  function add(geo, color, finish, x, y, z, ax = 0, ay = 0, az = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(ax, ay, az)));
    g.translate(x, y, z);
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, paint = new Float32Array(n*4);
    const c = new Color(color);
    for (let i = 0; i < n; i++) {
      c.toArray(paint, i*4);
      paint[i*4+3] = finish;
    }
    g.setAttribute('paint', new Float32BufferAttribute(paint, 4));
    list.push(g);
  }
  function oval(color, f, x, y, z, w, h, d, n=12, ax=0, ay=0, az=0) {
    const g = new SphereGeometry(1, n, Math.max(4,n/2));
    add(g.scale(w,h,d), color,f,x,y,z,ax,ay,az);
  }
  function tube(color, f, x,y,z, top,bottom,length, ax=0,ay=0,az=0,n=12) {
    add(new CylinderGeometry(top,bottom,length,n),color,f,x,y,z,ax,ay,az);
  }
  function ring(color, f, x,y,z, r,thick, ax=0,ay=0,az=0,n=16) {
    add(new TorusGeometry(r,thick,6,n),color,f,x,y,z,ax,ay,az);
  }
  function box(color, f, x,y,z, w,h,d, ax=0,ay=0,az=0) {
    add(new BoxGeometry(w,h,d),color,f,x,y,z,ax,ay,az);
  }
  function relief(shape, color, f, z, depth, bevel = 1) {
    add(new ExtrudeGeometry(shape, {
      curveSegments: color === red ? 12 : 7, depth, bevelEnabled: bevel > 0, bevelSegments: 1,
      bevelSize: bevel, bevelThickness: bevel,
    }), color,f,0,0,z);
  }
  return { add, oval, tube, ring, box, relief, finish: () => mergeGeometries(list) };
}

// Painted sky reflections, edge wear, warm and cool specular lobes. This
// keeps all metals, enamel, lenses and eye lights in one unshadowed pass.
export function enamel() {
  return new ShaderMaterial({
    vertexShader: `
      attribute vec4 paint;
      varying vec4 pigment;
      varying vec3 n, p, v;
      void main() {
        pigment = paint;
        p = position;
        mat4 mv = modelViewMatrix * instanceMatrix;
        v = (mv * vec4(position,1.)).xyz;
        n = normalize(mat3(mv)*normal);
        gl_Position = projectionMatrix * vec4(v,1.);
      }
    `,
    fragmentShader: `
      varying vec4 pigment;
      varying vec3 n, p, v;
      float grain(vec3 coord) {
        vec3 q = fract(floor(coord) * vec3(.1031,.1030,.0973));
        q += dot(q, q.yxz+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main() {
        vec3 N=normalize(n), V=normalize(-v), R=reflect(-V,N);
        vec3 L=normalize(vec3(-.58,.82,.58));
        float m=max(0.,pigment.a), d=max(0.,dot(L,N));
        float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
        float g=grain(p*1.2), chips=smoothstep(.972,1.,g)*step(.65,grain(p*.27));
        vec3 base=mix(pigment.rgb,vec3(.74,.39,.125),chips*.69);
        vec3 env=mix(vec3(.34,.24,.25),vec3(.60,.79,1.06),N.y*.5+.5);
        vec3 light=base*(env*.72 + vec3(.94,.75,.5)*d);
        light*=.96+.08*g;
        vec3 shine=mix(vec3(1.),base,m*.7);
        float s=max(0.,dot(R,L));
        light+=shine*(pow(s,22.)*.31+pow(s,105.)*1.38)*(.37+m);
        light+=shine*m*(.47*smoothstep(.29,.43,R.y)*(1.-smoothstep(.53,.8,R.y))+.11);
        light+=vec3(1.,.72,.36)*pow(max(0.,dot(N,normalize(vec3(.76,.5,-.45)))),4.)*.8;
        light+=fres*mix(vec3(.48,.36,.25),vec3(.48,.78,1.),N.y*.5+.5);
        if(pigment.a<0.) light=pigment.rgb*(1.5+max(0.,N.z));
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }
    `,
  });
}

// One draw per joint type, independent of formation size.
export function pool(parent, geometry, material, capacity, name) {
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.count = 0;
  parent.add(mesh);
  const pose = new Object3D();
  return {
    mesh,
    reset() { mesh.count = 0; },
    put(x,y,z, scale, ax=0,ay=0,az=0, base=null) {
      pose.position.set(x,y,z);
      pose.scale.setScalar(scale);
      pose.rotation.set(ax,ay,az);
      pose.updateMatrix();
      if (base) pose.matrix.premultiply(base);
      mesh.setMatrixAt(mesh.count++, pose.matrix);
      mesh.instanceMatrix.needsUpdate = true;
      return pose.matrix;
    },
  };
}
