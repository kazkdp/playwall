import { Group, Vector3, Vector4 } from '@iwsdk/core';
import { enamel } from './model.js';
import { center, clamp, playerZ, scroll, smooth, surface, width, R } from './race.js';
import { cast, emptyJet, handChoice } from './aim.js';

const ink=0x18263b, brass=0xf6ac36, cream=0xfff2cc, orange=0xff7319;
const colors=[0xffcf11,0xf43b38,0x28d5ba,0xc78afa];
const wings=[0xffb409,0xd62533,0x16b2ac,0xa065ce];
const trim=[0x087895,0xffe7a4,0xf34552,0x504695];
const pi=Math.PI;

// Each duck is a single skinned-by-part mesh. Local +Z is its bill.
const puppet=`
  if(tag.x==1. || tag.x==2.) {
    float side=tag.x==1.?1.:-1.;
    mat2 flap=rotate(side*pose.x);
    vec2 hinge=vec2(side*.051,.04);
    p.xy=hinge+flap*(p.xy-hinge); n.xy=flap*n.xy;
  }
  if(tag.x==3.) {
    mat2 wind=rotate(pose.y);
    p.xz=wind*(p.xz+vec2(0.,.059))-vec2(0.,.059);
    n.xz=wind*n.xz;
  }
  if(tag.x>=4.) {
    if(tag.x==5.) p.y=.093+(p.y-.093)*pose.z;
    if(tag.x==6.) p.y-=motion.x;
    mat2 glance=rotate(pose.w);
    p.xz=glance*(p.xz-vec2(0.,.022))+vec2(0.,.022);
    n.xz=glance*n.xz;
  }
`;

function duck(batch,parent,base,i) {
  const b=batch(), body=colors[i], band=trim[i];
  b.shine=.47;
  b.ball(body,0,.023,0,.065,.051,.083,18);
  b.ball(body,0,.043,-.061,.035,.021,.035,10,.52);
  b.ball(body,0,.056,-.078,.02,.011,.021,8,.6);
  b.cyl(band,0,.061,.019,.046,.017,.045,22);
  b.cyl(cream,0,.056,.019,.047,.003,.047,22);
  b.ball(band,0,.06,-.031,.011,.009,.011,8);
  for (const side of [-1,1]) {
    b.ball(band,side*.014,.051,-.043,.01,.006,.022,8,-.4,-side*.48);
    b.part=side>0?1:2;
    b.ball(wings[i],side*.056,.027,-.01,.015,.027,.049,12,.22);
    for (let k=0;k<3;k++)
      b.ball(body,side*.063,.016+.009*k,-.018-.008*k,.009,.009,.02,8,.35);
    b.part=0;
  }
  if (i) {
    b.part=3; b.shine=.85;
    b.cyl(ink,0,.071,-.059,.012,.008);
    b.cyl(brass,0,.085,-.059,.004,.034);
    for (const side of [-1,1]) b.ring(brass,side*.012,.107,-.059,.012,.0036,12);
  }
  b.part=4; b.shine=.48;
  b.ball(body,0,.089,.022,.055,.053,.054,22);
  b.ball(0xff922a,0,.079,.074,.033,.012,.022,14,.15);
  b.ball(0x8f3921,0,.074,.077,.029,.005,.019,12);
  b.part=6;
  b.ball(orange,0,.070,.075,.029,.0065,.02,14,-.05);
  b.part=4;
  for (const side of [-1,1]) {
    b.ball(0xdf5716,side*.009,.088,.083,.002,.0018,.003,7);
    b.ball(i===1?0xff9476:0xff8754,side*.041,.078,.055,.011,.005,.0038,10,0,side*.83);
    b.part=5; b.shine=.18;
    b.ball(ink,side*.034,.093,.063,.009,.012,.0065,12,0,side*.66);
    b.ball(0x844126,side*.035,.088,.067,.005,.0035,.0028,8,0,side*.66);
    b.ball(0xffffff,side*.035-.002,.098,.069,.0036,.0036,.0036,8);
    b.ball(cream,side*.038,.091,.069,.0015,.0015,.0015,6);
    b.part=4;
    b.ball(i===1?0x842630:wings[i],side*.035,.111,.059,.009,.0024,.002,9,0,side*.68,side*(i===1 ? .36 : -.17));
  }
  b.shine=.34;
  if (i===0) {
    // Porcelain sailor cap, gold button and tiny anchor badge.
    b.cyl(0x12446a,0,.134,.018,.034,.014,.038,20);
    b.cyl(cream,0,.144,.018,.039,.012,.044,20);
    b.ball(0xfffaf0,0,.15,.018,.044,.01,.044,16);
    b.ball(0x134465,0,.133,.05,.036,.003,.024,14,.13);
    b.ball(0xf04a36,0,.16,.018,.01,.006,.01);
    b.cyl(brass,0,.141,.057,.009,.005,.009,12,pi/2);
    b.box(ink,0,.141,.06,.002,.011,.001);
    b.box(ink,0,.138,.06,.009,.002,.001);
    b.ring(ink,0,.145,.06,.002,.0009,8);
  } else if (i===1) {
    b.cyl(0x672a32,0,.116,.022,.049,.009,.046,18);
    for (const side of [-1,1]) {
      b.ball(0x264561,side*.018,.125,.059,.018,.015,.01,10,-.52);
      b.ring(brass,side*.018,.125,.062,.016,.003,12,-.52);
      b.ball(0x65e2eb,side*.018-.003,.129,.069,.009,.002,.002,8,-.5,0,.35);
    }
    b.ball(0xff9932,0,.141,.008,.009,.016,.02,10,-.67);
  } else if (i===2) {
    b.ball(band,.008,.137,.024,.046,.02,.043,14,0,0,-.24);
    b.ball(brass,.017,.155,.024,.007);
  } else {
    for (let k=0;k<6;k++) b.ball(cream,.033+Math.sin(k*1.047)*.014,.127+Math.cos(k*1.047)*.014,.044,.009);
    b.ball(brass,.033,.127,.051,.01);
  }
  const pose=new Vector4(), motion=new Vector4();
  const obj=b.mesh(parent,enamel({...base,pose:{value:pose},motion:{value:motion}},puppet));
  obj.name='Derby duck '+i;
  return {obj,pose,motion,wind:0,prior:0};
}

