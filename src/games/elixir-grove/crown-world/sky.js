// The open sky above the treetop sea: gradient, sun and slow clouds.
// Everything stays inside the XR far plane (IWSDK default 200 m).
import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { CLIP, EYE, SKY } from './shared.js';

export function skyDome(root, u, eyeY) {
  const geo = new SphereGeometry(160, 32, 16);
  geo.translate(0, eyeY, 0);
  const mat = new ShaderMaterial({
    uniforms: u, side: BackSide, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vEye;
      void main(){
        vWorld=position;
        ${EYE}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: /* glsl */ `
      ${CLIP}
      ${SKY}
      void main(){
        if(hidden(vWorld)) discard;
        vec3 d=normalize(vWorld-vEye);
        vec3 c=skyAt(d);
        // Flat-bottomed fair-weather clouds above the far crowns.
        float h=max(d.y,0.);
        vec2 q=d.xz/(h+.09)*.9+vec2(time*.004,0.);
        float n=.6*noise(q)+.3*noise(q*2.3+4.1)+.1*noise(q*5.7);
        float band=smoothstep(.015,.08,h)*(1.-smoothstep(.28,.6,h));
        float cloud=smoothstep(.56,.78,n)*band;
        float lit=.55+.45*max(dot(normalize(vec3(q.x,0.,q.y)),vec3(sunDir.x,0.,sunDir.z)),0.);
        vec3 cc=mix(vec3(1.),sunCol*1.05,.25+.5*dusk)*mix(.8,1.06,lit);
        c=mix(c,cc,cloud*.85);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = 'Crown sky';
  mesh.renderOrder = -2;
  mesh.frustumCulled = false;
  root.add(mesh);
  return mesh;
}
