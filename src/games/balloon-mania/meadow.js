import {
  Mesh,
  PlaneGeometry,
  TorusGeometry,
  ShaderMaterial,
  AlwaysStencilFunc,
  EqualStencilFunc,
  ReplaceStencilOp,
} from '@iwsdk/core';

// The opening is the sky. Write only our own bit, leave depth free for the
// recessed layer and keep the room and the frame independent of this test.
export function windowSky(w, h) {
  const sky = new Mesh(
    new PlaneGeometry(w, h),
    new ShaderMaterial({
      stencilWrite: true,
      stencilRef: 0x80,
      stencilWriteMask: 0x80,
      stencilFunc: AlwaysStencilFunc,
      stencilZPass: ReplaceStencilOp,
      depthTest: false,
      depthWrite: false,
      uniforms: { aspect: { value: h / w } },
      vertexShader: `
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      varying vec2 st;
      uniform float aspect;
      void main(){
        vec2 q=(abs(st-.5)-.5)*vec2(1.,aspect)+.077;
        if(length(max(q,0.))>.066) discard;
        vec3 sky=mix(vec3(.74,1.,.91),vec3(.038,.34,.94),smoothstep(.16,1.08,st.y));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.renderOrder = -90;
  return sky;
}

export function inside(material) {
  return Object.assign(material, {
    stencilWrite: true,
    stencilRef: 0x80,
    stencilFuncMask: 0x80,
    stencilWriteMask: 0,
    stencilFunc: EqualStencilFunc,
  });
}

// These pieces share the small mesh used for distant animals. Dimensions
// are fractions of the window except for depth, which is in metres.
export function meadow(mound, t, ring, pull) {
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.332 + 0.056 * Math.sin(t * 0.28 + i);
    for (let j = -1; j <= 1; j++)
      mound(
        4,
        x + j * 0.054,
        0.13 + 0.07 * Math.sin(i * 4 + t * 0.46),
        -0.46,
        0.068,
        j ? 0.039 : 0.071,
        0.031,
      );
  }
  mound(0, -0.32, -0.46, -0.43, 0.79, 0.55, 0.065);
  mound(1, 0.38, -0.41, -0.37, 0.68, 0.46, 0.051);
  mound(2, 0, -0.75, -0.32, 1.3, 0.57, 0.053);
  for (const i of [-1, 1]) {
    const x = 0.443 * i;
    mound(8, x, -0.21, -0.295, 0.019, 0.235, 0.014);
    mound(1, x, -0.014, -0.281, 0.073, 0.144, 0.053);
    mound(0, x + i * 0.032, 0.025, -0.251, 0.048, 0.098, 0.037);
  }
  mound(2, 0, -0.773, -0.09, 1.1, 0.398, 0.047);
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * 0.086,
      y = -0.41 + 0.009 * Math.sin(i * 2);
    const sway = 0.22 * Math.sin(t * 2 + i);
    for (const j of [-1, 1]) mound(7, x + j * 0.014, y, -0.058, 0.007, 0.043, 0.006, sway + j * 0.59);
    if (i % 2) continue;
    for (let j = 0; j < 5; j++) {
      const a = 1.257 * j + sway;
      mound(i % 4 ? 4 : 5, x + 0.009 * Math.sin(a), y + 0.018 * Math.cos(a), -0.046, 0.006, 0.012, 0.006, -a);
    }
    mound(6, x, y, -0.036, 0.008, 0.014, 0.005);
  }
  // A single stream of lights spirals towards the centre of the hoop.
  if (pull > 0)
    for (let i = 0; i < 12; i++) {
      const u = (t * 1.7 + i / 12) % 1;
      const angle = i * 2.4 + u * 1.2;
      const d = ring.radius * (0.87 - u * 0.8);
      const size = ring.radius * 0.052 * Math.sin(Math.PI * u) * pull;
      if (size < 0.0001) continue;
      mound(
        i % 2 ? 4 : 6,
        (Math.cos(angle) * d) / ring.w,
        (ring.y + Math.sin(angle) * d) / ring.h,
        -0.01 - u * 0.18,
        size / ring.w,
        size / ring.h,
        size,
      );
    }
}

export function magneticRing(ring) {
  const hoop = new Mesh(
    new TorusGeometry(ring.radius, ring.radius * 0.115, 10, 64),
    new ShaderMaterial({
      uniforms: { time: { value: 0 }, pull: { value: 0 } },
      vertexShader: `
      varying vec2 st;
      varying vec3 n;
      void main(){
        st=uv; n=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 st;
      varying vec3 n;
      uniform float time,pull;
      void main(){
        vec3 N=normalize(n);
        float dash=smoothstep(.56,.83,cos(50.26548*st.x-time*3.));
        vec3 base=mix(vec3(1.,.34,.016),vec3(1.,.85,.16),.5+.5*N.y);
        vec3 c=base*(.32+.68*max(N.z,0.));
        c=mix(c,vec3(.05,.83,1.),smoothstep(.29,.34,st.y));
        c+=vec3(1.,.94,.63)*smoothstep(.94,.99,N.z)*(.23+.7*dash);
        c+=vec3(.12,.42,.35)*pull;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  hoop.position.set(0, ring.y, ring.z);
  return hoop;
}
