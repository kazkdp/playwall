import * as T from 'three';
import { canvasTex } from '../kit.js';
import { parts, add, paint, glass, ink, blue, light, gold, star, tau } from './parts.js';
import { DEPTH } from './rally.js';

const candy=[0xf33c43,0x16cec2,0xffb11a,0xfcefbc,0x3e86be];
const metal=[0xd77639,0xc2def3,0xffb412];
const crown=[[-1,.62],[-.44,.15],[0,.94],[.44,.15],[1,.62],[.76,-.66],[-.76,-.66]];

function sky(g,w,h) {
  const fill=g.createLinearGradient(0,0,0,h);
  fill.addColorStop(0,'#1774d4'); fill.addColorStop(.43,'#36c6f4');
  fill.addColorStop(.66,'#fff1ac'); fill.addColorStop(1,'#ffb746');
  g.fillStyle=fill;g.fillRect(0,0,w,h);
  g.save();g.translate(.622*w,.492*h);
  g.fillStyle='#fff7bb26';
  for(let i=0;i<22;i++){
    g.rotate(tau/22);g.beginPath();g.moveTo(0,0);g.lineTo(1450,-68);g.lineTo(1450,68);g.fill();
  }
  g.fillStyle='#fff7af';g.beginPath();g.arc(0,0,44,0,tau);g.fill();
  g.restore();
  for(let i=0;i<27;i++){
    const x=(i*371)%w,y=h*(.26+.28*(.5+.5*Math.sin(i*17)));
    g.fillStyle='#fffef0e0';
    for(let j=-2;j<=2;j++) {
      g.beginPath();g.ellipse(x+j*31,y+6*Math.abs(j),43,34-10*Math.abs(j),0,0,tau);g.fill();
    }
  }
}

function stadium(parent) {
  const p=parts();
  // Planked deck with a painted bullseye and a soft, layered contact ellipse.
  for(let i=-15;i<=6;i++) p.box(i%2 ? 0xe99a50 : 0xf4b45e,0,-1.724,i*.407,22,.16,.408);
  for(const [r,c,y] of [[3.02,0xb84128,-1.64],[2.89,0xffdb89,-1.63],[2.79,0x158895,-1.62],
    [2.63,0x31b7b3,-1.61],[2.29,0xffe2a3,-1.60],[2.17,0xda763e,-1.59]]) {
    p.drum(c,0,y,0,r,.01,0,0,r,56);
  }
  for(let i=0;i<4;i++) p.ball([0xc66436,0xaf512d,0x984227,0x803330][i],0,-1.582+i*.005,0,1.94-i*.165,.007,1.22-i*.08,0,32);
  // The stands wrap around the playing floor. Local +Z faces inwards.
  for(let j=-10;j<=10;j++){
    const a=j*.179, u=Math.sin(a),v=Math.cos(a);
    const beam=(col,r,y,w,h,d)=>p.box(col,u*r,y,-v*r,w,h,d,0,0,-a);
    beam(j%2?0xaf4830:0x983621,4.11,-1.27,.75,1,.32);
    beam(gold,4,-.793,.75,.12,.278);
    beam(0x266280,4.41,-.758,.81,.67,.35);
    beam(0xdb7a36,4.85,-.524,.9,.91,.43);
    beam(0x602e36,5.31,.17,.98,1.81,.4);
    beam(0xffc166,5.18,.964,.996,.136,.65);
    beam(0xf0423d,5.15,.86,.979,.113,.5);
    beam(0xffb546,5,.48,.102,.88,.105);
    beam(0xc86d34,4.98,.46,.168,.86,.145);
    for(let row=0;row<2;row++){
      const r=4.262+row*.467, y=-.409+row*.371;
      beam(0xffd68a,r,y-.097,r*.186,.108,.2);
      for(let k=-1;k<=1;k++){
        const b=a+k*.057, x=r*Math.sin(b),z=-r*Math.cos(b);
        const f=(j+10)*3+k+row*13+1;
        const h=y+.032*Math.cos(f*277);
        p.ball(candy[f%5],x,h,z,.13,.161,.132,0,8);
        for(const l of [-1,1]) p.ball(ink,x-.107*u+l*.039*v,h+.029,z+.107*v+l*.039*u,.017,.029,.021,0,5);
      }
    }
    for(let k=-1;k<=1;k++){
      const b=a+k*.061;
      p.box((j+k)%2?0xe93239:0xfff0b1,4.935*Math.sin(b),1.12,-4.935*Math.cos(b),.323,.224,.831,0,0,-b,-.29);
    }
    if(j%3===0) {
      beam(0xa14727,5.19,1.55,.05,1.19,.055);
      p.ball(gold,u*5.19,2.146,-v*5.19,.082);
      p.badge(candy[(j+10)%5],[[0,0],[.699,-.12],[.575,-.259],[.712,-.453],[0,-.348]],
        u*5.19,2.055,-v*5.19,1,.031,0,0,-a);
    }
    if(j%2===0) {
      beam(j%4 ? 0x086c92 : 0xdf262e,3.914,-1.137,.468,.55,.057);
      p.badge(light,star(),u*3.872,-1.13,-v*3.872,.153,.024,0,0,-a);
    }
  }
  for(const side of [-1,1]) {
    const flags=[];
    for(let i=0;i<=12;i++){
      const x=side*(.66+i*.35), y=1.72+.29*Math.cos(i*.44+.45), z=.421+i*.073;
      flags.push([x,y,z]);
      if(i<12) p.badge(candy[(i+3+side)%5],[[-.148,0],[.148,0],[0,-.332]],
        x+side*.175,y-.058*Math.sin(i*.44+.45),z,1,.025,0,-side*.36*Math.sin(i*.44+.45));
    }
    p.path(0x723634,flags,.022,26);
  }
  p.mesh(parent);
}

