import { Group, Mesh, Vector3 } from '@iwsdk/core';
import { cutout } from '../kit.js';
import { Sculpt, GOLD, GLASS, LIGHT, enamel } from './sculpt.js';
import { TAU, ease } from './flight.js';

const gold=0xffc341, cream=0xfff4bc, peach=0xff765e, ice=0x83ffec;
const spectrum=[0xff6777,0xffac4a,0xffe760,0x62ffcd,0x64ddff,0x9780ff,0xff88c4];
const p=new Vector3(), q=new Vector3(), start=new Vector3(0,.082,-.48);

function butterfly(parent,mat) {
  const insect=new Group(), body=new Sculpt();
  parent.add(insect);
  body.oval([0,0,0],[.0039,.014,.0041],0x914023,GOLD);
  body.oval([0,.009,.001],[.005,.005,.005],cream,LIGHT);
  for(const side of [-1,1]){
    body.sweep([[0,.011,0,.00078],[side*.004,.019,0,.00067],
      [side*.009,.022,0,.00065],[side*.011,.021,0,.0005]],gold,GOLD);
    body.oval([side*.011,.021,0],[.0016,.0016,.0016],cream,LIGHT);
  }
  body.mesh(insect,mat);
  const wings=[-1,1].map(d=>{
    const b=new Sculpt();
    // Scalloped trailing lobes, a vermilion border and pearl eyespots.
    const lobe=(x,y,z,w,h,theta,c,f)=>b.oval([d*x,y,z],[w,h,.0019],c,f,[0,0,d*theta],12);
    lobe(.014,-.008,0,.014,.010,-.66,0xcb4539,GLASS);
    lobe(.013,-.007,.001,.011,.008,-.66,peach,LIGHT);
    lobe(.015,-.009,.002,.006,.004,-.66,gold,LIGHT);
    lobe(.019,.010,0,.022,.012,.7,0xd96626,GOLD);
    lobe(.019,.010,.0011,.020,.010,.7,0xffb529,LIGHT);
    lobe(.015,.008,.002,.014,.006,.71,0xffeb82,LIGHT);
    for(let j=0;j<3;j++) lobe(.026+j*.003,.024-j*.005,.002,.0016,.0016,0,cream,LIGHT);
    lobe(.021,-.012,.003,.003,.0025,0,cream,LIGHT);
    b.sweep([[.002*d,0,.003,.00088],[d*.014,.004,.003,.00075],
      [d*.029,.013,.003,.00053],[d*.035,.023,.003,0]],0xf88027,GOLD);
    return b.mesh(insect,mat);
  });
  const sprout=new Sculpt();
  sprout.oval([0,0,0],[.014,.018,.014],0xffb426,GOLD);
  for(const d of [-1,1])sprout.oval([.008*d,.018,0],[.006,.013,.004],ice,GLASS,[0,0,-.84*d]);
  sprout.oval([0,0,.012],[.006,.009,.004],cream,LIGHT);
  const seed=sprout.mesh(parent,mat);
  return s=>{
    const {mode:m,time:t}=s;
    const k=m==='festival'?1-ease(s.phase*2):m==='return'?ease(s.phase):1;
    const draw=m==='draw', flap=.54+.61*Math.sin(t*27+.77*Math.sin(3*t));
    insect.visible=!draw && k>.001;
    insect.position.copy(s.butterfly); insect.position.z+=.014;
    insect.rotation.set(-.17,-.74*s.butterfly.x,-.29*Math.sin(t*4.31)-.18*s.vel.x);
    insect.scale.setScalar(k*(m==='perch' ? .7:1));
    wings[0].rotation.y=flap; wings[1].rotation.y=-flap;
    seed.visible=draw; seed.position.copy(s.butterfly);
    seed.rotation.set(0,.52*Math.sin(3*t),.29*Math.sin(5*t));
  };
}

