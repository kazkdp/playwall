import {
  BufferAttribute, BufferGeometry, DataTexture, DoubleSide, DynamicDrawUsage, LinearFilter, LinearMipmapLinearFilter,
  Mesh, RepeatWrapping, ShaderMaterial, Vector3, Vector4,
} from '@iwsdk/core';
import { center, width, scroll, surface, LIP } from './race.js';
import { clipping } from './model.js';

// Pack a looping cell-edge distance field and two brush-like wave fields
// into a single small texture so the water costs two filtered samples.
function paint() {
  const size=128, pixels=new Uint8Array(size*size*4);
  const points=Array.from({length:64},(_,i)=>[.5+.34*Math.sin(i*45),.5+.36*Math.cos(i*73)]);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const u=x/size, v=y/size, a=u*Math.PI*2, b=v*Math.PI*2;
    const X=8*u+.24*Math.sin(2*b+a), Y=8*v+.25*Math.cos(a*3-b);
    let f=9, g=9;
    for (let j=Math.floor(Y)-1;j<=Math.floor(Y)+1;j++) for (let i=Math.floor(X)-1;i<=Math.floor(X)+1;i++) {
      const p=points[(i&7)+8*(j&7)];
      const d=(X-i-p[0])**2+(Y-j-p[1])**2;
      if (d<f) { g=f; f=d; } else if (d<g) g=d;
    }
    const n=(y*size+x)*4;
    pixels[n]=Math.max(0,1-5*(Math.sqrt(g)-Math.sqrt(f)))**2*255;
    pixels[n+1]=128+50*Math.cos(3*a+2*b)+48*Math.sin(3*b-a)+27*Math.sin(7*a+6*b);
    pixels[n+2]=128+64*Math.sin(5*b+Math.sin(3*a)*2)+61*Math.cos(3*a+6*b);
    pixels[n+3]=255;
  }
  const tx=new DataTexture(pixels,size,size);
  tx.wrapS=tx.wrapT=RepeatWrapping;
  tx.magFilter=LinearFilter; tx.minFilter=LinearMipmapLinearFilter; tx.generateMipmaps=true;
  tx.needsUpdate=true;
  return tx;
}

const vertexShader=`
  uniform float clock;
  varying vec2 lane;
  varying vec3 local;
  void main(){
    lane=uv;
    local=position;
    if(uv.y<.5) {
      local.y+=.0032*sin(local.x*26.+local.z*19.+clock*3.6)+.0017*cos(37.*local.z-clock*5.);
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
  }`;
const fragmentShader=`
  ${clipping}
  varying vec2 lane;
  uniform float clock, travel, finishLine, waiting;
  uniform vec4 boats[4];
  uniform vec3 impact, whirl;
  uniform sampler2D paint;
  void main(){
    windowClip();
    vec2 p=local.xz;
    float s=travel-p.y;
    if(lane.y>.5) {
      // Polished cobalt flume, pinstriping and glazed alternating coping.
      float t=lane.y;
      vec3 rail=mix(vec3(.008,.104,.19),vec3(.017,.42,.47),smoothstep(-.125,.025,local.y));
      if(t<2.2) rail*=.68;
      if(t>=2.2 && t<4.1){
        rail=mix(vec3(1.,.85,.59),vec3(.95,.075,.063),step(.5,fract(s*3.4)));
        rail*=.78+.21*sin((t-2.2)*1.65);
        rail*=.72+.28*smoothstep(.0,.024,abs(fract(s*6.8)-.5));
      }
      if(t>=4.1 && t<4.6 || t>5.25 && t<5.48) rail=vec3(1.,.52,.11);
      if(t>5.48) rail*=.65;
      gl_FragColor=vec4(rail,1.);
    } else {
      vec2 base=vec2(p.x,s);
      float T=clock*.052;
      vec3 a=texture2D(paint,base*vec2(1.04,1.5)+vec2(T,-T)).rgb;
      vec3 b=texture2D(paint,base*vec2(1.65,2.73)+vec2(-T*.56,-T*1.6)+a.gb*.043).rgb;
      float x=abs(lane.x);
      float caustic=.72*a.r+.5*b.r;
      vec2 tile=abs(fract((base+(b.gb-.5)*.013)*17.)-.5);
      float grout=smoothstep(.46,.50,max(tile.x,tile.y));
      vec3 sea=mix(vec3(.002,.254,.53),vec3(.015,.797,.727),.19+.35*a.g+.38*b.g+.23*x);
      sea+=vec3(.055,.11,.11)*grout+vec3(.14,.28,.18)*caustic;
      sea*=1.-.33*smoothstep(.76,.996,x);
      sea+=vec3(.03,.061,.098)*sin(floor(lane.x*7.)*12.+floor(s*7.)*7.);
      // Flowing flecks, froth at the spillways and specular facets.
      float streak=sin(77.*p.x+6.*a.g+4.*b.b)*.5+.5;
      float foam=smoothstep(.80,.93,(a.b+b.b)*.5);
      foam+=.72*smoothstep(.93,1.,x+.046*b.g)*(.4+a.b);
      foam+=.45*step(.96,streak)*smoothstep(.61,.98,b.g);
      foam+=smoothstep(.011,.068,local.y)*(.34+.72*b.b);
      vec2 h=p-impact.xy;
      float r=length(h);
      float wave=sin(186.*r-clock*22.)*.5+.5;
      foam+=impact.z*(1.-smoothstep(.015,.125,r))*(.26+.7*wave);
      for(int i=0;i<4;i++){
        vec2 q=p-boats[i].xy;
        float k=boats[i].z;
        float radius=length(q*vec2(1.,.84));
        sea*=1.-k*.64*(1.-smoothstep(.047,.098,radius));
        float halo=.074+.005*sin(10.*clock+float(i));
        foam+=k*(1.-smoothstep(.001,.009,abs(radius-halo+.009*(b.b-.5))))*(.39+a.b*.47);
        float tail=smoothstep(.01,.075,q.y)*(1.-smoothstep(.09,.42,q.y));
        float edge=abs(abs(q.x)-.051-.23*q.y+.014*(b.b-.5));
        foam+=tail*k*boats[i].w*(1.-smoothstep(.002,.029,edge))*(.56+b.g);
      }
      if(waiting>.5){
        vec2 mark=p-boats[0].xy-vec2(0.,.119);
        float ring=fract(clock*.81);
        float edge=abs(length(mark)-.061*ring);
        foam+=.83*(1.-ring)*(1.-smoothstep(.002,.011,edge));
      }
      vec2 swirl=p-whirl.xy;
      float rad=length(swirl);
      if(whirl.z>.5 && rad<.188) {
        float f=1.-smoothstep(.113,.188,rad);
        float arc=sin(rad*76.-3.*atan(swirl.y,swirl.x)+clock*6.);
        sea=mix(sea,vec3(.05,.13,.44),f*(1.-rad*3.5));
        foam+=f*smoothstep(.51,1.,arc)*(.53+.41*b.g);
      }
      // A gilded checker mosaic just before the festive finish posts.
      if(abs(s-finishLine)<.052){
        float checker=mod(floor((s-finishLine)*20.)+floor(20.*p.x+a.b*.11),2.);
        sea=mix(sea,mix(vec3(.012,.065,.13),vec3(.98,.97,.79),checker),.89);
      }
      vec3 color=mix(sea,vec3(.89,1.,1.),clamp(foam,0.,1.));
      color=mix(color,vec3(.08,.62,.74),smoothstep(1.4,3.3,-p.y));
      gl_FragColor=vec4(color,1.);
    }
    #include <colorspace_fragment>
  }`;