export function arena(parent,field) {
  const {w,h,scale,bossY}=field;
  const mask=add(parent,new T.PlaneGeometry(w-.006,h-.006),new T.MeshBasicMaterial({
    colorWrite:false, depthWrite:false, depthTest:false, stencilWrite:true,
    stencilRef:128, stencilWriteMask:128, stencilFunc:T.AlwaysStencilFunc, stencilZPass:T.ReplaceStencilOp
  }));
  mask.renderOrder=-90;
  const world=new T.Group();
  world.position.set(0,bossY,-DEPTH);world.scale.setScalar(scale);
  parent.add(world);
  add(parent,new T.PlaneGeometry(78,39),new T.MeshBasicMaterial({
    ...glass,map:canvasTex(2048,1024,sky),toneMapped:false
  }),0,bossY,-21);
  stadium(world);
}

export function sill(parent,field) {
  const {w,sillY}=field;
  const root=new T.Group();root.position.y=sillY;parent.add(root);
  const trim=parts(), size=Math.min(1,w/.89);
  trim.box(0x722b22,0,-.018,.091,w+.036,.094,.219,.022);
  trim.box(0xd67936,0,.018,.096,w+.044,.067,.202,.018);
  trim.box(0xffbd66,0,.05,.087,w+.031,.018,.178,.009);
  for(let i=0;i<5;i++) {
    trim.box(0xd68442,0,.059,.018+.033*i,w,.002,.002);
  }
  trim.box(blue,0,.018,.165,w*.94,.105,.062,.021,0,0,-.59);
  trim.box(gold,0,.065,.194,w*.938,.012,.018,.005);
  for(const i of [-1,1]) {
    trim.box(gold,i*(w*.5-.018),0,.097,.048,.136,.223,.012);
    trim.ball(light,i*(w*.5-.018),.069,.119,.011);
    trim.ball(ink,i*(w*.5-.018),.068,.049,.009);
  }
  const panel=new T.Group();root.add(panel);
  panel.rotation.x=-.63; panel.position.set(0,.037,.207);panel.scale.setScalar(size);
  trim.mesh(root,paint(false));
  const sockets=parts(), pips=parts(), jewels=parts();
  for(let j=0;j<3;j++) {
    const x=.133+.084*j;
    for(const side of [-1,1]){
      sockets.drum(gold,side*x,0,.003,.035,.011,Math.PI/2);
      sockets.drum(ink,side*x,0,.011,.029,.009,Math.PI/2);
    }
    sockets.badge(0x645174,crown,x,0,.018,.023,.003);
    sockets.badge(0x305a78,star(),-x,0,.018,.025,.003);
  }
  sockets.drum(ink,0,0,.002,.085,.036,Math.PI/2,0,.085,32);
  sockets.ring(light,0,0,.021,.077,.006);
  sockets.mesh(panel,paint(false,true));
  pips.badge(0x54fbff,star(),0,0,.022,.026,.004);
  jewels.badge(0xffffff,crown,0,0,.022,.024,.004);
  const stars=new T.InstancedMesh(pips.geometry(),new T.MeshBasicMaterial({vertexColors:true}),3);
  const crowns=new T.InstancedMesh(jewels.geometry(),paint(false,true),3);
  const matrix=new T.Matrix4(),c=new T.Color();
  for(let i=0;i<3;i++){
    stars.setMatrixAt(i,matrix.makeTranslation(-.133-.084*i,0,0));
    crowns.setMatrixAt(i,matrix.makeTranslation(.133+.084*i,0,0));
    crowns.setColorAt(i,c.set(metal[i]).multiplyScalar(1.65));
  }
  stars.frustumCulled=crowns.frustumCulled=false; // Even when their initial count is zero.
  panel.add(stars,crowns);
  const coin=parts();
  coin.drum(0xffffff,0,0,0,.069,.025,Math.PI/2,0,.069,36);
  coin.ring(0xfff6d7,0,0,.013,.061,.004);
  coin.drum(0x724443,0,0,.012,.049,.005,Math.PI/2,0,.049,32);
  coin.badge(0xffffff,crown,0,0,.016,.039,.008);
  for(let i=0;i<12;i++) coin.ball(0xfff0c7,.055*Math.sin(i*tau/12),.055*Math.cos(i*tau/12),.014,.0023);
  const medal=coin.mesh(panel,paint(false,true));
  return s=>{
    medal.material.color.set(metal[s.tier]);
    const lit=s.mode==='won', pulse=lit ? .5+.5*Math.sin(s.time*6) : 0;
    medal.material.emissive.copy(medal.material.color).multiplyScalar(.38*pulse);
    medal.position.z=.035+pulse*.024;
    medal.scale.setScalar(1+.081*pulse);
    stars.count=s.hp; crowns.count=s.crowns;
    panel.position.y=.037+.012*Math.sin(s.burst*16)*s.burst;
    panel.rotation.z=.034*Math.sin(s.dodge*22)*s.dodge;
  };
}
