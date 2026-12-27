import {
  Mesh,
  PlaneGeometry,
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
export function meadow(mound, animals, t) {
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
  for (const a of animals) {
    if (a.ripple > 0) {
      const r = 1 - a.ripple;
      for (let i = 0; i < 10; i++) {
        const u = i * 0.62832;
        mound(
          i % 2 ? 4 : 6,
          a.slotX + 0.115 * r * Math.cos(u),
          a.slotY + 0.18 * r * Math.sin(u),
          -0.009,
          0.011 * a.ripple,
          0.019 * a.ripple,
          0.006,
        );
      }
    }
  }
}