// The preview rims share one mesh resource. Each has real depth and a
// gold lip, while only the current gate wears the large enamel badge.
function rim() {
  const b=new Sculpt(), n=new Vector3();
  for(const [r,w,c,f] of [[1,.052,0xffb73b,GOLD],[.953,.016,cream,LIGHT]]){
    b.grid(40,6,(u,v)=>{
      const a=u*TAU, h=-v*TAU, x=Math.sin(a), y=Math.cos(a);
      n.set(x*Math.cos(h),y*Math.cos(h),Math.sin(h));
      p.set(x*r,y*r,0).addScaledVector(n,w);
      b.vertex(p,n,c,f,u,v);
    });
  }
  for(let j=0;j<4;j++){
    const a=j*TAU/4;
    b.oval([Math.sin(a),Math.cos(a),.036],[.07,.119,.054],ice,LIGHT,[0,0,-a],7);
  }
  return b.geometry();
}

function medallion(kind) {
  const icon=cutout(.15,.15,(g,w,h)=>{
    g.scale(w/160,h/160);
    const bg=g.createLinearGradient(0,18,42,149);
    bg.addColorStop(0,kind==='seed'?'#742957':'#1e327d');
    bg.addColorStop(1,kind==='seed'?'#ee815e':'#52c9ce');
    g.fillStyle=bg; g.beginPath(); g.arc(80,80,78,0,TAU); g.fill();
    g.strokeStyle='#ffdd75'; g.lineWidth=3; g.stroke();
    g.lineCap='round'; g.lineJoin='round';
    const path=(d,c,width)=>{
      const shape=new Path2D(d);
      if(width){ g.lineWidth=width; g.strokeStyle=c; g.stroke(shape); }
      else { g.fillStyle=c; g.fill(shape); }
    };
    if(kind==='seed'){
      path('M36 100 Q56 40 100 56','#ffe398',4);
      for(const [x,y,r] of [[34,99,15],[51,69,11],[77,57,7]]){
        g.beginPath(); g.ellipse(x,y,r*.74,r,.43,0,TAU);
        g.strokeStyle='#fff7ad'; g.lineWidth=5; g.stroke();
      }
      path('M86 91 L118 62 L131 76 L101 104 Z','#fff3ba');
      path('M86 91 L80 111 L101 104 Z','#ffd44a');
      path('M85 89 Q53 56 126 26 Q132 82 85 89','#8fffe0');
      path('M81 103 Q92 70 114 48','#fff7be',4);
    } else if(kind==='repeat'){
      path('M118 66 A42 42 0 1 1 83 38','#fff2b6',11);
      path('M76 17 L108 39 L74 57 Z','#fff2b6');
    } else {
      path('M32 116 Q80 135 128 116','#fff7af',3);
      path('M56 113 Q80 137 104 113 L80 122 Z','#ffcb50');
    }
  });
  icon.renderOrder=2;
  return icon;
}

