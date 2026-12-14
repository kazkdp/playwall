import {MathUtils,Vector3} from 'three';

const ease=MathUtils.smoothstep;
const arc=u=>Math.sin(Math.PI*u);

export function star({part,note}){
  const item=part('Starlight'),target=new Vector3(),sky=new Vector3();
  // A little kite with a crooked tail. Use the existing additive lamp pool.
  const stars=[[0,0],[-.15,-.09],[-.27,.025],[-.12,.132],[0,0],[.12,-.075],[.235,-.043],[.33,-.137]];
  function shine(glow,size){
    const p=item.position;
    glow(p.x,p.y+.035,p.z,.105*size);
  }
  return {
    item,
    setup(site){
      target.copy(site.deck);
      target.y+=.036;
      item.rotation.set(0,0,0);
      return target;
    },
    arrive(){note(1568,784,.6)},
    wait(t,mode,glow){
      const u=ease(t,0,.76);
      item.scale.setScalar(ease(t,0,.29));
      if(mode==='arrive'||mode==='invite'){
        item.position.copy(target);
        item.position.y+=.4*(1-u)+.015*Math.cos(6*t);
        item.position.x-=.132*(1-u);
      }
      item.rotation.z=.19*Math.sin(t*4)+Math.PI*2*u;
      shine(glow,1);
      for(let i=1;i<7;i++)glow(item.position.x-.008*i,item.position.y+.033+.02*i,
        item.position.z,.023*(1-i/7)*(.48+.43*Math.sin(t*9+i)));
    },
    resolve(hit){
      if(hit){note(880);note(1318,1318,.32,.14)}
      else{note(493,212,.31);note(290,1810,.61,.49)}
    },
    send(t,hit,seat,from,glow){
      if(hit){
        const u=ease(t,0,.53);
        item.position.lerpVectors(from,seat,u);
        item.position.y+=.15*arc(u);
        item.rotation.z=-2*Math.PI*u;
        shine(glow,1);
        return u===1;
      }
      // Wind up, sneeze, then spiral back into the sky.
      const u=ease(t,.48,1.33),squash=arc(ease(t,0,.48));
      item.position.copy(from);
      item.position.x+=.113*Math.sin(7*u);
      item.position.y+=.48*u;
      item.scale.set(1+.18*squash,1-.4*squash,1).multiplyScalar(1-ease(u,.62,1));
      item.rotation.z=4*Math.PI*u;
      shine(glow,1-u);
      return u===1;
    },
    ride(seat,car,t,glow){
      item.position.copy(seat);
      item.rotation.set(0,0,.12*Math.sin(8*t));
      shine(glow,.83);
    },
    payoff(t,seat,wharf,glow){
      sky.copy(wharf);
      sky.y+=.51;
      const u=ease(t,0,1.15),fade=1-ease(t,3.1,3.8);
      item.position.lerpVectors(seat,sky,u);
      item.position.x+=.184*arc(u);
      item.rotation.z=2*Math.PI*u;
      item.scale.setScalar(fade);
      shine(glow,fade);
      for(let i=1;i<stars.length;i++){
        const a=stars[i-1],b=stars[i],f=ease(t,1+i*.19,1.25+i*.19);
        if(!f)continue;
        glow(sky.x+b[0],sky.y+.036+b[1],sky.z,.056*f*fade);
        for(let k=1;k<8*f;k++){
          glow(sky.x+MathUtils.lerp(a[0],b[0],k/8),sky.y+.036+MathUtils.lerp(a[1],b[1],k/8),sky.z,.014*fade);
        }
      }
      return t>=3.8;
    }
  };
}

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

export function express({part,note,sfx}){
  const bell=part('Bell'),clapper=part('Clapper',bell);
  const flock=Array.from({length:5},()=>swallow(part));
  const target=new Vector3(),spark=new Vector3();
  let rang;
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
      bell.visible=true;
      clapper.rotation.z=0;
      rang=false;
      target.copy(bell.position);
      target.y-=.082;
      return target;
    },
    arrive(){sfx.noise({f:460,f2:1150,d:.65,peak:.033})},
    wait(t){
      bell.scale.setScalar(ease(t,0,.61));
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
      if(!hit){
        // A swallow mistakes the bell for a perch and gets tipped off.
        const {bird,flutter}=flock[0];
        const u=ease(t,0,.32),fall=ease(t,.32,1.15);
        if(!bird.visible&&u>0)bird.visible=true;
        bird.position.copy(target);
        bird.position.x+=.081*(1-u)-.067*fall;
        bird.position.y+=.078-.076*fall;
        bird.rotation.z=fall*Math.PI*2;
        bird.scale.setScalar(u*(1-fall));
        flutter(t);
        bell.scale.setScalar(1-fall);
        if(u===1&&!rang){ring();rang=true}
        return fall===1;
      }
      // Hold the echo in the bell until the wagon runs underneath.
      const u=ease(passed,-.17,.14);
      spark.lerpVectors(target,seat,u);
      glow(spark.x,spark.y+.02,spark.z,.088);
      bell.scale.setScalar(1-u);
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
        const u=ease(age,0,2.31),side=i%2?1:-1;
        bird.position.lerpVectors(seat,wharf,ease(age,0,.66));
        bird.position.x+=side*(.05*i+.59*u);
        bird.position.y+=.09+.51*arc(u*.76)+.035*Math.sin(10*age);
        bird.rotation.set(0,side*1.4,side*.34*Math.sin(age*6));
        bird.scale.setScalar(1.44*ease(age,0,.29)*(1-ease(u,.67,1)));
        flutter(age);
        glow(bird.position.x,bird.position.y,bird.position.z,.026*arc(u));
      }
      return t>=2.8;
    }
  };
}
