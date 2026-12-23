import { Group, Quaternion, Vector3 } from '@iwsdk/core';
import { cream, gold, lacquer, light, pi, red, teal, walnut } from './art.js';
import { lanes, monkey, size, trackZ } from './monkeys.js';
import { smooth, unit } from './rope.js';
import { windPrize } from './race.js';
import { span } from './hoist.js';

function bananas(make,root,base) {
  const b=make();
  b.finish(.26);
  // Cupped crescents fan out from one stem. Their dark tips and a thin
  // ridge along the lit edge keep the bunch readable against the sky.
  for(let i=-2;i<=2;i++) {
    const dx=i*.025, z=.031-.018*Math.abs(i), curl=i*.012;
    const end=[dx+curl,-.039+.013*Math.abs(i),z+.038];
    const p=[[0,.034,0],[dx*.56,.006,z*.48],[dx,-.04,z],[dx+curl*.63,end[1]-.02,z+.021],end];
    b.tube(i%2?0xffad07:0xffda1f,p,.0156,12,9);
    b.ball(0xffcc0f,...end,.0156,.014,.0156,9);
    b.ball(0x8c3c19,end[0],end[1]+.009,end[2]+.009,.007,.006,.007,7);
    b.tube(light,[[dx*.56,.005,z*.48+.015],[dx,-.031,z+.014],
      [dx+curl*.69,end[1]-.006,z+.024]],.002,7,4);
  }
  b.cylinder(0x937523,0,.045,0,.016,.049,.011,9,0,0,.19);
  b.blade(0x65ad2b,[0,.05,0],[.063,.064,0],.017,.021);
  b.blade(0x31963e,[0,.05,0],[-.045,.074,-.013],.012,.007);
  const glint={value:0};
  const mat=lacquer(base,{cross:true,uniforms:{glint},declarations:'uniform float glint;',surface:`
    float sweep=1.-smoothstep(.0,.021,abs(raw.x+.55*raw.y+.15-mod(clock*.21,.36)));
    col+=vec3(1.,.83,.23)*(.36*sweep+.47*glint);
  `});
  return b.mesh(root,mat);
}

function tape(make,root,base,side) {
  const b=make();
  // Thin continuous cloth. The two ends stay pinned to the side posts.
  for(let i=0;i<36;i++) b.box(cream,side*(i+.5)/36,0,0,1/36,.028,.003);
  const mat=lacquer(base,{uniforms:{split:{value:0},spanX:{value:1}},
    declarations:'uniform float split, spanX;',
    animate:`
      float u=1.-abs(raw.x);
      p.y+=split*u*(.061*sin(10.*split+u*6.)-.146*split);
      p.z-=.061*split*u*(1.+sin(14.*split+4.*u));
      p.y-=.005*(1.-split)*abs(sin(3.14159*raw.x));
    `,
    surface:`
      float checks=mod(floor(raw.x*spanX*74.)+step(0.,raw.y),2.);
      vec3 fabric=mix(vec3(.021,.008,.045),vec3(1.,.94,.73),checks);
      if(abs(raw.y)>.011) fabric=vec3(.86,.031,.034);
      col=fabric*(.77+.32*bright+.088*sin(32.*raw.x+clock*3.));
    `,
  });
  return b.mesh(root,mat);
}

