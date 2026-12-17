// A single shoot beside the heart, carried by the actual trunk surface.
// One mesh. Only reshape it during unfurling. Afterwards the vertex shader
// handles the breeze, the bark displacement and each returning wave.
import {
  BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute,
  Mesh, ShaderMaterial, Sphere, Vector3,
} from 'three';
import { barkJoint } from './surface.js';
import { SUN_DIRECTION } from '../lighting.js';
import { BUD, bladePoint } from './shape.js';
import { BARK_MOTION, barkTime } from './pulse.js';

const { sin, cos, PI, max, min, exp } = Math;
const ease = (a, b, time) => {
  const t = max(0, min(1, (time - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function shootShape() {
  const geometry = new BufferGeometry();
  const uv = [], index = [];
  // Stem around its axis, then two leaves from midrib to margin.
  function grid(cols, rows, start) {
    const offset = uv.length / 2;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      uv.push(j / cols, start + i / rows);
      if (i === rows || j === cols) continue;
      const a = offset + i * (cols + 1) + j, b = a + cols + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const sides = 16, rings = 32;
  grid(sides, rings, 0);
  grid(10, 20, 2);
  grid(10, 20, 2);
  geometry.setIndex(index);
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  const pos = new Float32BufferAttribute(new Float32Array(3 * uv.length / 2), 3);
  geometry.setAttribute('position', pos);
  geometry.boundingSphere = new Sphere(new Vector3(-.1,.115,.06), .34);

  const stem = new CatmullRomCurve3([
    [.012,-.046,-.034],[-.003,.011,.019],[-.032,.054,.071],
    [-.115,.087,.097],[-.161,.134,.108],[-.153,.187,.111],
  ].map(p => new Vector3(...p)));
  const tip = new Vector3(), p = new Vector3(), tangent = new Vector3();
  const u = new Vector3(), v = new Vector3(), face = new Vector3(0,-.55,.84);
  function shape(age) {
    const extend = ease(.16,1.31,age);
    const swell = 1 + .16 * exp(-(((age-.23)/.17) ** 2));
    let at = 0;
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      // The first 20% stays buried in the lifted collar. The growing
      // end sweeps along the curve, carrying the folded pair with it.
      const f = t * (.216 + .784 * extend);
      stem.getPoint(f,tip);
      stem.getTangent(f,tangent);
      u.crossVectors(tangent,face).normalize();
      v.crossVectors(tangent,u);
      const collar = .0085 * exp(-(((f-.08)/.11) ** 2));
      const width = (.0032 + .011*(1-f)**2 + collar) * swell * (1-.68*ease(.93,1,t));
      for (let j = 0; j <= sides; j++) {
        const a = 2*PI*j/sides;
        const r = width*(1+.092*sin(5*a+f*11)+.06*cos(3*a-f*6));
        p.copy(tip).addScaledVector(u,r*cos(a)).addScaledVector(v,r*sin(a));
        geometry.attributes.uv.setY(at,f);
        pos.setXYZ(at++,p.x,p.y,p.z);
      }
    }
    for (const sign of [-1,1]) {
      const lag = sign < 0 ? .15 : 0;
      const size = .22 + .36*ease(0,.49,age) + 1.14*ease(.88+lag,1.83+lag,age);
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const open = ease(.89+lag+.21*t,1.66+lag+.21*t,age);
        const fold = 1-open, arch = sin(t*PI);
        for (let j = 0; j <= 10; j++) {
          const s = j / 5 - 1;
          bladePoint(sign,s,t,p);
          // The two blades enclose the bud. The base parts first and the
          // tips unroll last, leaving one blade cupped a little higher.
          p.x = open*p.x + fold*sign*(.016*arch*(1-s*s)+.003*t);
          p.y = open*p.y + fold*.079*t + .009*arch*open;
          p.z = open*p.z + fold*(.015*s*arch+.017*t) + .014*open*arch;
          p.multiplyScalar(size).add(tip);
          pos.setXYZ(at++,p.x,p.y,p.z);
        }
      }
    }
    pos.needsUpdate = true;
    geometry.attributes.uv.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  shape(0);
  return { geometry, shape };
}

export function createFirstShoot(body, magic, trunk) {
  const { geometry, shape } = shootShape();
  const joint = new Vector3();
  const flow = {value:0}, unfurl = {value:0}, birth = {value:-1000};
  const material = new ShaderMaterial({
    uniforms: {
      time: magic.time, wind: magic.wind, bursts: magic.bursts,
      joint: {value:joint}, flow, unfurl, birth,
    },
    side: DoubleSide,
    vertexShader: /* glsl */ `
      uniform float time, wind, flow, unfurl, birth;
      uniform vec4 bursts[3];
      uniform vec3 joint;
      varying vec2 st;
      varying vec3 N, flash;
      ${BARK_MOTION}
      void main() {
        st=uv;
        N=normal;
        float leaf=step(1.5,uv.y);
        float t=uv.y-2.*leaf;
        float reach=mix(.64*t,.64+.36*t,leaf);
        float sway=unfurl*reach*reach;
        vec3 p=position+joint*barkMotion(flow);
        p.x+=.005*sway*sin(wind*1.7+time*1.3);
        p.z+=.007*sway*cos(13.*position.x+wind+time);
        flash=vec3(0.);
        for(int i=0;i<3;i++) {
          float age=time-bursts[i].w-barkTime(flow);
          if(age<-.1 || age>3.) continue;
          float first=1.-step(.01,abs(bursts[i].w-birth));
          float d=age-reach*mix(.54,1.61,first);
          flash+=bursts[i].rgb*exp(-d*d*22.);
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float unfurl;
      varying vec2 st;
      varying vec3 N, flash;
      void main() {
        vec3 n=normalize(N);
        float sun=dot(n,${SUN_DIRECTION});
        vec3 c;
        if(st.y<1.5) {
          float grain=.5+.5*cos(st.x*43.9823+st.y*4.);
          grain*=.74+.26*sin(st.x*119.38-st.y*7.);
          float young=smoothstep(.29,.98,st.y);
          vec3 wood=mix(vec3(.081,.042,.019),vec3(.38,.142,.026),st.y);
          c=mix(wood,vec3(.24,.38,.033),young*unfurl);
          c*=.33+.84*max(0.,sun)+.37*grain;
          c+=flash*(.061+.39*grain*grain);
        } else {
          float x=abs(2.*st.x-1.), t=st.y-2.;
          float branch=t*5.4-.83*x-.16*x*x;
          float rib=1.-smoothstep(.0,.052+fwidth(x),x);
          float vein=1.-smoothstep(.01,.047+.4*fwidth(branch),abs(fract(branch)-.5));
          float edge=smoothstep(.88,.99,x);
          float line=clamp(rib+.53*vein+edge*.8,0.,1.);
          vec3 green=mix(vec3(.064,.15,.008),vec3(.52,.68,.056),.18+.67*t+.15*x);
          c=mix(vec3(.41,.18,.026),green,unfurl)*(.69+.53*abs(sun)+.2*x);
          c+=vec3(1.,.67,.18)*(.46*line+.12*x*x);
          c+=flash*(.28+line);
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'First shoot';
  body.add(mesh);

  function fit(surface) {
    const hit = barkJoint(surface, BUD);
    mesh.visible = !!hit;
    if (!hit) return;
    mesh.position.copy(hit.point);
    joint.copy(hit.normal);
    flow.value = hit.flow;
  }
  fit(trunk);
  let start = Infinity, last = 0;
  return {
    fit,
    wake() {
      if (start < Infinity) return;
      birth.value = magic.time.value;
      start = birth.value + barkTime(flow.value);
    },
    update() {
      const age = min(2.05, magic.time.value-start);
      if (age <= last) return;
      last = age;
      unfurl.value = ease(.75,1.84,age);
      shape(age);
    },
  };
}
