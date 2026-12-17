import { Color, Matrix4, Quaternion, Vector3 } from '@iwsdk/core';
import { sculpt } from './harvest-art.js';
import { ROTOR_SEAT } from './liquid-shader.js';
import { STEM_REACH, VINE_COUNT } from './room-garden.js';
import { FLIGHT, FEED, IMPACT, EMPTY, HOVER } from './harvest-cycle.js';

export { STEM_REACH };
const {PI,sin,cos,min,max}=Math, tau=2*PI;
// Count, petal width, length, flare and alternating inner tier.
const flowers=new Map([
  [0x00e5ff,[6,.73,1.03,1.39,.13]], // frost bells
  [0xffb300,[8,1.12,.83,1.17,.34]], // amber lanterns
  [0xff2e93,[8,.92,1.12,1.87,.64]], // double fuchsias
  [0x00e676,[6,1.24,.93,1.72,.48]], // green orchids
  [0xff6b3d,[5,1.46,.81,1.52,.08]], // poppies
  [0x9d4edd,[7,.64,1.14,1.76,.18]], // violet stars
]);
export function ease(a,b,x) {
  const k=min(1,max(0,(x-a)/(b-a)));
  return k*k*(3-2*k);
}

function cap() {
  const g=sculpt();
  g.oval(0,-.034,0,.016,.017,.016,0x99512d,0,14);
  g.oval(0,-.023,0,.018,.006,.018,0xd89549,0,16);
  const loop=Array.from({length:13},(_,i)=>[.010*sin(tau*i/12),.01*(cos(tau*i/12)-1),0]);
  g.twig(loop,.0021,0xffbc48);
  g.twig([[0,-.036,0],[.012,-.022,0],[.023,-.021,.002],[.031,-.016,0]],.0015,0x7b9e35);
  g.oval(.022,-.021,0,.009,.005,.003,0xb3d343);
  for(let i=0;i<11;i++){
    const a=tau*(i<6?i/6:(i-5.5)/5),outer=i<6;
    g.surface(6,6,(u,v,add)=>{
      const t=u*2-1, r=v*(outer?.045:.028)+.003;
      const x=sin(v*PI)**.67*t*(outer?.016:.012);
      const y=(outer?-.041:-.028)-.023*v+.009*v**5+.003*cos(i*4)*v-.004*t*t*sin(PI*v);
      add(r*sin(a)+x*cos(a),y,r*cos(a)-x*sin(a),outer?0x54862c:0x96b84b,u,v,
        .63+.57*v+.34*(t===0)+.18*cos(4*i));
    });
  }
  for(const side of [-1,1]){
    const points=[];
    for(let j=0;j<12;j++){
      const t=j/11,a=2.7*PI*t;
      points.push([side*(.039*t+.007*sin(a)),-.045+.008*cos(a),.019+.007*sin(a)]);
    }
    g.twig(points,.0012,0xb2d56c);
  }
  return g.geometry();
}