// Continuous extruded canal section, including the fascia facing the room.
// The rows move through course coordinates, with a fixed near edge.
const profile=[[0,-.126,1],[0,.014,2],[.009,.026,2.6],[.039,.026,3.85],[.049,.017,4.18],
  [.049,.006,4.67],[.049,-.106,5.15],[.046,-.119,5.53],[.039,-.127,6],[0,-.127,7]];
const ROWS=130, LANES=12, W=LANES+1+profile.length*2;

export function canal(parent,base) {
  const positions=new BufferAttribute(new Float32Array((ROWS+1)*W*3),3).setUsage(DynamicDrawUsage);
  const uv=new BufferAttribute(new Float32Array(positions.count*2),2);
  const geo=new BufferGeometry(), idx=[];
  for (let j=0;j<=ROWS;j++) {
    const row=j*W;
    for (let i=0;i<=LANES;i++) uv.setXY(row+i,i*2/LANES-1,0);
    for(let i=LANES+1;i<W;i++) uv.setXY(row+i,0,profile[(i-LANES-1)%profile.length][2]);
    if (!j) continue;
    for (let i=0;i<W-1;i++) {
      if (i===LANES || i===LANES+profile.length) continue;
      const n=row+i;
      idx.push(n-W,n-W+1,n,n,n-W+1,n+1);
    }
  }
  geo.setAttribute('position',positions); geo.setAttribute('uv',uv); geo.setIndex(idx);
  const boats=Array.from({length:4},()=>new Vector4()), impact=new Vector3(), whirl=new Vector3();
  const travel={value:0}, finishLine={value:0}, waiting={value:1}, tx=paint();
  const mat=new ShaderMaterial({vertexShader,fragmentShader,side:DoubleSide,
    uniforms:{...base,boats:{value:boats},impact:{value:impact},whirl:{value:whirl},travel,finishLine,waiting,paint:{value:tx}}});
  const water=new Mesh(geo,mat);
  water.frustumCulled=false;
  water.name='Painted spillway';
  parent.add(water);
  let lastCam;
  return {
    update(race,jet,models) {
      const cam=scroll(race);
      travel.value=cam; finishLine.value=race.course.length;
      waiting.value=race.phase==='ready'?1:0;
      impact.set(jet.x,jet.z,jet.on?1:0);
      whirl.z=0;
      for (const p of race.course.props) if (p.type==='vortex' && Math.abs(p.s-cam)<1.6) {
        whirl.set(center(race,p.s)+p.x*race.mirror,cam-p.s,1);
      }
      for (let i=0;i<4;i++) {
        const o=models[i].obj, d=race.ducks[i];
        boats[i].set(o.position.x,o.position.z,o.visible?o.scale.x*Math.max(.25,1-6*o.position.y):0,d?Math.min(1,d.v*2):0);
      }
      if (cam===lastCam) return;
      lastCam=cam;
      for (let j=0;j<=ROWS;j++) {
        const row=j*W, z=LIP-j*.028, s=cam-z, mid=center(race,s), w=width(race,s), y=surface(race,s);
        for (let i=0;i<=LANES;i++) positions.setXYZ(row+i,mid+w*(2*i/LANES-1),y,z);
        let n=row+LANES+1;
        for (let side=-1;side<=1;side+=2) for (const a of profile)
          positions.setXYZ(n++,mid+side*(w+a[0]),a[1]+Math.max(0,y-.002),z);
      }
      positions.needsUpdate=true;
    },
    dispose(){ tx.dispose(); },
  };
}
