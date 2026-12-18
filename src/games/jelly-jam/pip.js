import { Group, Mesh, LatheGeometry, Path, SphereGeometry, Vector3 } from '@iwsdk/core';
import { candy } from './sugar.js';
import { clamp, smooth } from './heist.js';

// Pip's original mould and painted face. The five little copies have
// fewer vertices, but use the same scallops, freckles and glassy eyes.
function mould(small) {
  const segments=small?28:64;
  const p=new Path();
  p.moveTo(0,.052);
  p.bezierCurveTo(.21,.039,.382,.048,.417,.225);
  p.bezierCurveTo(.493,.542,.34,.859,.111,.82);
  p.quadraticCurveTo(.05,.808,0,.804);
  const geo = new LatheGeometry(p.getPoints(small?5:14), segments);
  const pos = geo.attributes.position;
  // The lower edge pools into soft scallops like jelly coming out of a mould.
  for (let j = 0; j < pos.count; j++) {
    const x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j);
    const t = Math.atan2(x,z), a = 1 + .035*Math.cos(t*6)*Math.exp(-y*3);
    pos.setXYZ(j,x*a, y, z*a*.88);
  }
  geo.computeVertexNormals();
  // Weld just the normals at the lathe seam on the face.
  const count = pos.count / (segments+1), normal = geo.attributes.normal;
  for (let j = 0; j < count; j++) {
    const k = j + count * segments;
    const m = new Vector3().fromBufferAttribute(normal, j)
      .add(new Vector3().fromBufferAttribute(normal, k)).normalize();
    normal.setXYZ(j, m.x, m.y, m.z);
    normal.setXYZ(k, m.x, m.y, m.z);
  }
  return geo;
}

function figure(stage,body,trim,ball) {
  const root=new Group(),coat=candy(2,.82),face=coat.uniforms;
  root.add(new Mesh(body,coat));
  stage.add(root);
  const feet=[],arms=[];
  for(const side of [-1,1]) {
    const toe=new Mesh(ball,trim),arm=new Mesh(ball,trim);
    toe.scale.set(.121,.077,.131);
    toe.rotation.y=.25*side;
    arm.scale.set(.085,.142,.092);
    root.add(toe,arm);
    feet.push(toe);arms.push(arm);
  }
  return {root,face,feet,arms};
}
function stance(m,p,scale,press,lean,turn,t,stride,hug) {
  const {root,feet,arms}=m;
  root.position.set(p.x,p.y-.41*scale,p.z);
  root.rotation.set(0,turn,lean);
  root.scale.set(scale*(1+.31*press),scale*(1-.58*press+.013*Math.sin(t*4)),scale*(1+.29*press));
  for(let i=0;i<2;i++) {
    const side=2*i-1, kick=Math.sin(t*16)*side*stride;
    const arm=arms[i];
    arm.position.set(side*(.385-.142*hug),.322+.057*kick,.039+.279*hug);
    arm.rotation.set(-.26-.98*hug,0,side*(.66+.26*kick+.53*hug));
    feet[i].position.set(side*.225,.077+.084*Math.max(0,kick),.191+.041*kick);
    feet[i].rotation.x=.37*kick;
  }
}

export function cast(stage) {
  const trim=candy(2,1,false),ball=new SphereGeometry(1,16,10);
  const pip=figure(stage,mould(false),trim,ball),small=mould(true);
  const minis=Array.from({length:5},()=>figure(stage,small,trim,ball));
  let squash=0,speed=0,look=0,clutch=0;
  return (s,dt)=>{
    const {time:t,age:a,phase,body:p,side}=s;
    const split=phase==='scatter',over=phase==='result',won=s.outcome==='stolen';
    const grab=phase==='pull',push=phase==='press',run=phase==='loot'||phase==='dash';
    const pop=over&&s.carrierHit?1-smooth(a/.32):0;
    trim.uniforms.clock.value=t;
    for(let j=0;j<minis.length;j++) {
      const m=minis[j];
      m.root.visible=split||pop>0;
      if(!m.root.visible)continue;
      const life=a-s.popTimes[j],squish=split&&life<.58?Math.sin(Math.PI*life/.58):0;
      const carrier=j===s.carrier;
      const k=split?smooth(a/.24):pop;
      stance(m,s.babies[j],.444*k,.98*squish,.12*Math.sin(7*t+j),-.1*s.babies[j].x,t,1,+carrier);
      m.face.clock.value=t;
      m.face.surprise.value=carrier ? .65:0;
      m.face.gaze.value=Math.sin(3*t+j);
      m.face.song.value=squish*.95;
      m.face.blink.value=clamp(1-Math.abs((2*t+j)%5-2.5)*9);
    }
    const {root,face}=pip;
    root.visible=!split;
    if(split)return;

    const delight=(won&&over)||(phase==='cheer'&&s.winner==='pip');
    const hop=phase==='cheer'&&delight ? .245*Math.abs(Math.sin(a*7)):0;
    const peek=phase==='peek',press=push ? .82:over&&a<.147&&!won ? .84:grab ? .27:
      peek ? .25*clamp((a/s.duration-.66)*3):0;
    const n=Math.max(1,Math.ceil(dt*120));
    for(let i=0;i<n;i++) {
      speed+=((press-squash)*590-speed*23)*dt/n;
      squash+=speed*dt/n;
    }
    const glance=run||peek?-side:over&&!won?side:0;
    const ease=1-Math.exp(-dt*17);
    look+=((peek&&a<.44?0:glance)-look)*ease;
    clutch+=(Number(s.carrying)-clutch)*ease;
    const lean=(run ? .113*side*(phase==='dash'?1:-1):.04*Math.sin(t*4))+
      (over&&!won ? .30*Math.sin(8*a)*side*(1-smooth(a/.65)):0);
    stance(pip,p,1-pop*.53,squash,lean,look*.26,t,run||delight?1:0,clutch);
    root.position.y+=hop+.214*pop;
    face.pull.value.set(s.stretch.x,s.stretch.y,s.stretch.z);
    face.clock.value=t;
    face.press.value=clamp(squash);
    face.gaze.value=look;
    face.up.value=grab ? .82:peek?-.68:0;
    face.delight.value=delight?1:peek ? .44:0;
    face.song.value=push ? .79:delight ? .86:run ? .12:.04;
    face.surprise.value=grab?1:over&&!won ? .94:phase==='loot' ? .6:0;
    face.attention.value=peek||grab?1:.51;
    face.brightness.value=.24*s.tension;
    face.blink.value=clamp(1-Math.abs(t%3.43-2.76)*14);
    face.ripple.value=t-s.stamp;
    face.wobble.value=clamp(.007*speed+.024*Math.sin(t*16)*Number(run),-.078,.078);
    face.fingerCount.value=0;
    if(s.contact&&(push||grab)) {
      const x=clamp(s.contact.x-p.x,-.34,.34),y=clamp(s.contact.y-p.y+.41,.06,.79);
      face.front.value=y<.68?1:0;
      face.offsetX.value=face.pokeX.value=x;
      face.pokeY.value=y;
      face.fingerCount.value=1;
      face.fingers.value[0].set(x,y<.68?y:s.contact.z-p.z,y<.68?-1:1,1);
    }
  };
}
