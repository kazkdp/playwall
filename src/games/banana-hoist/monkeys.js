import { Group } from '@iwsdk/core';
import { dark, gold, lacquer, light, pi, pivot, red, tau } from './art.js';
import { climbY, FINALE } from './race.js';
import { smooth, unit } from './rope.js';

const coats=[0x77341f,0x4a2430,0xad4b20], faces=[0xffbe78,0xe69762,0xffcb83];
const silk=[red,0x147ae7,0xffbe0b], trim=[0x8f1235,0x222e90,0xd45b0b];
const sides=[-1,1];
// Middle lane (0) is the player's monkey (Pip); left (-0.28) is Skipper; right (+0.28) is Sunny.
export const lanes=[0,-.28,.28], size=.098, trackZ=-.145;
export const ropeLocalZ=.58, ropeZ=trackZ+ropeLocalZ*size;
export const handLocal=[.08,.46,.57];

function star(b,x,y,z,r) {
  for(let i=0;i<5;i++) {
    const a=tau*i/5;
    b.cylinder(light,x+r*.34*Math.sin(a),y+r*.34*Math.cos(a),z,r*.46,1.29*r,.004,5,0,0,-a);
  }
}

function helmet(b,i,toy) {
  const color=toy?[0xff4031,0x25c5e8,0xaa55fb][i]:silk[i];
  // Paint the stripe onto the shell so it never floats above the helmet.
  b.finish(.42,5);
  b.ball(color,0,1.457,-.032,.794,.609,.652,26);
  b.finish(.34);
  for(const s of sides) {
    b.ball(trim[i],s*.656,1.537,.254,.103,.153,.084,9,0,0,-.22*s);
    b.ball(gold,s*.681,1.526,.304,.056,.068,.043,8);
    b.ball(light,s*.475,1.567,.684,.027,.027,.016,7);
  }
  b.ball(trim[i],0,1.485,.396,.818,.098,.402,16,-.04);
  b.ball(color,0,1.53,.388,.822,.087,.409,18,-.04);
  b.ball(gold,0,1.78,.609,.17,.17,.046,12,-.47);
  b.ball(trim[i],0,1.78,.65,.134,.134,.039,10,-.47);
  star(b,0,1.791,.693,.103);
  if(toy && i===0) {
    b.ring(gold,0,2.03,0,.345,.073,14,pi/2);
    for(let k=0;k<6;k++) {
      const x=.36*Math.sin(k*pi/3),z=.36*Math.cos(k*pi/3);
      b.cylinder(gold,x,2.183,z,.166,.34,.025,6);
      b.ball(light,x,2.37,z,.062,.062,.062,7);
    }
  }
}

