import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const gold = 0xffb329, light = 0xffe58c, ink = 0x221737, blue = 0x12305c;
export const glass = {
  stencilWrite:true, stencilRef:128, stencilFunc:T.EqualStencilFunc, stencilFuncMask:128, stencilWriteMask:0
};
export const tau = Math.PI*2;
export function add(parent, geo, material, x=0,y=0,z=0) {
  const m = new T.Mesh(geo,material);
  parent.add(m); m.position.set(x,y,z);
  return m;
}

export function paint(recessed, gloss=false) {
  const mat = new T.MeshStandardMaterial({
    vertexColors:true, roughness:gloss ? .28 : .93, metalness:gloss ? .24 : 0,
    ...(recessed ? glass : {})
  });
  // One material for painted timber and its brass trim. Keep brass in the
  // same batch, selecting the finish with a baked per-vertex flag.
  if (!gloss) mat.onBeforeCompile = finish;
  return mat;
}

function finish(shader) {
  shader.vertexShader = 'attribute float brass; varying float vBrass;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrass = brass;');
  shader.fragmentShader = 'varying float vBrass;\n' + shader.fragmentShader
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .3, vBrass);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .32, vBrass);');
}

export function star(n=5, inner=.51) {
  return Array.from({length:n*2},(_,i)=>{
    const a = i*Math.PI/n, r = i%2 ? inner : 1;
    return [Math.sin(a)*r,Math.cos(a)*r];
  });
}

// Bake transformed, coloured parts into one indexed draw per moving piece.
// Build-only scratch is discarded before play. No groups or material arrays.
export function parts() {
  const positions=[], normals=[], colors=[], finishes=[], indices=[];
  // Reuse build-only templates for the crowd, rivets and suckers.
  const spheres=[], box=new T.BoxGeometry();
  const v = new T.Vector3(), c = new T.Color(), o = new T.Object3D(), normal = new T.Matrix3();
  function put(g,col,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0) {
    const {position,normal:n} = g.attributes, start = positions.length/3;
    o.rotation.set(rx,ry,rz,'YXZ'); o.scale.set(sx,sy,sz);
    o.position.set(x,y,z); o.updateMatrix(); normal.getNormalMatrix(o.matrix);
    c.set(col);
    for (let j=0;j<position.count;j++) {
      v.fromBufferAttribute(position,j).applyMatrix4(o.matrix);
      positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(n,j).applyNormalMatrix(normal);
      normals.push(v.x,v.y,v.z);
      const k = .92+.13*v.y+.045*v.z;
      colors.push(c.r*k,c.g*k,c.b*k);
      finishes.push(col === gold ? 1 : 0);
    }
    for (let j=0;j<(g.index?.count ?? position.count);j++) indices.push(start+(g.index ? g.index.getX(j) : j));
    // Source geometries are CPU templates only, never submitted to the GPU.
  }
  return {
    put,
    ball(col,x,y,z,a,b=a,d=a,rz=0,n=9) {
      put(spheres[n] ??= new T.SphereGeometry(1,n,Math.max(3,n>>1)),col,x,y,z,a,b,d,0,0,rz);
    },
    box(col,x,y,z,a,b,d,r=0,rz=0,ry=0,rx=0) {
      if (r) put(new RoundedBoxGeometry(a,b,d,1,r),col,x,y,z,1,1,1,rx,ry,rz);
      else put(box,col,x,y,z,a,b,d,rx,ry,rz);
    },
    drum(col,x,y,z,r,h,rx=0,rz=0,bottom=r,n=20) {
      put(new T.CylinderGeometry(r,bottom,h,n),col,x,y,z,1,1,1,rx,0,rz);
    },
    ring(col,x,y,z,r,t,rx=0,ry=0,n=32) {
      put(new T.TorusGeometry(r,t,6,n),col,x,y,z,1,1,1,rx,ry);
    },
    path(col,points,t,steps=16) {
      put(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),steps,t,7),col,0,0,0);
    },
    badge(col,points,x,y,z,size,depth,bevel=.025,rz=0,ry=0) {
      const shape = new T.Shape(points.map(p=>new T.Vector2(...p)));
      put(new T.ExtrudeGeometry(shape,{depth:depth/size,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,bevelEnabled:!!bevel}),
          col,x,y,z,size,size,size,0,ry,rz);
    },
    geometry() {
      const g = new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.setAttribute('brass',new T.Uint8BufferAttribute(finishes,1));
      g.setIndex(indices);
      return g;
    },
    mesh(parent,material=paint(true)) { return add(parent,this.geometry(),material); }
  };
}
