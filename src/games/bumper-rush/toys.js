import { CylinderGeometry, TorusGeometry } from 'three';
import { paint, RED, GOLD, INK, IVORY, PI } from './paint.js';

// Unit-scale props share one vertex-coloured mesh each. Local Y runs up
// the handle, from the hinge to the point of contact.
export function toy(type) {
  const p=paint();
  switch(type) {
    case 'bonk':
      p.drum(0x8f4225,0,.08,0,.014,.19);
      for(let j=0;j<5;j++) p.drum(j%2?GOLD:INK,0,.011+j*.012,0,.016,.012);
      p.drum(IVORY,0,.114,0,.019,.024);
      p.add(new CylinderGeometry(.066,.066,.166,18).rotateZ(PI/2),RED,0,.181,0);
      for(const k of [-1,1]) {
        p.add(new CylinderGeometry(.08,.08,.036,20).rotateZ(PI/2),GOLD,k*.082,.181,0);
        p.add(new CylinderGeometry(.071,.067,.014,20).rotateZ(PI/2),RED,k*.104,.181,0);
        p.add(new TorusGeometry(.04,.007,5,14).rotateY(PI/2),IVORY,k*.112,.181,0);
      }
      for(let i=0;i<3;i++) p.box(IVORY,0,.181,.066,.014,.092,.004,i*PI/3);
      break;
    case 'punch':
      p.drum(INK,0,-.065,0,.044,.053);
      p.drum(IVORY,0,-.055,0,.051,.032);
      p.drum(RED,0,-.028,0,.052,.029);
      p.ball(RED,0,.015,0,.073,.063,.064,16);
      p.ball(0xbb0016,.055,-.005,.026,.033,.041,.035);
      for(let i=-1;i<2;i++) p.ball(0xf82641,i*.036,.045,.021,.029,.031,.036);
      p.ball(0xffb7a6,-.026,.024,.058,.019,.007,.005,8,false);
      p.box(INK,0,-.054,.052,.039,.014,.004);
      break;
    case 'plunger':
      p.drum(0xc37c3a,0,-.049,0,.011,.145);
      p.drum(0xbe1038,0,.016,0,.021,.058,0,.065);
      p.ring(RED,0,.04,0,.06,.009,PI/2);
      p.drum(IVORY,0,-.021,0,.018,.016);
      break;
    case 'bubble':
      p.drum(0x108ce4,0,0,0,.039,.069,0,.057);
      p.ring(IVORY,0,.039,0,.054,.009,PI/2);
      p.drum(INK,0,.036,0,.044,.004);
      for(let i=0;i<3;i++) p.ball(0x7affff,.025*i-.023,.06+i*.008,0,.013);
      break;
    case 'tube':
      for(let i=0;i<12;i++) {
        p.add(new TorusGeometry(.121,.039,8,4,PI/6+.005).rotateZ(i*PI/6).rotateX(PI/2),
          i%2?IVORY:0x12bcdf,0,0,0);
      }
      p.ring(0x244db2,0,0,0,.16,.004,PI/2);
      p.ball(GOLD,.074,.033,-.101,.035,.041,.032);
      p.ball(0xe74012,.074,.031,-.132,.024,.011,.019);
      for(const k of [-1,1]) p.ball(INK,.074+.026*k,.051,-.113,.005);
      break;
    case 'monster':
      for(let i=0;i<12;i++) {
        const a=i*PI/6;
        p.drum(0xf8f2d4,.109*Math.sin(a),.05,.109*Math.cos(a),.012,.042,0,.002,7);
      }
      p.ring(0x63dd29,0,.033,0,.111,.022,PI/2);
      for(let k of [-1,1]) p.ball(GOLD,k*.053,.089,-.07,.017,.017,.029);
      break;
    case 'frog':
      p.drum(0x1c9440,0,.034,0,.013,.07);
      p.ball(0x67d639,0,.014,0,.028,.014,.038);
      for(let i=-1;i<2;i++) p.ball(0x9cfa34,i*.023,.006,-.03,.012,.009,.026);
      break;
    case 'rockets':
      p.drum(IVORY,0,0,0,.024,.12);
      p.drum(RED,0,.075,0,.025,.04,0,.001);
      p.drum(INK,0,-.066,0,.029,.022,0,.019);
      p.drum(GOLD,0,.024,0,.025,.018);
      for(let k of [-1,1]) p.box(RED,k*.025,-.045,0,.015,.047,.012,k*.32);
      break;
    case 'magnet':
      p.add(new TorusGeometry(.055,.019,10,16,PI).rotateZ(PI),RED,0,0,0);
      for(let k of [-1,1]) {
        p.drum(RED,k*.055,.031,0,.019,.062);
        p.drum(IVORY,k*.055,.075,0,.02,.027);
      }
      break;
    case 'chicken':
      p.ball(0xffce14,0,0,0,.045,.046,.064);
      p.ball(GOLD,0,.045,.026,.023,.052,.022);
      p.ball(0xffcf26,0,.087,.028,.032);
      p.ball(0xff7526,0,.082,.061,.02,.011,.025);
      for(let k of [-1,1]) {
        p.ball(IVORY,.015*k,.095,.05,.012);
        p.ball(INK,.015*k,.095,.061,.005);
        p.ball(RED,0,.116,.028+k*.009,.008,.018,.009);
        p.ball(0xff7b17,.025*k,-.04,.019,.017,.008,.023);
      }
      break;
    case 'bomb':
      p.ball(0x292043,0,0,0,.065,.065,.065,16);
      p.ball(0xb2a5de,-.028,.033,.047,.014,.006,.006);
      p.drum(GOLD,0,.063,0,.022,.023);
      p.box(INK,.009,.085,0,.009,.041,.009,-.48);
      for(let i=0;i<3;i++) p.box(0xffb11b,.018,.104,0,.006,.042,.005,i*PI/3,false);
      break;
    case 'soap':
      p.ball(0xff4a9c,0,0,0,.064,.036,.045);
      p.ring(IVORY,0,.018,0,.029,.005,PI/2);
      for(let i=0;i<5;i++) p.ball(0xbaffff,.023*i-.044,.03+(i%2)*.018,0,.014);
  }
  return p.mesh();
}
