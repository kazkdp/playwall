import { Group, Vector4 } from '@iwsdk/core';
import { rooms } from './cast.js';
import { lacquer, turn, TAU } from './craft.js';
import { smooth } from './math.js';

const brass=0xffba55, ivory=0xffedc1, ink=0x251634, wine=0x9c3659;
const sea=0x158e94, blue=0x423872, copper=0xba5832, red=0xef4844;
const half=Math.PI/2;

function gear(b,x,y,z,r,c) {
  b.ring(c,x,y,z,.81*r,.119*r);
  b.tube(c,x,y,z,.29*r,.13*r,.29*r,10,half);
  for(let j=0;j<12;j++){
    const a=j*TAU/12,u=Math.sin(a),v=Math.cos(a);
    b.box(c,x+r*u,y+r*v,z,.23*r,.26*r,.18*r,0,0,-a);
    if(j%3===0) b.line(c,x,y,z,x+.8*r*u,y+.8*r*v,z,.055*r);
  }
}
function blooms(b,x,y,z,c) {
  b.line(sea,x,-.64,z,x,y,z,.026);
  b.oval(sea,x-.082,y-.23,z,.16,.073,.05,7,0,0,-.68);
  for(let i=0;i<6;i++) {
    const a=i*TAU/6;
    b.oval(c,x+.14*Math.sin(a),y+.14*Math.cos(a),z,.09,.17,.082,8,0,0,-a);
  }
  b.oval(brass,x,y,z+.09,.11,.11,.062,10);
}
function candle(b,x,y,z) {
  b.tube(brass,x,y,z,.063,.054,.073,8);
  b.tube(ivory,x,y+.095,z,.036,.19,.036,8);
  b.light=1;
  b.shard(0xff9731,x,y+.263,z,.059,.11,.051);
  b.shard(ivory,x,y+.244,z+.026,.035,.068,.034);
  b.light=0;
}

