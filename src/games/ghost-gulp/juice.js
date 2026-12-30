import { Vector4 } from '@iwsdk/core';
import { lacquer, turn } from './craft.js';

export function liquid(parent,cast,base) {
  const b=cast();
  b.light=.83;b.gloss=.42;
  b.add(turn([[.86,0],[.99,.08],[1,.94],[.96,1],[.001,1]],20),0xffffff,0,0,0);
  const pose=new Vector4();
  const material=lacquer({...base,pose:{value:pose}},{
    cross:true,varyings:'varying vec3 juice;',
    motion:`
      juice=p;
      p.y*=1.+dot(p.xz,pose.xy);
    `,
    surface:`
      float band=juice.y*9.+sin(juice.x*3.+clock*2.);
      c*=mix(vec3(.21,.056,.69),vec3(.012,.95,.74),.5+.49*sin(band));
      c+=rim*vec3(.22,.38,.45)+.22*pow(high,35.);
      if(juice.z>.21 && juice.y<.99 && pose.z>0.) {
        float pairs=pose.z;
        float id=min(pairs-1.,floor(juice.y*pairs));
        float a=clock+id*8.2;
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
  const mesh=b.mount(parent,material);
  mesh.position.set(0,.074,-.014);
  function set(s) {
    mesh.visible=s.fill>.001;
    mesh.scale.set(.043,.064*s.fill,.043);
    pose.z=s.caught;
  }
  return {set,pose};
}
