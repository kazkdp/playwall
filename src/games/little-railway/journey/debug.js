import {CanvasTexture,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace} from 'three';

const num=n=>Number.isFinite(n)?n.toFixed(2):'—';

// Local screenshot aid only. No DOM nodes, timers, storage or network.
export function debugCard(stage,w,h,glass){
  if(typeof document==='undefined'||new URLSearchParams(location.search).get('debug')!=='1')return;
  const canvas=document.createElement('canvas');
  canvas.width=960;canvas.height=420;
  const g=canvas.getContext('2d');
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  const width=Math.min(.68,w*.48,h*.92),height=width*canvas.height/canvas.width;
  const card=new Mesh(new PlaneGeometry(width,height),new MeshBasicMaterial({map,toneMapped:false}));
  card.position.set(-w/2+width/2+.012,h/2-height/2-.012,glass+.018);
  stage.add(card);
  return {
    draw(round,d,space,scale,y,path){
      let left=0,right=0,front=0;
      for(let s=0;s<path.room;s+=.02){
        const {x,z}=path.at(s);
        left=Math.max(left,-x);right=Math.max(right,x);front=Math.max(front,z);
      }
      const {scanned,tooClose,x0,x1,z1,floorY,ceilY}=space??{};
      const lines=[
        '#'+round+'  '+d.mode+'  '+d.requested+' → '+d.actual,
        d.variant+(d.lifted?' + lift':'')+'   fallback '+d.fallback+'   boxes '+d.raw+' → '+d.kept,
        'scale '+num(scale)+'   y '+num(y)+'   floor '+num(floorY)+'   ceil '+num(ceilY),
        'scanned '+!!scanned+'   tooClose '+!!tooClose,
        'x0 '+num(x0)+'   x1 '+num(x1)+'   z1 '+num(z1),
        'track m   L '+num(left*scale)+'   R '+num(right*scale)+'   forward '+num(front*scale),
        ...d.rejected.slice(0,3).map(r=>r.name+' • '+r.reason)
      ];
      g.fillStyle='#09222d';g.fillRect(0,0,960,420);
      g.font='bold 36px sans-serif';
      lines.forEach((line,i)=>{
        g.fillStyle=i===0?'#89fff1':i<6?'white':'#ffcf87';
        g.fillText(line,20,42+44*i,920);
      });
      map.needsUpdate=true;
    },
    dispose(){card.removeFromParent();card.geometry.dispose();card.material.dispose();map.dispose()}
  };
}
