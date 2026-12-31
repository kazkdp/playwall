import { Data3DTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping } from 'three';
import { random,TAU } from './craft.js';

// Tileable volume, generated once for the four departure materials. Pack
// grain, cushion height, sun-facing slope and a second noise field together.
// Mips filter out the fine nap as the eye moves away or looks along a face.
export function mossVolume(){
  const rand=random(815),n=32,data=new Uint8Array(n*n*n*4);
  for(let i=0;i<data.length;i+=4){
    data[i]=rand()*256;
    data[i+2]=128;
    data[i+3]=rand()*256;
  }
  for(let j=0;j<760;j++){
    const x=rand()*n,y=rand()*n,z=rand()*n,r=1.45+rand()*1.72;
    for(let k=Math.ceil(z-r);k<=z+r;k++)
      for(let b=Math.ceil(y-r);b<=y+r;b++)
        for(let a=Math.ceil(x-r);a<=x+r;a++){
          const u=(a-x)/r,v=(b-y)/r,w=(k-z)/r;
          const h=1-u*u-v*v-w*w;
          const i=4*((a&31)+n*((b&31)+n*(k&31)));
          if(h*255>data[i+1]){
            data[i+1]=h*255;
            data[i+2]=128+117*(.72*v-.56*u+.38*w);
          }
        }
  }
  const field=new Data3DTexture(data,n,n,n);
  field.wrapS=field.wrapT=field.wrapR=RepeatWrapping;
  field.magFilter=LinearFilter;
  field.minFilter=LinearMipmapLinearFilter;
  field.generateMipmaps=true;
  field.needsUpdate=true;
  return field;
}

// Short, irregular velvet mounds. The dark rolled edge sinks into its
// support. A tighter second contour breaks up the skyline of the crown.
export function cushion(g,x,y,z,rx,ry,rz,phase,n=9){
  const base=g.parts.length,tint=.92+.12*Math.cos(phase);
  g.grid(n,3,(u,v,i,j)=>{
    const a=u*TAU,k=Math.sin(3*a+phase)+.54*Math.cos(5*a-phase);
    const r=[.69,1,.91,.56][j]*(1+.119*k);
    const h=[-.41,.035,.54,.87][j]+.124*k*r;
    g.vertex(x+rx*r*Math.sin(a),y+h*ry,z+rz*r*Math.cos(a),0xffffff,
      [.22,.48,.87,1.06][j]*(tint+.073*k));
  });
  const tip=g.parts.length,last=base+3*n;
  g.vertex(x,y+ry,z,0xffffff,1.15*tint);
  for(let i=0;i<n;i++)g.index.push(last+i,last+(i+1)%n,tip);
}

export const velvet=`
  uniform highp sampler3D growth;
  vec3 turf(vec3 p,vec3 n,float patchLight,float rim){
    vec4 bed=texture(growth,p*.57);
    vec4 pad=texture(growth,p*2.83+.027*bed.rag);
    vec4 nap=texture(growth,p*10.31+.021*pad.arg);
    float crest=.39*bed.g+.28*bed.r+.24*pad.g+.21*n.y;
    vec3 green=mix(vec3(.006,.053,.032),vec3(.061,.26,.043),smoothstep(.08,.64,crest));
    green=mix(green,vec3(.36,.557,.061),smoothstep(.45,1.03,crest+.09*nap.g));
    float pile=.29+.41*pad.b+.39*nap.b+.32*nap.g+.32*nap.r;
    vec3 tips=vec3(.14,.163,.031)*smoothstep(.56,.98,nap.g*.59+nap.a*.54);
    return (green*pile+tips)*(.77+.44*patchLight)+vec3(.14,.169,.046)*rim*(.3+nap.g);
  }
  vec3 granite(vec3 p,vec3 n,float sun,float pool,float hem){
    vec4 vein=texture(growth,p*.71);
    vec4 grit=texture(growth,p*4.13+.039*vein.arg);
    vec4 sand=texture(growth,p*13.8);
    float strata=p.y*37.+p.x*7.+p.z*12.+vein.g*1.7+grit.r*.48;
    float band=smoothstep(.87,1.,sin(strata));
    vec3 rock=mix(vec3(.137,.151,.171),vec3(.38,.362,.307),vein.a*.56+grit.g*.44);
    rock*=.59+.33*sand.r+.38*grit.a+.19*band;
    float lichen=smoothstep(.68,.79,.54*vein.g+.32*grit.r+.18*sand.g+.14*n.y);
    rock=mix(rock,vec3(.25,.34,.134)*(.6+.69*sand.a),lichen);
    float contact=smoothstep(-.018,.085,hem+.017*(grit.a-.5));
    rock=mix(rock*vec3(.16,.23,.19),rock,contact);
    return rock*(.44+.7*sun+.16*pool+.13*n.y);
  }
`;