// Local stage spans two units. Every set is one batch. The tagged part
// moves about the pivot at the centre of the stage.
function furnish(b,name) {
  switch(name){
    case 'Nursery':
      for(const s of [-1,1]){
        for(let j=0;j<3;j++){
          b.box([sea,brass,wine][j],s*.67,-.586+.21*j,.36,.24,.216,.24,0,.18*j);
          b.shard(ivory,s*.67,-.586+.21*j,.494,.061,.082,.015);
        }
      }
      b.tag=1;
      b.oval(0xb56242,0,-.29,.43,.34,.341,.24,12);
      for(const s of [-1,1]){
        b.oval(copper,s*.228,.32,.434,.15,.15,.105,10);
        b.oval(copper,s*.24,-.534,.614,.15,.139,.162,8);
      }
      b.oval(0xdc8357,0,.122,.467,.341,.286,.25,12);
      b.oval(ivory,0,.047,.687,.18,.111,.065,10);
      b.oval(ink,0,.077,.741,.057,.039,.034,8);
      for(const s of [-1,1]) b.oval(ink,s*.145,.185,.691,.041,.051,.037,8);
      break;
    case 'Observatory':
      for(const s of [-1,1]) b.line(brass,0,-.28,.34,s*.37,-.68,.49,.035);
      b.tube(brass,0,-.48,.335,.12,.46,.047,8);
      b.tag=1;
      b.ring(brass,0,0,.41,.49,.022,.04,.2);
      b.ring(ivory,0,0,.41,.63,.012,1.14,0,.3);
      b.oval(sea,0,0,.41,.282,.282,.282,16);
      b.ring(brass,0,0,.41,.36,.044,1.27,0,.31);
      b.oval(red,.59,.16,.55,.095,.095,.095,10);
      b.oval(ivory,-.396,.26,.49,.061,.061,.061,8);
      break;
    case 'Belfry':
      b.line(brass,0,.78,.34,0,.47,.34,.037);
      b.tag=1;
      b.add(turn([[.02,-.38],[.55,-.38],[.55,-.28],[.4,-.18],[.32,.29],[.16,.418],[0,.43]],18),brass,0,0,.4);
      b.ring(wine,0,-.285,.4,.529,.031,half);
      b.oval(copper,0,-.421,.4,.142,.152,.142,10);
      break;
    case 'Greenhouse':
      for(const s of [-1,1]){
        b.tube(copper,s*.6,-.51,.4,.18,.34,.24,10);
        blooms(b,s*.6,.06,.4,s<0?0xff797d:0xa78fff);
      }
      b.tag=1; blooms(b,0,.25,.56,ivory);
      break;
    case 'Ballroom':
      b.line(brass,0,.78,.4,0,.32,.4,.018);
      b.tag=1;
      for(let j=0;j<8;j++){
        const a=j*TAU/8,x=.504*Math.sin(a),z=.42+.288*Math.cos(a);
        b.line(brass,0,.384,.42,x,-.18,z,.024);
        b.line(brass,0,-.24,.42,x,-.18,z,.022);
        candle(b,x,-.16,z);
        b.nugget(0x7bffff,x,-.32,z,.056,.14,.056);
      }
      b.shard(ivory,0,-.394,.44,.14,.217,.135);
      break;
    case 'Attic':
      for(const s of [-1,0,1]){
        const x=s*.54,y=s*.13;
        b.box(brass,x,y,.19,.459,.68,.064,0,0,.19*s);
        b.box(wine,x,y,.229,.385,.602,.028,0,0,.19*s);
        b.oval(ink,x,y-.013,.26,.152,.213,.023,8);
        b.tag=1;
        for(const u of [-1,1]) b.oval(ivory,x+.064*u,y+.015,.29,.043,.071,.023,8);
        b.tag=0;
      }
      for(let i=0;i<4;i++) b.box(i%2?blue:copper,-.462+.04*i,-.62+.091*i,.56,.54,.082,.29,0,i*.166);
      break;
    case 'Furnace':
      b.box(ink,0,-.34,.32,1.27,.79,.31);
      b.box(copper,0,.084,.32,1.46,.166,.48);
      b.tube(blue,0,.43,.3,.482,.59,.34,8);
      for(let j=0;j<9;j++) b.box(brass,(j-4)*.143,-.477,.664,.038,.41,.046);
      b.tag=1;b.light=1;
      for(let j=0;j<7;j++) b.shard(j%2?0xff5212:0xffbd26,(j-3)*.16,-.421,.528,.142,.259+.114*Math.cos(j*2),.083);
      break;
    case 'Boathouse':
      for(let j=0;j<7;j++) b.oval(j%2?sea:0x487aac,(j-3)*.274,-.64,.47,.254,.102,.164,8);
      b.tag=1;
      b.tube(copper,0,-.41,.434,.353,.29,.65,10);
      b.line(brass,-.09,-.33,.41,-.09,.61,.41,.022);
      b.line(ivory,.225,-.19,.398,-.023,.521,.398,.363,.005,3);
      b.box(red,.046,.54,.403,.25,.13,.024);
      for(let j=0;j<5;j++) b.oval(brass,(j-2)*.151,-.392,.941-Math.abs(j-2)*.051,.049,.049,.049,6);
      break;
    case 'Vault':
      b.box(copper,0,-.421,.42,1.25,.544,.61);
      b.box(wine,0,.04,.206,1.248,.566,.162,-.27);
      for(const s of [-1,1]) b.box(brass,s*.418,-.431,.735,.096,.548,.061);
      b.box(brass,0,-.314,.732,.223,.241,.063);
      b.oval(ink,0,-.297,.78,.041,.061,.024,6);
      for(let i=0;i<21;i++) b.nugget(i%3?brass:sea,.47*Math.sin(i*45),-.144+.066*Math.sin(i),.47+.142*Math.cos(i),.124,.082,.126);
      b.tag=1;b.nugget(0x68ffe6,0,.272,.528,.211,.263,.167);break;
    case 'Kitchen':
      b.tube(copper,0,-.473,.412,.41,.382,.52,16);
      b.ring(brass,0,-.29,.412,.506,.036,half);
      b.tube(sea,0,-.284,.412,.463,.016,.448);
      for(const s of [-1,1]) b.ring(ink,s*.502,-.358,.393,.126,.039);
      b.tag=1;
      b.line(ivory,-.129,-.26,.59,.324,.491,.54,.033);
      b.oval(ivory,.349,.54,.54,.093,.142,.045,8,0,0,-.52);
      for(let i=0;i<6;i++) b.oval(0xabf895,.32*Math.cos(i),-.12+.25*Math.abs(Math.cos(i*2)),.52,.058,.058,.058,8);
      break;
    case 'Laboratory':
      for(const s of [-1,1]){
        b.tube(brass,s*.57,-.26,.3,.143,.84,.064,8);
        for(let i=0;i<6;i++) b.tube(ink,s*.57,.071-i*.105,.3,.183,.045,.183,10);
        b.oval(sea,s*.57,.24,.3,.162,.162,.162,10);
      }
      b.oval(sea,0,-.46,.558,.256,.254,.236,12);
      b.tube(ivory,0,-.216,.557,.101,.34,.08,8);
      b.tag=1;b.light=1;
      for(let i=0;i<6;i++) b.line(0x7ffaff,-.51+.17*i,.22+.12*(i%2),.405,-.34+.17*i,.22+.12*((i+1)%2),.405,.023);
      break;
    case 'Clockworks':
      gear(b,-.664,.33,.29,.294,copper);
      gear(b,.633,-.31,.29,.266,ivory);
      b.tag=1;
      gear(b,0,0,.46,.44,brass);
      b.shard(red,0,.21,.542,.036,.242,.035);
      break;
  }
}

