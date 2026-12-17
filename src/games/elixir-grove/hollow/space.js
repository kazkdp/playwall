// The hollow itself: dark heartwood walls that open, a few metres back,
// onto a deep night with a far hillside. Two draws. Kept inside the 200 m
// XR far plane.
import { BackSide, BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { CLIP, EYE, NOISE, RIDGE } from './shared.js';

const { sin, cos, PI } = Math;

function nightDome(u, eyeY) {
  const geo = new SphereGeometry(170, 32, 16);
  geo.translate(0, eyeY, 0);
  const mat = new ShaderMaterial({
    uniforms: u, side: BackSide, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vEye;
      void main(){ vWorld=position; ${EYE} gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `
      ${CLIP}
      ${NOISE}
      ${RIDGE}
      uniform vec3 village;
      uniform float time;
      void main(){
        if(hidden(vWorld)) discard;
        vec3 d=normalize(vWorld-vEye);
        float az=atan(d.x,-d.z), el=asin(clamp(d.y,-1.,1.));
        // Deep night, a touch lighter low down so the hill reads.
        vec3 c=mix(vec3(.030,.040,.075),vec3(.006,.008,.018),smoothstep(0.,.5,el));
        // Sparse faint stars.
        vec2 g=vec2(az,el)*180.;
        float s=hash(floor(g));
        float tw=.6+.4*sin(time*1.3+s*40.);
        c+=vec3(.55,.6,.75)*step(.996,s)*smoothstep(.45,.0,length(fract(g)-.5))*tw*smoothstep(.02,.12,el);
        // Warm haze above the village.
        float dv=(az-village.x)/village.z;
        float haze=exp(-dv*dv*2.)*exp(-max(0.,el-village.y)*14.);
        c+=vec3(.16,.09,.03)*haze;
        // The far hillside: near-black, with a faint warm wash near the lights.
        float r=ridge(az);
        if(el<r) c=vec3(.010,.011,.017)+vec3(.05,.03,.012)*haze*smoothstep(r-.12,r,el);
        // Mist pooled in the valley in front of it, then a nearer, darker ridge.
        float r2=r-radians(5.6)+radians(1.2)*sin(az*4.1+2.)+radians(.5)*sin(az*11.);
        float mist=exp(-pow((el-r2-radians(1.2))/radians(1.6),2.))*(.6+.4*noise(vec2(az*9.+time*.01,el*30.)));
        c+=vec3(.035,.045,.065)*mist;
        if(el<r2) c=vec3(.003,.0035,.005);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = 'Night beyond the hollow';
  mesh.renderOrder = -2;
  mesh.frustumCulled = false;
  return mesh;
}

// Heartwood tunnel from the hole back into the dark. Wider than the hole,
// widening further with depth, and fading to black long before its end.
export function wallGeometry(w, h, floorY, cols = 64, rows = 24) {
  const xyz = [], uv = [], ix = [];
  const cy = (floorY + h / 2) / 2 + .1;
  for (let j = 0; j <= rows; j++) {
    const s = j / rows, z = -.03 - 6 * s * s;
    const grow = 1 + 1.4 * s;
    const rx = (w / 2 + .25) * grow, ry = (Math.max(h / 2 - floorY, .8) / 2 + .35) * grow;
    for (let i = 0; i <= cols; i++) {
      const a = 2 * PI * i / cols;
      const bump = 1 + .06 * sin(a * 5 + s * 9) + .035 * sin(a * 13 - s * 21);
      xyz.push(cos(a) * rx * bump, cy + sin(a) * ry * bump, z);
      uv.push(i / cols, s);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * (cols + 1) + i, b = a + cols + 1;
    ix.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(ix);
  return geo;
}

function walls(u, w, h, floorY) {
  const mat = new ShaderMaterial({
    uniforms: u, side: BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vEye; varying vec2 vUv;
      void main(){ vWorld=position; vUv=uv; ${EYE} gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `
      ${CLIP}
      ${NOISE}
      uniform vec3 soil;
      uniform vec4 junction;
      uniform float time;
      varying vec2 vUv;
      void main(){
        if(hidden(vWorld)) discard;
        // Long heartwood grain running back into the dark.
        float grain=.6*noise(vec2(vUv.x*60.,vUv.y*4.))+.4*noise(vec2(vUv.x*170.,vUv.y*9.));
        vec3 c=mix(vec3(.10,.065,.042),vec3(.17,.11,.07),grain);
        // Faint warm light from the hole, gone within a few metres.
        float depth=-vWorld.z;
        c*=exp(-depth*.75)*(.75+.25*smoothstep(-.2,.6,vWorld.y-soil.y));
        // A pour lights the wood near the roots for a moment.
        vec3 d=vWorld-soil;
        float age=time-junction.w;
        c+=junction.rgb*.18*exp(-dot(d,d)*2.)*max(0.,1.-age*.35)*step(0.,age);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const mesh = new Mesh(wallGeometry(w, h, floorY), mat);
  mesh.name = 'Hollow heartwood';
  mesh.frustumCulled = false;
  return mesh;
}

export function createSpace(root, u, w, h, floorY, eyeY) {
  root.add(nightDome(u, eyeY), walls(u, w, h, floorY));
}
