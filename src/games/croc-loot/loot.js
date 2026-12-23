import { InstancedMesh, Object3D } from '@iwsdk/core';
import { PI, brass, honey, bronze, GLASS, METAL, LIT } from './craft.js';
import { crown } from './clockwork.js';
import { ease, value } from './round.js';

const jewels=[0xffdb9c,0xf89e1b,0x18c984,0xf90c40,0x1a79fa,0xb83aff,0xffc21e,0x12ebfd,0xffed65,0xff72fa];

function treasure(make,i) {
  const b=make(), c=jewels[i];
  b.style=GLASS;
  if (i===0) { // pearl on a fluted gold foot
    b.ball(0xffeadb,0,.002,0,.023,.023,.023,14);
    b.style=METAL; b.ring(brass,0,-.012,0,.018,.004,14,PI/2);
  } else if (i===1) {
    b.style=METAL;
    b.cyl(brass,0,0,0,.03,.008,18,PI/2);
    for (const j of [-1,1]) {
      b.ring(honey,0,0,j*.004,.025,.002,18);
      b.rock(bronze,0,0,j*.004,.016,.021,.004);
      b.rock(honey,0,0,j*.006,.012,.016,.003);
    }
  } else if (i===8) crown(b,0,-.011,0,.031);
  else if (i===9) {
    const shard=b.lathe([[0,-1],[.95,-.36],[1,.38],[0,1]],5,true);
    for (let j=-2;j<=2;j++) b.put(shard,[0x7442ff,0xff2b92,0xffc318,0x34fab4,0x32bdff][j+2],
      j*.012,-.006*Math.abs(j),.01-.01*Math.abs(j),.016,.048-.006*Math.abs(j),.014,0,j,-j*.31);
  } else {
    // Step-cut emerald, brilliant ruby, octagonal sapphire, amethyst
    // spindle, yellow diamond and a pair of lagoon crystals.
    const cuts=[
      [[0,-.94],[.93,-.12],[1,.1],[.78,.65],[0,.66]],
      [[0,-1],[1,.12],[1,.25],[.62,.79],[0,.8]],
      [[0,-1],[.94,-.51],[1,.35],[.54,.85],[0,.87]],
      [[0,-1],[.89,-.42],[1,.29],[0,1.2]],
      [[0,-1],[1,.12],[.9,.39],[.48,.72],[0,.73]],
      [[0,-1],[1,-.21],[.91,.41],[0,1.2]],
    ];
    const r=.029+.0013*i;
    const gem=b.lathe(cuts[i-2],[4,7,8,6,6,5][i-2],true);
    if (i===7) for (const j of [-1,1]) b.put(gem,j===1?c:0x5365ff,.014*j,0,0,.02,r,.022,.13,0,-.33*j);
    else b.put(gem,c,0,0,0,r,i===2?r*.78:r,i===2?r*.73:r,.21,i===2?PI/4:0);
  }
  return b.geometry();
}

export function loot(make,parent,mat) {
  const groups=jewels.map((_,i)=>{
    const m=new InstancedMesh(treasure(make,i),mat,64);
    m.frustumCulled=false; parent.add(m);return m;
  });
  // At coffer scale the embossed faces and milled edges are subpixel.
  // Keep the two-sided sculpt for live coins, and batch the smaller discs.
  const coin=make();
  coin.style=METAL;
  coin.cyl(brass,0,0,0,.03,.008,10,PI/2);
  coin.cyl(honey,0,0,0,.023,.01,10,PI/2);
  const coins=new InstancedMesh(coin.geometry(),mat,40);
  coins.frustumCulled=false; parent.add(coins);
  const obj=new Object3D(), spark=make(); spark.style=LIT;
  for (let i=0;i<4;i++) {
    const a=i*PI/2;
    spark.rock(i%2?0xffd935:0xffffd7,.011*Math.sin(a),.011*Math.cos(a),0,.006,.016,.005,0,0,-a);
  }
  const flashes=new InstancedMesh(spark.geometry(),mat,90);
  flashes.frustumCulled=false; parent.add(flashes);
  let cursor=0;
  const motes=Array.from({length:60},()=>({life:0}));
  function burst(p,n) {
    for (let i=0;i<n;i++) {
      const m=motes[cursor++%motes.length], a=i*2.4;
      m.x=p.x; m.y=p.y; m.z=p.z;
      m.dx=Math.cos(a)*(.19+Math.random()*.48); m.dy=.18+Math.random()*.85; m.dz=Math.sin(a)*.24;
      m.life=.6;
    }
  }
  function stamp(batch,x,y,z,k,a,tilt=0) {
    obj.position.set(x,y,z); obj.scale.setScalar(k); obj.rotation.set(.12,a,tilt);
    obj.updateMatrix(); batch.setMatrixAt(batch.count++,obj.matrix);
  }
  function draw(s,dt) {
    coins.count=0; flashes.count=0;
    for (const m of groups) m.count=0;
    const t=s.time;
    for (const g of s.gems) {
      if (g.status==='hidden') continue;
      const c=s.croc;
      const f=g.status==='mouth'?ease(c.jaw*1.3)*(c.gold ? .91 : 1.13+.027*value[g.kind]):1;
      if (f<.01) continue;
      stamp(groups[g.kind],g.x,g.y,g.z,f,.58*Math.sin(t*2.2+g.i),.13*Math.sin(t*3+g.i));
      const light=Math.sin(4*t+g.i*4);
      if (light>.52) stamp(flashes,g.x-.017,g.y+.022,g.z+.024,f*(light-.5),0,t);
    }
    // A trail leads the practice gem to the lock on the first steal.
    const box=s.table.chest;
    const first=s.gems[0];
    if (s.phase==='idle'&&first.clear&&first.owner) {
      for (let i=0;i<4;i++) {
        const u=(t*1.1+i*.25)%1;
        stamp(flashes,first.x*(1-u),first.y*(1-u)+(box.y+.04)*u+.036*Math.sin(u*PI),
          first.z*(1-u)+box.z*u,.34*Math.sin(u*PI),0,0);
      }
    }
    // Each stolen cut is surrounded by its award in coins.
    for (let i=0;i<Math.min(s.fill.length,s.score);i++) {
      const a=i*2.4, ring=1-.19*Math.floor(i/9);
      stamp(s.fill[i]===1?coins:groups[s.fill[i]],Math.sin(a)*.102*ring,box.y-.023+.013*Math.floor(i/8),
        box.z+.046*Math.cos(a)*ring,.7,a,s.fill[i]===1?1.3:a);
    }
    for (const m of motes) if (m.life>0) {
      m.life-=dt;
      const a=.6-m.life;
      stamp(flashes,m.x+m.dx*a,m.y+m.dy*a-1.53*a*a,m.z+m.dz*a,Math.max(.001,m.life*1.37),0,a*8);
    }
    for (const m of groups) if (m.count) m.instanceMatrix.needsUpdate=true;
    if (coins.count) coins.instanceMatrix.needsUpdate=true;
    if (flashes.count) flashes.instanceMatrix.needsUpdate=true;
  }
  return {draw,burst};
}
