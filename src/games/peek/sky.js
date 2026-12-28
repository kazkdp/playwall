import { sfx } from '../kit.js';
import { ease, clamp, MOON } from './hunt.js';

const tau=2*Math.PI,launch=.66,flight=1.54,gust=.91;
const arc=u=>4*u*(1-u);

// Both clocks start on opening. Re-entry changes the trick without
// moving any covers or depending on which world contains Peek.
export function skyVisitor(id,age,variant,body,trick){
  const side=variant===1?-1:1;
  if(id===MOON){
    const t=age%4.3,u=clamp((t-launch)/flight),lift=arc(u);
    const crouch=arc(ease((t-.19)/.47)),land=arc(ease((t-launch-flight)/.39));
    const reach=ease((t-launch)/.28)*(1-ease((t-launch-flight+.08)/.38));
    const turn=variant===2?tau*ease(u):side*.49*Math.sin(tau*u);
    body.set(side*.104*lift,-.008-.039*crouch+.052*lift-.043*land,-1.29,reach);
    trick.set(-side*.24*lift,.28*lift,turn,.16*land);
  }else{
    const t=age%4.8,wind=arc(ease((t-.31)/.6));
    const puff=ease((t-gust)/.51)*(1-ease((t-2.24)/.93));
    const wobble=arc(ease((t-3.17)/.57));
    const roll=variant===2?tau*ease((t-1.22)/1.44):side*(.33*puff-.16*wobble);
    body.set(side*(.105*puff-.052*wind),.205+.044*Math.sin(t*tau/4.8)-.084*wind+.09*puff,-1.38,roll);
    trick.set(.31*puff,side*ease((t-gust)/2.26)*tau,.44*Math.sin(12*t)*puff,wind+.53*wobble);
  }
}

export function skySound(id,age,dt){
  if(id===MOON){
    const t=age%4.3;
    if(t<launch && t+dt>=launch)sfx.tone({f:214,f2:830,d:.28,peak:.029});
    if(t<launch+flight && t+dt>=launch+flight)sfx.tone({f:380,f2:121,d:.17,peak:.03});
  }else{
    const t=age%4.8;
    if(t<gust && t+dt>=gust)sfx.noise({type:'bandpass',f:820,f2:2400,d:.35,peak:.026});
    if(t<3.17 && t+dt>=3.17)sfx.tone({f:277,f2:97,d:.127,peak:.026});
  }
}

export const skyMotion=`
  if(coverId==10.){
    p.y+=.071*sin(time*1.3+position.z);
  }else if(coverId>=4.){
    if(theme==2.){
      if(coverId==7.){
        vec2 pivot=vec2(sign(p.x)*.152,-.056);
        p.xy=pivot+turn(sign(p.x)*(1.36*visitor.w-.34))*(p.xy-pivot);
      }else if(coverId==8.){
        vec2 pivot=vec2(0.,.193);
        p.xy=pivot+turn(trick.z+trick.w)*(p.xy-pivot)+trick.xy;
      }
    }else{
      if(coverId>=11.){
        float a=(coverId-11.)*.52359878;
        vec2 centre=vec2(.211,.142)*vec2(cos(a),sin(a));
        p.xy+=turn(trick.y)*(centre+trick.x*vec2(cos(a),sin(a)))-centre;
      }else if(coverId==7.){
        p.x+=sign(p.z)*trick.z*(p.y+.1);
      }
      p.xy*=vec2(1.+.15*trick.w,1.-.15*trick.w);
      p.xy=turn(visitor.w)*p.xy;
    }
    p+=visitor.xyz;
  }
`;
