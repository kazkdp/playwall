// Impress the fitted wood into a small floor map once at load. R is contact,
// G is the local flow on the nearest root. No shadow pass or depth sampling.
import { DataTexture, LinearFilter, Mesh, PlaneGeometry, RGFormat, ShaderMaterial } from 'three';
import { BARK_TIME } from './pulse.js';

const SIZE = 192, SPAN = 3.6;
function imprint(geometry, data) {
  const {position, color} = geometry.attributes;
  const density = SIZE / SPAN;
  data.fill(0);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y > .21) continue;
    const x = SIZE * .5 - .5 + position.getX(i) * density;
    const z = SIZE * .5 - .5 - position.getZ(i) * density;
    const radius = (.125 + .4 * y) * density;
    const force = 255 * (1 - y / .21) ** 2;
    const flow = Math.round(255 * color.getX(i));
    const x0 = Math.max(0, Math.ceil(x - radius)), x1 = Math.min(SIZE - 1, x + radius);
    const z0 = Math.max(0, Math.ceil(z - radius)), z1 = Math.min(SIZE - 1, z + radius);
    for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) {
      const fall = 1 - ((x - k) ** 2 + (z - j) ** 2) / (radius * radius);
      if (fall <= 0) continue;
      const at = 2 * (j * SIZE + k), weight = force * fall * fall;
      if (weight > data[at]) {
        data[at] = weight;
        data[at + 1] = flow;
      }
    }
  }
}

export function createRootContact(body, magic, geometry) {
  const data = new Uint8Array(2 * SIZE * SIZE);
  const map = new DataTexture(data, SIZE, SIZE, RGFormat);
  map.magFilter = map.minFilter = LinearFilter;
  const material = new ShaderMaterial({
    uniforms: { contact: {value: map}, time: magic.time, bursts: magic.bursts },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 st;
      void main() {
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D contact;
      uniform vec4 bursts[3];
      uniform float time;
      varying vec2 st;
      ${BARK_TIME}
      void main() {
        vec2 root=texture2D(contact,st).rg;
        if(root.r<.01) discard;
        vec3 c=vec3(.009,.004,.002);
        for(int i=0;i<3;i++) {
          float since=time-bursts[i].w-barkTime(root.g);
          c+=bursts[i].rgb*.48*exp(-since*since*17.);
        }
        gl_FragColor=vec4(c,.47*root.r);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(SPAN, SPAN), material);
  mesh.name = 'Root contact';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = .003;
  body.add(mesh);
  function fit(trunk) {
    imprint(trunk, data);
    map.needsUpdate = true;
  }
  fit(geometry);
  return { fit, dispose: () => map.dispose() };
}