export function monkey(make,parent,base,i,toy=false) {
  const b=make(), coat=coats[i],face=faces[i];
  // Peek side: Pip & Skipper sit slightly right (+1), Sunny slightly left (-1) so faces clear the rope.
  const peek=i===2?-1:1;
  // Rope x in monkey-local coordinates when clinging (torso sits peek*0.26 beside the rope).
  const ropeX=toy?0:-peek*.26;
  b.finish(.055);
  b.ball(coat,0,.19,0,.466,.591,.36,12);
  b.ball(face,0,.14,.226,.319,.419,.168,10);
  // Racing sash / chest badge so each climber's team colour reads clearly without a basket.
  b.ring(silk[i],0,.46,0,.401,.109,16,pi/2);
  b.ball(trim[i],-.28,.424,.316,.138,.109,.12,9);
  b.blade(silk[i],[-.23,.432,.318],[-.448,.139,.29],.086,.019);
  b.ball(gold,-.28,.424,.405,.068,.064,.036,8);
  b.blade(silk[i],[-.23,.547,0],[-.879,.44,-.14],.15,.064);
  // Articulated legs for climbing racers (joints 14 & 15); compact legs for wind-up toy.
  if(toy) {
    for(const s of sides) {
      b.ball(coat,s*.31,-.195,0,.19,.32,.23,8,0,0,s*.33);
      b.ball(face,s*.385,-.435,.12,.196,.142,.235,9);
    }
  } else {
    for(const s of sides) {
      b.joint=s<0?14:15;
      b.finish(.055);
      const fx=ropeX+s*.09;
      b.tube(coat,[[s*.26,-.20,.04],[ropeX*.45+s*.36,-.33,.34],[fx,-.50,.55]],.126,8,7);
      b.ball(face,fx,-.52,.56,.15,.125,.16,9);
      for(let j=-1;j<=1;j++) b.ball(face,fx+s*.055*j,-.55,.65,.046,.056,.052,6);
    }
    b.joint=0;
  }
  b.joint=1;
  b.ball(coat,0,1.055,0,.795,.713,.663,18);
  b.ball(coat,0,.811,.145,.757,.461,.55,16);
  for(const s of sides) {
    b.joint=s<0?2:3;
    b.ball(coat,.757*s,1.019,-.032,.325,.34,.164,12);
    b.ball(0xffb164,.796*s,1.024,.073,.228,.237,.117,12);
    b.ball(0xe87052,.807*s,1.009,.123,.164,.181,.087,10);
    b.joint=1;
    b.ball(face,.282*s,1.062,.443,.411,.437,.238,16,0,s*.18);
    b.ball(face,.373*s,.797,.443,.326,.268,.217,14);
    b.ball(0xff896e,.49*s,.815,.646,.119,.061,.023,12,0,s*.34);
    if(i===2 || i===0) {
      b.ball(0xc2603c,.476*s,.844,.674,.015,.012,.008,6);
      b.ball(0xc2603c,.52*s,.826,.671,.012,.012,.008,6);
    }
    b.joint=s<0?4:5;
    b.finish(.055);
    b.ball(0x682831,.3*s,1.067,.65,.184,.226,.096,14);
    b.ball(0xfff3db,.299*s,1.055,.678,.171,.203,.092,14);
    b.joint=s<0?12:13;
    b.finish(.13);
    b.ball(i===1?0x743829:0x9c481c,.284*s,1.047,.727,.15,.187,.079,16);
    b.ball(0x180d1c,.284*s,1.072,.753,.131,.157,.06,16);
    b.finish(.09,3);
    b.ball(0xffffff,.284*s-.048,1.137,.811,.045,.05,.016,9);
    b.ball(0xffe597,.284*s+.046,1.009,.805,.021,.022,.012,7);
    b.finish(.03);
    b.joint=s<0?6:7;
    b.tube(dark,[[s*.166,1.304,.669],[s*.312,1.346,.654],[s*.46,1.29,.618]],.032,7);
    b.ball(dark,s*.166,1.304,.669,.032,.032,.032,6);
    b.joint=s<0?8:9;
    b.finish(.055);
    if(toy) {
      b.tube(coat,[[s*.305,.39,.07],[s*.544,.202,.272],[s*.607,.11,.541]],.129,8,8);
      b.ball(face,s*.605,.098,.565,.166,.145,.167,10);
      b.ball(face,s*.466,.116,.623,.083,.091,.092,8);
      for(let j=-1;j<2;j++) b.ball(face,s*(.607+.085*j),.05,.684,.056,.082,.064,7);
    } else {
      // Climbing arms reach cleanly onto the vertical rope at x = ropeX, z = ropeLocalZ.
      const hx=ropeX+s*handLocal[0];
      b.tube(coat,[[s*.34,.42,.06],[ropeX*.45+s*.42,.45,.36],[hx,handLocal[1],handLocal[2]]],.122,8,8);
      b.ball(face,hx,handLocal[1],handLocal[2],.156,.138,.158,10);
      b.ball(face,hx+s*.11,handLocal[1]+.02,handLocal[2]-.03,.076,.084,.084,8);
      for(let j=-1;j<2;j++) b.ball(face,hx+s*(-.03+.06*j),handLocal[1]-.04,handLocal[2]+.10,.052,.072,.058,7);
    }
  }
  b.joint=1;
  b.ball(0xffd495,0,.738,.584,.436,.294,.201,16);
  for(const s of sides) b.ball(0x78342a,s*.066,.866,.777,.043,.029,.022,8,0,0,s*.36);
  b.joint=10;
  b.ball(0x531827,0,.685,.783,.216,.107,.025,16);
  b.ball(0xff6974,0,.636,.804,.137,.046,.017,12);
  b.tube(0x531827,[[-.244,.779,.772],[0,.688,.806],[.244,.779,.772]],.023,8);
  // A shallow tuft at the hairline plus rolled back temples.
  b.joint=1;
  for(const s of sides) {
    b.ball(coat,s*.061,1.389,.595,.081,.132,.061,9,0,0,-s*.49);
    b.ball(coat,s*.691,1.263,.256,.086,.142,.081,9,0,0,s*.28);
  }
  helmet(b,i,toy);
  b.joint=11;
  // Counterbalance tail curls opposite the rope side.
  const side=toy?(i===1?-1:1):peek;
  const tail=[[.04,-.223,-.24],[.617,.167,-.278],[1.09,.251,-.227],[1.29,-.09,-.12],
    [1.25,-.443,.016],[1.043,-.563,.21],[.972,-.384,.322],[1.1,-.307,.327]];
  for(const p of tail) p[0]*=side;
  b.finish(.052);
  b.tube(coat,tail,.081,24,7);
  b.ball(face,side*1.1,-.307,.327,.082,.082,.082,8);
  if(toy) {
    b.joint=14; b.finish(.66);
    b.line(gold,[.38,.03,0],[1.005,.03,0],.066);
    for(const s of sides) b.ring(gold,1.082,.03+s*.151,0,.168,.052,12);
    b.ball(trim[i],.996,.029,0,.093);
  }
  const material=lacquer(base,{bones:16,cross:true,animate:`
    if(joint==1. && finish.y<1.) {
      // Broad soft occlusion cast by the visor across the forehead.
      float visor=smoothstep(1.17,1.48,p.y)*smoothstep(.05,.65,p.z);
      shade*=1.-.31*visor;
    }
    if(joint==0.) shade*=.66+.34*smoothstep(-.08,.25,p.y);
    if(joint==11.) {
      float u=max(0.,abs(p.x)-.52);
      p.y+=.18*u*sin(clock*4.6+p.x*3.+p.y*2.);
      p.z+=.16*u*cos(clock*3.+p.y*4.);
    }`,posed:`
      // Bend each closing eye into a single dark arc, including the catchlights.
      if(joint==4. || joint==5. || joint==12. || joint==13.) {
        float open=length(j[1].xyz);
        float closed=1.-smoothstep(.12,.51,open);
        shade=mix(shade,vec3(.047,.009,.022),closed);
        finish*=1.-closed;
        float d=(abs(raw.x)-.30)*5.4;
        p.y+=(.024-.072*d*d)*(1.-smoothstep(.12,.68,open));
      }
    `,surface:`
      if(abs(finish.y-5.)<.1) {
        float x=abs(raw.x);
        float stripe=smoothstep(.05,.058,x)*(1.-smoothstep(.145,.155,x));
        col=mix(col,vec3(.99,.887,.664)*(.57+.65*bright),stripe);
        float seam=1.-smoothstep(.003,.013,abs(x-.172));
        col=mix(col,vec3(.33,.126,.018),seam*.55);
      }
      if(raw.y<.1 && raw.y>-.045 && raw.z>.35) col*=.82;
    `});
  const mesh=b.mesh(parent,material), p=material.uniforms.pose.value;
  mesh.frustumCulled=false;
  mesh.name=toy?'Wind-up climber':['Pip','Skipper','Sunny'][i];
  return {mesh,animate(t,look,excitement,cheer,slip,wave,turn=0,climbPhase=0,clinging=1,swinging=0,wink=0) {
    const a=t+i*1.86, bounce=Math.sin(a*8.7);
    const blink=1-.922*smooth((.092-Math.abs((a%(3.74-.24*i))-.2))/.062);
    const bob=.045*Math.sin(a*3.5)+.052*excitement*bounce;
    const roll=.085*Math.sin(a*2.46)+slip*.48+cheer*.14*Math.sin(a*8)-(toy?0:peek*.09*clinging);
    pivot(p[1],0,.82,0,-.05-.12*excitement+bob,look*.35-(toy?0:peek*.14*clinging),roll);
    if(!toy && clinging>0) {
      // Gentle lean around the rope so head sits naturally on the shoulders and clears the rope.
      p[1].elements[12]+=peek*.21*clinging;
      p[1].elements[14]-=.12*clinging;
    }
    for(let j=0;j<2;j++) {
      const s=sides[j];
      pivot(p[j+2],s*.654,1,0,0,s*.27*Math.cos(a*7),s*(bob*2+.17*Math.sin(a*9))).premultiply(p[1]);
      const open=i===1&&s>0&&wink>.5 ? .078:blink;
      pivot(p[j+4],s*.3,1.047,.65,0,0,0,1,open,1);
      p[j+12].makeTranslation(.045*look,.018*excitement,0).premultiply(p[j+4]).premultiply(p[1]);
      p[j+4].premultiply(p[1]);
      pivot(p[j+6],s*.312,1.316,.66,0,0,s*(i===1 ? .24:-.08)-.24*look);
      p[j+6].elements[13]+=.055*excitement+.054*slip+.021*bounce;
      p[j+6].premultiply(p[1]);
      if(toy) {
        const lift=.65+.51*s*Math.sin(turn);
        pivot(p[j+8],s*.302,.389,.072,-.18*lift,s*.12*lift,s*lift*(1.77+.36*Math.sin(a*12+s)));
      } else if(swinging>0) {
        // Winner lifts arms up and slightly out to hold the overhead vine (left) and bananas (right).
        const reachX=s<0?-.92:-.72;
        const reachZ=s*(.36+.12*Math.sin(a*9));
        pivot(p[j+8],s*.34,.42,.06,reachX,-s*.24,reachZ);
      } else {
        // Hand-over-hand rope climbing! Left and right arms alternate 180 deg out of phase.
        const phi=climbPhase+(j?pi:0);
        const scramble=slip*.55*Math.sin(t*22+j*pi);
        const mimeArm=(!j && wave>.01)?-wave*.95:0;
        const armRx=clinging*(-.82*Math.sin(phi)-.14+scramble)+mimeArm;
        const reachOut=clinging*Math.max(0,Math.cos(phi));
        pivot(p[j+8],s*.34,.42,.06,armRx,-s*.08*reachOut,s*(.14*reachOut+.24*slip));
        // Compensate arc pullback so hands track straight up and down the vertical rope.
        p[j+8].elements[12]+=s*.08*reachOut;
        p[j+8].elements[14]+=.42*(1-Math.cos(armRx))+.06*reachOut;
      }
      if(!toy) {
        // Contralateral leg climbing (joints 14 & 15): left leg opposite left arm.
        const legPhi=climbPhase+(j?0:pi);
        if(swinging>0) {
          const kick=.38*Math.sin(a*10+j*pi);
          pivot(p[j+14],s*.26,-.20,.04,.45+kick,0,s*.18);
        } else {
          const legRx=clinging*(-.46*Math.sin(legPhi)+.06+slip*.35*Math.sin(t*19+j*pi));
          const pushOut=clinging*Math.max(0,Math.cos(legPhi));
          pivot(p[j+14],s*.26,-.20,.04,legRx,0,s*.08*pushOut);
          p[j+14].elements[14]+=.34*(1-Math.cos(legRx));
        }
      }
    }
    pivot(p[10],0,.718,.77,0,0,i===1 ? .14:0,1-.55*slip,
      .56+excitement*.47+.42*cheer+.62*slip+.12*Math.sin(a*14),1).premultiply(p[1]);
    if(toy) pivot(p[14],.95,.03,0,turn,0,0);
  }};
}

