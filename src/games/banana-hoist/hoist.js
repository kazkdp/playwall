import { Group, Vector2, Vector3 } from '@iwsdk/core';
import { cream, gold, lacquer, light, pi, red, tau, teal, walnut } from './art.js';
import { lanes, ropeZ } from './monkeys.js';
import { smooth } from './rope.js';

const up=new Vector3(0,1,0), vector=new Vector3();
export function span(mesh,x,y,z,x2,y2,z2) {
  vector.set(x2-x,y2-y,z2-z);
  mesh.scale.y=vector.length();
  mesh.quaternion.setFromUnitVectors(up,vector.normalize());
  mesh.position.set((x+x2)*.5,(y+y2)*.5,(z+z2)*.5);
}
function wheel(b,r) {
  b.finish(.36);
  b.cylinder(0x853517,0,0,0,r,.63*r,r,22,pi/2);
  b.cylinder(0xc37619,0,0,.31*r,r,.14*r,r,22,pi/2);
  b.cylinder(teal,0,0,.365*r,r*.74,.12*r,r*.74,20,pi/2);
  b.ring(0x47222a,0,0,.399*r,.765*r,.064*r,22);
  b.ring(light,0,0,.394*r,.91*r,.083*r,24);
  b.ring(gold,0,0,.434*r,.68*r,.028*r,20);
  b.ring(gold,0,0,-.33*r,.95*r,.082*r,20);
  for(let j=0;j<6;j++) {
    const a=j*pi/3;
    b.box(gold,.46*r*Math.sin(a),.46*r*Math.cos(a),.436*r,.119*r,.63*r,.12*r,0,0,-a);
    b.ball(0x8c4217,.829*r*Math.sin(a),.829*r*Math.cos(a),.466*r,.055*r,.055*r,.033*r,6);
  }
  b.cylinder(gold,0,0,.46*r,.32*r,.22*r,.31*r,12,pi/2);
  b.cylinder(light,0,0,.61*r,.179*r,.11*r,.143*r,6,pi/2);
  b.box(0x7b321a,0,0,.668*r,.19*r,.036*r,.011*r,.0,0,-.4);
}

