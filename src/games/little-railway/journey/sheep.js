import {MathUtils,Vector3} from 'three';

const ease=MathUtils.smoothstep;
const arc=u=>Math.sin(Math.PI*u);

export function sheep({part,note,sfx,puff,fly,car}){
  const fleece=part('Fleece'),head=part('Lamb'),eyes=part('BrightEyes');
  fleece.attach(head);
  head.attach(eyes);
  const target=new Vector3(),deck=new Vector3();
  let toot,steam;
  return {
    setup(site,p,eye){
      // The sleepy lamb floats beside the track, clear of the moving cab.
      deck.copy(site.deck);
      target.copy(deck);
      target.y+=.055;
      fleece.rotation.set(0,eye?Math.atan2(eye.x-deck.x,eye.z-deck.z):0,0);
      eyes.visible=false;
      toot=steam=false;
      return target;
    },
    wait(t,mode,glow){
      const size=fly(fleece,deck,t/3);
      fleece.position.y+=.017*Math.sin(3*t);
      fleece.scale.y*=1+.08*Math.sin(4.7*t);
      head.rotation.z=-.28+.06*Math.sin(4*t);
      if(mode==='invite'&&!toot){
        toot=true;
        note(493,554,.25);
        note(554,622,.24,.36);
      }
      const p=fleece.position;
      for(let i=0;i<3;i++){
        const u=(t*.75+i/3)%1;
        glow(p.x+.045+.05*u,p.y+.075+.12*u,p.z+.04,.013*arc(u)*size);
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
    send(t,hit,seat){
      if(!hit&&!steam&&t>.41){
        steam=true;
        note(1190,240,.26);
        sfx.noise({f:2300,f2:410,d:.35,peak:.08});
        for(const side of [-1,0,1])puff(target,side);
      }
      const u=hit?ease(t,0,1):ease(t,.42,3.86);
      eyes.visible=hit||t>.35;
      head.rotation.z=.31*arc(u);
      if(hit){
        fleece.position.lerpVectors(deck,seat,u);
        fleece.scale.setScalar(1-(car.userData.roof?.65:.43)*u);
      }else fly(fleece,deck,1-u,-1);
      fleece.position.y+=.19*arc(hit?u:Math.min(1,u*3));
      fleece.rotation.z=hit?.26*arc(u):2*Math.PI*ease(u,0,.41);
      return u===1;
    },
    ride(seat,car,t){
      fleece.position.copy(seat);
      head.rotation.z=.16*Math.sin(t*5);
    },
    payoff(t,seat,wharf,glow){
      // Bound over the hills in progressively smaller leaps.
      const u=ease(t,0,5);
      fleece.position.lerpVectors(seat,wharf,ease(t,0,1.15));
      fleece.position.x+=1.74*u;
      fleece.position.z-=4.8*u;
      fleece.position.y+=.82*u+.19*Math.abs(Math.sin(Math.PI*4*u));
      fleece.rotation.z=.24*Math.sin(t*6);
      fleece.scale.setScalar(MathUtils.lerp(car.userData.roof?.35:.57,1,ease(u,0,.22))*(1-ease(u,.69,1)));
      for(let i=0;i<5;i++){
        const p=fleece.position;
        glow(p.x+.045*Math.sin(i*4),p.y+.035*i,p.z,.032*arc(u));
      }
      return u===1;
    }
  };
}