function prizeBooth(make,group,mat,base) {
  const dock=new Group();group.add(dock);
  const b=make();
  b.finish(.17);
  b.cylinder(teal,0,-.089,0,.083,.034,.098,28);
  b.cylinder(0x39242a,0,-.107,0,.077,.012,.084,24);
  b.cylinder(0xc15b25,0,-.073,0,.096,.012,.093,28);
  for(let j=0;j<18;j++) {
    const a=j*pi/9;
    b.ball(j%2?red:cream,.089*Math.sin(a),-.089,.089*Math.cos(a),.012,.011,.006,7,0,a);
  }
  b.cylinder(walnut,0,-.065,0,.082,.021,.087,18);
  for(let y of [-.104,-.075]) b.ring(gold,0,y,0,.094,.006,20,pi/2);
  b.ring(light,0,-.055,0,.079,.0024,24,pi/2);
  b.ring(0xe98b39,0,-.055,0,.069,.001,24,pi/2);
  b.cylinder(0xffd290,0,.068,-.012,.006,.263,.006,7);
  b.cylinder(gold,0,-.044,-.012,.019,.021,.012,12);
  b.ball(gold,0,.197,-.012,.018,.018,.018,9);
  b.blade(red,[0,.174,-.012],[-.076,.166,-.012],.022,.006);
  b.ball(light,-.033,.176,-.001,.009,.009,.003,8);
  b.mesh(dock,mat);
  const awards=[0,1,2].map(i=>monkey(make,dock,base,i,true));
  const key=new Vector3();
  const shade=make();
  shade.ball(0x48232b,0,0,0,.038,.0016,.025,14);
  const contact=shade.mesh(dock,mat);
  let lastScale=0;
  return (race,rig,hands,touches,t)=>{
    // The first grab starts replay immediately. Let the prize bow out
    // independently, with no further winding or contact during the exit.
    if(race.phase!=='prize') {
      const fade=base.resetMix.value;
      dock.visible=rig.safe && fade>0 && lastScale>0;
      if(dock.visible) {
        dock.scale.setScalar(lastScale*fade);
        dock.rotation.y=-.32+.135*Math.sin(t*1.85)-.67*(1-fade);
      }
      return;
    }
    dock.visible=rig.safe;
    if(!dock.visible) return;
    const age=race.phaseTime, show=smooth(age/.54);
    dock.position.set(rig.prizeX,rig.prizeY-.035-.115*(1-show),rig.z-.015);
    const settle=smooth((age-.36)/.43);
    dock.scale.setScalar(.01+show+.09*Math.sin(show*pi)+.047*Math.sin(settle*2*pi)*(1-settle));
    lastScale=dock.scale.x;
    dock.rotation.y=-.32+.135*Math.sin(t*1.85);
    const rank=race.racers[0].place-1;
    for(let i=0;i<3;i++) awards[i].mesh.visible=rank===i;
    const doll=awards[rank];
    doll.mesh.scale.setScalar(.056);
    const height=.133*(1-Math.abs(2*race.climb-1));
    contact.position.set(-.012,-.054,.02);
    contact.scale.setScalar(1-.36*height/.133);
    doll.mesh.position.set(-.012,-.028+height,.021);
    doll.mesh.rotation.z=.083*Math.sin(race.turn);
    doll.animate(t,.34,race.wind,0,0,0,race.turn);
    key.set(.05,doll.mesh.position.y+.01,.018).applyQuaternion(dock.quaternion).add(dock.position);
    let near=false;
    for(const h of hands) {
      const p=h.shape?.palm??h;
      if(Math.hypot(key.x-p.x,key.y-p.y,key.z-p.z)<.098) near=true;
    }
    for(const p of touches) if(Math.hypot(key.x-p.x,key.y-p.y,key.z-p.d)<.074) near=true;
    windPrize(race,near);
  };
}

