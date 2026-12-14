import {MathUtils,Vector3} from 'three';
import {hitch} from './route.js';

const ease=MathUtils.smoothstep;
const arc=u=>Math.sin(Math.PI*u);

export function sheep({part,note,sfx,puff}){
  const fleece=part('Fleece'),head=part('Lamb'),eyes=part('BrightEyes');
  fleece.attach(head);
  head.attach(eyes);
  const track=new Vector3(),target=new Vector3(),deck=new Vector3();
  let toot,steam,launch;
  return {
    // Brake a nose length short. The car takes the sheep's original place
    // as it bobs down again, so there is no reach over a moving engine.
    offset:-2*hitch,lead:.85,
    setup(site,p,eye){
      track.copy(p);
      deck.copy(site.deck);
      target.copy(track);
      target.y+=.055;
      fleece.rotation.set(0,eye?Math.atan2(eye.x-p.x,eye.z-p.z):0,0);
      eyes.visible=false;
      toot=steam=false;
      launch=null;
      return target;
    },
    wait(t,mode,glow){
      const breath=Math.sin(4.7*t);
      const size=ease(t,0,.43);
      fleece.position.copy(track);
      fleece.scale.set(size,size*(1+.08*breath),size);
      head.rotation.z=-.28+.06*breath;
      if(mode==='invite'&&!toot){
        toot=true;
        note(493,554,.25);
        note(554,622,.24,.36);
      }
      for(let i=0;i<3;i++){
        const u=(t*.75+i/3)%1;
        glow(track.x+.045+.05*u,track.y+.075+.12*u,track.z+.04,.013*arc(u));
      }
    },
    resolve(hit){
      if(hit){
        note(660,990);
        note(1320,1175,.21,.18);
      }else{
        sfx.noise({f:740,f2:1820,d:.43,peak:.066});
        puff(target,1);
      }
    },
    send(t,hit){
      if(!hit&&!steam&&t>.41){
        steam=true;
        note(1190,240,.26);
        sfx.noise({f:2300,f2:410,d:.35,peak:.08});
        for(const side of [-1,0,1])puff(target,side);
      }
      const u=hit?ease(t,0,.7):ease(t,.42,1.39);
      eyes.visible=hit||t>.35;
      head.rotation.z=.31*arc(u);
      fleece.position.lerpVectors(track,deck,u);
      fleece.position.y+=.19*arc(u)+.14*u;
      fleece.rotation.z=hit?.26*arc(u):2*Math.PI*u;
      fleece.scale.setScalar(hit?1-.33*u:1-ease(u,.61,1));
      return u===1;
    },
    ride(seat,car,t){
      // Wait for the engine to clear the landing zone before diving.
      launch??=t+1.05;
      const hop=ease(t,launch,launch+.68);
      fleece.position.lerpVectors(deck,seat,hop);
      fleece.position.y+=(.14+.016*Math.sin(t*8))*(1-hop)+.11*arc(hop);
      fleece.scale.setScalar(.67-.1*hop);
      head.rotation.z=.1*Math.sin(t*5);
    },
    payoff(t,seat,wharf,glow){
      const u=ease(t,0,1.18);
      fleece.position.lerpVectors(seat,wharf,u);
      fleece.position.x+=.39*Math.sin(t*3)*u;
      fleece.position.y+=.38*u+.17*Math.abs(Math.sin(t*4));
      fleece.rotation.z=.24*Math.sin(t*6);
      fleece.scale.setScalar((.57+.86*u)*(1-ease(t,2.35,3.1)));
      for(let i=0;i<5;i++){
        const p=fleece.position;
        glow(p.x+.045*Math.sin(i*4),p.y+.035*i,p.z,.032*arc(t/3.1));
      }
      return t>=3.1;
    }
  };
}
