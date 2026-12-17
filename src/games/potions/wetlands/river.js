import {DoubleSide,Float32BufferAttribute,Mesh,ShaderMaterial} from 'three';
import {clip,localEye} from './sky.js';
import {Landscape,INK,veinLight} from './pigment.js';
import {course,INLET,BRIDGE,DECK,DECK_DROP,ARCH_RADIUS,ARCH_RISE,SPRING_LINE,EXIT} from './course.js';

// Share stations with both banks, including the disappearing turn past
// the arch. The wet edge is buried under the turf at every station.
export const rows=88;
export const depth=t=>INLET+(EXIT+.34-INLET)*t;
export function grid(b,m,n,point) {
  for(let j=0;j<=n;j++) for(let i=0;i<=m;i++) {
    const a=point(i/m,j/n);
    if(i && j) b.idx.push(a-m-2,a-m-1,a,a-m-2,a,a-1);
  }
}

export function river(parent,params,shadows,shore) {
  const b=new Landscape(),bed=[];
  b.paper=INK;
  let run=0,previous=course(depth(0)).x;
  grid(b,12,rows,(u,t)=>{
    const d=depth(t),{x,width}=course(d);
    // Unroll the current along the bend. Keep the bed in world space
    // and measure the shallows from the actual lip of the low meadow.
    if(u===0 && t>0) {
      run+=Math.hypot(x-previous,depth(1/rows)-depth(0));
      previous=x;
    }
    // Extend a submerged skirt under both banks. The visible shore
    // is the intersection with the slope, never a mesh boundary.
    const px=x+(2*u-1)*(width+.21);
    bed.push((px-x)/width,run,d-shore(px));
    return b.pt([px,params.level.value,-d],0xffffff);
  });
  b.shade(shadows);
  const g=b.geo();
  g.setAttribute('bed',new Float32BufferAttribute(bed,3));
  const m=new ShaderMaterial({side:DoubleSide,uniforms:params,
    vertexShader:`
      attribute vec3 dye,bed;
      varying vec3 wp,eye,shade,stream,contact;
      varying vec2 arch,paper;
      varying float sunOffset;
      varying vec3 reflected;
      ${veinLight}
      uniform vec2 sunset;
      uniform vec4 crossing;
      uniform mat4 hull;
      void main(){
        ${localEye}
        wp=position;
        stream=bed;
        shade=dye;
        float d=-wp.z;
        // Sight each eye along the same ray as the painted sun.
        sunOffset=wp.x-mix(eye.x,sunset.x,(d+eye.z)/(sunset.y+eye.z));
        // Carry the pulse across the shallows and follow the bells uphill.
        float t=clamp((d-crossing.y)/max(.1,crossing.w-crossing.y),0.,1.);
        float lag=mix(.20,.42,t)+.177*max(0.,d-crossing.w);
        float trail=1.-smoothstep(.0,.49,abs(wp.x-mix(crossing.x,crossing.z,t)));
        trail=mix(trail,smoothstep(.46,.94,-bed.x),smoothstep(crossing.w-.18,crossing.w+.12,d));
        trail*=smoothstep(crossing.y-.14,crossing.y+.04,d)*(1.-smoothstep(6.8,7.45,d));
        reflected=sap(lag)*trail;
        // Turn the stationary wash in the shade beneath the arch.
        float sheet=min(d,2.*${BRIDGE}-d);
        paper=vec2(.47+.115*wp.x+.115*bed.x,
          .026+.043*(sheet-${INLET})+.009*sin(3.4*wp.x+2.*d));

        // Extend the eye-to-water ray to the bridge plane. Its height
        // below the surface gives the reflected courses of stone.
        float reach=(${BRIDGE}-d)/max(.01,eye.z+d);
        arch=vec2((wp.x+(wp.x-eye.x)*reach-${course(BRIDGE).x})/${ARCH_RADIUS},
          (eye.y-wp.y)*reach);

        // Anchor the hull with soft contact, even when the water is still.
        vec2 delta=wp.xz-hull[3].xz,fwd=hull[0].xz/1.28;
        float scale2=dot(fwd,fwd);
        contact=vec3(vec2(dot(delta,fwd),dot(delta,vec2(-fwd.y,fwd.x)))*
          vec2(1.78,4.65)/max(.02,scale2),scale2);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`
      ${clip}
      uniform sampler2D swatches,detail;
      uniform float clock,swatchesReady;
      uniform vec3 ferry,drink;
      varying vec3 shade,stream,contact;
      varying vec2 arch,paper;
      varying float sunOffset;
      varying vec3 reflected;
      void main(){
        edge();
        float d=-wp.z,u=stream.x;
        float stones=texture2D(detail,wp.xz*vec2(.62,.53)).r-.502;
        float side=smoothstep(.46,.99,abs(u)+.13*stones);
        float nearLip=1.-smoothstep(.0,.72,stream.z+.12*stones);
        float shoal=max(side,nearLip);
        vec3 water=texture2D(swatches,paper).rgb;
        // Leave the centre a quiet blue. Limestone and green reflected
        // light come through in the shallows, under the fixed bank shade.
        vec3 base=mix(vec3(.12,.51,.55),water,swatchesReady);
        base=mix(base,vec3(.105,.435,.51),.31-.25*shoal);
        base+=shoal*(vec3(.118,.089,-.016)+stones*vec3(.67,.47,.21));
        base=mix(base,vec3(.077,.315,.28),side*.38);

        base=base*vec3(.63,.65,.81)+vec3(.032,.02,.063);

        // Constant u follows a streamline. Subtract phase so both
        // sets of strokes travel towards increasing distance, with
        // the loaded skiff. Quiet the shallows against the bank.
        vec2 flow=vec2(.91*u,.36*stream.y+.065*u*u);
        float a=texture2D(detail,flow+vec2(0.,-.056*clock)).g-.502;
        float b=texture2D(detail,flow*vec2(1.47,1.89)+vec2(.4,-.082*clock)).g-.502;
        float ripple=(a+.61*b)*(1.-.72*shoal);
        float glint=smoothstep(.112,.365,ripple);
        // Broken ochre reflection in front of the stone arch. The
        // shaded underside and its shadow on the bed remain separate.
        float x=arch.x+.11*ripple,h=arch.y+.21*ripple;
        float top=${DECK}-${DECK_DROP}*x*x;
        float bottom=${SPRING_LINE}+${ARCH_RISE}*sqrt(max(0.,1.-x*x));
        float bridge=(1.-smoothstep(.96,1.13,abs(x)))*smoothstep(.025,.12,h);
        float rim=1.-smoothstep(.024,.11,abs(h-top));
        float stone=smoothstep(bottom-.07,bottom+.025,h)*(1.-smoothstep(top,top+.08,h));
        base=mix(base,vec3(.72,.64,.42),bridge*(.29*stone+.19*rim));
        float sun=abs(sunOffset+.58*ripple+.16*stones);
        float path=1.-smoothstep(.035,.69,sun);
        base+=vec3(.12,.135,.149)*ripple+vec3(.29,.34,.39)*glint*(1.-.65*shoal);
        base+=vec3(1.,.59,.18)*path*(.24+.83*smoothstep(-.018,.22,ripple));
        base+=reflected*(.43+.77*glint+.52*ripple);
        float edgeShade=max(smoothstep(.86,1.03,abs(u)),1.-smoothstep(.0,.24,stream.z));
        base*=shade*mix(vec3(1.),vec3(.46,.62,.65),edgeShade);
        base*=1.-.59*contact.z*max(0.,1.-dot(contact.xy,contact.xy));
        base+=drink*max(0.,1.-length(wp.xz-ferry.xz)*2.)*.27;
        vec3 air=vec3(.63,.46,.55);
        gl_FragColor=vec4(mix(base,air,.87*smoothstep(5.,12.,d)),1.);
      }`,
  });
  const mesh=new Mesh(g,m);
  mesh.name='Glassvine river';
  parent.add(mesh);
}
