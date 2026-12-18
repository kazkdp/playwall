import { Group } from '@iwsdk/core';
import { trackY, wheel, wheelAngle, seat, pads, castle, trainX, carX, capacity } from './rides.js';
import { cream, cherry, mint, plum, gold, sweets } from './candy.js';

export function ferris(parent,model) {
  const {x,y,z,r}=wheel;
  model(parent,({drum,rod,ball})=>{
    ball(x,-.52,z,1.06,.37,.72,0x338dc3);
    drum(x,-.21,z,.65,.8,.17,plum);
    drum(x,-.13,z,.65,.66,.044,gold);
    for(const sign of [-1,1]) {
      rod(x+.47*sign,-.1,z,x,y,z,.08,cherry);
      rod(x+.47*sign,-.1,z+.072,x,y,z+.072,.016,cream,1.13);
    }
  });
  const frame=model(parent,({hoop,bulb,rod,ball})=>{
    hoop(0,0,0,r,.049,plum);
    hoop(0,0,.031,r,.026,gold);
    hoop(0,0,0,r-.115,.018,cream,1.38);
    for(let i=0;i<48;i++) {
      const a=i*Math.PI/24,u=Math.cos(a),v=Math.sin(a);
      if(i%4===0) rod(0,0,0,r*u,r*v,0,.024,i%8===0 ? cherry : cream);
      bulb(r*u,r*v,.059,.023,i%2 ? 0xff9420 : cream,1.05+.88*(i%8)/7);
    }
  });
  const axle=model(parent,({ball,hoop})=>{
    ball(0,0,.081,.216,.216,.091,cherry);
    hoop(0,0,.147,.196,.029,gold);
    ball(0,0,.161,.149,.149,.063,0xffc529,1.87);
    for (const side of [-1,1]) {
      ball(.057*side,.017,.22,.017,.026,.012,plum);
      ball(.09*side,-.024,.212,.026,.013,.011,cherry);
    }
    ball(0,-.039,.224,.031,.023,.008,plum);
  });
  frame.position.set(x,y,z+.014);
  axle.position.copy(frame.position);
  const cars=Array.from({length:capacity[0]},(_,i)=>model(parent,({rod,drum,ball,bulb})=>{
    const c=sweets[i], lit=1.09+i*.16;
    rod(0,.027,-.17,0,.027,-.05,.036,plum);
    for(const side of [-1,1]) rod(.134*side,-.08,-.042,.124*side,.151,-.042,.012,gold);
    ball(0,.146,-.006,.183,.056,.143,c);
    drum(0,.126,0,.168,.178,.021,cream,lit);
    bulb(0,.211,0,.031,gold);
    drum(0,-.104,0,.166,.125,.115,c);
    drum(0,-.061,0,.171,.17,.03,cream);
    ball(0,-.149,0,.132,.044,.119,c);
    bulb(0,-.113,.145,.029,0xffbf32,lit);
  }));
  return t=>{
    frame.rotation.z=wheelAngle(t);
    cars.forEach((car,i)=>car.position.copy(seat(0,i,t)));
  };
}

