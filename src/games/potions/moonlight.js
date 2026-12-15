// Pools of light on the known floor plane. Two moving layers of hand-drawn
// canopy gaps give the penumbra depth, with no camera feed or shadow map.
import {
  BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial, DoubleSide,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { HOME_FRAGMENT, HOME_VERTEX } from './room-garden.js';
import { GUST } from './breeze.js';

function canopy() {
  const tex=canvasTex(512,512,g=>{
    g.fillStyle='white';
    g.fillRect(0,0,512,512);
    g.fillStyle=g.strokeStyle='#131313';
    // Uneven clusters along tapering sprays. Blur only at generation time.
    for(let i=0;i<38;i++) {
      const a=i*2.399963;
      g.save();
      g.translate(256+252*Math.sin(a*7),256+245*Math.cos(a*3));
      g.rotate(a);
      g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(23,-51,3,-124);
      g.lineWidth=2.2; g.stroke();
      for(let j=0;j<9;j++) {
        const u=j/9;
        g.save();
        g.translate(46*u*(1-u)+3*u*u,-102*u-22*u*u);
        g.rotate((j%2 ? -1 : 1)*(.66+.41*Math.sin(a+j))-.37*u);
        const r=(1-.39*u)*(.95+.21*Math.cos(j*2+a));
        g.scale(r,r);
        g.beginPath(); g.moveTo(0,0);
        g.bezierCurveTo(-13,-10,-7,-27,0,-37);
        g.bezierCurveTo(5,-25,18,-13,0,0);
        g.fill();
        g.restore();
      }
      g.restore();
    }
    g.filter='blur(2.5px)';
    g.drawImage(g.canvas,0,0);
  });
  tex.anisotropy=2;
  return tex;
}

export function moonlight(room,space,magic) {
  const xyz=[], uv=[], index=[];
  const floor=magic.floorY.value+.001;
  const width=magic.wallSize.value.x;
  const far=space?.scanned ? Math.min(2.18,space.z1-.08) : 1.39;
  for(const side of [-1,1]) {
    const limit=space?.scanned ? (side<0 ? -space.x0 : space.x1)-.04 : width*.5+.78;
    const outer=Math.min(limit,width*.5+.92);
    const inner=Math.max(.055,width*.5-.79);
    if(outer-inner<.32 || far<.44) continue;
    const n=xyz.length/3;
    for(const v of [0,1]) for(const u of [0,1]) {
      xyz.push(side*(inner+(outer-inner)*u),floor,.03+(far-.03)*v);
      uv.push(u,v);
    }
    index.push(n,n+2,n+1,n+1,n+2,n+3);
  }
  if(!index.length) return;
  const geo=new BufferGeometry(), lace=canopy();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  const mat=new ShaderMaterial({
    uniforms:{...magic,lace:{value:lace}},side:DoubleSide,
    transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      ${HOME_VERTEX}
      varying vec2 st, floorPoint;
      void main(){
        st=uv;
        floorPoint=position.xz;
        gl_Position=gardenProjection(modelViewMatrix*vec4(position,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      ${GUST}
      varying vec2 st, floorPoint;
      uniform float time, wind, growth, season, focus, sunlight;
      uniform sampler2D lace;
      float pool(vec2 p) {
        return 1.-smoothstep(.03,1.,dot(p,p));
      }
      void main(){
        if(inHomeView()) discard;
        vec2 q=st;
        float phase=time*.28+floorPoint.x;
        float breeze=gustAt(vec3(floorPoint.x,0.,floorPoint.y));
        q.x+=.10*(q.y-.5)+.029*sin(phase);
        float beam=pool((q-vec2(.52,.44))*vec2(2.05,2.38))
          +.65*pool((q-vec2(.36,.71))*vec2(3.6,3.95))
          +.42*pool((q-vec2(.78,.27))*vec2(4.85,4.26));
        vec2 edge=smoothstep(vec2(0.),vec2(.11),min(st,1.-st));
        vec2 motion=vec2(.023*sin(phase)+.033*breeze+.014*wind,.014*cos(phase*1.6));
        vec2 uv=vec2(.5)+.77*(st-.5);
        if(floorPoint.x<0.) uv=vec2(1.-uv.y,uv.x);
        float a=texture2D(lace,uv+motion).r;
        float b=texture2D(lace,.91*uv.yx+.05-motion*.73,1.6).r;
        float ray=a*(.16+.84*b);
        float power=(.11+.19*season)*smoothstep(.06,.65,growth)*(1.-.48*focus);
        float opacity=power*edge.x*edge.y*beam*(.098+.902*ray);
        vec3 light=mix(vec3(.18,.46,1.),vec3(.69,.95,1.),ray);
        light=mix(light,vec3(1.,.79,.38),.42*sunlight);
        gl_FragColor=vec4(light,opacity);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new Mesh(geo,mat);
  mesh.name='Moonlight through the canopy';
  room.add(mesh);
  return lace;
}
