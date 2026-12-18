import { cutout } from '../kit.js';
import { profiles } from './steering.js';

// A single wall-anchored sign. Redraw only on a hand / mode change.
// The pips and instrument notes identify the mode even away from the wall.
export function lab(parent,width,height) {
  const size=Math.min(.54,width*.79);
  const sign=cutout(size,size*.225,()=>{},960);
  const map=sign.material.map, canvas=map.image, g=canvas.getContext('2d');
  const progress=cutout(size*.77,.004,(ctx,w,h)=>{
    ctx.fillStyle='#ffde84'; ctx.fillRect(0,0,w,h);
  },64);
  sign.position.set(0,height*.5+size*.133,.015);
  progress.position.set(0,sign.position.y-size*.098,.017);
  parent.add(sign,progress);
  sign.renderOrder=7; progress.renderOrder=8;
  let previous='';
  function draw(s) {
    function pill(x,y,w,h,r,fill) {
      g.fillStyle=fill; g.beginPath(); g.roundRect(x,y,w,h,r); g.fill();
    }
    g.clearRect(0,0,960,216);
    pill(4,4,952,208,66,'#ffc968');
    const sky=g.createLinearGradient(0,0,0,196);
    sky.addColorStop(0,'#323059'); sky.addColorStop(1,'#191e42');
    pill(9,9,942,198,61,sky);
    g.textAlign='center';g.textBaseline='middle';
    for(let i=0;i<3;i++){
      const selected=i===s.profile, x=184+i*296;
      if(selected)pill(x-142,25,284,88,44,'#88ffdf');
      g.fillStyle=selected?'#203353':'#f5edf9';
      g.font='bold 53px sans-serif';
      g.fillText(`${'ABC'[i]}  ${profiles[i].name}`,x,71);
    }
    g.fillStyle='#ffe5ad'; g.font='bold 39px sans-serif';
    const action=s.controller?'Trigger':'Pinch';
    const side=s.hand==='left'?'Left':s.hand==='right'?'Right':'';
    g.fillText(s.recalling?'Pip is coming home':side?
      `${side}  ·  ${action} to switch  ·  Hold to recall`:'Lift a hand to fly',480,157);
    map.needsUpdate=true;
  }
  return s=>{
    const key=s.profile+':'+s.controller+':'+s.hand+':'+s.recalling;
    if(key!==previous){draw(s);previous=key;}
    progress.visible=s.press>0;
    progress.scale.x=s.press;
    const t=s.time-s.switched;
    sign.scale.setScalar(1+.054*Math.sin(Math.min(1,t/.31)*Math.PI));
  };
}