export function trails(parent,uniforms) {
  const mat=enamel(uniforms), geometry=rim();
  const insect=butterfly(parent,mat);
  const rims=Array.from({length:4},()=>{
    const mesh=new Mesh(geometry,mat); parent.add(mesh); return mesh;
  });
  const choices=['next','seed','repeat'].map(kind=>{
    const obj=medallion(kind); parent.add(obj); return obj;
  });
  const hint=cutout(.112,.102,(g,w,h)=>{
    g.scale(w/120,h/100); g.lineJoin='round'; g.lineCap='round';
    const hand=new Path2D('M19 86 L9 69 Q17 61 25 51 L35 30 Q42 22 45 31 L41 48 L82 36 Q98 31 93 41 L65 52 L102 45 Q115 44 108 55 L74 69 Q60 77 41 74 Z');
    g.fillStyle='rgba(64,40,101,.76)'; g.fill(hand);
    g.strokeStyle='#fff9dc'; g.lineWidth=4; g.stroke(hand);
  });
  hint.renderOrder=7; parent.add(hint);
  return s=>{
    const t=s.time, rest=s.mode==='perch';
    insect(s);
    const show=s.mode==='idle'||s.mode==='return'||s.mode==='perch'||s.mode==='follow'||s.mode==='draw';
    hint.visible=show && s.lost>.52 && s.ceiling>.074;
    hint.material.opacity=.82*ease((s.lost-.52)*2.1);
    hint.position.copy(s.butterfly); hint.position.y-=.046+.008*Math.sin(t*4.6);
    hint.position.x-=.031;
    for(let i=0;i<rims.length;i++) {
      const mesh=rims[i], goal=rest?s.options[i]:s.road[i+1];
      const icon=choices[i];
      if(icon) icon.visible=rest && !!goal;
      mesh.visible=!!goal;
      if(!goal) continue;
      const u=rest?ease((s.phase-i*.094)/.37):s.mode==='race'?1:ease((s.flight-.13*(i+1))/.57);
      const size=goal.radius*(rest?1+.032*Math.sin(t*4+i):.79-i*.072)*u;
      mesh.position.lerpVectors(start,goal,u);
      mesh.position.y+=.09*Math.sin(Math.PI*u);
      mesh.rotation.set(-.14,-goal.x,.071*Math.sin(t*2+i));
      mesh.scale.setScalar(size);
      if(rest && icon) {
        icon.position.copy(mesh.position); icon.rotation.copy(mesh.rotation);
        icon.scale.setScalar(size/.077);
      }
    }
  };
}

// One shared particle batch draws the route, steering hints, practice
// strokes and the wave of colour that follows the coronation.
function stream(a,b,stamp,t,alpha,guide=false) {
  const n=guide?14:17;
  for(let i=0;i<n;i++) {
    const f=(i/n+t*(guide ? .48:.25))%1;
    const pulse=1-ease(((1+t*.69-f)%1)*4);
    p.lerpVectors(a,b,f);
    p.y+=Math.sin(Math.PI*f)*(guide ? .024:.018);
    const r=(guide ? .005:.004)+.009*pulse;
    stamp(p,r,r,t,0,guide?cream:spectrum[Math.floor(f*7)],alpha*(.62+.38*pulse));
    if(!guide) {
      q.copy(p); q.y-=.008;
      stamp(q,.026,.008,Math.atan2(b.y-a.y,b.x-a.x),4,spectrum[Math.floor(f*7)],.56*alpha);
    }
  }
}

function tracing(s,stamp) {
  const d=s.drawing, t=s.time;
  for(let i=0;i<d.length;i++) {
    const r=.006+.003*Math.sin(t*7-i*.38);
    stamp(d.points[i],r,r,0,0,spectrum[Math.floor(i/5)%7],i<s.cursor ? .29:.91);
  }
  if(s.mode==='race') return;
  for(const node of d.rings) stamp(node,.043,.043,0,5,gold,.89);
  if(s.reconnect && s.hand && s.mode==='draw') {
    stamp(s.guide,.024,.024,t,0,ice,1);
    stream(s.guide,s.butterfly,stamp,t,1,true);
  }
  if(d.length<12 && s.mode==='draw') {
    const k=(t*.51)%1;
    for(let i=0;i<23;i++){
      const u=i/23;
      p.copy(d.points[0]); p.x-=u*s.arena.w*1.42;
      p.y+=Math.sin(u*TAU)*.077;
      const r=Math.abs(u-k)<.064 ? .014:.005;
      stamp(p,r,r,0,i%8===7?5:0,cream,.54);
    }
  }
  if(d.closing && s.mode==='draw'){
    for(let i=0;i<32*d.closing;i++) {
      const a=i*TAU/32;
      p.copy(s.butterfly); p.x+=.043*Math.sin(a); p.y+=.043*Math.cos(a);
      stamp(p,.007,.007,0,0,cream,.91);
    }
  }
}