export function gantry(make,root,base) {
  const b=make(), mat=lacquer(base,{surface:`
    if(finish.y>5.5) {
      float chase=.5+.5*cos(clock*5.-raw.x*28.);
      col*=.58+.56*chase;
      col+=vec3(1.,.64,.18)*(.09+marquee+.23*charge)*(.42+.63*chase);
    }
  `});
  b.finish(.06,2);
  b.box(walnut,0,.306,-.159,1.17,.049,.089);
  b.box(0xbc5721,0,.314,-.11,1.19,.021,.025);
  b.finish(.29);
  b.box(gold,0,.281,-.111,1.16,.006,.021);
  for(let s of [-1,1]) {
    const x=.519*s;
    b.finish(.055,2);
    b.box(walnut,x,0,-.122,.043,.665,.064);
    b.line(0x6e261e,[x-.017,-.332,-.091],[x-.017,.332,-.091],.008);
    b.line(0xb66429,[x+.017,-.332,-.091],[x+.017,.332,-.091],.008);
    b.finish(.22);
    b.box(0xe08534,x-s*.009,0,-.08,.011,.656,.019);
    b.line(walnut,[x,.16,-.127],[x-s*.12,.309,-.127],.017);
    for(let k=-2;k<=2;k++) {
      const y=.128*k;
      b.cylinder(0x4c2120,x,y,-.118,.045,.038,.044,8);
      b.cylinder(gold,x,y,-.118,.047,.026,.046,10);
      b.ball(0x783622,x,y,-.07,.006,.006,.005,7);
    }
    b.tube(0x634031,[[x,.267,-.087],[s*.41,.192,-.097],[s*.322,.269,-.137]],.004);
    for(let j=0;j<4;j++) {
      const u=s*(.379+j*.035);
      b.cylinder([red,cream,teal,gold][j],u,.174+.007*j*j,-.091,.001,.047,.022,3);
    }
  }
  b.box(0x551e2b,0,.305,-.097,1.12,.033,.022);
  b.box(gold,0,.324,-.087,1.12,.004,.004);
  b.box(gold,0,.286,-.087,1.12,.004,.004);
  b.finish(.36,6);
  for(let i=0;i<27;i++) b.ball(i%2?cream:gold,-.532+.041*i,.306,-.08,.009,.009,.008,8);
  b.mesh(root,mat);
  const wheels=lanes.map(x=>{
    const w=make();wheel(w,.034);
    const mesh=w.mesh(root,mat);
    mesh.position.set(x,.292,ropeZ+.018);
    return mesh;
  });
  // Three vertical braided climbing ropes (middle = player, left & right = rivals).
  const climbLines=make(), ropePitch=.088;
  for(let i=0;i<3;i++) {
    climbLines.joint=i;
    for(let j=0;j<3;j++) {
      const pts=[];
      for(let k=0;k<=44;k++) {
        const y=.295-k*.74/44;
        const a=tau*((.295-y)/ropePitch+j/3);
        pts.push([.0052*Math.sin(a),y,.0052*Math.cos(a)]);
      }
      climbLines.tube([0xffd783,0xe29239,0xffe8a6][j],pts,.0068,44,5);
    }
  }
  const grips=new Vector3(), tugs=new Vector3();
  const ropeMat=lacquer(base,{bones:3,uniforms:{grips:{value:grips},tugs:{value:tugs}},
    declarations:`
      uniform vec3 grips, tugs;
      varying float laneId;
    `,
    animate:`
      laneId=joint;
      float turn=71.3998*ascent*6.85;
      mat2 rot=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
      p.xz=rot*p.xz; raw.xz=p.xz;
      n.xz=rot*n.xz;
      float gy=joint<.5?grips.x:joint<1.5?grips.y:grips.z;
      float tug=joint<.5?tugs.x:joint<1.5?tugs.y:tugs.z;
      float pin=smoothstep(.295,.14,p.y);
      p.x+=tug*pin*(1.-smoothstep(.0,.34,abs(p.y-gy)));
      finish.x=.10;
    `,
    surface:`
      float down=raw.y+6.85*ascent;
      float grain=sin(1280.*down+sin(raw.x*220.)*2.5);
      col*=.93+.07*grain;
      col+=vec3(.24,.065,.012)*smoothstep(.88,.95,cos(down*71.4));
      if(laneId<.5 && charge>.4) {
        float streak=smoothstep(.65,.98,sin(down*36.-clock*12.));
        col+=vec3(1.,.78,.22)*streak*(charge-.4)*.55;
      }
    `,
  });
  const ropes=climbLines.mesh(root,ropeMat);
  ropes.frustumCulled=false;
  const poses=ropeMat.uniforms.pose.value;
  for(let i=0;i<3;i++) poses[i].makeTranslation(lanes[i],0,ropeZ);
  const marker=make();
  // A hanging enamel sign with two turned suspension struts.
  marker.finish(.22);
  for(const depth of [0,.017,.027]) {
    const color=depth===0?walnut:depth===.017?gold:0x12404b;
    const radius=depth===0 ? .067:depth===.017 ? .062:.055;
    marker.box(color,0,0,depth,.23,2*radius,.022);
    for(const sign of [-1,1])
      marker.cylinder(color,.115*sign,0,depth,radius,.022,radius,24,pi/2);
  }
  for(const sign of [-1,1]) {
    marker.line(walnut,[sign*.124,.041,-.008],[sign*.124,.185,-.034],.007);
    marker.cylinder(gold,sign*.124,.073,-.014,.009,.009,.009,9);
    marker.ball(light,sign*.056,0,.041,.005,.005,.005,7);
  }
  for(let j=-1;j<=1;j++) {
    marker.ring(0x0d212c,j*.111,0,.041,.041,.011,22);
    marker.ring(gold,j*.111,0,.047,.041,.006,24);
    marker.joint=j+2;
    marker.ball(0xffffff,j*.111,0,.047,.037,.037,.024,18);
    marker.finish(.03,3);
    marker.ball(0xfff8e4,j*.111-.012,.014,.068,.008,.004,.003,8,0,0,.55);
    marker.finish(.22);
    marker.joint=0;
  }
  const lamps=lacquer(base,{uniforms:{lit:{value:0}},declarations:'uniform float lit;',animate:`
    if(joint>.5) {
      shade=joint<1.5?vec3(1.,.036,.04):joint<2.5?vec3(1.,.56,.013):vec3(.07,1.,.38);
      if(finish.y>2.5) shade=mix(vec3(.21),vec3(1.),step(joint,lit));
      else if(lit<joint) shade=vec3(.013,.008,.017)+.096*shade;
      else {finish.y=3.;shade*=.69+marquee*.82;}
    }`});
  const lights=marker.mesh(root,lamps);
  const gate=make();
  gate.box(0x7d2b20,0,0,0,1.1,.034,.029);
  for(let i=0;i<44;i++) gate.box(i%2?cream:red,(i-21.5)*.025,0,.017,.025,.022,.012);
  const start=gate.mesh(root,mat);
  return (race,cast,motion)=>{
    for(let j=0;j<3;j++) {
      const actor=cast[j];
      grips.setComponent(j,actor.root.position.y+.045);
      tugs.setComponent(j,(actor.root.position.x-lanes[j])*.18);
      wheels[j].rotation.z=race.racers[j].s*1.2;
    }
    const opening=race.phase==='ready'||race.phase==='count';
    lights.visible=opening || (race.phase==='race'&&race.time<.56);
    lamps.uniforms.lit.value=race.light;
    lights.position.set(lanes[0],.19+.23*smooth(race.time/.56)-.008*motion.signal,-.064);
    lights.rotation.z=.009*Math.sin(base.clock.value*3.7)+.019*motion.signal;
    start.position.set(0,-.251-race.lead*.053,-.145);
    start.visible=race.lead<4;
  };
}

