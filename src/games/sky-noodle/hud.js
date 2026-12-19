import {
  BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, InstancedMesh,
  LinearFilter, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, SRGBColorSpace,
} from '@iwsdk/core';
import { ease, TAU } from './flight.js';
import { finishDuration } from './tracks.js';
import { labels } from './mode-button.js';

const gold='#ffda65', ice='#8ff4ff', white='#fff6da';
const crown='M-23 -12 L-11 -2 L0 -19 L11 -2 L23 -12 L17 11 L-17 11 Z M-17 15 H17 V19 H-17 Z';
const flame='M-6 20 Q-25 11 -14 -10 Q-12 -2 -8 -4 Q-3 -12 -3 -23 Q21 -7 15 10 Q12 18 5 20 Q11 12 1 3 Q-7 13 -6 20';
const star='M0 -23 L7 -8 L23 -6 L12 5 L15 21 L0 13 L-15 21 L-12 5 L-23 -6 L-7 -8 Z';
const watch='M-6 -24 H6 V-20 H-6 Z M10 -16 L14 -20 L19 -15 L15 -11 Z M0 -17 A19 19 0 1 0 .01 -17 M0 -12 A14 14 0 1 1 -.01 -12 M-2 -8 H2 V1 L9 6 L6 9 L-2 4 Z';

