import { Group } from '@iwsdk/core';
import { cream, dark, gold, lacquer, light, pi, pivot, red, tau, walnut } from './art.js';
import { basketY, FINALE } from './race.js';
import { smooth, unit } from './rope.js';

const coats=[0x77341f,0x4a2430,0xad4b20], faces=[0xffbe78,0xe69762,0xffcb83];
const silk=[red,0x147ae7,0xffbe0b], trim=[0x8f1235,0x222e90,0xd45b0b];
const sides=[-1,1];
export const lanes=[.034,-.237,.305], size=.106, trackZ=-.122;

function star(b,x,y,z,r) {
  for(let i=0;i<5;i++) {
    const a=tau*i/5;
    b.cylinder(light,x+r*.34*Math.sin(a),y+r*.34*Math.cos(a),z,r*.46,1.29*r,.004,5,0,0,-a);
  }
}

export function basket(make,parent,mat,i) {
  const b=make();
  b.finish(.055,1);
  b.cylinder(0xffbb61,0,-.474,0,.695,.8,.91,32);
  b.finish(.08);
  b.cylinder(0x50202a,0,-.059,0,.876,.028,.88,24);
  b.ring(walnut,0,-.86,0,.69,.056,26,pi/2);
  b.ring(silk[i],0,-.752,0,.754,.055,28,pi/2);
  b.ring(trim[i],0,-.165,0,.893,.07,28,pi/2);
  b.ring(silk[i],0,-.048,0,.91,.092,32,pi/2);
  b.finish(.32);
  b.ring(0x712c23,0,-.694,0,.765,.017,28,pi/2);
  b.ring(light,0,-.705,0,.769,.014,28,pi/2);
  b.ring(gold,0,-.235,0,.895,.021,26,pi/2);
  b.ring(light,0,.006,0,.927,.023,28,pi/2);
  for(let j=0;j<12;j++) {
    const x=Math.sin(j*pi/6),z=Math.cos(j*pi/6);
    b.line(0x893c21,[.728*x,-.802,.728*z],[.91*x,-.109,.91*z],.032);
    b.ball(gold,.99*x,-.062,.99*z,.049,.045,.045,6);
  }
  for(const s of sides) {
    b.line(0xffd27c,[s*.7,-.72,0],[s*.96,.13,0],.037);
    b.ring(gold,s*.948,.067,0,.093,.03,11);
    b.line(walnut,[s*.957,.144,0],[s*.957,.22,0],.043);
  }
  b.cylinder(trim[i],0,-.43,.857,.288,.084,.29,20,pi/2+.2);
  b.ring(gold,0,-.43,.899,.27,.037,18,.2);
  b.ball(silk[i],0,-.43,.912,.241,.241,.047,14,.2);
  star(b,0,-.426,.975,.18);
  return b.mesh(parent,mat);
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
  b.finish(.055);
  b.ball(coat,0,.19,0,.466,.591,.36,12);
  b.ball(face,0,.14,.226,.319,.419,.168,10);
  for(const s of sides) {
    b.ball(coat,s*.31,-.195,0,.19,.32,.23,8,0,0,s*.33);
    b.ball(face,s*.385,-.435,.12,.196,.142,.235,9);
  }
  b.ring(silk[i],0,.46,0,.401,.109,16,pi/2);
  b.ball(trim[i],-.28,.424,.316,.138,.109,.12,9);
  b.blade(silk[i],[-.23,.432,.318],[-.448,.139,.29],.086,.019);
  b.ball(gold,-.28,.424,.405,.068,.064,.036,8);
  b.blade(silk[i],[-.23,.547,0],[-.879,.44,-.14],.15,.064);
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
    b.tube(coat,[[s*.305,.39,.07],[s*.544,.202,.272],[s*.607,.11,.541]],.129,8,8);
    b.ball(face,s*.605,.098,.565,.166,.145,.167,10);
    b.ball(face,s*.466,.116,.623,.083,.091,.092,8);
    for(let j=-1;j<2;j++) b.ball(face,s*(.607+.085*j),.05,.684,.056,.082,.064,7);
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
  const side=i===1?-1:1;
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
  const material=lacquer(base,{bones:15,cross:true,animate:`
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
  return {mesh,animate(t,look,excitement,cheer,slip,wave,turn=0) {
    const a=t+i*1.86, bounce=Math.sin(a*8.7);
    const blink=1-.922*smooth((.092-Math.abs((a%(3.74-.24*i))-.2))/.062);
    const bob=.045*Math.sin(a*3.5)+.052*excitement*bounce;
    const roll=.085*Math.sin(a*2.46)+slip*.48+cheer*.14*Math.sin(a*8);
    pivot(p[1],0,.82,0,-.05-.12*excitement+bob,look*.35,roll);
    for(let j=0;j<2;j++) {
      const s=sides[j];
      pivot(p[j+2],s*.654,1,0,0,s*.27*Math.cos(a*7),s*(bob*2+.17*Math.sin(a*9))).premultiply(p[1]);
      const open=i===1&&s>0&&wave>.5 ? .078:blink;
      pivot(p[j+4],s*.3,1.047,.65,0,0,0,1,open,1);
      p[j+12].makeTranslation(.045*look,.018*excitement,0).premultiply(p[j+4]).premultiply(p[1]);
      p[j+4].premultiply(p[1]);
      pivot(p[j+6],s*.312,1.316,.66,0,0,s*(i===1 ? .24:-.08)-.24*look);
      p[j+6].elements[13]+=.055*excitement+.054*slip+.021*bounce;
      p[j+6].premultiply(p[1]);
      const lift=toy ? .65+.51*s*Math.sin(turn):Math.max(cheer,slip,s<0?wave:excitement*.53);
      pivot(p[j+8],s*.302,.389,.072,-.18*lift,s*.12*lift,s*lift*(1.77+.36*Math.sin(a*12+s)));
    }
    pivot(p[10],0,.718,.77,0,0,i===1 ? .14:0,1-.55*slip,
      .56+excitement*.47+.42*cheer+.62*slip+.12*Math.sin(a*14),1).premultiply(p[1]);
    if(toy) pivot(p[14],.95,.03,0,turn,0,0);
  }};
}

export function team(make,parent,base) {
  const bucketMat=lacquer(base,{cross:true,surface:`
    float d=length(vec2(raw.x,raw.y+.43));
    if(finish.y>.5 && finish.y<1.5 && raw.z>.5)
      col*=.64+.36*smoothstep(.26,.42,d);
    // Catch a glint on the embossed badge as the basket tilts.
    if(raw.z>.947 && d<.25) {
      float glint=1.-smoothstep(.02,.09,abs(raw.x-.38*raw.y+mod(clock*.67,3.)-1.9));
      col+=vec3(1.,.77,.29)*(.55*glint+.23*summit);
    }
  `});
  const cast=lanes.map((x,i)=>{
    const root=new Group(); root.scale.setScalar(size); parent.add(root);
    const bin=basket(make,root,bucketMat,i);
    const pup=monkey(make,root,base,i);
    return {root,bin,pup,gaze:0};
  });
  function update(race,t,motion,dt) {
    const finish=race.phase==='celebrate'||race.phase==='prize';
    const seconds=finish?race.phaseTime+(race.phase==='prize'?FINALE:0):0;
    for(const r of race.racers) {
      const {i}=r, {root,pup}=cast[i], a=t*3.64+i*2.51;
      const win=race.phase==='celebrate' && i===race.winner;
      const slip=finish?0:r.miss;
      const player=i===0;
      const mime=player && race.phase==='ready'?motion.hint:0;
      const kick=player?motion.tension:0;
      const joy=finish ? .38+.62*(1-smooth((seconds-2.6)/1.1))
        : player && race.boost>0 ? .90:0;
      const energy=unit(.15+.53*r.kick+.23*joy+.53*motion.sprint+.26*kick);
      const wave=smooth((Math.sin(a*.44)-.78)*5);
      let glance=wave*(i===1?1:-1);
      if(finish) glance=Math.sign(lanes[race.winner]-lanes[i])*(1-smooth((seconds-1.7)/.8));
      else if(mime>0) glance=-mime;
      else if(r.look>0) glance=(i===1 || (player && r.look>.99))?1:-1;
      const actor=cast[i];
      actor.gaze+=(glance-actor.gaze)*(1-Math.exp(-dt*9));
      const look=actor.gaze;
      // Pulls give a little weight to the suspended basket. Only the
      // simulated distance determines who is in front.
      const bob=player?motion.lift:0;
      // Keep the helmets below the rigging as the finish tape comes into view.
      const y=basketY(race,r)+bob+motion.go*.013-.006*motion.signal
        -.038*motion.sprint-(win ? .067*motion.release:0);
      root.position.set(lanes[i]+.006*Math.sin(a),y+.004*Math.sin(a*1.5),trackZ);
      root.rotation.set(-.09+.029*Math.cos(a)+bob*2,-.27*lanes[i],
        .044*Math.sin(a)+.18*slip*Math.sin(t*12)-.08*mime+.044*kick);
      if(!win) {
        pup.mesh.position.set(0,.04*energy*Math.sin(a*2)+.113*joy*Math.abs(Math.sin(t*7))
          -.074*motion.signal+.092*motion.go+.05*mime-.07*kick,0);
        pup.mesh.rotation.set(-.12*energy+.17*kick,0,-.085*look+.09*mime);
        pup.mesh.scale.setScalar(1);
      }
      // The red rider reaches up, then mimes a downward tug in time with
      // the moving cuff of light on the rope. No ghost motion once held.
      const gesture=player && race.phase==='ready'?(1.06-.94*mime)*(1-motion.press):wave*unit(1-seconds);
      pup.animate(t,look,energy,joy,slip,gesture);
    }
  }
  return {cast,update};
}