export function hoist(make,group,base,glass,scale) {
  const root=new Group();group.add(root);
  const mat=lacquer(base,{cross:true}), b=make();
  // The support reaches from the woodwork into the room, ending at the axle.
  b.finish(.08,2);
  b.cylinder(0x8c4426,0,0,0,.027,1,.027,8);
  const arm=b.mesh(group,mat);
  const hub=make();
  hub.finish(.27);
  hub.box(walnut,-.052,.01,-.048,.071,.06,.049);
  hub.box(gold,-.052,.01,-.023,.074,.046,.019);
  hub.tube(0xe8a447,[[0,-.016,0],[0,.01,0],[-.016,.048,0],[-.051,.061,0],[-.102,.027,0],[-.096,-.009,-.028],[-.055,0,-.05]],.015);
  hub.mesh(root,mat);
  const w=make();wheel(w,.048);
  w.finish(.33);
  w.ring(red,0,0,.022,.025,.0021,18);
  w.ball(red,0,0,.033,.009,.009,.004,9);
  for(let j=0;j<5;j++) {
    const a=tau*j/5;
    w.cylinder(light,.002*Math.sin(a),.002*Math.cos(a),.037,.0027,.008,.0003,5,0,0,-a);
  }
  const reel=w.mesh(root,mat);
  reel.position.set(-.052,.009,.021);
  const twist=make(), pitch=.111;
  for(let j=0;j<3;j++) {
    const winding=[];
    for(let k=0;k<=120;k++) {
      const a=tau*(k/20+j/3);
      winding.push([.008*Math.sin(a),-pitch*k/20,.008*Math.cos(a)]);
    }
    twist.tube([0xffd783,0xe79a41,0xffebac][j],winding,.0099,120,7);
  }
  const uniforms={travel:{value:0},bend:{value:0},guide:{value:0},band:{value:-1},hold:{value:0},pins:{value:new Vector2(-1,-1)},hint:{value:0}};
  const hemp=lacquer(base,{cross:true,uniforms,
    declarations:`
      uniform float travel,bend,guide,band,hold,hint;
      uniform vec2 pins;
      varying float pressure;
    `,
    animate:`
      float turn=56.605*travel;
      mat2 rot=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
      p.xz=rot*p.xz; raw.xz=p.xz;
      n.xz=rot*n.xz;
      vec2 delta=abs(pins+p.y);
      pressure=1.-smoothstep(.016,.064,min(delta.x,delta.y));
      p.xz*=1.-.13*pressure;
      p.x+=bend*smoothstep(.0,.21,-p.y);
      p.z+=.006*sin(clock*3.9+p.y*11.)*p.y*(1.-hold);
      finish.x=.11;
    `,
    surface:`
      float down=-raw.y-travel;
      float grain=sin(1320.*down+sin(raw.x*181.)*3.);
      col*=.94+.069*grain;
      float g=band<0.?0.:1.-smoothstep(.099,.108,abs(raw.y+.155+band));
      col=mix(col,vec3(1.2,.47,.002)*(.78+.28*bright)+spec*vec3(.32,.23,.01),g);
      float pulse=1.-smoothstep(.0,.037,abs(mod(raw.y+clock*.46+.34,.61)-.305));
      float angle=atan(raw.x,raw.z);
      float silk=abs(-raw.y-.17-hint*.21-.025*cos(3.*angle));
      if(guide>.6 && band<0.) {
        col=mix(col,vec3(.95,.026,.038)*(.4+.81*bright),1.-smoothstep(.021,.024,silk));
        col=mix(col,vec3(1.,.84,.45),1.-smoothstep(.002,.004,abs(silk-.015)));
      }
      col+=vec3(1.,.76,.18)*(g*(.17+.12*sin(clock*9.))+guide*(.062+.39*pulse)+.21*pressure);
      // Amber edges on either side of each separately tracked hand.
      col+=vec3(1.,.56,.17)*(1.-smoothstep(.07,.22,abs(pressure-.46)))*.86;
      col+=vec3(.26,.068,.012)*smoothstep(.88,.95,cos(down*57.));
    `,
  });
  const rope=twist.mesh(root,hemp), end=make();
  end.finish(.3);
  end.cylinder(red,0,-.006,0,.027,.062,.024);
  for(let k=-1;k<=1;k++) end.ring(light,0,k*.024-.006,0,.026,.004,10,pi/2);
  end.ball(gold,0,-.056,0,.032,.027,.032,12);
  for(let j=-3;j<=3;j++) end.line(j%2?0xe57821:0xffd778,[.003*j,-.059,0],[.01*j,-.101,.008*Math.sin(j)],.006,5);
  const tassel=end.mesh(root,mat);
  const length=.666;
  let spin=0;
  return (rig,input,race,dt,motion)=>{
    root.visible=arm.visible=rig.safe;
    root.position.set(rig.x,rig.top,rig.z);
    const h=rig.top-rig.bottom;
    span(arm,-.15*scale,.289*scale,glass-.055*scale,rig.x-.052,rig.top+.009,rig.z-.046);
    rope.scale.y=h/length;
    tassel.position.set(input.deflect,-h,0);
    tassel.rotation.z=input.deflect*4+.06*Math.sin(base.clock.value*3)*(1-motion.press);
    const boost=race.boost>0;
    spin+=boost?dt*13:0;
    reel.rotation.z=-spin-input.travel/.052;
    uniforms.travel.value=input.travel/rope.scale.y;
    uniforms.bend.value=input.deflect;
    uniforms.hold.value=motion.press;
    for(let i=0;i<2;i++) {
      const hand=input.contacts[i];
      uniforms.pins.value.setComponent(i,hand.held?(rig.top-hand.y)/rope.scale.y:-1);
    }
    uniforms.hint.value=motion.hint;
    const inviting=race.phase==='ready'||(race.phase==='prize' && race.phaseTime>1.65);
    uniforms.guide.value=inviting&&!input.owner?1:boost||input.near ? .55:0;
    uniforms.band.value=race.gold;
  };
}