export function lights(s,stamp) {
  const {butterfly:b,mode:m,time:t,hoop:h,arena:a}=s;
  if(m==='festival') {
    const u=ease((s.phase-4.98)/1.17);
    if(u>0 && u<1) for(let i=0;i<76;i++) {
      const v=i/76, angle=v*TAU;
      p.set(a.x+.42*u*Math.cos(angle),a.y+.29*u*Math.sin(angle),a.z*u);
      stamp(p,.066,.016,angle+1.57,4,spectrum[Math.floor(v*7)],Math.sin(u*Math.PI)*.76);
    }
    return;
  }
  const pulse=.5+.5*Math.sin(5*t);
  stamp(b,.059,.059,0,4,gold,.58);
  for(let i=0;i<7;i++){
    p.copy(b);
    const v=(t+i/7)%1;
    p.y-=v*.066; p.x+=v*.026*Math.sin(17*v+i);
    stamp(p,.006,.006,t,0,cream,1-v);
  }
  if(m==='draw' || m==='rewind' || m==='race') tracing(s,stamp);
  if(m==='perch' && s.phase>.45){
    const [next,seed]=s.options;
    const path=s.preview;
    for(let i=0;i<path.length;i++){
      const n=path[i];
      p.copy(next); p.x+=n.u*.047; p.y+=n.v*.032+.006; p.z+=.021;
      const r=i===Math.floor(t*3)%path.length ? .017:.009;
      stamp(p,r,r,0,5,cream,1);
    }
    p.copy(seed);
    p.x+=.032*Math.cos(t*2.91); p.y+=.026*Math.sin(t*5.82); p.z+=.02;
    stamp(p,.018,.018,t,0,gold,1);
    if(s.still>.8) stream(b,Math.floor(s.phase/3)%2?seed:next,stamp,t,.76,true);
  }
  if(s.endlessExit) {
    p.copy(s.endlessExit);
    stamp(p,.077,.077,0,5,0xff9945,1);
    for(let i=-2;i<=2;i++) {
      q.copy(p); q.x+=i*.013; q.y+=.021-.006*Math.abs(i);
      stamp(q,.013,.013,0,0,cream,1);
    }
  }
  for(const pair of s.pending) {
    const u=(t-pair.at)/.18, r=pair.q.radius*(1.23+.59*u);
    stamp(pair.q,r,r,0,5,ice,1-u);
  }
  if(!h) return;
  if(m==='follow') {
    const power=ease((s.flight-.42)*3);
    for(let i=0;i<Math.min(s.road.length-1,4);i++){
      stream(s.road[i],s.road[i+1],stamp,t,(1-i*.14)*ease((s.flight-.13*i-.56)*3));
    }
    const far=s.road[Math.min(s.road.length-1,4)];
    stream(far,start,stamp,t,.34*power);
    stream(b,h,stamp,t,(.64+.36*s.hint)*power,true);
    if(s.hint>.02 && s.hand){
      const u=(t*.63)%1;
      p.lerpVectors(b,h,u); p.y+=.024*Math.sin(Math.PI*u);
      for(const side of [-1,1]){
        q.copy(p); q.x+=side*.011;
        stamp(q,.013,.006+.004*pulse,side*.71,1,cream,s.hint*Math.sin(Math.PI*u));
      }
    }
    for(let i=0;i<s.stars.length;i++){
      const star=s.stars[i];
      stamp(star,.022,.022,t,0,ice,.98);
      if(i) stream(s.stars[i-1],star,stamp,t,.62);
    }
  }
  const power=m==='race'?1:ease((s.flight-.33)*6);
  for(let i=0;i<9;i++){
    const theta=i*TAU/9+t*1.6;
    p.copy(h);
    p.x+=Math.sin(theta)*h.radius*1.11; p.y+=Math.cos(theta)*h.radius*1.11;
    const r=i%3===0 ? .023:.009;
    stamp(p,r,r,t,0,cream,power);
  }
}
