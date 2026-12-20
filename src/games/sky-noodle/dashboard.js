import {
  CanvasTexture, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace,
} from '@iwsdk/core';
import { worlds } from './circuit.js';

const cream='#fff7db',gold='#ffda66',aqua='#83ffeb',peach='#ff907a',blue='#9ebfea';
const star='M0 -23 L7 -8 L23 -6 L12 5 L15 21 L0 13 L-15 21 L-12 5 L-23 -6 L-7 -8 Z';
function plaque(parent,name,w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.generateMipmaps=false;map.minFilter=LinearFilter;
  const mesh=new Mesh(new PlaneGeometry(1,h/w),
    new MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  mesh.renderOrder=9;mesh.name=name;parent.add(mesh);
  const ink=ctx.createLinearGradient(0,0,0,h);
  ink.addColorStop(0,'#302e60');ink.addColorStop(1,'#111330');
  ctx.textAlign='center';ctx.textBaseline='middle';
  function frame(color){
    ctx.clearRect(0,0,w,h);
    ctx.beginPath();ctx.roundRect(5,5,w-10,h-10,Math.min(49,h/2-5));
    ctx.fillStyle=ink;ctx.fill();ctx.lineWidth=5;ctx.strokeStyle=color;ctx.stroke();
    map.needsUpdate=true;
  }
  function text(t,x,y,size,color,max=w){
    ctx.font='bold '+size+'px sans-serif';ctx.fillStyle=color;
    ctx.fillText(t,x,y,max);
  }
  return {ctx,mesh,frame,text};
}

export function dashboard(parent,width,height,glass){
  const {ctx,mesh,frame,text}=plaque(parent,'Circuit clock',960,132);
  const size=Math.min(.71,width*.87,height*1.04);
  mesh.scale.setScalar(size);
  // Reserve the entire window for flying, including high banks.
  mesh.position.set(0,height*.5+size*.07+.006,glass+.043);
  const medal=new Path2D(star);
  function stars(n){
    for(let i=0;i<3;i++){
      ctx.save();ctx.translate(379+i*101,64);ctx.scale(1.92,1.92);
      ctx.fillStyle=i<n?gold:'#565785';ctx.fill(medal);
      ctx.lineWidth=1.4;ctx.strokeStyle=i<n?cream:blue;ctx.stroke(medal);
      ctx.restore();
    }
  }
  let refresh=0,phase;
  return s=>{
    const r=s.run,stream=s.rush.active || s.rush.breaking;
    mesh.visible=r.timed || r.ended;
    if(!mesh.visible)return;
    if(phase===r.phase && s.time<refresh && !s.events.length)return;
    phase=r.phase;
    refresh=s.time+.095;
    const urgent=r.left<5 && r.timed && !stream;
    frame(urgent?(Math.sin(12*s.time)>0?peach:gold):r.ended?gold:blue);
    const comparison=r.delta===null?'':r.delta===0?'Level with best':
      Math.abs(r.delta).toFixed(2)+'s '+(r.delta>0?'slower':'faster');
    if(phase==='out'){
      text('Time up',206,66,68,peach);
      text('World '+(r.leg+1)+' of '+r.legs,670,48,47,cream);
      text('Try the same route again',670,97,34,blue);
    }else if(phase==='win'){
      text(r.raw.toFixed(2)+'s',157,52,54,cream,253);
      text(r.newBest?'New best':r.changed?'Refitted':'Finish',157,100,34,aqua);
      stars(Math.min(r.stars,Math.max(0,1+Math.floor((r.age-.72)/.19))));
      if(r.banked){
        const short=r.stars===3?0:(r.stars===2?r.three:r.two)-r.left;
        text(short?'To next star':'Time saved',786,42,34,blue);
        text((Math.ceil((short || r.left)*10)/10).toFixed(1)+'s',786,92,52,gold,265);
      }else{
        text(r.stars===3?r.changed?'3 stars':'Best':'Next star',784,39,35,blue);
        const target=r.stars===3?(r.changed?r.three:r.best):r.stars===2?r.three:r.two;
        text(target.toFixed(2)+'s',784,89,49,gold,262);
      }
    }else{
      const sec=(Math.ceil(10*r.left)/10).toFixed(1);
      text(sec+'s',154,66,69,urgent?peach:gold,238);
      const split=comparison && r.splitAge<2;
      if(stream){
        text(split?comparison:r.perfect?'Perfect stream':'Hyper-Stream',
          485,48,45,split && r.delta>0?peach:aqua,399);
        text(s.rush.elapsed>5?'Relax arm for next push':'Clock paused',485,97,32,cream,414);
        text(s.rush.hits+' / 15',808,51,50,gold,224);
        text('Stream rings',808,99,32,blue);
      }else{
        text(s.hoop.entry?s.hoop.finish?'Finish':'Checkpoint':worlds[s.sky],480,47,45,cream,389);
        text('World '+(r.leg+1)+' / '+r.legs+'    ·    '+(s.hoop.entry?s.goal:s.count)+' / '+s.goal,480,96,33,blue,396);
        const next=r.left<r.two?'2★  '+r.two+'s':'3★  '+r.three+'s';
        text(r.banked?next:r.raw.toFixed(1)+'s',803,49,48,cream,242);
        const sub=split?comparison:s.cut?'Ruby cut':r.changed?'Refitted':
          r.banked?'Save at finish':r.best?'Best '+r.best.toFixed(1):'3★ '+r.three;
        text(sub,803,98,32,split?r.delta>0?peach:aqua:s.cut?'#ff92b6':blue,242);
      }
    }
  };
}