export function finale(make,group,root,base,scale,glass) {
  const front=lacquer(base,{cross:true});
  const ribbon=[tape(make,root,base,-1),tape(make,root,base,1)];
  const fruit=bananas(make,root,base);
  const vine=make();
  vine.cylinder(0x366521,0,0,0,.008,1,.008,7);
  for(let i=0;i<7;i++) vine.blade(i%2?0x77c02d:0x3d9d3c,[0,.42-i*.1,0],
    [i%2 ? .049:-.046,.38-i*.1,.009],.017,.022);
  const swing=vine.mesh(root,front);
  const prize=prizeBooth(make,group,front,base);
  const p=new Vector3(),hand=new Vector3(),inv=new Quaternion();
  return (race,rig,cast,hands,touches,t,motion)=>{
    prize(race,rig,hands,touches,t);
    const won=race.phase==='celebrate', seconds=won?race.phaseTime:0;
    const summit=smooth((race.lead-86)/11), split=won?smooth(seconds/.54):0;
    const y=.52-.277*summit-.016*smooth((race.lead-97)/3);
    const lane=won?lanes[race.winner]:0;
    for(let i=0;i<2;i++) {
      const side=i?1:-1, strip=ribbon[i];
      strip.visible=race.phase!=='prize' && race.lead>86 && split<1;
      const length=(.51-lane*side)*(1-.998*split);
      strip.material.uniforms.split.value=split;
      strip.material.uniforms.spanX.value=length;
      strip.scale.x=length;
      strip.position.set(side*(.51-length),y,-.006);
    }
    fruit.visible=race.lead>84 && race.phase!=='prize' && seconds<4.02;
    // Hang in the gap between red and yellow until the winner takes it.
    fruit.position.set(.171,.55-summit*.352,-.018);
    fruit.material.uniforms.glint.value=motion.catch;
    fruit.rotation.set(0,.23*Math.sin(t*2.4),.053*Math.sin(t*3));
    fruit.scale.setScalar(.86);
    swing.visible=won && seconds<4.04;
    if(!won) return;
    const {root:bucket,pup}=cast[race.winner];
    const catchUp=smooth((seconds-.085)/.61);
    const arc=smooth((seconds-.62)/.79)*(1-smooth((seconds-3.11)/.86));
    // Step towards the viewer before the swing. A high vertical jump
    // here would put the winner behind the pulley in the winning lane.
    const clear=smooth((seconds-.13)/.49)*(1-smooth((seconds-3.41)/.48));
    const hop=.083*motion.release+.022*clear;
    // The body drops through the bottom of the swing and rises at
    // each end, with momentum fading on the return to the basket.
    const angle=3.67*(seconds-1.41);
    const swingAngle=.43*Math.sin(angle)*(1-.41*unit((seconds-1.44)/2.12));
    const z=rig.safe?Math.min(.27,(rig.z-glass-.083)/scale):0;
    const fly=arc*(.81+.19*Math.cos(angle));
    const rimZ=trackZ+.132*clear;
    const x=bucket.position.x+arc*(.394*Math.sin(swingAngle)-bucket.position.x+.012);
    p.set(x,bucket.position.y+hop-arc*(.124-.394*(1-Math.cos(swingAngle))),rimZ+(z-rimZ)*fly);
    pup.mesh.position.copy(p).sub(bucket.position).applyQuaternion(inv.copy(bucket.quaternion).invert()).divideScalar(size);
    pup.mesh.rotation.set(-.1,-.68*swingAngle*arc,.73*swingAngle*arc);
    pup.mesh.scale.setScalar(1-.15*arc);
    // The winner's hands and the two hanging objects share the same transform.
    pup.mesh.updateMatrix();
    for(let s of [-1,1]) {
      hand.set(.605*s,.098,.565).applyMatrix4(pup.mesh.material.uniforms.pose.value[s<0?8:9])
        .applyMatrix4(pup.mesh.matrix).applyMatrix4(bucket.matrix);
      if(s<0) span(swing,hand.x,hand.y,hand.z,.008,.39,-.069);
      else {
        hand.x+=.027;hand.y-=.041;hand.z+=.019;
        fruit.position.lerp(hand,catchUp);
        fruit.position.y+=.044*Math.sin(pi*catchUp);
        fruit.rotation.z+=.4*motion.catch+.39*arc*swingAngle;
        fruit.scale.setScalar(.86+.14*catchUp-.18*arc-.82*smooth((seconds-3.52)/.5));
      }
    }
  };
}
