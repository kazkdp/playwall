// A small enamel workshop. Bake each rigid assembly to a single indexed draw.
// Colours are authored in display space, lit in the shader, then output through Three.
import * as T from '@iwsdk/core';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { T };
export const V = (...a) => new T.Vector3(...a),
  tau = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
export function mesh(p, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  p.add(m);
  m.position.set(x, y, z);
  return m;
}
export function canvas(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export const output = `
 #include <colorspace_fragment>
`;
export const gold = 0xffb52b,
  chrome = 0xbad9ed,
  ink = 0x20213c,
  milk = 0xffefd0,
  red = 0xf53950,
  teal = 0x108894,
  mint = 0x48ffda;
export function lacquer(night = { value: 0 }, street = false) {
  return new T.ShaderMaterial({
    uniforms: { dinerBasis: { value: new T.Matrix4() }, night, street: { value: +street } },
    vertexShader: `
      uniform mat4 dinerBasis;
      attribute vec4 enamel;
      varying vec4 paint;
      varying vec3 N,E;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal; E=-p.xyz;paint=enamel;
        // Work in diner space. A head turn must not drag the sun with it.
        mat3 room=mat3(viewMatrix*dinerBasis);
        N=N*room;
        E=E*room;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 N,E; varying vec4 paint;
      uniform float night,street;
      void main(){
        vec3 n=normalize(N),v=normalize(E),l=normalize(vec3(-.53,.78,.38));
        float f=1.-clamp(dot(n,v),0.,1.);
        float s=paint.a;
        float h=max(0.,dot(normalize(v+l),n));
        float diffuse=smoothstep(-.57,.73,dot(n,l));
        vec3 lit=mix(vec3(.49,.395,.56),vec3(1.08,1.005,.898),diffuse);
        float edge=max(0.,dot(n,vec3(.80,.38,-.46)));
        float sun=edge*edge*edge;
        vec3 c=paint.rgb*(lit+.03)+f*f*vec3(.075,.125,.16);
        // Amber light from the window and cool skylight on the shadow side.
        c+=sun*vec3(.56,.289,.11)+paint.rgb*(.185*max(0.,-n.y))*vec3(1.,.53,.26);
        c+=s*(.48*pow(h,66.)+.129*pow(h,10.))*vec3(1.,.91,.79);
        vec3 ray=reflect(-v,n);
        if(s>1.4){
          float y=ray.y;
          float windowLight=smoothstep(.23,.27,y)*smoothstep(.0,.08,abs(ray.x+.25));
          float band=smoothstep(.39,.42,ray.x)*(1.-smoothstep(.49,.52,ray.x));
          vec3 studio=mix(vec3(.86,.57,.39),vec3(.27,.16,.31),smoothstep(-.87,-.06,y));
          studio=mix(studio,vec3(.85,.81,.78),smoothstep(-.09,.06,y));
          studio+=.21*windowLight+.26*band+.49*exp(-abs(y+.24)*28.);
          c=paint.rgb*studio+.64*pow(h,62.)+.22*f*f;
        } else if(s>1.18){
          c+=vec3(.15,.29,.37)*f*f+.17*paint.rgb*max(-n.y,0.);
          c+=.24*smoothstep(.84,.97,ray.y);
        }
        float sunset=sin(night*3.14159);
        c*=mix(vec3(1.),vec3(.48,.48,.78),night*street);
        c+=street*sunset*vec3(.12,.018,-.03);
        if(s<0.) c=paint.rgb*(1.07+.17*night);
        c=mix(c,vec3(.58,.61,.82)-night*vec3(.42,.47,.49),street*smoothstep(4.,19.,length(E))*.68);
        gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
        ${output}
      }`,
  });
}
export class Bake {
  constructor() {
    this.xyz = [];
    this.norm = [];
    this.ink = [];
    this.idx = [];
  }
  put(g, c, x, y, z, s = 0.35, rot = [0, 0, 0], scale = [1, 1, 1]) {
    const m = new T.Matrix4().compose(
      V(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(...rot)),
      V(...scale),
    );
    g.applyMatrix4(m);
    const a = g.attributes,
      off = this.xyz.length / 3;
    for (let i = 0; i < a.position.count; i++) {
      this.xyz.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
      this.norm.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
      this.ink.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, s);
    }
    for (let i = 0; i < (g.index?.count ?? a.position.count); i++)
      this.idx.push(off + (g.index ? g.index.getX(i) : i));
    g.dispose();
    return this;
  }
  ball(c, x, y, z, w, h = w, d = w, s = 0.35, rot, n = Math.max(w, h, d) < 0.022 ? 9 : 14) {
    return this.put(new T.SphereGeometry(1, n, Math.max(3, n >> 1)), c, x, y, z, s, rot, [w, h, d]);
  }
  box(c, x, y, z, w, h, d, r = 0.008, s = 0.45, rot) {
    // Pinstripes, inlays and rivet plates are too small for rounded corners.
    return this.put(
      r > 0.004 ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
      s,
      rot,
    );
  }
  drum(c, x, y, z, r, h, b = r, s = 0.45, rot, n = Math.max(r, b) < 0.016 ? 12 : 24) {
    return this.put(new T.CylinderGeometry(r, b, h, n), c, x, y, z, s, rot);
  }
  ring(c, x, y, z, r, w, s = 0.5, rot = [Math.PI / 2, 0, 0], n = 24) {
    return this.put(new T.TorusGeometry(r, w, w < 0.003 ? 4 : 6, n), c, x, y, z, s, rot);
  }
  spin(c, x, y, z, points, s = 0.5, n = 28) {
    return this.put(
      new T.LatheGeometry(
        points.map(([a, b]) => new T.Vector2(a, b)),
        n,
      ),
      c,
      x,
      y,
      z,
      s,
    );
  }
  line(c, points, r, s = 0.5, n = 12) {
    return this.put(
      new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => V(...p))), n, r, 6),
      c,
      0,
      0,
      0,
      s,
    );
  }
  finish(parent, mat, ...pos) {
    const g = new T.BufferGeometry();
    for (const [key, arr, size] of [
      ['position', this.xyz, 3],
      ['normal', this.norm, 3],
      ['enamel', this.ink, 4],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(arr, size));
    g.setIndex(this.idx);
    return mesh(parent, g, mat, ...pos);
  }
}
export function cleanup(...roots) {
  const all = new Set();
  for (const root of roots) {
    root.traverse((o) => {
      if (o.isInstancedMesh) all.add(o);
      if (o.geometry) all.add(o.geometry);
      if (o.material) {
        all.add(o.material);
        for (const v of Object.values(o.material)) if (v?.isTexture) all.add(v);
        for (const u of Object.values(o.material.uniforms || {})) if (u.value?.isTexture) all.add(u.value);
      }
    });
    root.removeFromParent();
  }
  all.forEach((x) => x.dispose());
}

// Keep fixed scenery out of the viewer's head even when leaning over
// the sill. Measure from the tracked head centre so both eyes agree.
// Handheld props remain visible at natural reading distance.
export function clearance(head, ...roots) {
  const seen = new Set();
  for (const root of roots)
    root.traverse((o) => {
      const m = o.material;
      if (!m || seen.has(m)) return;
      seen.add(m);
      m.onBeforeCompile = (shader) => {
        shader.uniforms.dinerHead = { value: head };
        shader.vertexShader =
          'varying vec3 dinerRelative; uniform vec3 dinerHead;\n' +
          shader.vertexShader.replace(
            /void\s+main\s*\(\s*\)\s*\{/,
            `void main(){
          vec4 dinerPoint=vec4(position,1.);
          #ifdef USE_INSTANCING
            dinerPoint=instanceMatrix*dinerPoint;
          #endif
          dinerRelative=(modelMatrix*dinerPoint).xyz-dinerHead;`,
          );
        shader.fragmentShader =
          'varying vec3 dinerRelative;\n' +
          shader.fragmentShader.replace(
            /void\s+main\s*\(\s*\)\s*\{/,
            'void main(){ if(dot(dinerRelative,dinerRelative)<0.3364)discard;',
          );
      };
    });
}