export function flock(batch,parent,base) {
  const models=colors.map((_,i)=>duck(batch,parent,base,i));
  return {models,update(race,t,dt,onSplash) {
    const party=race.phase==='party', ready=race.phase==='ready', cam=scroll(race);
    for (let i=0;i<models.length;i++) {
      const d=race.ducks[i], m=models[i], o=m.obj;
      o.visible=!!d;
      if (!d) continue;
      const tau=race.celebration;
      const parade=smooth(tau/.72), fade=1-smooth((tau-3.15)/.5);
      // Keep the pack in sight on long straights. Compress only beyond
      // the passing zone. Race times, forces and places always use true s.
      const realZ=i ? cam-d.s : playerZ(d.s);
      const trailing=i?smooth((realZ-.125)/.38):0;
      const leading=i?smooth((-realZ-1.1)/.85):0;
      const far=trailing+leading;
      const z=i && realZ>.105 ? .105+.108*Math.tanh((realZ-.105)/.108) :
        realZ< -1.1 ? -1.1+.61*Math.tanh((realZ+1.1)/.61) : realZ;
      const localS=cam-z, rail=width(race,localS)-R;
      const slot=race.ducks.length===2 ? .7 : 2*(i-1)/(race.ducks.length-2)-1;
      const projectedX=center(race,localS)+rail*slot*.89;
      const x=d.x+(projectedX-d.x)*far;
      const y=d.y+(surface(race,localS)-d.y)*far;
      const k=1-.26*trailing;
      const winner=d.i===race.winner;
      const hop=party ? (winner ? .14 : .064)*Math.abs(Math.sin(tau*5.8)) : 0;
      const turn=ready ? 0 : smooth(race.time/.54);
      const scale=(k+(1-k)*parade)*fade;
      o.visible=scale>.001;
      const row=(i-(race.ducks.length-1)/2)*.18;
      o.position.set(x+(row-x)*parade,
        y*(1-parade)+hop+.004*Math.sin(t*4+i)+.003,
        z+((winner?-.012:-.19)-z)*parade);
      o.scale.setScalar(Math.max(.0001,scale));
      const turnSign=i%2?1:-1;
      const yaw=turnSign*pi*turn*(1-parade)+clamp(-d.vx*1.6,-.63,.63)+.14*Math.sin(t*2+i)+d.spin;
      o.rotation.set(d.air?-d.vy*.4:.05*Math.sin(t*4+i)+d.hit*.42,yaw,
        clamp(-d.vx*.57,-.31,.31)+.057*Math.sin(t*4.8+i),'YXZ');
      const blink=clamp(Math.abs(((t+i*.627)%3.62)-.12)*16,.06,1);
      m.wind+=dt*(.64+d.v*6);
      m.pose.set(.08+(.17+d.thrust*.38+hop*6+d.hit)*Math.sin(t*(ready?6:16)+i),
        m.wind,blink,ready?.52*Math.sin(t*1.8+i*2):.25*Math.sin(t*3+i)+d.look*d.pass*1.75);
      m.motion.x=(party || d.hit>0 || ready) ? .004*(1+Math.sin(t*13+i)):0;
      if (d.splash>m.prior && o.visible && far<.75) onSplash(o.position,i);
      m.prior=d.splash;
    }
  }};
}