export function team(make,parent,base) {
  const cast=lanes.map((x,i)=>{
    const root=new Group(); root.scale.setScalar(size); parent.add(root);
    const pup=monkey(make,root,base,i);
    return {root,pup,gaze:0,phase:[0,1.6,3.1][i],lastS:0,activeClimb:0};
  });
  function update(race,t,motion,dt) {
    const finish=race.phase==='celebrate'||race.phase==='prize';
    const seconds=finish?race.phaseTime+(race.phase==='prize'?FINALE:0):0;
    for(const r of race.racers) {
      const {i}=r, actor=cast[i], {root,pup}=actor, a=t*3.64+i*2.51;
      const win=race.phase==='celebrate' && i===race.winner;
      const slip=finish?0:r.miss;
      const player=i===0;
      const peek=i===2?-1:1;
      const mime=player && race.phase==='ready'?motion.hint:0;
      const kick=player?motion.tension:0;
      // Advance limb climb cycle strictly from actual distance climbed!
      // When the player stops pulling, ds -> 0 and Pip holds steady on the rope.
      if(r.s<actor.lastS) actor.lastS=r.s;
      const ds=Math.max(0,r.s-actor.lastS);
      actor.lastS=r.s;
      actor.phase+=ds*2.15;
      const moving=unit(r.v/1.4);
      actor.activeClimb+=(moving-actor.activeClimb)*(1-Math.exp(-dt*10));
      const joy=finish ? .38+.62*(1-smooth((seconds-2.6)/1.1))
        : player && race.boost>0 ? .90:0;
      const energy=unit(.12+.53*r.kick+.23*joy+.46*motion.sprint+.32*kick);
      const wave=smooth((Math.sin(a*.44)-.78)*5);
      let glance=wave*(i===1?1:-1);
      if(finish) glance=Math.sign(lanes[race.winner]-lanes[i])*(1-smooth((seconds-1.7)/.8));
      else if(mime>0) glance=-mime;
      else if(r.look>0) glance=(i===1 || (player && r.look>.99))?1:-1;
      actor.gaze+=(glance-actor.gaze)*(1-Math.exp(-dt*9));
      const look=actor.gaze;
      // Pulls give a crisp upward climb tug; only simulated distance determines rank.
      const bob=player?motion.lift:0;
      const climbPump=.008*actor.activeClimb*Math.sin(actor.phase*2);
      const y=climbY(race,r)+bob+climbPump+motion.go*.013-.006*motion.signal-.034*motion.sprint;
      const sway=actor.activeClimb*.006*Math.sin(actor.phase)+.002*Math.sin(a);
      const hugX=peek*.26*size;
      root.position.set(lanes[i]+hugX+sway,y+.003*Math.sin(a*1.5),trackZ);
      root.rotation.set(
        -.04+.022*Math.cos(a)+bob*1.8,
        -.18*lanes[i],
        .055*actor.activeClimb*Math.cos(actor.phase)+.18*slip*Math.sin(t*12)-.06*mime+.04*kick
      );
      const swinging=win?smooth((seconds-.08)/.28)*(1-smooth((seconds-3.65)/.45)):0;
      const clinging=1-swinging;
      if(!win) {
        pup.mesh.position.set(0,.03*energy*Math.sin(a*2)+.09*joy*Math.abs(Math.sin(t*7))
          -.06*motion.signal+.08*motion.go+.04*mime-.04*kick,0);
        pup.mesh.rotation.set(-.08*energy+.12*kick,0,-.065*look+.06*mime);
        pup.mesh.scale.setScalar(1);
      }
      const readyMime=player && race.phase==='ready'?(1.02-.90*mime)*(1-motion.press):0;
      const wink=!player && !finish ? wave : 0;
      pup.animate(t,look,energy,joy,slip,readyMime,0,actor.phase,clinging,swinging,wink);
    }
  }
  return {cast,update};
}
