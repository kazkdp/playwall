import { Group, SphereGeometry, Vector3, Vector4 } from '@iwsdk/core';
import { enamel } from './model.js';
import { bank, center, clamp, playerZ, podiumY, scroll, smooth, surface, width, DUCK_SCALE, R, PARTY } from './race.js';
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
  if(tag.x==7. || tag.x==8.) {
    float side=tag.x==7.?1.:-1.;
    mat2 kick=rotate(.34+side*motion.y);
    vec2 hip=vec2(.013,-.057);
    p.yz=hip+kick*(p.yz-hip);
    n.yz=kick*n.yz;
  }
  if(tag.x==9.) {
    mat2 wag=rotate(.38*motion.y);
    p.xz=wag*(p.xz+vec2(0.,.066))-vec2(0.,.066);
    n.xz=wag*n.xz;
  }
  if(tag.x>=4. && tag.x<=6.) {
    if(tag.x==5.) p.y=.093+(p.y-.093)*pose.z;
    if(tag.x==6.) p.y-=motion.x;
    mat2 nod=rotate(beat.x);
    p.yz=nod*(p.yz-vec2(.065,.022))+vec2(.065,.022);
    n.yz=nod*n.yz;
    mat2 glance=rotate(pose.w);
    p.xz=glance*(p.xz-vec2(0.,.022))+vec2(0.,.022);
    n.xz=glance*n.xz;
    p.y+=motion.z;
    if(tag.x==5.) p.x*=1.+motion.z*4.;
  }
  if(tag.x==0. || tag.x==9.) {
    float wet=smoothstep(.042,.09,-p.z)*motion.w;
    p.z+=.009*wet;
    p.x*=1.+.055*wet;
    p.y*=1.-.075*wet;
  }
