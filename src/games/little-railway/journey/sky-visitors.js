import {MathUtils,Vector3} from 'three';

const ease=MathUtils.smoothstep;
const arc=u=>Math.sin(Math.PI*u);

export function swallow(part){
  const bird=part('Swallow');
  const wings=part('Feathers',bird);
  bird.visible=false;
  function flutter(t){
    wings.scale.y=.65+2.2*Math.sin(t*24);
    wings.position.y=.006*Math.cos(t*24);
  }
  return {bird,flutter};
}

export function express({part,note,sfx,fly}){
  const bell=part('Bell'),clapper=part('Clapper',bell);
  const flock=Array.from({length:5},()=>swallow(part));
  const target=new Vector3(),spark=new Vector3();
  const perch=new Vector3();
  let rang,departure;
  function ring(){
    note(987,987,.81);
    note(1480,1480,.58,.02);
    note(1976,1976,.3,.035);
  }
  return {
    express:true,
    setup(site,track){
      for(const {bird} of flock)bird.visible=false;
      bell.position.copy(track);
      bell.position.y+=.349;
      perch.copy(bell.position);
      bell.visible=true;
      clapper.rotation.z=0;
      rang=false;departure=null;
      target.copy(bell.position);
      target.y-=.082;
      return target;
    },
    arrive(){sfx.noise({f:460,f2:1150,d:.65,peak:.033})},
    wait(t){
      fly(bell,perch,t/2.15);
      const {bird,flutter}=flock[0];
      bird.visible=true;
      bird.position.copy(bell.position);
      bird.position.y+=.02*bell.scale.x;
      bird.scale.copy(bell.scale);
      bird.rotation.set(0,0,0);
      flutter(t);
      bell.rotation.z=.13*Math.sin(6*t);
    },
    resolve(hit){
      if(hit)ring();
      else note(1320,880,.19);
    },
    send(t,hit,seat,from,glow,passed){
      const age=hit?t:Math.max(0,t-.32);
      bell.rotation.z=.81*Math.sin(age*10)*Math.exp(-age*1.9);
      clapper.rotation.z=-bell.rotation.z*.7;
      const {bird,flutter}=flock[0];
      const release=hit?ease(passed,-.14,.14):ease(t,0,.42);
      if(!hit&&release===1&&!rang){ring();rang=true}
      spark.lerpVectors(target,seat,release);
      if(hit)glow(spark.x,spark.y+.02,spark.z,.088);
      if(release===1)rang=true;
      if(!rang){flutter(t);return false}
      // Carry the bell back through the window. Distance governs the
      // handoff, then elapsed time governs the swallow's flight home.
      departure??=t;
      const u=ease(t-departure,0,2.93);
      fly(bell,perch,1-u,-1);
      bird.position.copy(bell.position);
      bird.position.y+=.02*bell.scale.x;
      bird.scale.copy(bell.scale);
      bird.rotation.z=hit?0:2*Math.PI*ease(u,0,.35);
      flutter(t);
      if(u===1)bird.visible=false;
      return u===1;
    },
    ride(seat,car,t,glow){
      glow(seat.x,seat.y+.052,seat.z,.069+.025*Math.sin(12*t));
    },
    payoff(t,seat,wharf,glow){
      for(const [i,{bird,flutter}] of flock.entries()){
        const age=t-.11*i;
        if(age<0)continue;
        if(!bird.visible)note(1160+100*i,1670+100*i,.135);
        bird.visible=true;
        const u=ease(age,0,4.31),side=i%2?1:-1;
        bird.position.lerpVectors(seat,wharf,ease(age,0,.66));
        bird.position.x+=side*(.05*i+1.79*u);
        bird.position.z-=4.35*u;
        bird.position.y+=.09+.85*arc(u*.76)+.035*Math.sin(10*age);
        bird.rotation.set(0,side*1.4,side*.34*Math.sin(age*6));
        bird.scale.setScalar(1.44*ease(age,0,.29)*(1-ease(u,.67,1)));
        flutter(age);
        glow(bird.position.x,bird.position.y,bird.position.z,.026*arc(u));
      }
      return t>=4.8;
    }
  };
}
