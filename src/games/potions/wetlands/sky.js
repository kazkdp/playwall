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
  const span=Math.max(.96*w,2.18*rise);
  const zoom=1+distance*scale.z/eyeZ;
  // In the shortest openings the bridge may itself be cropped. Expose
  // lower slopes there. Keep extra room above the peaks for seated eyes.
  const centre=top-.368*rise+Math.min(.29*rise,Math.max(0,deckY+.13*h-top));
  return new Vector4(course(BRIDGE).x*scale.x*ratio*zoom,
    eyeY+(centre-eyeY)*zoom,span*zoom,rise*zoom);
}

// A stationary panorama. Measure angles about the original lookout,
// never about the moving eye. Curving both axes keeps the high clouds
// and distant tree line readable when looking along the wall.
const backdrop=`
      uniform sampler2D painting;
      uniform float paintingReady;
      uniform vec3 metric;
      uniform vec4 frame;
      uniform float radius;
      vec3 landscapeAtEye(){
        vec2 hit=(wp.xy+${distance.toFixed(1)}*(wp.xy-eye.xy)/eye.z)*metric.xy;
        vec2 delta=hit-frame.xy;
        float side=delta.x/radius;
        float azimuth=atan(side);
        float arc=azimuth*radius/frame.z;
        float altitude=delta.y*inversesqrt(1.+side*side)/frame.w;
        // Continue the outer slopes upwards around the sides. Shear
        // the returning strip so the horizon never folds into a V.
        float shoulder=smoothstep(.29,.82,abs(arc));
        vec2 uv=vec2(.5+arc, .5+altitude-.32*shoulder);
        uv.x+=shoulder*(.11*uv.y-.06);
        vec3 air=mix(vec3(.39,.60,.40),vec3(.30,.65,.92),smoothstep(.01,.96,uv.y));
        vec3 ink=texture2D(painting,uv).rgb;
        float colour=smoothstep(0.,.12,uv.y)*(1.-smoothstep(.87,1.,uv.y));
        // A very narrow wall fitted from far away may subsequently
        // be viewed at arm's length. Fade before the pass can repeat.
        colour*=1.-smoothstep(.79,.98,abs(arc));
        return mix(air,ink,paintingReady*colour);
      }`;

export function sky(parent,uniforms) {
  const frame=uniforms.frame;
  frame.value=vistaFrame(uniforms,{y:.15,z:1.2});
  const radius={value:distance*uniforms.metric.value.z+1.2};
  const mat=new ShaderMaterial({
    uniforms:{...uniforms,radius},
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
    radius.value=distance*uniforms.metric.value.z+eye.z;
    framed=true;
  };
}
