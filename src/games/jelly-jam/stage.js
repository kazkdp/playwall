import {
  MeshBasicMaterial, TorusGeometry, Object3D, InstancedMesh, Color, SphereGeometry,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { clamp, smooth } from './heist.js';
import { bakeryModel } from './candy.js';
import { panel, shop, signs } from './signs.js';

const vanilla=0xffeecc, cider=0xeb8c37, pink=0xff3967, teal=0x037571;
const hundreds=[0xffee93,0xffffff,0x4affea,0x913deb,0xff9c08,0xff1346];

function stall(stage,model) {
  shop(stage);
  model(stage,({box,rod,ball,bulb,drum})=>{
    box(0,-.231,.142,3.83,.38,1.326,0xa34037);
    box(0,-.208,.806,3.84,.345,.067,teal);
    box(0,-.041,.156,3.97,.079,1.366,0xf1984f);
    for(const y of [-.395,-.033])rod(-1.955,y,.838,1.955,y,.838,.037,cider);
    for(const side of [-1,1]) {
      const x=side*1.824;
      rod(x,0,-.39,x,1.885,-.39,.065,0x86233a);
      for(const y of [.073,1.553])drum(x,y,-.39,.088,.088,.13,cider);
      ball(side*1.863,-.202,.849,.051,.051,.023,vanilla);
    }
    box(0,1.869,-.334,3.922,.091,.275,cider);
    const w=3.96/13;
    for(let j=0;j<13;j++) {
      const x=(j-6)*w, col=j%2?vanilla:pink;
      box(x,1.785,-.228,w+.001,.194,.511,col);
      ball(x,1.692,.019,w*.51,.122,.057,col);
      bulb(x,1.684,.073,.02,vanilla);
    }
  });
  const mat=canvasTex(1024,352,(g,w,h)=>{
    g.fillStyle='#ffedcd';g.fillRect(0,0,w,h);
    g.fillStyle='#fd835b48';
    for(let x=0;x<w;x+=64)g.fillRect(x,0,32,h);
    for(let y=0;y<h;y+=64)g.fillRect(0,y,w,32);
    g.fillStyle='#f49a68';g.fillRect(0,h-10,w,6);
  });
  panel(stage,mat,3.90,1.323,0,.002,.159).rotation.x=-Math.PI/2;
}

function pastry(stage,model) {
  const plate=model(stage,({drum,add})=>{
    drum(0,.037,0,.38,.299,.067,0x52bcb4,0,48);
    drum(0,.068,0,.359,.367,.019,vanilla,0,48);
    for(const [r,c] of [[.363,0x0f898b],[.32,cider]]) {
      add(new TorusGeometry(r,.012,7,52).rotateX(-Math.PI/2),0,.077,0,c);
    }
  });
  const ring=model(stage,({add,rod})=>{
    add(new TorusGeometry(.184,.096,20,64).scale(1,1,.88),0,0,0,0xcf671c);
    // The pink glaze droops over both rims. Keep the opening clear so
    // the carrier can be spotted through it when Pip runs off.
    const icing=new TorusGeometry(.184,.101,16,72);
    const {position:p,uv}=icing.attributes;
    for(let i=0;i<p.count;i++){
      const a=uv.getX(i)*Math.PI*2;
      const drip=.13+.96*Math.pow(.5+.5*Math.sin(a*11+1.5*Math.sin(a*3)),5);
      const phi=(Math.PI+drip+.31)*uv.getY(i)-drip;
      const r=.184+.101*Math.cos(phi);
      p.setXYZ(i,r*Math.cos(a),r*Math.sin(a),.089*Math.sin(phi));
    }
    icing.computeVertexNormals();add(icing,0,0,.014,0xf92c73);
    for(let i=0;i<51;i++) {
      const a=i*2.4, r=.186+.058*Math.sin(i*91.93);
      const x=Math.cos(a)*r,y=Math.sin(a)*r,z=.106-.018*Math.sin(i*91.93)**2;
      const dx=.016*Math.cos(i*3.7),dy=.016*Math.sin(i*3.7);
      rod(x-dx,y-dy,z,x+dx,y+dy,z,.0086,hundreds[i%6],0,7);
    }
  });
  return s=>{
    plate.position.set(s.plate,0,.483);
    const scatter=s.phase==='scatter';
    const result=s.phase==='result';
    const eat=s.outcome==='stolen'&&(result||s.phase==='cheer');
    const shrink=eat?(s.phase==='cheer'?0:1-smooth((s.age-.237)/.17)):1;
    const tiny=scatter?smooth(s.age/.46):result&&s.carrierHit?1-smooth(s.age/.38):0;
    const held=s.carrying?(s.phase==='loot'?smooth(s.age/.245):1):result?1-smooth(s.age/.43):0;
    ring.visible=shrink>0;
    ring.position.copy(s.dough);
    ring.rotation.set(-.98+.78*held,held*.13*Math.sin(s.time*7),held*.31*Math.sin(s.time*9));
    ring.scale.setScalar(shrink*(1-.254*tiny));
  };
}

function shadows(stage) {
  const map=canvasTex(128,128,(g)=>{
    const grad=g.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'#572939a8');grad.addColorStop(.5,'#56233c71');grad.addColorStop(1,'#63233300');
    g.fillStyle=grad;g.fillRect(0,0,128,128);
  });
  const all=Array.from({length:7},()=>{
    const m=panel(stage,map,1.01,.69,0,.008,0);
    m.rotation.x=-Math.PI/2;m.material.depthWrite=false;return m;
  });
  return s=>{
    const small=s.phase==='scatter';
    all.forEach((m,i)=>{
      m.visible=i===0||(i===1?!small:small);
      if(!m.visible)return;
      const p=i===0?{x:s.plate,y:.41,z:.475}:i===1?s.body:s.babies[i-2];
      const r=i>1 ? .448:1;
      m.position.set(p.x,.007,Math.min(.81-.33*r,p.z));
      m.scale.setScalar(r);
      m.material.opacity=clamp(1-(p.y-r*.41)*1.48,.12,1);
    });
  };
}

