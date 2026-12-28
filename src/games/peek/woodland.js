import { sfx } from '../kit.js';
import { ease, HOLLOW } from './hunt.js';

const tau=Math.PI*2,blow=1.86,period=1.68,launch=.38,flight=.93;
const arc=u=>4*u*(1-u);

// The visitor clock only advances in an open world. None of these
// movements or sounds depend on Peek, the search order or the hands.
export function woodlandVisitor(id,age,variant,body,trick){
  if(id===HOLLOW){
    // A wayward firefly lands on the frog's nose. He looks at it,
    // inflates his cheeks, then blows it away and hops in surprise.
    const t=age%4.7,arrival=ease(t/1.03),away=ease((t-blow)/1.13);
    const side=variant===1?-1:1;
    const focus=arrival*(1-away),puff=ease((t-1.14)/.67)*(1-ease((t-blow)/.14));
    const hop=arc(ease((t-blow-.08)/.76));
    const extra=variant===2?arc(ease((t-2.73)/.46)):0;
    body.set(side*(.14*hop-.088*extra),-.28+.31*hop+.113*extra,-1.13,puff);
    trick.set(side*(.83*(1-arrival)-.97*away),
      .097+.34*(1-focus)+.093*Math.sin(9*t)*(1-focus)+.24*arc(away),
      -.918+.157*away,(1-ease((t-3.65)/.75))*ease(t/.32));
  }else{
    // Compress the mushroom, launch its rider, then absorb the landing.
    // Visits alternate a pirouette of the shell, a lean and a full flip.
    const t=age%period,u=Math.min(1,Math.max(0,(t-launch)/flight));
    const jump=arc(u),spin=ease(u);
    const spring=1-.18*arc(ease(t/launch))-.24*arc(ease((t-launch-flight)/.37));
    const roll=variant===2?tau*spin:-.24*jump;
    body.set((variant===1?-.21:.18)*jump,
      -.345+.503*spring+(.286+variant*.052)*jump,-1.28,roll);
    trick.set(spring,variant===0?tau*spin:.32*Math.sin(tau*u),
      .22*Math.sin(tau*age/period*3),variant===1?-1:1);
  }
}

export function woodlandSound(id,age,dt){
  if(id===HOLLOW){
    const t=age%4.7;
    if(t<blow && t+dt>=blow){
      sfx.noise({type:'bandpass',f:870,f2:2450,d:.23,peak:.024});
      sfx.tone({type:'triangle',f:345,f2:153,d:.21,peak:.036});
    }
  }else{
    const t=age%period;
    if(t<launch && t+dt>=launch)sfx.tone({f:184,f2:610,d:.22,peak:.033});
    if(t<launch+flight && t+dt>=launch+flight)sfx.tone({f:238,f2:90,d:.154,peak:.031});
  }
}

// One shader batch per open world. Part 4 is the visitor, 7–9 are
// articulated features, 10 is the swarm or the springy mushroom.
export const woodlandMotion=`
  if(theme==1.){
    if(coverId==10.){
      float phase=time*2.4+position.x*24.+position.z*7.;
      p.xy+=.042*vec2(cos(time+position.z*9.),sin(time+position.x*8.));
      ink*=.8+.56*sin(phase);
    }else if(coverId==9.){
      p*=1.64*trick.w;
      p+=trick.xyz;
    }else if(coverId>=4.){
      if(coverId==7.)p.x-=sign(p.x)*.029*visitor.w;
      if(coverId==8.){
        vec3 centre=vec3(sign(p.x)*.195,.252,.133);
        p=centre+(p-centre)*(1.+.69*visitor.w);
      }
      p+=visitor.xyz;
    }
  }else{
    if(coverId==10.){
      p.y=(p.y+.345)*trick.x-.345;
    }else if(coverId>=4.){
      if(coverId==9.){
        vec2 pivot=vec2(-.087,.207);
        p.xy=pivot+turn(trick.y)*(p.xy-pivot);
      }else if(coverId==7. || coverId==8.){
        vec2 pivot=vec2(.202+(coverId==7.?-.03:.03),.305);
        p.xy=pivot+turn(trick.z)*(p.xy-pivot);
      }
      p.x*=trick.w;
      p.xy=turn(visitor.w)*(p.xy-vec2(0.,.19))+vec2(0.,.19);
      p+=visitor.xyz;
    }
  }
`;
