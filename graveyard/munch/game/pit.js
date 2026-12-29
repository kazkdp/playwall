import {
  AlwaysStencilFunc,
  BackSide,
  CircleGeometry,
  CylinderGeometry,
  EqualStencilFunc,
  Group,
  Mesh,
  MeshBasicMaterial,
  ReplaceStencilOp,
  RingGeometry,
  ShaderMaterial,
} from 'three';

// The PlayWall window uses 64, the landscape 128. The opaque disc stamps
// 192 only where nearer objects haven't already covered the opening.
export const PIT_REF = 0xc0;
export function createPit(parent) {
  const root = new Group();
  parent.add(root);
  const cut = new Mesh(
    new CircleGeometry(1, 64).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: PIT_REF,
      stencilFunc: AlwaysStencilFunc,
      stencilZPass: ReplaceStencilOp,
    }),
  );
  const uniforms = { clock: { value: 0 }, pulse: { value: 0 } };
  const well = new Mesh(
    new CylinderGeometry(1, 0.68, 0.86, 64).translate(0, -0.43, 0),
    new ShaderMaterial({
      side: BackSide,
      uniforms,
      stencilWrite: true,
      stencilRef: PIT_REF,
      stencilFunc: EqualStencilFunc,
      vertexShader: `varying vec3 p;
      void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float clock,pulse;
      varying vec3 p;
      void main(){
        float d=-p.y/.86;
        float ripple=.5+.5*sin(d*31.-clock*3.+p.x*2.);
        vec3 c=mix(vec3(.012,.007,.043),vec3(.0006,.0004,.005),d);
        c+=vec3(.024,.025,.12)*ripple*ripple*(1.-d)*(.52+pulse);
        c+=vec3(.008,.12,.16)*(1.-smoothstep(.0,.12,d));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  const lip = new Mesh(
    new RingGeometry(0.975, 1.095, 64).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;
      void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float clock,pulse;varying vec2 p;
      void main(){
        float edge=abs(length(p)-1.);
        float gleam=.5+.5*sin(clock*3.+4.*p.x-2.*p.y);
        gl_FragColor=vec4(.15+gleam*.22,.81+gleam*.16,1.,(1.-smoothstep(.014,.084,edge))*(.74+.22*gleam+pulse*.1));
      }`,
    }),
  );
  cut.renderOrder = 3;
  well.renderOrder = 4;
  lip.renderOrder = 5;
  lip.position.y = 0.002;
  const wave = new Mesh(
    new RingGeometry(0.982, 1, 56).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0x80dfef, transparent: true, opacity: 0, depthWrite: false }),
  );
  wave.position.y = 0.001;
  root.add(cut, well, lip, wave);
  return (p, t) => {
    root.position.set(p.x, 0.003, p.z);
    const leap = p.hiccup || 0;
    const r = p.r * (1 + 0.087 * p.pulse + 0.086 * leap * Math.sin(leap * 12)),
      k = 0.038 * p.pulse * Math.sin(t * 26);
    const stretch = p.long || 0;
    root.rotation.y = p.yaw || 0;
    root.scale.set(r * (1 + k - 0.069 * stretch), 1, r * (1 - k + 0.28 * stretch));
    wave.visible = p.heavy > 0.04;
    if (wave.visible) {
      wave.scale.setScalar(1.04 + 0.59 * (1 - p.heavy));
      wave.material.opacity = p.heavy * 0.64;
    }
    uniforms.clock.value = t;
    uniforms.pulse.value = p.pulse;
    return root;
  };
}