`;

function duck(batch,parent,base,i) {
  const b=batch(), body=colors[i], band=trim[i];
  b.shine=.47;
  // Round breast, tapered stern and a raised tail moulded into the body.
  const shell=new SphereGeometry(1,i?14:20,i?8:11);
  const pos=shell.attributes.position;
  for(let j=0;j<pos.count;j++) {
    const z=pos.getZ(j), y=pos.getY(j), tail=smooth((-z-.3)/.7);
    pos.setXYZ(j,pos.getX(j)*(1-.22*tail-.076*y),
      y*(1-.28*tail)+.32*tail,z*(1+.13*tail));
  }
  shell.computeVertexNormals();
  b.put(shell,body,0,.023,0,.065,.051,.083);
  b.part=9;
  b.ball(body,0,.043,-.061,.035,.021,.035,10,.52);
  b.ball(body,0,.056,-.078,.02,.011,.021,8,.6);
  b.part=0;
  b.cyl(band,0,.061,.019,.046,.017,.045,22);
  b.cyl(cream,0,.056,.019,.047,.003,.047,22);
  b.ball(band,0,.06,-.031,.011,.009,.011,8);
  for (const side of [-1,1]) {
    b.ball(band,side*.014,.051,-.043,.01,.006,.022,8,-.4,-side*.48);
    b.part=side>0?7:8;
    b.ball(orange,side*.032,.012,-.076,.012,.005,.023,7,.15);
    for(let k=-1;k<=1;k++) {
      b.ball(k?orange:0xffa126,side*.036+k*.008,.012,-.094,.007,.004,.014,6,0,-k*.34);
    }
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
  b.ball(body,0,.089,.022,.055,.053,.054,i?17:22);
  // Thin mould seam follows the head equator.
  b.ring(wings[i],0,.087,.022,.054,.00065,24,pi/2);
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
    for(const side of [-1,1]) {
      b.ball(0xe94032,.012*side,.133,-.022,.014,.007,.006,8,0,0,.24*side);
      b.box(0x1f5988,.011*side,.119,-.029,.01,.029,.005,.45,0,.27*side);
    }
    b.ball(brass,0,.132,-.027,.006);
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
  const pose=new Vector4(), motion=new Vector4(), beat=new Vector4();
  const obj=b.mesh(parent,enamel({...base,pose:{value:pose},motion:{value:motion},beat:{value:beat}},puppet,false,`
    // Soft satin highlight and turquoise bounce from the pool.
    col+=vec3(.02,.111,.095)*max(0.,.61-n.y);
    col+=vec3(.127,.069,.012)*pow(hi,5.);
    col*=.84+.16*smoothstep(.0,.048,local.y);
  `));
  obj.name='Derby duck '+i;
  return {obj,pose,motion,beat,wind:0,prior:0,stroke:i*1.71,lastKick:0,landing:0,air:false};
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
      const parade=smooth(tau/.79), fade=1-smooth((tau-PARTY+.52)/.52);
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
      const y=d.y+(surface(race,localS,x)-d.y)*far;
      const k=1-.26*trailing;
      const winner=d.i===race.winner;
      const leap=winner ? .155*Math.sin(pi*clamp((tau-.17)/.75,0,1)) : 0;
      const dance=party ? Math.abs(Math.sin(tau*(5.6+.57*i)+i)) : 0;
      const hop=party ? leap+(winner?podiumY(tau)+.018*dance:.054*dance)*parade : 0;
      const turn=ready ? 0 : smooth(race.time/.54);
      // Carry stroke phase across changes in speed. Landings compress the
      // rubber briefly, followed by a smaller rebound on the next bob.
      const rush=smooth(Math.max(d.gold,d.surge,d.boost)/.24);
      m.stroke+=dt*(ready?5:party?14+i:9+10*d.v+5*rush);
      const kick=Math.sin(m.stroke);
      if(m.air && !d.air && !party) m.landing=.36;
      m.air=d.air;
      m.landing=Math.max(0,m.landing-dt);
      const squash=.165*Math.sin((.36-m.landing)*19)*m.landing/.36;
      const scale=Math.max(.0001,DUCK_SCALE*(k+(1-k)*parade)*fade);
      o.visible=scale>.001;
      const rank=i-(i>race.winner?1:0);
      const row=winner?0:(rank-(race.ducks.length-2)/2)*.225;
      o.position.set(x+(row-x)*parade,
        y*(1-parade)+hop+.004*Math.sin(t*4+i)+.003,
        z+((winner ? .005:-.199)-z)*parade);
      const spread=scale/Math.sqrt(1-squash);
      o.scale.set(spread,scale*(1-squash),spread);
      const turnSign=i%2?1:-1;
      const flail=smooth(d.hit/.32);
      const dizzy=d.twirl>0 ? 2*pi*smooth(d.twirl/.79) : 0;
      const roll=bank(race,d.s)+clamp(-d.vx*.57,-.31,.31)+.22*flail;
      const yaw=(turnSign*pi*turn+clamp(-d.vx*1.6,-.63,.63)+d.spin+dizzy)*(1-parade);
      const pitch=d.air?-d.vy*.4:flail*.146+d.thrust*.084;
      o.rotation.set(pitch*(1-parade)+.042*Math.sin(t*4+i),
        yaw+.13*Math.sin(t*2+i),roll*(1-parade)+(.054+parade*.135)*Math.sin(t*4.8+i),'YXZ');
      const blink=clamp(Math.abs(((t+i*.627)%3.62)-.12)*16,.06,1);
      const panic=i===1?smooth(d.look/.44):0;
      m.wind+=dt*(.64+d.v*6+16*panic);
      const peek=i===1 && !d.ahead && !ready ? smooth((Math.sin(t*2.04)-.59)/.41) : 0;
      const glance=-d.pass*d.look*2.15+peek*(d.x>race.ducks[0].x?-1.92:1.92);
      const flying=d.air && !party;
      m.beat.x=.048*Math.sin(m.stroke*2)+.12*squash+(ready ? .103*Math.sin(t*2.3+i):0)
        +(party ? .21*dance:flying?-.19:-.105*rush);
      const flap=flying ? 1.23+.27*kick : .08+(.17+d.thrust*.38+hop*4+d.hit+panic*.84+parade*.59)*kick;
      m.pose.set(flap,
        m.wind,blink,ready ? .52*Math.sin(t*1.8+i*2):.25*Math.sin(t*3+i)+glance*(1-parade));
      m.motion.set((party || flying || rush || d.hit>0 || panic || ready) ? .004*(1+Math.sin(t*13+i)):0,
        (.21+.75*d.v+.32*d.thrust+.21*rush)*kick,
        .006*(flail+panic)+.0018*Math.sin(t*6+i),
        d.thrust*(.76+.24*Math.sin(t*37)));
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
  for (let j=-4;j<=4;j++) b.band(0x7b3826,0,j*.01,-j*.0023,.021-j*.00042,.003,12,-.23);
  b.cyl(brass,0,-.055,.013,.024,.013,.023,16,-.23);
  b.ring(brass,0,.014,-.029,.03,.003,22,0,pi/2);
  b.rod(brass,0,.031,-.027,0,.013,-.035,.004);
  barrel(jade,-.026,.033,.132);
  barrel(enamelBlue,-.025,.0345,.106);
  barrel(brass,-.093,.029,.023,.036);
  barrel(enamelBlue,-.121,.016,.046,.024);
  barrel(bronze,-.144,.012,.016,.017);
  for (let j=0;j<5;j++) b.band(brass,0,RISE,-.114-j*.005,.022-j*.001,.002,14,pi/2);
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
    jet.on=jet.contact=false; jet.target=null;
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
    const reading=jet.on ? .92-2.18*me.pressure-.42*Number(me.gold>0)+.08*Math.sin(t*39):1.64;
    gauge.x+=(reading-gauge.x)*k;
    return hand;
  }};
}
