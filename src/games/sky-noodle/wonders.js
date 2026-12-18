import { Vector3 } from '@iwsdk/core';
import { ease } from './flight.js';

const sun=[0xffae45,0xff7643,0xffc86b], snow=[0xb4fbff,0xd8cbff,0xfff3de];
const spring=[0xff98a9,0xffd4c3,0xff7799], frost=[0x76ffcc,0x8dcfff,0xb395ff];
const palette=[sun,snow,spring,frost];
const p=new Vector3(),q=new Vector3();

export function wonders(s,stamp) {
  const a=s.play,t=s.time,r=s.scale;
  const weather=a.celebration>0;
  const royal=s.mode==='festival' && s.raised;
  const sky=royal?s.sky:a.weather;
  const age=royal?s.phase-1.22:5.8-a.celebration;
  const strength=royal?s.opacity*ease(age*2):ease(age*2.4)*ease(a.celebration*1.3);
  if(a.secret==='rainbow' && a.discovery) {
    // Arc between the back two waterfalls.
    for(let i=0;i<42;i++) {
      const f=i/41;
      p.set(-1.59+2.55*f,.074+.48*Math.sin(f*Math.PI),-2.05-.77*f);
      for(let j=0;j<4;j++){
        stamp(p,.094,.044,Math.atan(.59*Math.cos(f*Math.PI)),2,palette[j][2],a.discovery*.56);
        p.y+=.024;
      }
    }
  }
  if(!(weather || royal) || strength<=.001)return;
  if(sky===0) {
    for(let i=0;i<23;i++) {
      const h=(i*.716+age*.151)%1, z=-.76-.54*(i%5);
      const width=1.2-z*.32;
      p.set(width*Math.sin(i*59.32)+.12*Math.sin(i+t),(.44-z*.43)*(h*2-1)-.3,z);
      const w=.028+.008*(i%5);
      stamp(p,w,w*1.53,.087*Math.sin(i+t*1.7),3,sun[i%3],strength*Math.sin(h*Math.PI));
      if(i<9 && !royal)for(const s of [-1,1]){
        const theta=2.11*i+age*2,flap=.014+.007*Math.sin(t*24+i);
        q.set(r*.37*Math.sin(theta)+flap*s,.137*Math.cos(theta*1.52),-.15);
        stamp(q,flap,.018,.62*s,1,sun[i%3],strength);
      }
    }
  } else if(sky===1) {
    for(let i=0;i<22;i++){
      const h=(age*.47+.429*i)%1;
      p.set(.91+2.7*Math.sin(i*7.12)-3.43*h,.77-1.69*h+.31*Math.sin(i*2),-1.43-.48*(i%5));
      const l=.27+.16*Math.sin(i*3.74), alpha=strength*Math.sin(h*Math.PI);
      stamp(p,l,.012,.458,2,snow[i%3],alpha);
      p.x-=l*.36;p.y-=l*.18;
      stamp(p,.041,.041,0,0,0xffffff,alpha);
    }
  } else if(sky===2) {
    for(let i=0;i<119;i++){
      const u=(i*.71+age*.31)%1,theta=i*2.41+t*3.25+u*7.26;
      const arc=.28+u*u*1.06;
      p.set(.17*Math.cos(t)+arc*Math.cos(theta),-1.36+u*2.14,-1.76+.87*arc*Math.sin(theta));
      stamp(p,.036,.019,theta*2.2,1,spring[i%3],strength*Math.sin(u*Math.PI));
    }
  } else {
    for(let i=0;i<78;i++) {
      const u=i/78;
      p.set((u-.5)*4.71,.19+.195*Math.sin(u*10+t*1.5),-2.03+.3*Math.cos(u*4+t));
      stamp(p,.113,.35+.127*Math.sin(i*.36+t*3),-.11,4,frost[Math.floor(u*5)%3],strength*.35);
    }
  }
}
