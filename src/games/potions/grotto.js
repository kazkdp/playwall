import {
  DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh,
  RepeatWrapping, ShaderMaterial,
} from 'three';
import { ORCHARD_SPILL } from './oak-material.js';
import { caveLayout, grottoStone } from './grotto-shape.js';

// Small repeatable mineral grain. Object-space projection means there is
// no seam, separate cave texture, or sliding detail as the viewer moves.
function grain() {
  const size=256, pixels=new Uint8Array(size*size*4);
  let seed=931;
  const field=Float32Array.from({length:size*size},()=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  });
  function noise(x,y,n) {
    const k=size/n, i=Math.floor(x/k), j=Math.floor(y/k);
    const a=x/k-i,b=y/k-j, u=a*a*(3-2*a),v=b*b*(3-2*b);
    const l=i*size,r=(i+1)%n*size, t=(j+1)%n;
    return (field[l+j]*(1-u)+field[r+j]*u)*(1-v)+(field[l+t]*(1-u)+field[r+t]*u)*v;
  }
  for(let j=0,i=0;j<size;j++) for(let x=0;x<size;x++,i+=4) {
    pixels[i]=255*(.53*noise(x,j,8)+.26*noise(x,j,16)+.21*noise(x,j,32));
    pixels[i+1]=255*(.46*noise(x,j,32)+.31*noise(x,j,64)+.23*noise(x,j,128));
    pixels[i+2]=255*field[i/4];
    pixels[i+3]=255;
  }
  const map=new DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

// Evaluate in eye space per fragment so straddling triangles survive
// the plane on either side of a stereo pair.
export const PORTAL_CLIP=`
  if(p.z<=.0005) {
    vec2 hit=mix(eye.xy,p.xy,eye.z/max(.0001,eye.z-p.z));
    if(eye.z<=0. || any(greaterThan(abs(hit),.5*wallSize))) discard;
    // The back seal spans the whole wall. Reveal only a chipped arch at
    // its upper edge. Both stone passes use the same plane in each eye.
    vec2 q=2.*hit/wallSize;
    float sideBreak=abs(fract(q.y*5.1+.13*q.x)-.5);
    if(abs(q.x)>.969+.042*sideBreak) discard;
    if(hit.y>0.) {
      float x2=q.x*q.x;
      vec2 chip=abs(fract(vec2(3.7,9.6)*q.x+vec2(.19,.31))-.5);
      float arch=.939-.28*x2*x2-.18*x2*x2*x2+dot(chip,vec2(.072,.037));
      if(q.y>arch) discard;
    }
  }
`;

export function createGrotto(room,w,h,space,magic) {
  const fit=caveLayout(w,h,space);
  const geo=grottoStone(w,h,space,magic.home.value,fit);
  const tile=grain();
  const mat=new ShaderMaterial({
    side:DoubleSide, uniforms:{...magic,grain:{value:tile}},
    vertexShader:`
      ${ORCHARD_SPILL}
      attribute vec2 stone;
      varying vec2 mineral;
      varying vec3 eye,p,n,spill;
      void main() {
        p=position;
        spill=reflectedSap(p);
        n=normal;
        mineral=stone;
        eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform vec2 wallSize;
      uniform vec3 heartCentre,nectarLight;
      varying vec2 mineral;
      varying vec3 eye,p,n,spill;
      void main() {
        // Only the part behind the wall needs the portal. Project this
        // eye's ray to the wall plane, including on a straddling triangle.
        ${PORTAL_CLIP}
        vec3 normal=normalize(n+.0001);
        if(dot(normal,eye-p)<0.) normal=-normal;
        vec3 w=normal*normal;
        w*=w;
        w/=max(.001,w.x+w.y+w.z);
        vec3 q=p*1.83;
        vec3 tex=w.x*texture2D(grain,q.zy).rgb+w.y*texture2D(grain,q.xz).rgb+w.z*texture2D(grain,q.xy).rgb;
        // Keep broad slate planes distinct while softening their edges.
        vec3 face=cross(dFdx(p),dFdy(p));
        face*=inversesqrt(max(dot(face,face),1.e-18));
        normal=normalize(normal+.38*face*sign(dot(normal,face)));
        float lamina=sin(147.*p.y+18.*p.x+11.*p.z+6.*tex.r+1.3*tex.g);
        float key=max(0.,dot(normal,vec3(-.39,.76,.52)));
        float bounce=max(0.,dot(normal,vec3(.83,.27,.46)));
        float light=.26+.72*key+.21*bounce;
        float tooth=.56+.44*tex.r+.27*tex.g+.13*tex.b+.052*lamina;
        vec3 rock=mix(vec3(.045,.052,.073),vec3(.148,.175,.185),tex.r);
        float green=normal.y*.53+tex.r*.68+tex.g*.29+tex.b*.12+.11*lamina;
        float coat=smoothstep(.65,.91,green*min(1.,mineral.y));
        vec3 moss=mix(vec3(.024,.061,.017),vec3(.21,.34,.037),tex.g*tex.g+.16*tex.b);
        vec3 colour=mix(rock,moss,coat)*tooth*mineral.x;
        // Darken crevices between roomside slabs at their actual depth.
        colour*=.69+.31*smoothstep(-.016,.082,p.z);
        float depth=max(0.,-p.z);
        vec3 falloff=mix(vec3(1.),vec3(.33,.46,.67),smoothstep(.0,.48,depth));
        vec3 lamp=vec3(abs(p.x)-.4*wallSize.x,p.y-.39*wallSize.y,p.z-.119);
        vec3 heart=p-heartCentre;
        vec3 fire=vec3(1.3,.54,.15)*max(0.,1.-dot(lamp,lamp)*13.);
        fire+=nectarLight*max(0.,1.-dot(heart,heart)*14.)*2.;
        colour*=light*falloff+fire;
        colour+=spill*(.056+.17*tooth);
        // Exposed shale keeps a pale broken edge above a dark cleft.
        float ledge=smoothstep(.81,.99,lamina)*smoothstep(.41,.7,tex.g);
        colour+=vec3(.039,.043,.052)*ledge*key*(1.-coat);
        colour*=.42+.58*smoothstep(0.,.081,p.y+.5*wallSize.y);
        colour*=1.-smoothstep(.05,1.34,depth);
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`,
  });
  const stone=new Mesh(geo,mat);
  stone.name='Slate grotto';
  room.add(stone);
  return {geo,stone,fit,anchors:fit.anchors,dispose(){tile.dispose();}};
}
