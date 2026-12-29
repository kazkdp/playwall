import {
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp, Mesh,
  MeshBasicMaterial, Shape, ShapeGeometry, Color, BufferGeometry, Float32BufferAttribute,
} from 'three';
export const inside = {
  stencilWrite: true, stencilRef: 128, stencilFunc: EqualStencilFunc, stencilFuncMask: 0xff,
  stencilFail: KeepStencilOp, stencilZFail: KeepStencilOp, stencilZPass: KeepStencilOp,
};

export function mask(root, width, height) {
  const x = width / 2 - .004, y = height / 2 - .004;
  const c = Math.min(.05, Math.min(width, height) * .08) - .004;
  const shape = new Shape();
  shape.moveTo(-x + c, -y);
  shape.lineTo(x - c, -y); shape.quadraticCurveTo(x, -y, x, -y + c);
  shape.lineTo(x, y - c); shape.quadraticCurveTo(x, y, x - c, y);
  shape.lineTo(-x + c, y); shape.quadraticCurveTo(-x, y, -x, y - c);
  shape.lineTo(-x, -y + c); shape.quadraticCurveTo(-x, -y, -x + c, -y);
  const aperture = new Mesh(new ShapeGeometry(shape, 6), new MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: 128, stencilFunc: AlwaysStencilFunc,
    stencilZPass: ReplaceStencilOp, stencilZFail: ReplaceStencilOp, stencilFail: ReplaceStencilOp,
  }));
  aperture.renderOrder = -90;
  root.add(aperture);
}

// Faceted strips with explicit material bands, merged at construction time.
export function solid() {
  const pos = [], rgb = [], finish = [], c = new Color();
  function tri(a,b,d,color,light = 0) {
    pos.push(...a,...b,...d);
    c.setHex(color);
    for (let i=0; i<3; ++i) {
      rgb.push(c.r,c.g,c.b);
      finish.push(light);
    }
  }
  function strip(a,b,color,light = 0, closed = true) {
    for (let i=0; i<a.length-(closed ? 0 : 1); i++) {
      const j = (i+1)%a.length;
      tri(a[i],a[j],b[i],color,light);
      tri(a[j],b[j],b[i],color,light);
    }
  }
  function cap(loop,center,color,light) {
    loop.forEach((p,i) => tri(p,loop[(i+1)%loop.length],center,color,light));
  }
  function build() {
    const g = new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    g.setAttribute('finish',new Float32BufferAttribute(finish,1));
    g.computeVertexNormals();
    return g;
  }
  return { tri, strip, cap, build };
}

export function oct(x,y,z,c) {
  return [[-x+c,-y,z],[x-c,-y,z],[x,-y+c,z],[x,y-c,z],
    [x-c,y,z],[-x+c,y,z],[-x,y-c,z],[-x,-y+c,z]];
}

export const metalVertex = `
  attribute float finish;
  varying vec3 rgb, n, eye, p;
  varying float glow;
  void main() {
    p=position;
    rgb=color;
    glow=finish;
    vec4 v=modelViewMatrix*vec4(position,1.);
    n=normalize(normalMatrix*normal);
    eye=-v.xyz;
    gl_Position=projectionMatrix*v;
  }`;
export const metalSurface = `
  varying vec3 rgb, n, eye, p;
  varying float glow;
  vec3 metal() {
    vec3 V=normalize(eye), N=gl_FrontFacing?n:-n;
    vec3 R=reflect(-V,N);
    float edge=pow(1.-abs(dot(V,N)),3.);
    float key=smoothstep(.45,.86,R.y+.26*R.x);
    float line=1.-smoothstep(.0,.08,abs(R.y-.41+.31*R.x));
    return rgb*(.48+.4*N.y+.4*key+.15*N.x)+
      vec3(.51,.74,1.)*(.14*edge+.11*key+.32*line);
  }`;
