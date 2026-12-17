// The meadow, masonry, shrubs, stems and rock ledges share one indexed
// draw. The brushwork is bound to the land, including on the steep banks.
import {DoubleSide,Float32BufferAttribute,Mesh,ShaderMaterial} from 'three';
import { Paint } from './paint.js';
import { backdrop,clip,localEye } from './sky.js';
import { GUST } from '../breeze.js';

export const INK=0, FIELD=1, STONE=2, LEAVES=3;
const {sin,cos,max}=Math;

export class Landscape extends Paint {
  wash=[];
  paper=FIELD;
  // Map a patch of the sheet to a clump or ledge in local coordinates.
  patch(kind,[x,y,z],rx,ry,rz,seed) {
    this.paper=kind;
    this.x=x;this.y=y;this.z=z;
    this.s=.47+.22*sin(seed);
    this.rx=rx;this.ry=ry;this.rz=rz;
  }
  pt(p,col,light=1,bend=0) {
    const i=super.pt(p,col,light);
    const [x,y,z]=p;
    let u=0,v=0;
    if(this.paper===FIELD) {
      u=.47+.36*x-.065*z+.032*sin(3*x+5*z);
      v=.13-.39*z+.24*y+.039*cos(5*x-z);
    } else if(this.paper>=STONE) {
      const leaf=this.paper===LEAVES;
      u=this.s+(leaf?.115:.188)*(x-this.x)/this.rx+.024*(z-this.z)/this.rz;
      const slope=.74*(y-this.y)/this.ry-.58*(z-this.z)/this.rz;
      v=(leaf?.5:.8333)+.137*Math.tanh(1.4*slope);
    }
    this.wash.push(u,v,this.paper,bend);
    return i;
  }

  // Contact and short cast shadows, baked into the terrain when it's
  // built. Also used on the water below the lip of a rock or crossing.
  shade(sites,end=this.xyz.length) {
    // Restrict each row to the shadows it can actually receive.
    const bands=new Map();
    for(const site of sites) {
      const last=Math.floor(site.z+site.rz);
      for(let j=Math.floor(site.z-site.rz);j<=last;j++) {
        if(!bands.has(j)) bands.set(j,[]);
        bands.get(j).push(site);
      }
    }
    for(let i=0;i<end;i+=3) {
      const x=this.xyz[i],z=this.xyz[i+2];
      const band=bands.get(Math.floor(z));
      if(!band) continue;
      let shade=0;
      for(const s of band) {
        if(Math.abs(x-s.x)>s.rx || Math.abs(z-s.z)>s.rz) continue;
        const d=((x-s.x)/s.rx)**2+((z-s.z)/s.rz)**2;
        if(d<1) shade=max(shade,s.dark*(1-d)**2);
      }
      this.rgb[i]*=1-shade;
      this.rgb[i+1]*=1-.83*shade;
      this.rgb[i+2]*=1-.48*shade;
    }
  }
}

export function installLandscape(parent,b,params,soil) {
  const g=b.geo();
  g.setAttribute('wash',new Float32BufferAttribute(b.wash,4));
  const m=new ShaderMaterial({side:DoubleSide,uniforms:{...params,soil:{value:soil}},
    vertexShader:`
      ${GUST}
      uniform vec3 metric,soil;
      uniform vec4 junction;
      uniform float clock,wind,time;
      attribute vec3 dye;
      attribute vec4 wash;
      varying vec3 wp,eye,col;
      varying vec4 brush;
      flat out int kind;
      void main(){
        ${localEye}
        wp=position;
        vec3 p=wp*metric;
        col=dye;
        if(wash.w>0.) {
          float gust=gustAt(p);
          float sway=.043*sin(17.*position.x+7.*position.z+1.62*clock)+.15*wind+.36*gust;
          wp.x+=wash.w*sway;
          col*=1.+.16*gust;
        }
        kind=int(wash.z);
        vec3 offset=p-soil;
        float flash=(1.-smoothstep(.0,1.34,time-junction.w))*max(0.,1.-37.*dot(offset,offset));
        brush=vec4(wash.xy,smoothstep(4.6,12.5,-wp.z),flash);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`
      ${clip}
      ${backdrop}
      uniform sampler2D meadow,swatches;
      uniform float meadowReady,swatchesReady;
      uniform vec4 junction;
      varying vec3 col;
      varying vec4 brush;
      flat in int kind;
      void main(){
        if(wp.z<=0.) edge();
        vec3 pigment=col;
        if(kind==${FIELD}) {
          vec3 grass=texture2D(meadow,brush.xy).rgb;
          pigment*=mix(vec3(.42,.61,.26),grass,meadowReady);
        } else if(kind>=${STONE}){
          vec3 base=kind==${LEAVES} ? vec3(.23,.47,.24) : vec3(.76,.68,.53);
          pigment*=mix(base,texture2D(swatches,brush.xy).rgb,swatchesReady);
        }
        pigment+=junction.rgb*.46*brush.w;
        vec3 air=mix(vec3(.43,.69,.73),vec3(.68,.81,.74),brush.z);
        pigment=mix(pigment,air,.72*brush.z);
        if(kind==${FIELD} && wp.z< -8.4) {
          float farBank=smoothstep(8.4,11.86,-wp.z);
          pigment=mix(pigment,landscapeAtEye(),farBank);
        }
        gl_FragColor=vec4(pigment,1.);
      }`,
  });
  const mesh=new Mesh(g,m);
  mesh.name='Glassvine meadow and stone crossing';
  parent.add(mesh);
}
