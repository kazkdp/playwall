import { DataTexture, DynamicDrawUsage, InstancedMesh, Matrix4, SRGBColorSpace, Vector4 } from '@iwsdk/core';
import { colors } from './cast.js';
import { lacquer, turn } from './craft.js';

export const CAPACITY=12;

// One entry per unit, plus the start of each catch. Equal-colour neighbours
// still represent separate ghosts when a cork comes loose.
export function load(){
  return {units:0,kinds:new Uint8Array(CAPACITY*2),starts:new Uint8Array(CAPACITY*2)};
}

export function addJuice(tank,g) {
  const start=tank.units;
  tank.units+=g.thief?3:g.role.juice;
  tank.kinds.fill(g.kind,start,tank.units);
  tank.starts.fill(0,start,tank.units);
  tank.starts[start]=1;
}

export function pour(from,to,n=Math.min(CAPACITY,from.units)) {
  to.units=n;
  for(let i=0;i<n;i++){
    to.kinds[i]=from.kinds[i];
    to.starts[i]=from.starts[i];
  }
  from.kinds.copyWithin(0,n,from.units);
  from.starts.copyWithin(0,n,from.units);
  from.units-=n;
  if(from.units) from.starts[0]=1;
}

// Nearest texels keep every stripe crisp. The same curved surface carries
// blinking faces, so the eyes can't poke out of the glass during a slosh.
export function liquid(parent,cast,base,count) {
  const data=new Uint8Array(4*CAPACITY*count);
  const stripes=new DataTexture(data,CAPACITY,count);
  stripes.colorSpace=SRGBColorSpace;
  const b=cast();
  b.light=.83;b.gloss=.42;
  b.add(turn([[.86,0],[.99,.08],[1,.94],[.96,1],[.001,1]],20),0xffffff,0,0,0);
  const pose=new Vector4();
  const material=lacquer({...base,pose:{value:pose},stripes:{value:stripes}},{
    cross:true,varyings:'varying vec4 juice; uniform sampler2D stripes;',
    motion:`
      float row=float(gl_InstanceID);
      juice=vec4(p.xy,p.z,row);
      p.y+=p.y*dot(p.xz,pose.xy);
      p=(instanceMatrix*vec4(p,1.)).xyz;
    `,
    surface:`
      float row=round(juice.w);
      float level=min(.9999,juice.y);
      vec4 top=texelFetch(stripes,ivec2(0,int(row)),0);
      float units=round(top.a*255.);
      float band=level*units;
      vec4 dye=texelFetch(stripes,ivec2(int(band),int(row)),0);
      c=c*dye.rgb+rim*vec3(.22,.38,.45)+.22*pow(high,35.);
      c+=.105*smoothstep(.88,1.,fract(band))*step(.5,dye.a);
      if(juice.z>.21 && juice.y<.99) {
        float pairs=min(${count===1?'3.':'2.'},ceil(units/5.));
        float id=min(pairs-1.,floor(juice.y*pairs));
        float a=clock+id*8.2+row*1.79;
        float blink=1.-.93*smoothstep(.984,1.,cos(a*2.26));
        vec2 q=vec2(juice.x-.28*sin(a*1.7),
                    (juice.y*pairs-id-.5-.076*cos(a*3.))/blink);
        q.x=(abs(q.x)-.187)*1.52;
        float edge=length(q);
        c=mix(c,vec3(1.,.98,.84),1.-smoothstep(.221,.255,edge));
        q.x-=sign(juice.x-.28*sin(a*1.7))*.07*sin(2.65*a);
        q.y-=.045*cos(2.*a);
        c=mix(c,vec3(.027,.012,.088),1.-smoothstep(.114,.141,length(q)));
        c+=1.-smoothstep(.026,.052,length(q-vec2(.034,.05)));
      }
    `,
  });
  const mesh=new InstancedMesh(b.geometry(),material,count),m=new Matrix4();
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled=false;
  parent.add(mesh);
  function set(i,source,x,y,z,r,h,fraction=1) {
    const units=Math.min(CAPACITY,source.units);
    m.makeScale(r,h*fraction*units/CAPACITY,r).setPosition(x,y,z);
    if(!units || !fraction) m.makeScale(0,0,0);
    mesh.setMatrixAt(i,m);
    mesh.instanceMatrix.needsUpdate=true;
    for(let j=0;j<units;j++){
      const c=colors[source.kinds[j]],k=(i*CAPACITY+j)*4;
      const alpha=j?source.starts[j]:units;
      if(data[k]===(c>>16) && data[k+1]===((c>>8)&255) && data[k+2]===(c&255) && data[k+3]===alpha) continue;
      data[k]=c>>16;data[k+1]=c>>8;data[k+2]=c;data[k+3]=alpha;
      stripes.needsUpdate=true;
    }
  }
  return {set,pose,dispose(){mesh.dispose();stripes.dispose();}};
}
