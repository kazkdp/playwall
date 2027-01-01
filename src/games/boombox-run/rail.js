import { InstancedMesh, Matrix4, Color, Vector3 } from '@iwsdk/core';
import { group, mesh, paint, disc, rounded, ring, lathe, badge, lit, ceramic,
  cream, ink, gold, coral, aqua, tau } from './toys.js';
import { smooth, cues, beat } from './score.js';

const dark=0x101833, teak=0xae5027, honey=0xf5a449;
const digits=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
function tally(parent,mat,x) {
  const g=group(parent,-x,.023,.048), p=paint();
  p.add(rounded(.212,.131,.043,.017,2),teak);
  p.add(rounded(.195,.115,.019,.009),honey,0,.003,.017);
  p.add(rounded(.156,.073,.016,.008),0x6c2817,.008,-.007,.029);
  for(let i=0;i<3;i++)p.add(rounded(.044,.062,.012,.004),dark,.008+(i-1)*.049,-.007,.035);
  for(const sign of [-1,1])p.add(disc(.006,.007,10),cream,sign*.085,-.043,.027);
  p.add(badge(.044,.011),0xb53c0d,-.088,.051,.038,.24);
  p.add(badge(.039,.012),gold,-.088,.054,.048,.24);
  p.at(g,mat);
  const lights=new InstancedMesh(rounded(.005,.022,.004,.002),lit(0xffe56f),21);
  lights.frustumCulled=false;
  g.add(lights);
  const xf=new Matrix4();
  let previous=-1;
  function show(score,celebrate,pulse) {
    g.scale.setScalar(celebrate?1.09+.056*pulse:1);
    g.rotation.z=.066+(celebrate?.054*Math.sin(pulse*4):0);
    lights.material.color.setHex(celebrate?0x7bfff2:0xffe56f);
    if (score===previous)return;
    previous=score;lights.count=0;
    for(let i=0;i<3;i++){
      const mask=digits[Math.floor(score/10**i)%10];
      for(let j=0;j<7;j++){
        if(!(mask&(1<<j)))continue;
        const x=.008+(1-i)*.049+(j===1||j===2?.013:j===4||j===5?-.013:0);
        const y=-.007+(j===0?.024:j===1||j===5?.012:j===2||j===4?-.012:j===3?-.024:0);
        xf.makeRotationZ(j%3===0?Math.PI/2:0).setPosition(x,y,.044);
        lights.setMatrixAt(lights.count++,xf);
      }
    }
    lights.instanceMatrix.needsUpdate=true;
  }
  return show;
}
function stereo(parent,mat) {
  const g=group(parent,0,-.006,.046), p=paint();
  g.scale.setScalar(.93);
  p.add(rounded(.216,.021,.024,.008),ink,0,.125,-.011);
  for(const s of [-1,1])p.add(rounded(.022,.04,.024,.009),ink,s*.097,.105,-.011);
  p.add(rounded(.161,.016,.025,.006),honey,0,.125,-.011);

  p.add(rounded(.355,.175,.109,.026,2),ink,0,0,-.013);
  p.add(rounded(.349,.165,.114,.023,2),0xff3925,0,.005,-.009);
  p.add(rounded(.333,.14,.033,.016),0xffb929,0,.002,.036);
  p.add(rounded(.32,.127,.03,.015),dark,0,.001,.041);
  p.add(rounded(.086,.09,.015,.006),0x24505e,0,.002,.056);
  p.add(rounded(.08,.083,.014,.006),dark,0,.002,.059);
  const cones=[];
  for(const s of [-1,1]){
    const x=.101*s;
    p.add(ring(.054,.006),gold,x,.002,.058);
    p.add(disc(.05,.014),ink,x,.002,.055);
    p.add(ring(.042,.006),0x385884,x,.002,.067);
    p.add(rounded(.039,.014,.025,.005),cream,s*.127,.093,.003);
    for(let i=0;i<3;i++)p.add(rounded(.004,.014,.006,.002),dark,s*(.053+i*.012),.093,.009);
  }
  p.at(g,mat);
  const lights=[],centres=[new Vector3(),new Vector3()];
  for(const s of [-1,1]){
    const x=.101*s;
    const cone=group(g,x,.002,.068);
    p.add(lathe([[.04,0],[.034,.005],[.022,-.006],[0,-.01]],24).rotateX(Math.PI/2),0x213161);
    p.add(disc(.018,.009),gold,0,0,.003);
    p.at(cone,mat);
    p.add(ring(.046,.0028),aqua);
    p.add(ring(.022,.002),aqua);
    const light=lit(aqua);
    lights.push(light);
    p.at(cone,light);
    cones.push(cone);
  }
  const bars=new InstancedMesh(rounded(.0072,.0072,.004,.001),lit(0xffffff),56);
  bars.frustumCulled=false;
  const matrix=new Matrix4(),color=new Color();
  g.add(bars);
  for(let row=0;row<8;row++)for(let i=0;i<7;i++){
    const id=row*7+i;
    matrix.makeTranslation((i-3)*.0102,(row-3.5)*.0091+.002,.068);
    bars.setMatrixAt(id,matrix);
    bars.setColorAt(id,color);
  }
  const gems=new InstancedMesh(badge(.012,.003),lit(0xffffff),4);
  g.add(gems);
  for(let i=0;i<4;i++){
    matrix.makeTranslation((i-1.5)*.033,.095,.056);
    gems.setMatrixAt(i,matrix);
    gems.setColorAt(i,color);
  }
  function play(b,pulse,state,act,inverse) {
    const {charge,freeze,powered}=state,waiting=state.phase==='waiting';
    const power=waiting?.28:.49+.51*charge;
    const hold=state.phase==='freeze'&&act.statue>=0;
    const countdown=state.time>=cues.countdown&&state.time<cues.holdStart?
      Math.ceil((cues.holdStart-state.time)/(beat*2)):0;
    for(let i=0;i<4;i++){
      const on=countdown?i<countdown:hold?freeze.lights&(1<<i):charge*4>=i+1;
      const current=hold&&freeze.index===i&&!freeze.judged;
      gems.setColorAt(i,color.setHex(on?0xffe946:current?0x79fff5:0x5e3850));
    }
    gems.instanceColor.needsUpdate=true;
    for(let i=0;i<2;i++){
      const cone=cones[i],bounce=act.kicks[i],hot=!hold&&(powered||act.prompt===i||act.prompt===2);
      lights[i].color.setHex(bounce>0?0xffffff:hot?0xffeb46:aqua)
        .multiplyScalar(.58+power*(.51+pulse));
      cone.position.z=.07+.009*pulse*power+(hot?.028:0)-.015*bounce;
      cone.scale.setScalar(1+(hot?.17*pulse:0)+.16*bounce);
      cone.getWorldPosition(centres[i]).applyMatrix4(inverse);
    }
    for(let i=0;i<7;i++){
      const peak=countdown?(i%2&&i<2*countdown?7:0):
        hold?freeze.count*2:1+(pulse*4.4+charge*3.5+Math.cos(i*3+b*Math.PI)*1.3)*power;
      for(let j=0;j<8;j++){
        const c=j>=peak?0x213452:j>5?coral:j>3?gold:0x2bffdd;
        bars.setColorAt(j*7+i,color.setHex(c));
      }
    }
    bars.instanceColor.needsUpdate=true;
  }
  return {play,centres};
}

