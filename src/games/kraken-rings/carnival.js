import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { sculpt, paint, pi, ink, cream, gold, red, sea, instances, mark, flush } from './paint.js';
import { souvenir } from './captain.js';
import { smooth } from './toss.js';

// The thirty pearls mark the seconds left. Only repaint the brass counter
// when the score, streak or countdown changes.
export function carnival(root,m,w,h,z){
  const frame=new Group(), b=sculpt();
  root.add(frame); frame.position.z=z+.016;
  const k=Math.min(1.3,w/1.08,h/.65), x=w/2/k, y=h/2/k;
  frame.scale.setScalar(k);
  for(const s of [-1,1]){
    b.box(0x55253a,0,y*s,0,2*x+.035,.044,.043);
    b.box(0xc0632f,0,y*s,.022,2*x,.03,.016);
    b.box(0xffac4b,0,y*s+.009,.031,2*x,.003,.004);
    b.box(0xffcc65,0,(y-.018)*s,.024,2*x,.006,.011);
    b.box(0x562036,x*s,0,0,.045,y*2,.043);
    b.box(0xab4929,x*s,0,.014,.032,y*2,.032);
    b.box(0xffbf50,(x-.019)*s,0,.023,.006,y*2,.015);
    for(const v of [-1,1]){
      b.drum(0x1a4261,x*s,y*v,.025,.043,.026,.043,8,pi/2);
      b.hoop(gold,x*s,y*v,.04,.032,.005,0,0,0,12);
      b.ball(sea,x*s,y*v,.042,.021,.021,.016,9);
      for(let j=1;j<5;j++) b.drum(cream,x*s,(y-.041-j*.008)*v,.009,.029,.006,.029,9);
    }
    // Folded pennants on two catenaries frame the sky.
    const sag=t=>y-.043*Math.sin(pi*t)-.008;
    const flagX=t=>s*(.112+(x-.148)*t);
    const nodes=Array.from({length:10},(_,j)=>[flagX(j/9),sag(j/9),.022]);
    b.sweep(nodes,[.003,.003],0x9c4726,12,4);
    const num=Math.ceil((x-.149)/.071);
    for(let i=0;i<num;i++){
      const a=(i+.06)/num,d=(i+.94)/num;
      const v=new Vector3(), n=new Vector3(0,0,1);
      const c=[red,cream,sea,gold][i%4];
      const t=b.vertex(v.set(flagX(a),sag(a),.024),n,c);
      b.vertex(v.set(flagX((a+d)/2),sag((a+d)/2),.029),n,c);
      b.vertex(v.set(flagX(d),sag(d),.024),n.set(.66,0,.75),c);
      b.vertex(v.set(flagX((a+d)/2),sag((a+d)/2)-.054,.031),n,c);
      b.quad(t,t+1,t+2,t+3);
    }
  }
  b.box(ink,0,y,.038,.242,.088,.031);
  b.box(gold,0,y,.054,.236,.082,.012);
  b.box(0x102948,0,y,.061,.224,.069,.008);
  for(const s of [-1,1]){
    b.drum(gold,.115*s,y,.05,.047,.029,.047,12,pi/2);
    b.drum(0xb92a35,.115*s,y,.069,.038,.012,.038,12,pi/2);
    for(let j=0;j<5;j++) b.rock(cream,.115*s+Math.sin(j*1.257)*.01,y+Math.cos(j*1.257)*.01,.079,.009,.019,.007,0,0,-j*1.257);
  }
  // The grain runs along the length of each rail.
  const wood=paint(m.uniforms,false,'',`
    if(vC.r>vC.g*2. && vC.g>vC.b*1.18 && vC.r<.78){
      vec2 g=abs(raw.y)>${(y-.024).toFixed(4)}?raw.xy:raw.yx;
      float curl=sin(14.*g.x+8.*g.y)+.7*sin(g.x*39.);
      float grain=sin(1230.*g.y+2.*curl);
      c*=1.+.055*grain+.044*sin(414.*g.y+curl);
    }
  `);
  b.mesh(frame,wood);
  const map=canvasTex(512,160,()=>{});
  const number=new Mesh(new PlaneGeometry(.192,.06),new MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  frame.add(number); number.position.set(0,y,.067);
  const lamp=sculpt(); lamp.ball(0xffffff,0,0,0,1,1,1,6);
  const bulbs=instances(frame,lamp.geometry(),m,30);
  const prize=[0,1,2].map(i=>{
    const o=new Mesh(souvenir(i),m); root.add(o); o.visible=false; return o;
  });
  const v=new Vector3(), party=[red,sea,gold,cream];
  let last='';
  function counter(s){
    const count=s.phase==='count'?Math.max(1,3-Math.floor(s.age/.7)):0;
    const ready=s.phase==='ready'||s.phase==='practice'||s.phase==='lesson';
    const key=ready?'ready':count?-count:s.score*1000+s.combo;
    if(key===last) return;
    last=key;
    const g=map.image.getContext('2d');
    g.clearRect(0,0,512,160);
    g.textAlign='center';g.textBaseline='middle';
    if(ready){
      for(let j=0;j<3;j++){
        g.strokeStyle=['#ff557b','#ffda36','#27eadf'][j];
        g.lineWidth=18; g.beginPath(); g.ellipse(134+122*j,80,63,38,j*.44-.44,0,pi*2);g.stroke();
      }
    } else {
      const foil=g.createLinearGradient(0,30,0,140);
      foil.addColorStop(0,'#fffef3'); foil.addColorStop(.48,'#fff4cf'); foil.addColorStop(1,'#fdb940');
      g.font='900 133px sans-serif'; g.fillStyle=count?'#ffdd62':foil;
      g.shadowColor='#872f1e'; g.shadowOffsetY=6;
      const combo=!count && s.combo>1;
      g.fillText(String(count||s.score),combo?189:256,90,combo?235:345);
      g.shadowOffsetY=0;
      if(combo){
        g.fillStyle='#57f9ec'; g.font='900 69px sans-serif'; g.fillText('×'+s.combo,380,90,99);
      }
    }
    map.needsUpdate=true;
  }
  return s=>{
    counter(s);
    const pulse=Math.sin(s.flash*pi)*s.flash;
    number.scale.setScalar(1+.105*pulse);
    bulbs.count=0;
    for(let i=0;i<30;i++){
      const a=i%15/14, side=i<15?-1:1;
      v.set(side*(x-.014),y-.117-a*(y*2-.234),.039);
      const active=s.phase==='count'?i<30-10*Math.floor(s.age/.7):i<30-Math.floor(s.time);
      const c=s.phase==='dance'?party[(i+Math.floor(s.clock*(s.age<2.7?7:1.4)))%4]:
        active?(s.time>=25?red:i%2?cream:gold):0x693835;
      const rush=smooth(1-Math.abs(a-s.flash)/.24)*s.flash;
      mark(bulbs,v,Math.min(.009,(2*y-.23)/34)*(1+.44*rush),rush>.18?(s.emphasis?gold:sea):c);
    }
    flush(bulbs);
    for(let i=0;i<3;i++){
      const o=prize[i], given=!!(s.medals&(1<<i));
      const award=s.phase==='dance' && i===s.tier;
      o.visible=given && (!award||s.age>.82);
      if(!o.visible) continue;
      if(award){
        const lift=smooth((s.age-.82)/.36);
        const settle=Math.max(0,1-Math.abs(s.age-1.69)*3);
        o.position.copy(s.prize);
        o.scale.setScalar(.294*lift*(1+.12*settle*Math.sin(pi*settle)));
        const look=Math.atan2(s.eye.y-s.prize.y,Math.max(.12,s.eye.z-s.prize.z));
        o.rotation.set(-Math.min(.57,look)*.81+.048*Math.cos(s.clock*3),s.prizeTurn,.094*Math.sin(s.clock*4));
      } else {
        o.position.set((i-1)*.095*k,(-y+.052)*k,z+.076*k);
        const dock=s.phase==='play' && i===s.tier?smooth(s.age/.52):1;
        o.position.lerp(s.prize,1-dock);
        o.position.y+=.09*Math.sin(pi*dock);
        o.scale.setScalar(.294+(.142*k-.294)*dock);
        o.rotation.set(0,.18*Math.cos(i+s.clock*2),0);
      }
    }
  };
}
