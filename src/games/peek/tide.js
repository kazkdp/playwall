import { sfx } from '../kit.js';
import { ease, PALM } from './hunt.js';

const tau=2*Math.PI,swim=.74;

// The surprise belongs to the visit. Its direction and trick change on
// returning, even when all three props have already been moved.
export function seaVisitor(id,age,variant,body,trick){
  const side=variant===1?-1:1;
  if(id===PALM){
    // Lob a coconut between the claws. On the third routine it lands
    // between the eye stalks and bounces off the crab's forehead.
    const beat=age/.96,k=beat%1,arc=4*k*(1-k);
    const bounce=variant===2 && Math.floor(beat)%3===1;
    const x=side*(Math.floor(beat)%2?1-2*k:2*k-1);
    body.set(-.21*side*Math.cos(3*age),-.102+.133*arc,-.93,.124*x);
    trick.set(.318*x,.294+(bounce?-.067:.32+.08*variant)*arc,
      .045,side*age*4);
  }else{
    // One continuous circuit. Head towards the camera on approach,
    // broadside for a bubble puff, then bank away through the reef.
    const a=(age-1.42)*swim;
    const puff=(age*swim)%tau/swim;
    const u=ease((puff-.9)/1.5);
    body.set(side*1.35*Math.sin(a),.203+.092*Math.cos(2*a+variant),
      -2.69+1.34*Math.cos(a),side===1?a:Math.PI-a);
    trick.set(u,Math.sin(Math.PI*u),.14*Math.sin(age*2.1),
      variant===2?tau*ease((puff-2.53)/1.95):.2*Math.sin(age*2));
  }
}

export function seaSound(id,age,dt){
  if(id===PALM){
    if(age%.96+dt>=.96)sfx.tone({type:'sine',f:320,f2:119,d:.118,peak:.046});
  }else{
    const t=age%(tau/swim);
    if(t<1.18 && t+dt>=1.18)sfx.noise({type:'bandpass',f:490,f2:2080,a:.063,d:.37,peak:.028});
    if(t<1.67 && t+dt>=1.67)sfx.tone({f:580,f2:1290,a:.019,d:.105,peak:.023});
  }
}

// Parts 4, 7, 8 and 9 are the body, paired claws/flippers and prop.
// Part 10 is rooted scenery. All pass through the same stencil and draw.
export const seaMotion=`
  if(coverId==10.){
    p.x+=.044*sin(time*1.6+p.z*4.)*smoothstep(-.25,.64,p.y);
  }else if(coverId==4. || (coverId>=7. && coverId<=9.)){
    float side=coverId==7.?-1.:1.;
    if(theme==0.){
      if(coverId==9.){
        p.xy=turn(trick.w)*p.xy+trick.xy;
        p.z+=trick.z;
      }else if(coverId!=4.){
        vec2 root=vec2(side*.16,.015);
        p.xy=root+turn(side*.13-trick.x*.44)*(p.xy-root);
      }
      p.xy=turn(visitor.w)*p.xy;
    }else{
      if(coverId==9.){
        p*=trick.y;
        p+=vec3(.17-.32*trick.x,.292+.49*trick.x,0.);
      }else{
        p.y+=.119*sin(time*4.7+3.*p.x)*smoothstep(.22,.71,-p.x);
        if(coverId!=4.)p.yz=turn(side*.54*sin(time*3.2))*(p.yz-vec2(-.08,side*.215))+vec2(-.08,side*.215);
        p.xy=turn(trick.z)*p.xy;
        p.yz=turn(trick.w)*p.yz;
      }
      p.xz=turn(-visitor.w)*p.xz;
    }
    p+=visitor.xyz;
  }
`;
