import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector4 } from 'three';
import { BRIDGE, DECK, course } from './course.js';

export const rng=seed=>()=>((seed=seed*16807%2147483647)/2147483647);

// Intersect the eye ray with the actual window, even for the boat's
// reflection, wake and lamp sprites. The trim hides the join at z = 0.
export const clip=`
 uniform vec2 size;
 uniform vec3 aperture;
 varying vec3 eye,wp;
 void edge(){
   vec2 uv=mix(eye.xy,wp.xy,eye.z/max(.001,eye.z-wp.z))/size;
   float a=uv.x/aperture.x;
   if(eye.z<=.01||abs(a)>1.||uv.y<-.5||uv.y>aperture.y-aperture.z*a*a) discard;
 }`;
export const localEye='eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;';

// Project the painting behind the end of the channel. Frame the pass
// over the deck ONCE, then both eyes see the same fixed landscape.
// The old texture was almost entirely above a standing player's view.
const distance=18;
export function vistaFrame({size,metric,aperture,level},head) {
  const scale=metric.value,w=size.value.x*scale.x,h=size.value.y*scale.y;
  const top=aperture.value.y*h;
  const eyeZ=head.z,eyeY=head.y;
  const deck=level.value*scale.y+DECK*scale.y;
  const ratio=eyeZ/(eyeZ+scale.z*BRIDGE);
  const deckY=eyeY+(deck-eyeY)*ratio;
  const rise=Math.min(.76*h,Math.max(.232*h,1.83*(top-deckY)));
  const span=Math.max(.728*w,2.15*rise);
  const zoom=1+distance*scale.z/eyeZ;
  // In the shortest openings the bridge may itself be cropped. Expose
  // lower slopes there. Keep extra room above the peaks for seated eyes.
  const centre=top-.394*rise+Math.min(.29*rise,Math.max(0,deckY+.13*h-top));
  return new Vector4(course(BRIDGE).x*scale.x*ratio*zoom,
    eyeY+(centre-eyeY)*zoom,span*zoom,rise*zoom);
}

// Project from the actual surface, so the distant banks can dissolve
// into the exact same brushstrokes as the mountain pass in either eye.
export const backdrop=`
      uniform sampler2D painting;
      uniform float paintingReady;
      uniform vec3 metric;
      uniform vec4 frame;
      vec3 landscapeAtEye(){
        vec2 farPoint=(wp.xy+(${distance.toFixed(1)}+wp.z)*(wp.xy-eye.xy)/max(eye.z-wp.z,.001))*metric.xy;
        vec2 offset=(farPoint-frame.xy)/frame.zw;
        // Soft shoulders continue the panorama outside the reference view.
        vec2 tail=max(abs(offset)-vec2(.365,.41),vec2(0.));
        vec2 room=vec2(.134,.089);
        vec2 uv=.5+sign(offset)*(abs(offset)-tail+room*tail/(room+tail));
        vec3 air=mix(vec3(.62,.78,.69),vec3(.36,.70,.94),smoothstep(.14,.98,uv.y));
        vec3 ink=texture2D(painting,uv).rgb;
        ink=mix(ink,vec3(.34,.69,.93),smoothstep(.45,.8,offset.y));
        return mix(air,ink,paintingReady);
      }`;

export function sky(parent,uniforms) {
  const frame=uniforms.frame;
  frame.value=vistaFrame(uniforms,{y:.15,z:1.2});
  const mat=new ShaderMaterial({
    uniforms,
    depthWrite:false,side:DoubleSide,
    vertexShader:`
      varying vec3 eye,wp;
      void main(){
        ${localEye}
        wp=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
        gl_Position.z=gl_Position.w*.999998;
      }`,
    fragmentShader:`
      ${clip}
      ${backdrop}
      void main(){
        edge();
        gl_FragColor=vec4(landscapeAtEye(),1.);
      }`,
  });
  const {x,y}=uniforms.size.value;
  const plane=new Mesh(new PlaneGeometry(x,y),mat);
  plane.name='Painted mountain pass';
  plane.renderOrder=-10;
  parent.add(plane);
  let framed=false;
  return eye=>{
    if(framed || !Number.isFinite(eye.y) || !(eye.z>.55 && eye.z<4)) return;
    frame.value.copy(vistaFrame(uniforms,eye));
    framed=true;
  };
}