export function orchardFlower(art,seat,magic) {
  const foot=magic.leafScale.value;
  // A rounded belly falling towards the player, a fine tip on the jet axis.
  const drop=sculpt(), filament=sculpt(), leaf=sculpt(), petal=sculpt();
  drop.surface(36,26,(u,v,add)=>{
    const t=.5-.5*cos(PI*v),a=tau*u;
    const r=.05*sin(PI*v)*(1.31-.81*t)*(1-t**3);
    add(r*cos(a),-.032+.115*t,.026*(1-t)+r*sin(a),0xffffff,u,t);
  });
  const nectar=art.batch('Suspended valley',drop.geometry(),1,{bead:true});
  filament.surface(10,16,(u,v,add)=>{
    const r=.005*(1.28-.53*v+.086*cos(v*21));
    add(r*cos(tau*u),-v,r*sin(tau*u),0xffffff,u,v);
  });
  const jet=art.batch('Heart pour',filament.geometry(),1,{nectar:true});
  leaf.surface(9,4,(u,v,add)=>{
    const y=sin(PI*u);
    add(.072*u,y*(.011-.009*Math.abs(2*v-1)),y**.76*.034*(v-.5),v===.5?0xcce677:0x63ba45,u,v,.68+.54*u);
  });
  const rotor=art.batch('Leaf',leaf.geometry(),36);
  petal.surface(6,9,(u,v,add)=>{
    const fold=2*u-1,r=sin(v*PI)**.61;
    add(.026*r*fold,-.112*v,r*(.034-.011*fold*fold)+.019*v**7,0xffffff,u,v,
      .54+.63*v+.18*(fold===0)+.19*fold*fold);
  });
  const bloom=art.batch('Petal',petal.geometry(),8*12,{petal:true});
  const calyx=art.batch('Calyx',cap(),32);
  // A small arched pedicel extends the fruit towards the approaching
  // courier. The free end bends down to meet the curl at the grip.
  const stem=sculpt();
  stem.surface(6,14,(u,v,add)=>{
    const a=tau*u,r=.0039-.0019*v;
    add(r*cos(a)+.012*sin(v*tau),r*sin(a)-.012*sin(PI*v),STEM_REACH*v,
      0x72a235,u,v,.7+.47*v+.17*sin(a));
  });
  const extend=art.batch('Fruit stem',stem.geometry(),VINE_COUNT);
  function present(at,grip,reach,release) {
    grip.copy(at);
    grip.z+=STEM_REACH*reach;
    const length=reach*(1-release);
    if(length>.001) extend(at,null,[min(1,length*6),min(1,length*6),length]);
  }
  function orb(radius) {
    const g=sculpt();
    g.oval(0,-.085,0,radius,radius*.9,radius,0xffffff,0,24);
    return g.geometry();
  }
  const glass=art.batch('Orchard glass',orb(.05),32,{glass:true});
  const segment=sculpt();
  segment.surface(24,14,(u,v,add)=>{
    add(cos(tau*u),0,sin(tau*u),0xffffff,u,v*14/13);
  });
  const juice=art.batch('Orchard nectar',segment.geometry(),32,{water:true});
  const speck=sculpt();
  speck.oval(0,0,0,1,1,1,0xffffff,0,6);
  const spark=art.batch('Nectar sparks',speck.geometry(),64);
  const p=new Vector3(), q=new Quaternion(), axis=new Vector3(0,0,1);
  const anchor=new Vector3(), frame=new Matrix4(), scale=new Vector3();
  const resting=new Color(0x0874ee), warm=new Color(0xffe4a8), dye=new Color(), tint=new Color();
  const pivot=new Vector3();
  // The baked hook's arch crosses 10 mm above the asset origin. Rotate
  // around that contact during the handoff and flight.
  const centreDrop=()=>art.baked('Calyx') ? .095 : .085;
  const bankAxis=new Vector3(1,0,0),tilt=new Quaternion();
  function fruit(at,hex,size,fill=1,swing=0,light=null,bank=0) {
    if(size<.012) return;
    q.setFromAxisAngle(axis,swing);
    if(bank) q.multiply(tilt.setFromAxisAngle(bankAxis,bank));
    pivot.set(0,(.085-centreDrop())*size,0).applyQuaternion(q).add(at);
    calyx(pivot,q,size);
    // Keep both the surface and its halo over the actual liquid.
    let glowY=-.085;
    if(fill>.002) {
      // Invert the volume of a spherical cap so successive doses hold
      // equal amounts, leaving a small air gap under the stopper.
      const height=2*sin(Math.asin(2*.94*fill-1)/3);
      juice(pivot,q,size,hex,Math.acos(-height));
      glowY-=.0207*(1-height);
    }
    glass(pivot,q,size);
    if(light) {
      light.centre.set(0,glowY*size,0).applyQuaternion(q).add(pivot);
      light.tint.setHex(hex);
      light.size=size*(.32+.68*fill);
    }
  }
  // Hold a cupped shape around the glass until the harvest actually
  // starts. The outer petals lead, then the shorter row peels back.
  function flower(at,dye,size,fill,phase,unfold) {
    if(size<.005) return;
    const [count,width,length,flare,tier]=flowers.get(dye);
    for(let i=0;i<count;i++){
      const a=tau*i/count+phase, inner=i%2;
      const delay=.053*(1+sin(a*3))+inner*.16;
      const opened=ease(delay,.76+delay*.86,unfold);
      const f=opened*(.75+.25*opened);
      // Keep the short inner petals outside the 50 mm glass even at
      // one dose and at either limit of the vial's .062 rad swing.
      const cradle=.69+.105*fill+.049*sin(a*5)-inner*.04;
      const open=.11+flare-inner*tier+.078*sin(4*a);
      const angle=cradle+(open-cradle)*f+.076*sin(PI*f);
      tint.setHex(dye).lerp(warm,.058+.147*inner);
      const k=size*(1-inner*tier*.29);
      const unfurl=1+.12*sin(PI*f)+.07*f;
      bloom(at,[-angle,a,.08*sin(a*3)*(.51+.49*f)],[k*width*unfurl,k*length,k],tint,f);
    }
  }
  // Only the eighth dose opens a ring of pollen. It lifts around
  // the glass, spirals inward and vanishes at the hook.
  function ripen(at,hex,k,u) {
    for(let i=0;i<14;i++) {
      const v=ease(i%3*.055,.89+i%3*.055,u);
      const a=i*tau/14+2.72*v;
      const r=(.04+.046*sin(PI*v))*(1-v**5)*k;
      p.copy(at);
      p.x+=r*cos(a);
      p.z+=r*sin(a);
      p.y+=(-.12+.136*v+.016*sin(3*a)*sin(PI*v))*k;
      spark(p,null,k*(i%2?.0024:.0035)*sin(PI*v),i%3?warm:hex);
    }
  }
  function drawHeart(job,t) {
    const age=job?.age??-1,impact=job ? age-IMPACT : -1;
    const wet=job && impact>=0;
    // Even a long-stored dose gets a visible draw into the stem.
    const drain=wet ? ease(0,FLIGHT-EMPTY-.06,min(age-EMPTY-.10,job.flow)) : 0;
    const drink=wet ? ease(0,.18,impact)*(1-drain) : 0;
    dye.copy(resting);
    if(wet) dye.lerp(tint.setHex(job.hex),1-drain);
    const beat=.5+.5*cos(impact*10.6);
    magic.nectarLight.value.set(dye.r,dye.g,dye.b).multiplyScalar(.18+drink*(1.10+.41*beat));
    magic.impactAge.value=impact;
    // The suspended world breathes, reaches for the approaching jet,
    // then contracts as the pulse departs. Keep the drop visible at rest.
    const lift=ease(FEED-.32,IMPACT,age)*(1-ease(EMPTY,FLIGHT,age));
    const size=foot*(.88+.10*drink+.025*sin(t*2.1)-.13*sin(PI*drain));
    const rise=foot*(.83+.20*lift+.05*beat*drink);
    p.copy(seat);
    p.y+=.003*foot*sin(1.9*t);
    nectar(p,null,[size,rise,size],dye,drink);
    // Droplets arc out of the upper surface on contact.
    if(impact>0 && impact<.59) for(let i=0;i<11;i++) {
      const v=(impact-.016*i)/(.31+.09*cos(i*4));
      if(v<=0 || v>=1) continue;
      const a=i*2.4;
      p.copy(seat);
      p.x+=foot*.052*v*cos(a);
      p.z+=foot*.042*v*sin(a);
      p.y+=foot*(.057+.016*cos(a)+(.18+.071*sin(i*7))*v*(1-v)-.049*v);
      spark(p,null,.0037*sin(PI*v),i%3 ? dye : warm);
    }
    for(const side of [-1,1]) for(let i=0;i<5;i++) {
      const a=(tau*i-side*2.4*t)/5;
      p.copy(seat);
      p.x+=foot*.078*cos(a);
      p.y+=foot*(.011+side*.028*cos(a));
      p.z+=foot*(.006+.061*sin(a)+side*.014*cos(a));
      spark(p,null,foot*(.0028+.0011*cos(t*2+i)),warm);
    }
    if(drink>0) for(let i=0;i<4;i++) {
      const v=(t*(.32+.12*cos(i))+i*.618034)%1,a=t+i*2.4;
      p.copy(seat);
      p.x+=foot*.061*sin(a)*(.62+.4*v);
      p.z+=foot*.045*cos(a);
      p.y+=.006+v*(.052+.079*drink);
      spark(p,null,(.0014+.0016*drink)*sin(v*PI),i%3?warm:0x87ffef);
    }
  }
  // Keep the actual bottle's meniscus, etched glass and liquid simulation.
  // Leave the floating slot before moving into the approach to the Heart.
  function fly(job,time) {
    const b=job.bottle, age=job.age;
    const lift=ease(0,.64,age), leave=ease(.37,.88,age);
    const turn=ease(.58,HOVER,age), approach=ease(HOVER,1.97,age);
    const rank=job.rank;
    // Ease out of the tier in a shallow arc. The flying size, scale,
    // launch order, queue separation and final mouth pose stay fixed.
    const phase=job.id*2.4;
    const arc=sin(turn*PI);
    const fan=turn*sin(rank*.86);
    // Hold the queue outside the Heart, clear of the rising colour.
    // The extra lateral travel blends away on the original approach.
    const wing=.5*magic.wallSize.value.x+.053+.071*rank;
    const bob=.009*sin(time*2.65+job.id*1.67);
    const tip=ease(1.76,FEED+.06,age), end=ease(EMPTY+.14,FLIGHT,age);
    // Converge from the fitted bottle to a shared flying size. The glass,
    // rotor and stream use the same world scale even on a miniature rack.
    const initial=b.scale??1;
    const size=(initial+(.49-initial)*lift)*(1-end);
    b.visual.scale.setScalar(max(.001,size/initial));
    b.visualFillOverride=1-ease(FEED,EMPTY,age);
    b.root.position.copy(b.homePos);
    b.root.position.y+=.079*lift;
    b.root.position.z+=.098*leave;
    // Fan out to the left of the rack. Give each rotor its own
    // berth and keep spinning even while the shared lip is occupied.
    b.root.position.x+=(seat.x-wing-b.homePos.x)*turn;
    b.root.position.y+=(-.037+.059*rank+bob-b.root.position.y)*turn+.047*sin(turn*PI);
    b.root.position.z+=(.246+.026*rank-b.root.position.z)*turn;
    b.root.position.y+=.031*fan+.024*arc*sin(phase);
    b.root.position.z+=.038*fan+(.062+.031*cos(phase))*arc;
    // Clear the post before descending behind the near and middle tiers.
    const rear=min(.055,seat.z);
    b.root.position.z+=(rear-b.root.position.z)*ease(HOVER+.06,HOVER+.30,age);
    p.copy(seat);p.x-=.080;p.y+=.115+.092*foot;p.z=rear;
    b.root.position.lerp(p,approach);
    // Only move forward to the fitted bead once below the glass.
    b.root.position.z+=(seat.z-b.root.position.z)*ease(1.87,FEED,age);
    // Lean into the turn, brake, then settle before the jet starts.
    const floatTime=time*2.1+phase;
    const brake=.116*sin(turn*tau)*arc+.046*sin(approach*tau)
      +.027*sin(floatTime)*turn*(1-approach);
    q.setFromAxisAngle(axis,-2.16*tip+brake);
    q.multiply(tilt.setFromAxisAngle(bankAxis,.081*arc*cos(phase)));
    b.root.quaternion.slerpQuaternions(b.homeQuat,q,lift);
    // Align the open lip directly over the surface during the falling jet.
    anchor.set(0,.136*size,0).applyQuaternion(b.root.quaternion);
    b.root.position.x+=(seat.x-anchor.x-b.root.position.x)*tip;
    b.root.position.y+=end*.044;
    b.cork.position.x=-.084*tip;
    b.cork.position.y=.132+.034*tip;
    b.cork.scale.setScalar(1-.25*tip);
    p.copy(b.cork.position); p.y+=ROTOR_SEAT*b.cork.scale.y;
    frame.compose(b.root.position,b.root.quaternion,scale.setScalar(size));
    // Integrate a bounded phase offset so an indefinitely hovering
    // bottle never jumps when its queue position changes.
    const spin=time*15+(phase+2.3*lift+1.7*turn-1.3*tip+.26*sin(floatTime));
    const pitch=.13+.084*arc+.034*cos(floatTime)*(1-tip);
    for(let i=0;i<3;i++) rotor(p,[.08,spin+tau*i/3,pitch],(.3+.7*lift)*(1-.29*tip),0xffffff,0,frame);
    const head=ease(FEED,IMPACT,age),tail=ease(EMPTY-.015,EMPTY+.145,age);
    if(head>tail) {
      p.copy(b.root.position).add(anchor);
      const height=p.y-seat.y-.05*foot;
      p.y-=height*tail;
      const r=.92+.12*sin(age*49);
      jet(p,null,[r,(height+.003)*(head-tail),r],job.hex,1);
    }
    if(end>0) for(let i=0;i<18;i++) {
      p.copy(b.root.position);
      p.x+=cos(i*4.2)*.071*end;
      p.y+=.064*sin(i)+.08*end;
      p.z+=sin(i*2.3)*.047*end;
      spark(p,null,.003*sin(PI*end),i%2?warm:job.hex);
    }
  }
  return {fly,drawHeart,flower,fruit,present,ripen};
}