export function railing(parent,w) {
  const rail=group(parent), p=paint(), mat=ceramic();
  const span=Math.min(w*.94,1.32), scale=Math.min(1,span/.91);
  const half=span*.5;
  p.add(rounded(span,.094,.1,.02,2),teak);
  p.add(rounded(span+.016,.034,.113,.014),honey,0,.041,0);
  p.add(rounded(span,.011,.101,.005),0x672b23,0,-.027,0);
  for(let i=0;i<7;i++){
    const x=Math.sin(i*7)*half*.68;
    p.add(rounded(span*(.21+.076*Math.cos(i)),.0026,.002,.001),i%2?0x7e3121:0xe68237,x,-.019+i*.006,.05,.027*Math.sin(i*8));
  }
  for(const s of [-1,1]){
    const x=(half-.037)*s;
    p.add(rounded(.064,.154,.104,.011),0x7c3925,x,-.038,0);
    p.add(rounded(.046,.114,.127,.01),gold,x,.004,0);
    for(const y of [-.019,.03]){
      p.add(disc(.011,.011,12),0x914421,x,y,.064);
      p.add(disc(.007,.012,6),cream,x,y,.068);
    }
  }
  p.at(rail,mat);
  const mount=group(rail);
  mount.scale.setScalar(scale); mount.rotation.x=-.26;
  const counter=tally(mount,mat,.299), stereoBeat=stereo(mount,mat);
  const button=group(mount,.294,.027,.086);
  p.add(disc(.103,.059,36),ink);
  p.add(ring(.088,.009),gold,0,0,.032);
  p.add(disc(.079,.032,36),0xbc1024,0,0,.046);
  p.add(rounded(.146,.146,.054,.024,3),0xff1e26,0,0,.053);
  p.at(button,mat);
  for(const s of [-1,1])for(const a of [-1,1])
    p.add(rounded(.018,.057,.011,.005),cream,s*.025,a*.017,.08,a*.73);
  p.at(button,lit(cream));
  const halo=mesh(button,ring(.102,.005,36),lit(0xff6254),0,0,.034);
  return {
    rail,button,scale,cones:stereoBeat.centres,
    update(b,state,outroAge,act,inverse){
      const pulse=Math.pow(.5+.5*Math.cos(tau*b),3);
      const victory=state.phase==='outro';
      stereoBeat.play(b,pulse,state,act,inverse);
      counter(state.stars,victory,pulse);
      button.visible=victory;
      button.scale.setScalar(.001+smooth((outroAge-.2)/.48)*(1+.06*pulse));
      halo.scale.setScalar(1+.13*pulse);
    }
  };
}
