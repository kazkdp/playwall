import * as T from 'three';
import { canvasTex } from '../kit.js';

const key='playwall.peek.best';
export function bestScore(score=0){
  try {
    const previous=Number(localStorage.getItem(key));
    if(Number.isSafeInteger(previous) && previous>=score)return previous;
    localStorage.setItem(key,String(score));
  } catch { /* Private browsing still keeps the record during this game. */ }
  return score;
}

// One brass pocket watch in room space. Repaint only when a digit changes.
export function watch(parent){
  const root=new T.Group();
  root.name='Peek stopwatch';parent.add(root);root.visible=false;
  function part(geometry,color,y,z){
    const m=new T.Mesh(geometry,new T.MeshBasicMaterial({color}));
    m.position.set(0,y,z);root.add(m);
    return m;
  }
  part(new T.TorusGeometry(.016,.004,6,20),0xffb243,.098,0);
  part(new T.CylinderGeometry(.012,.012,.018,12),0xd97b36,.089,0);
  part(new T.CylinderGeometry(.089,.087,.024,40),0xba5827,0,0).rotation.x=Math.PI/2;
  part(new T.TorusGeometry(.083,.006,7,48),0xffca63,0,.013);
  const face=part(new T.CircleGeometry(.082,48),0xffffff,0,.014);
  const tex=typeof document!=='undefined'?canvasTex(384,384,()=>{}):null;
  face.material.map=tex;
  const c=tex?.image.getContext('2d');
  let lastSeconds,lastFound,lastPhase;
  function place(p,yaw){
    root.position.copy(p);root.rotation.set(-.27,yaw,0,'YXZ');
    root.visible=true;
  }
  function update({remaining,found,best,phase},eye){
    const final=phase==='finish',seconds=Math.ceil(remaining);
    root.visible=phase!=='hello' && eye.distanceTo(root.position)>.33;
    if(!c || (seconds===lastSeconds && found===lastFound && phase===lastPhase))return;
    lastSeconds=seconds;lastFound=found;lastPhase=phase;
    c.fillStyle='#14283f';c.fillRect(0,0,384,384);
    c.lineCap='round';c.lineWidth=13;
    c.strokeStyle='#35516a';c.beginPath();c.arc(192,192,165,0,Math.PI*2);c.stroke();
    c.strokeStyle=final?'#ffd665':'#73f5d6';c.beginPath();
    c.arc(192,192,165,-Math.PI/2,Math.PI*((final?2:seconds/60)-.5));c.stroke();
    c.textAlign='center';c.textBaseline='middle';
    function label(text,y,size,color){
      c.fillStyle=color;c.font='900 '+size+'px sans-serif';c.fillText(text,192,y,266);
    }
    if(phase==='waiting'){
      label('PAUSED',135,50,'#fff9e4');
      label('NEED SPACE',222,38,'#ffce61');
      tex.needsUpdate=true;
      return;
    }
    label(final?'FINDS':'TIME',85,34,'#88ebdf');
    label(final?found:Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'),160,94,'#fff9e4');
    label(final?'BEST  '+best:'FINDS  '+found,252,50,'#ffce61');
    if(final)label('TAG ME!',302,29,'#ffffff');
    tex.needsUpdate=true;
  }
  return {place,update};
}