// Faceted points with a bevel, dark sides and an amber reverse.
function prizes(parent){
  const xyz=[],rgb=[], color=new Color();
  function point(i,r,z,shade){
    const a=Math.PI*.5+i*TAU/10;
    const d=r*(i%2?.52:1);
    xyz.push(d*Math.cos(a),d*Math.sin(a),z);
    color.set(shade);rgb.push(color.r,color.g,color.b);
  }
  for(let i=0;i<10;i++){
    const j=i+1;
    point(i,0,.42,0xfff8be);point(i,.84,.16,i%2?0xffa60e:0xffdb38);point(j,.84,.16,i%2?0xffbe0b:0xffed72);
    for(const [a,b,za,zb,c] of [[.84,1,.16,.06,0xffef85],[1,1,.06,-.09,0xe37210]]){
      point(i,a,za,c);point(i,b,zb,c);point(j,b,zb,c);
      point(i,a,za,c);point(j,b,zb,c);point(j,a,za,c);
    }
    point(i,0,-.3,0xffe161);point(j,1,-.09,0xf7a216);point(i,1,-.09,0xffc42e);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
  const mesh=new InstancedMesh(geometry,new MeshBasicMaterial({vertexColors:true}),3);
  mesh.frustumCulled=false;mesh.name='Lap stars';parent.add(mesh);
  return mesh;
}

export function hud(parent,width,height,glass){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=104;
  const ctx=canvas.getContext('2d');
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.generateMipmaps=false;map.minFilter=LinearFilter;
  const panel=new Mesh(new PlaneGeometry(1,104/1024),
    new MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  panel.renderOrder=8;panel.name='Flight clock';parent.add(panel);
  const medals=prizes(parent), pose=new Object3D();
  const paths=[watch,star,crown,flame].map(d=>new Path2D(d));
  const background=ctx.createLinearGradient(0,0,0,104);
  background.addColorStop(0,'#313860');background.addColorStop(1,'#111631');
  function icon(i,x,y,c){
    ctx.save();ctx.translate(x,y);ctx.fillStyle=c;
    ctx.fill(paths[i],i===0?'evenodd':'nonzero');ctx.restore();
  }
  function number(n,x,y,c,size=48){
    ctx.font='bold '+size+'px sans-serif';ctx.fillStyle=c;
    ctx.fillText(n,x,y);
  }
  const size=Math.min(.82*width,.68);
  let lastRaw=-1,lastNet=-1,lastMode,flash=-1,lastGate=-1,lastSplit=false;
  let lastFlight,lastHint;
  function draw(s,finish,settling){
    const label=labels[s.flightMode];
    const hint=settling?'Lower hand to fly':s.runState==='ready' && s.time<2.5?label.hint:null;
    const last=s.runState==='ready' && s.record.last;
    const raw=Math.round(10*(last?last.raw:s.runTime));
    const net=Math.round(10*(last?last.net:s.netTime));
    const bonus=s.time-s.bonusAt<.52 && !finish?s.bonus:0;
    const split=s.time-s.splitAt<1.4 && !finish;
    if(lastFlight===s.flightMode && lastHint===hint &&
       lastRaw===raw && lastNet===net && lastMode===s.runState && flash===bonus &&
       lastGate===s.count && split===lastSplit)return;
    lastFlight=s.flightMode;lastHint=hint;
    lastSplit=split;
    lastRaw=raw;lastNet=net;lastMode=s.runState;flash=bonus;lastGate=s.count;
    ctx.clearRect(0,0,1024,104);
    ctx.beginPath();ctx.roundRect(4,5,1016,94,46);
    ctx.fillStyle=background;ctx.fill();ctx.lineWidth=4;
    ctx.strokeStyle=hint?label.color:finish && s.newBest?gold:'#7785ac';ctx.stroke();
    ctx.textBaseline='middle';ctx.textAlign='center';
    if(hint){
      ctx.fillStyle=label.color;
      ctx.font='bold 54px sans-serif';ctx.fillText(label.letter+'   '+label.name,223,54);
      ctx.fillRect(428,24,4,56);
      ctx.fillStyle=white;ctx.font='bold 46px sans-serif';ctx.fillText(hint,720,54);
      map.needsUpdate=true;
      return;
    }
    // Cyan is always elapsed time. Gold is elapsed minus pickups.
    icon(0,48,47,ice);number((raw/10).toFixed(1),141,50,ice,raw>=1000?36:46);
    if(split){
      const d=Math.round(10*s.splitDelta)/10;
      number((d>0?'+':'')+d.toFixed(1),294,50,d>0?'#ff9980':d<0?'#88ffbd':ice,38);
    } else {
      icon(2,243,46,ice);
      number(s.record.bestRaw?s.record.bestRaw.toFixed(1):'–',321,50,ice,35);
    }
    icon(1,413,47,gold);number((net/10).toFixed(1),505,50,white,net>=1000?36:46);
    if(bonus)number('−'+bonus.toFixed(1),672,51,'#88ffbd',42);
    else {
      icon(2,607,46,gold);
      number(s.record.bestTime?s.record.bestTime.toFixed(1):'–',688,50,gold,35);
    }
    icon(3,798,48,'#ff8960');number(s.stats.threeStarStreak,845,50,white,38);
    icon(1,906,47,gold);number(s.stats.lifetimeStars,962,50,white,32);
    for(let i=0;i<s.gates.length;i++){
      ctx.fillStyle=i<s.count || finish || last?gold:'#56618d';
      ctx.fillRect(66+i*892/s.gates.length,82,892/s.gates.length-7,5);
    }
    map.needsUpdate=true;
  }
  return (s,settling)=>{
    const finish=s.runState==='finish' && s.stars>0;
    panel.visible=s.eye.z>.46 && s.direction>=0;
    medals.visible=finish && panel.visible;
    if(!panel.visible)return;
    draw(s,finish,settling);
    const t=s.finishAge;
    const show=finish?ease(t/.68)*ease((finishDuration-t)/.64):0;
    panel.scale.setScalar(size*(1-show)+.43*s.scale*show);
    panel.position.set(s.eye.x*show,(height*.5+.036*s.scale)*(1-show)+(s.eye.y+.01)*show,
      (glass+.033)*(1-show)+Math.max(glass+.036,s.eye.z-.55)*show);
    if(!finish)return;
    medals.count=s.stars;
    for(let i=0;i<s.stars;i++){
      const pop=ease((t-.41-i*.18)/.36);
      const offset=i-(s.stars-1)*.5;
      pose.position.set(s.eye.x+(.092+.066*offset)*s.scale,
        s.eye.y-(.068+.016*Math.abs(offset)+.055*(1-pop))*s.scale,
        Math.max(glass+.035,s.eye.z-.55));
      pose.rotation.set(-.13,TAU*(1-pop)+.25*Math.sin(t*4+i),-.14*offset);
      pose.scale.setScalar(.034*s.scale*pop*show*(1+.15*Math.sin(Math.PI*pop)));
      pose.updateMatrix();medals.setMatrixAt(i,pose.matrix);
    }
    medals.instanceMatrix.needsUpdate=true;
  };
}