const BARREL=.157, RISE=.066;
function pistol(batch,body,base) {
  const b=batch(), enamelBlue=0x079b9e, jade=0x00596d, bronze=0xaf592c;
  const barrel=(c,z,r,h,rt=r)=>b.cyl(c,0,RISE,z,r,h,rt,24,pi/2);
  b.shine=.5;
  // Fluted rosewood grip in a brass saddle, with an open finger guard.
  b.cyl(bronze,0,0,0,.022,.113,.018,14,-.23);
  for (let j=-4;j<=4;j++) b.cyl(0x7b3826,0,j*.01,-j*.0023,.021-j*.00042,.003,.021-j*.00042,14,-.23);
  b.cyl(brass,0,-.055,.013,.024,.013,.023,16,-.23);
  b.ring(brass,0,.014,-.029,.03,.003,22,0,pi/2);
  b.rod(brass,0,.031,-.027,0,.013,-.035,.004);
  barrel(jade,-.026,.033,.132);
  barrel(enamelBlue,-.025,.0345,.106);
  barrel(brass,-.093,.029,.023,.036);
  barrel(enamelBlue,-.121,.016,.046,.024);
  barrel(bronze,-.144,.012,.016,.017);
  for (let j=0;j<5;j++) barrel(brass,-.114-j*.005,.022-j*.001,.002);
  barrel(brass,-.152,.016,.01,.013);
  barrel(ink,-BARREL,.008,.002);
  b.shine=.89;
  for (const z of [-.083,-.074,.019,.03]) barrel(brass,z,.036,.005);
  // Bubble reservoir with a ribbed stopper.
  b.ball(0x20c6c1,0,.098,-.024,.03,.026,.049,18);
  for (const z of [-.049,.001]) b.ring(brass,0,.096,z,.027,.002,24);
  b.cyl(bronze,0,.124,-.024,.013,.008);
  b.cyl(brass,0,.13,-.024,.016,.008,.016,18);
  b.ball(0xe84229,0,.134,-.024,.011,.004,.011);
  for (const side of [-1,1]) {
    const x=side*.035;
    b.rod(brass,x*.84,.046,.016,x*.84,.046,-.073,.002);
    b.cyl(brass,x,RISE,-.03,.019,.006,.019,20,0,0,pi/2);
    b.cyl(jade,x*1.105,RISE,-.03,.015,.003,.015,20,0,0,pi/2);
    b.ball(brass,x*1.16,RISE,-.03,.0025,.01,.006,10,.15);
    for(const z of [-.061,.004]) b.ball(brass,x,RISE,z,.0036);
  }
  barrel(bronze,.042,.033,.01);
  barrel(cream,.049,.026,.004);
  b.ring(brass,0,RISE,.05,.028,.004,24);
  b.shine=.11;
  for(let i=-6;i<=6;i++){
    const a=i*.34;
    b.box(i>3?0xe75238:jade,.021*Math.sin(a),RISE+.021*Math.cos(a),.0515,.0015,i%2 ? .003 : .006,.001,0,0,-a);
  }
  b.ball(brass,0,RISE,.054,.005);
  b.part=1;
  b.box(0xd93d21,0,RISE+.008,.053,.002,.021,.001);
  const needle={value:new Vector4()};
  b.mesh(body,enamel({...base,pose:needle},`
    if(tag.x==1.) p.xy=rotate(pose.x)*(p.xy-vec2(0.,.066))+vec2(0.,.066);
  `));
  return needle.value;
}

export function sprayer(batch,root,base,scale) {
  const gun=new Group();
  root.add(gun);
  gun.scale.setScalar(1/scale);
  const gauge=pistol(batch,gun,base);
  const choose=handChoice(), jet=emptyJet(), dir=new Vector3(), pos=new Vector3(), muzzle=new Vector3();
  let side='';
  gun.visible=false;
  return {jet,gun,update(race,hands,dt,t) {
    const me=race.ducks[0];
    pos.set(me.x,me.y+.024,playerZ(me.s)+.066).multiplyScalar(scale).add(root.position);
    const hand=choose(hands,dt,pos);
    jet.on=jet.contact=false;
    gun.visible=!!hand;
    if (!hand) { side=''; return null; }
    const grip=hand.shape?.palm??hand;
    pos.set(grip.x,grip.y-root.position.y,grip.z-root.position.z).divideScalar(scale);
    const k=side===hand.id ? 1-Math.exp(-dt*38) : 1;
    gun.position.lerp(pos,k);
    dir.lerp(hand.dir,k).normalize();
    side=hand.id;
    gun.rotation.set(Math.asin(clamp(dir.y,-1,1)),Math.atan2(-dir.x,-dir.z),0,'YXZ');
    muzzle.set(0,RISE,-BARREL).divideScalar(scale).applyQuaternion(gun.quaternion).add(gun.position);
    if (race.phase!=='party') cast(jet,race,muzzle,dir);
    gauge.x+=((jet.on?-1.2+.14*Math.sin(t*39):1.64)-gauge.x)*k;
    return hand;
  }};
}
