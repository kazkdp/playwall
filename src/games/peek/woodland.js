import { sfx } from '../kit.js';
import { ease } from './hunt.js';

const blow=1.86;
const arc=u=>4*u*(1-u);

// Firefly Hollow's frog and its wayward firefly.
export function woodlandVisitor(age,variant,body,trick){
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
}

export function woodlandSound(age,dt){
  const t=age%4.7;
  if(t<blow && t+dt>=blow){
    sfx.noise({type:'bandpass',f:870,f2:2450,d:.23,peak:.024});
    sfx.tone({type:'triangle',f:345,f2:153,d:.21,peak:.036});
  }
}

export const woodlandMotion=`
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
`;