export function express(root,model) {
  const parent=new Group();
  parent.position.y=trackY;
  root.add(parent);
  const z=seat(1,0,0).z;
  model(parent,({box,rod,bulb,hoop})=>{
    // Trestle with a scalloped, illuminated fascia.
    for(let i=-5;i<=5;i++) {
      const x=i*.532;
      box(x,-.288,z,.107,.911,.213,0x4c3688);
      box(x,-.277,z+.11,.045,.82,.018,0xd05092);
      hoop(x+.266,-.132,z+.021,.262,.04,0x8646a3,0,20);
    }
    box(0,.163,z,5.92,.126,.25,plum);
    for(const y of [.11,.223]) rod(-2.98,y,z+.127,2.98,y,z+.127,.022,gold);
    for(let i=-22;i<=22;i++) bulb(i*.132,.164,z+.125,.025,i%2 ? mint : cream,2.1+.25*(Math.abs(i)%4));
  });
  const train=model(parent,({ball,drum,box,rod,bulb,hoop})=>{
    rod(-.63,.327,0,1.138,.327,0,.032,gold);
    function wheels(x,d) {
      for(const u of [x-d,x+d]) {
        rod(u,.305,-.13,u,.305,.137,.082,plum,0,14);
        hoop(u,.305,.145,.057,.012,cherry,0,12);
        bulb(u,.305,.155,.027,cream);
      }
    }
    for(let i=0;i<capacity[1];i++) {
      const x=carX(i), col=sweets[3-i];
      wheels(x,.105);
      box(x,.397,0,.327,.143,.223,col);
      rod(x-.171,.458,.111,x+.171,.458,.111,.027,cream);
      rod(x-.12,.391,.118,x+.12,.391,.118,.015,gold,2.12+.25*i);
    }
    const x=1.034;
    wheels(x,.137);
    box(x,.369,0,.445,.087,.242,cherry);
    rod(x-.055,.47,0,x+.2,.47,0,.117,mint,0,16);
    rod(x+.154,.47,0,x+.189,.47,0,.125,gold,0,16);
    ball(x+.212,.47,0,.054,.095,.095,plum);
    bulb(x+.25,.472,.05,.052,cream);
    drum(x+.105,.622,0,.055,.034,.155,plum);
    drum(x+.105,.696,0,.064,.065,.046,cherry);
    box(x-.129,.507,0,.184,.249,.242,mint);
    box(x-.132,.554,.124,.114,.115,.015,plum);
    box(x-.132,.558,.135,.087,.085,.012,0xffcd67,2.08);
    ball(x-.136,.648,0,.147,.056,.193,cherry);
  });
  const puffs=Array.from({length:4},()=>model(parent,({ball})=>ball(0,0,0,.066,.059,.059,cream,0,9)));
  return t=>{
    train.position.set(trainX(t),0,z);
    puffs.forEach((p,i)=>{
      const u=(t*1.24+i*.25)%1;
      p.position.set(trainX(t-.36*u)+1.14-.13*u,.749+.41*u,z-.06*u);
      p.scale.setScalar(.93*Math.sin(u*Math.PI));
    });
  };
}

export function bounceHouse(parent,model) {
  const z=seat(2,0,0).z;
  model(parent,({ball,drum,rod,bulb})=>{
    const x=1.69;
    ball(x,-.276,z,1.17,.383,.759,0x9743ce);
    for(let j=0;j<3;j++) {
      ball(x,.064+.125*j,z,.801,.136,.472,[mint,cream,cherry][j]);
    }
    for(let j=0;j<7;j++) {
      const u=x+(j-3)*.178;
      ball(u,.533,z-.187,.13,j%2?.451:.378,.151,j%2 ? 0xff7ea7 : cherry);
      bulb(u,.395,z-.054,.033,gold,3.1+.2*(j%5));
    }
    for(const [j,[u,v]] of castle.entries()) {
      const high=j===4,col=high ? cherry : j%2 ? 0x596bfc : 0x9238db;
      if (j<2 || high) {
        const roof=v+.127;
        drum(u,roof+.137,z,.015,.224,.297,col);
        drum(u,roof-.013,z,.224,.215,.046,gold);
        drum(u,roof+.09,z,.144,.181,.049,j===4?cream:mint);
        bulb(u,roof+.303,z,.045,cream,3.15+.16*j);
        for(const dir of [-1,1]) {
          rod(u+.152*dir,v-.104,z-.041,u+.152*dir,roof,z-.041,.031,cream);
        }
      }
      drum(u,(v+.143)/2,z,.17,.157,v-.305,col);
      drum(u,v-.083,z,.184,.184,.068,cream);
      drum(u,v-.152,z,.185,.177,.074,0xff9b3f);
      bulb(u,v-.152,z+.178,.034,cream,3.15+.16*j);
      if(j<2) {
        ball(u,.558,z+.145,.066,.096,.024,plum);
        ball(u,.558,z+.164,.043,.074,.012,0xffaf36,3.22);
      }
    }
  });
  const springs=pads.map((p,i)=>model(parent,({ball,drum,bulb})=>{
    const c=[cherry,0xffad1b,mint][i];
    drum(0,-.239,0,.078,.113,.34,plum);
    for(let j=0;j<4;j++) drum(0,-.365+.072*j,0,.112,.115,.036,gold);
    ball(0,-.092,0,.239,.091,.206,c);
    drum(0,-.105,0,.242,.23,.038,cream,3.17+.31*i);
    for(let j=-1;j<=1;j++) bulb(j*.116,-.059,.174-.022*Math.abs(j),.026,cream);
  }));
  return s=>springs.forEach((spring,i)=>{
    const p=pads[i], age=s.time-s.stamp;
    const k=s.impact===i && age<.56 ? Math.sin(age*29)*Math.exp(-age*7) : 0;
    spring.position.set(p.x,p.y-.099*k,p.z);
    spring.scale.set(1+.26*k,1-.21*k,1+.22*k);
  });
}