export function dollhouse(inside,cast,base) {
  const stage=new Group(),facade=cast();
  inside.add(stage);
  stage.position.set(0,-.102,-.274);
  const pose=new Vector4();
  const mat=lacquer({...base,pose:{value:pose}},{motion:`
    if(part==1.){
      if(pose.x==1. || pose.x==11.){
        float spinAngle=clock*(pose.x==1.?.43:-.72);
        p.xy=spin(spinAngle)*p.xy;n.xy=spin(spinAngle)*n.xy;
      } else if(pose.x==2. || pose.x==7. || pose.x==9.){
        p.xy=spin(.195*sin(clock*3.2))*p.xy;
      } else if(pose.x==5.) p.x+=.046*sin(clock*3.);
      else if(pose.x==6. || pose.x==10.) p.y+=.066*sin(clock*17.+position.x*9.);
      else p.y+=.046*sin(clock*3.+position.x*1.9);
    }
    if(abs(part)==2.) {
      vec2 pivot=vec2(sign(part),.88);
      p.xz=pivot+spin(-sign(part)*pose.y)*(p.xz-pivot);
      n.xz=spin(-sign(part)*pose.y)*n.xz;
    }`});
  // Deep painted recess with a checked floor and articulated split shutters.
  facade.box(ink,0,0,-.033,2.02,1.54,.062);
  for(let i=0;i<12;i++){
    const x=(i-5.5)*.166;
    facade.box(i%2?blue:0x33265a,x,0,.012,.165,1.494,.028);
    for(let j=0;j<5;j++) facade.box((i+j)%2?wine:0xe4ad87,x,-.724,.1+.17*j,.166,.052,.17);
  }
  facade.box(ink,0,-.785,.421,2.23,.098,1.03);
  facade.box(wine,0,.932,.405,2.02,.395,.111);
  for(let j=-4;j<=4;j++){
    facade.oval(j%2?wine:0x763151,j*.216,.801,.78,.146,.118,.069,8);
    facade.shard(brass,j*.216,.698,.824,.028,.053,.011);
  }
  for(const y of [-.711,.747]) facade.box(brass,0,y,.921,2.2,.053,.049);
  for(const s of [-1,1]){
    facade.tube(wine,s*.959,0,.761,.086,1.46,.076,10);
    facade.tag=2*s;
    facade.box(blue,s*.5,0,.883,.986,1.48,.053);
    for(let j=0;j<7;j++) facade.box(j%2?0x6f4a7c:0x5b437b,s*.5,.601-j*.199,.92,.94,.17,.026);
    facade.box(copper,s*.066,0,.953,.076,1.47,.042);
    facade.oval(brass,s*.148,0,.969,.06,.068,.07,8);
    facade.tag=0;
  }
  facade.mount(stage,mat);
  const sets=rooms.map(room=>{
    const b=cast();
    b.gloss=.29;
    furnish(b,room.name);
    const m=b.mount(stage,mat);
    m.visible=false;
    return m;
  });
  let previous;
  return (s,index)=>{
    const open=s.phase==='play'?smooth(s.time/.79):s.phase==='change'||s.phase==='hush'?1-smooth(s.time/.63):0;
    stage.visible=open>.001;
    if(!stage.visible) return;
    if(previous!==sets[index]){
      if(previous) previous.visible=false;
      previous=sets[index];previous.visible=true;
    }
    stage.scale.set(.176,.173,.108*open);
    stage.position.z=-.378+.104*open;
    pose.set(index,1.95*open,0,0);
  };
}
