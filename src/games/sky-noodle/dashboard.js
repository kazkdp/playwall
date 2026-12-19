import {
  CanvasTexture, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace,
} from '@iwsdk/core';
import { worlds } from './circuit.js';
import { modes } from './race.js';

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

function tab(parent,side,glass){
  const {ctx,mesh,frame,text}=plaque(parent,side<0?'Change mode':'Next route',320,152);
  let last=-1;
  return s=>{
    const r=s.run;
    mesh.visible=r.phase==='ready';
    if(!mesh.visible)return;
    mesh.position.set(r.offset*side,0,glass+.014);
    mesh.scale.setScalar(.194*s.scale);
    const filled=r.tab===side?Math.floor(12*r.fill):0;
    if(filled===last)return;
    last=filled;
    frame(filled?gold:aqua);
    text(side<0?'Mode':'Route',160,55,57,cream);
    text(filled===12?'Selected':'Hover Pip',160,107,34,filled?gold:aqua);
    ctx.fillStyle=gold;ctx.fillRect(40,131,20*filled,8);
  };
}

export function dashboard(parent,width,height,glass){
  const {ctx,mesh,frame,text}=plaque(parent,'Circuit clock',960,132);
  const left=tab(parent,-1,glass),right=tab(parent,1,glass);
  const size=Math.min(.71,width*.87,height*1.04);
  mesh.scale.setScalar(size);
  mesh.position.set(0,height*.5-size*.067-.002,glass+.012);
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
    left(s);right(s);
    const r=s.run,stream=s.rush.active || s.rush.breaking;
    mesh.visible=r.phase!=='free' || (s.lap===0 && s.count<=2) || s.press>0;
    if(!mesh.visible)return;
    if(phase===r.phase && s.time<refresh && !s.events.length)return;
    phase=r.phase;
    refresh=s.time+(phase==='ready'?.6:.095);
    const urgent=r.left<5 && r.timed && !stream;
    frame(urgent?peach:r.ended?gold:blue);
    if(phase==='ready'){
      text(modes[r.mode],238,51,53,gold,410);
      text(r.legs?r.legs+(r.legs===1?' world':' worlds'):'Untimed',238,99,34,blue);
      text(worlds[s.sky],698,51,47,cream,420);
      text('Route '+(r.seed+1)+'   ·   Push to fly',698,99,33,aqua);
    }else if(phase==='free'){
      text('Free Flight',199,68,51,aqua);
      text('Hold '+(s.controller?'trigger':'pinch')+' to return',636,68,40,cream,555);
    }else if(phase==='out'){
      text('Time up',206,66,68,peach);
      text('World '+(r.leg+1)+' of '+r.legs,670,48,47,cream);
      text('Try the same route again',670,97,34,blue);
    }else if(phase==='win'){
      text(r.raw.toFixed(2)+'s',157,52,54,cream,253);
      text(r.newBest?'New best':r.changed?'Refitted':'Finish',157,100,34,aqua);
      stars(Math.min(r.stars,Math.max(0,1+Math.floor((r.age-.72)/.19))));
      text(r.stars===3?r.changed?'3 stars':'Best':'Next star',784,39,35,blue);
      const target=r.stars===3?(r.changed?r.three:r.best):r.stars===2?r.three:r.two;
      text(target.toFixed(2)+'s',784,89,49,gold,262);
    }else{
      const sec=(Math.ceil(10*r.left)/10).toFixed(1);
      text(sec,148,66,76,urgent?peach:gold,224);
      if(stream){
        const split=r.delta!==null && s.rush.elapsed<2;
        text(split?(r.delta>0?'+':'')+r.delta.toFixed(2)+'s':
          r.perfect?'Perfect stream':'Hyper-Stream',485,48,45,split && r.delta>0?peach:aqua,399);
        text(s.rush.elapsed>5?'Relax arm for next push':'Clock paused',485,97,32,cream,414);
        text('+'+(s.rush.elapsed<1.25?r.checkpoint:r.bonus).toFixed(1)+'s',814,51,50,gold,224);
        text(s.rush.hits+' / 15',814,99,33,blue);
      }else{
        text(s.hoop.entry?s.hoop.finish?'Finish':'Checkpoint':worlds[s.sky],480,47,45,cream,389);
        text('World '+(r.leg+1)+' / '+r.legs+'    ·    '+(s.hoop.entry?12:s.count)+' / 12',480,96,33,blue,396);
        const show=r.rewardAge<.8;
        text(show?'+'+r.reward.toFixed(1)+'s':r.raw.toFixed(1)+'s',803,49,51,show?aqua:cream,235);
        const split=r.delta!==null && r.splitAge<1.6;
        const sub=split?(r.delta>0?'+':'')+r.delta.toFixed(2)+'s':s.cut?'Ruby cut':show && r.cut?'Shortcut':r.chain>1?'Perfect ×'+r.chain:
          r.changed?'Refitted':r.best?'Best '+r.best.toFixed(1):'3★ '+r.three;
        text(sub,803,98,32,split?r.delta>0?peach:aqua:s.cut?'#ff92b6':blue,235);
      }
    }
  };
}