function crumbs(stage) {
  const bits=new InstancedMesh(new SphereGeometry(1,7,4),new MeshBasicMaterial({toneMapped:false}),42);
  bits.frustumCulled=false;
  stage.add(bits);
  const dot=new Object3D();
  let last=-1,from;
  function draw(s) {
    const end=s.phase==='cheer',eat=s.outcome==='stolen';
    const t=s.time-s.stamp-(s.event==='stolen' ? .305:0);
    const duration=end?1.69:.62;
    bits.visible=t>=0&&t<duration&&(end||s.phase==='result'||s.phase==='scatter');
    if(!bits.visible)return;
    if(last!==s.stamp){
      last=s.stamp;
      from={...(s.event==='split'?s.babies[2]:s.body)};
      for(let i=0;i<42;i++)bits.setColorAt(i,new Color(
        !end&&eat?i%2?pink:cider:hundreds[i%6]));
      bits.instanceColor.needsUpdate=true;
    }
    for(let i=0;i<42;i++) {
      const a=i*2.4,u=t/duration;
      const f=end?(u+i*.31)%1:u;
      const r=(.43+.45*(i%7)/7)*f;
      dot.position.set(end?1.71*Math.sin(a):from.x+Math.cos(a)*r,
        end?1.78-1.72*f:from.y+(2.1+.78*Math.sin(a))*f-3.1*f*f,
        end ? .48+.25*Math.cos(a):from.z+.26+.25*Math.sin(a)*f);
      dot.rotation.set(a+7*f,a*4+f,9*f+a);
      const k=.022*Math.sin(Math.PI*f)*Number(dot.position.y>.025);
      dot.scale.set(k,k*1.9,k);
      dot.updateMatrix();bits.setMatrixAt(i,dot.matrix);
    }
    bits.instanceMatrix.needsUpdate=true;
  }
  draw.dispose=()=>bits.dispose();
  return draw;
}

export function bakery(stage) {
  const model=bakeryModel();
  stall(stage,model);
  const dough=pastry(stage,model),shadow=shadows(stage),score=signs(stage),spray=crumbs(stage);
  function draw(state) {
    dough(state);shadow(state);score(state);spray(state);
  }
  draw.dispose=spray.dispose;
  return draw;
}
