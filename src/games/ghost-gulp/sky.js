import { Mesh, MeshBasicMaterial, SphereGeometry, BackSide } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { lacquer, random, TAU } from './craft.js';

// A wraparound cyclorama in angular coordinates. All the brush work is done
// once. No canvases are uploaded during play.
function paint(g,w,h) {
  const rng=random(909);
  function ellipse(x,y,rx,ry,c,a=0) {
    g.fillStyle=c;
    g.beginPath(); g.ellipse(x,y,rx,ry,a,0,TAU); g.fill();
  }
  function wash(x,y,r,core,edge) {
    const glow=g.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,core); glow.addColorStop(1,edge);
    ellipse(x,y,r,r,glow);
  }
  const sky=g.createLinearGradient(0,h*.28,0,h*.59);
  for(const [stop,c] of [[0,'#060c2c'],[.46,'#132159'],[.62,'#533991'],[.74,'#e378a6'],[1,'#433976']])
    sky.addColorStop(stop,c);
  g.fillStyle=sky; g.fillRect(0,0,w,h);
  const mx=w*.458,my=h*.444,r=37;
  wash(mx,my,180,'#61e3ffeb','#008cff00');
  // Swept cirrus, with thin broken lines following the wind.
  for(let i=0;i<108;i++){
    const x=rng()*w,y=310+rng()*205, d=120+rng()*220;
    g.fillStyle=i%2?'#90d6ff12':'#be92ff14';
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+d*.45,y+17,x+d,y-24);
    g.quadraticCurveTo(x+d*.45,y+12,x,y);g.fill();
  }
  for(let i=0;i<1680;i++) {
    const x=rng()*w,y=rng()*h*.49,s=rng()**6*1.32+.28;
    if(s>1.39){
      wash(x,y,s*7,'#afefff8f','#86caff00');
      ellipse(x,y,s*.41,s*3.4,'#fff9da',.14);
      ellipse(x,y,s*2.2,s*.39,'#fff9da',.14);
    }
    ellipse(x,y,s,s,i%4?'#accef8':'#ffefb3');
  }
  for(let j=0;j<2;j++){
    g.strokeStyle='#fff7dc51';g.lineWidth=1;
    g.beginPath();g.arc(mx,my,r+6+j*9,1+j,6+j*.1);g.stroke();
  }
  wash(mx,my,r*2.3,'#ffec97','#ffc05000');
  const moon=g.createLinearGradient(mx,my-r,mx,my+r);
  moon.addColorStop(0,'#fffef7'); moon.addColorStop(.56,'#fff5c5');moon.addColorStop(1,'#ffc879');
  ellipse(mx,my,r,r,'#ffe5a5');
  ellipse(mx-1,my-1,r-1,r-1,moon);
  for(let i=0;i<29;i++) {
    const a=rng()*TAU, t=r*(.49+rng()*.33);
    const x=mx+Math.cos(a)*t,y=my+Math.sin(a)*t,s=(.02+.11*rng())*r;
    ellipse(x,y+1,s,s*.65,'#ffffdc80',a+1.57);
    ellipse(x,y,s,s*.65,'#df853627',a+1.57);
  }

  // Curled, overlapping bands. Leaving the moon clear is important from
  // a child's viewing height where the right spire almost touches its rim.
  for(let j=0;j<3;j++) for(let i=-1;i<17;i++){
    const x=i*145+rng()*47,y=391+j*52+rng()*24;
    if(y<my+r+5 && x+202>mx-r-9 && x<mx+r+13) continue;
    g.save();g.translate(x,y);g.rotate(-rng()*.1);
    const path=new Path2D('M0 8 Q51 7 69 -5 C90 -20 85 -34 110 -30 Q127 -27 131 -13 C149 -24 163 -16 170 -5 L202 -2 Q167 13 0 8');
    g.fillStyle=['#996dde','#eb9bca','#ffc194'][j];g.fill(path);
    g.translate(0,2);
    const bank=g.createLinearGradient(0,-30,0,10);
    bank.addColorStop(0,['#523e92','#9967c2','#d075a7'][j]);
    bank.addColorStop(1,['#292a67','#56388b','#9251a5'][j]);
    g.fillStyle=bank;g.fill(path);
    g.fillStyle='#39156740';
    g.fill(new Path2D('M15 7 Q65 7 95 -16 C121 -35 131 0 103 -5 C122 -6 113 -22 99 -11 Q83 3 68 6 Q95 7 177 -3 L200 -2 Q152 13 15 7'));
    ellipse(77,13,63,1,'#ffbfbd67');
    g.restore();
  }
  for(let j=0;j<3;j++){
    g.fillStyle=['#985b9e','#544086','#2e245e'][j];
    const ridge=x=>h*(.51+j*.023)+Math.sin(x*.029+j*6.8)*15+Math.cos(x*.049+j*7.6)*6;
    g.beginPath();g.moveTo(0,h);
    for(let x=0;x<=w;x+=2) g.lineTo(x,ridge(x));
    g.lineTo(w,h);g.fill();
    for(let x=0;x<w;x+=3+rng()*4){
      const y=ridge(x)+2, size=3+rng()*(6+j*7);
      g.beginPath();g.moveTo(x-4,y);g.lineTo(x+2,y-size);g.lineTo(x+4,y+2);g.fill();
    }
  }
}

// The wing tips hinge about their own roots. The flock flies on a smaller
// radius than the sky, so it can cross the moon and disappear behind a roof.
export function heavens(parent,cast,night) {
  const sky=new Mesh(new SphereGeometry(7,60,32),new MeshBasicMaterial({
    side:BackSide,depthWrite:false,toneMapped:false,
    map:typeof document==='undefined'?null:canvasTex(2048,1024,paint),
  }));
  sky.rotation.y=Math.PI/2;
  sky.renderOrder=-81;
  parent.add(sky);
  const bats=cast();
  bats.gloss=0;
  for(let i=0;i<6;i++) {
    bats.tag=i;
    const s=i%2?.78:1;
    bats.oval(0x161231,0,0,0,.014*s,.026*s,.012*s,6);
    for(const side of [-1,1]){
      bats.line(0x161231,.007*side,.014,0,.015*side,.035,0,.008,.001,4);
      for(let k=0;k<3;k++) {
        const x=side*(.018+.024*k)*s,y=(.002*k*k-.004)*s;
        bats.nugget(0x201538,x,y,0,.028*s,.028*s,.006,0,0,.47*side);
      }
    }
  }
  const flock=bats.mount(parent,lacquer(night.uniforms,{motion:`
    float a=clock*.34+part*.081;
    p.y+=abs(p.x)*.88*sin(clock*15.+part);
    p+=vec3(1.82*sin(a),.73+.11*sin(4.*a+part*6.7)+.15*cos(a),-2.73-.18*part);
  `}));
  flock.frustumCulled=false;
  return blackout=>{
    sky.material.color.setRGB(1-.89*blackout,1-.93*blackout,1-.77*blackout);
    flock.visible=blackout<.8;
  };
}
