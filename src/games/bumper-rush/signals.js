import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { CHAIN, NOTICE } from './rewards.js';
import { paint } from './paint.js';

const labels=['BOOST!','DODGED!','DODGE!','ROLL!','BOING!','GET CLOSE','SQUASH!','SUPER!','DRAFT','PULL OUT','SLINGSHOT','BUMP','BUMP ×2','BUMP ×3','BUMP ×4','BUMP ×5',
  'GOLD RING','NEAR MISS','PERFECT','FINAL DASH','PHOTO FINISH','CENTER'];

// Use the starting light bay for one callout at a time. Bake type once.
export function readout(parent) {
  const canvas=document.createElement('canvas');
  canvas.width=384; canvas.height=128*labels.length;
  const g=canvas.getContext('2d');
  g.fillStyle='#211635';
  g.fillRect(0,0,canvas.width,canvas.height);
  g.font='italic 1000 67px sans-serif';
  g.textAlign='center'; g.textBaseline='middle';
  labels.forEach((label,i)=>{
    const y=i*128+56;
    g.fillStyle='#b62a51'; g.fillText(label,192,y+7,352);
    g.fillStyle=label==='DODGE!'?'#ff7665':label==='GOLD RING'?'#ffdd33':'#fff4cd';
    g.fillText(label,192,y,352);
    g.fillStyle='#4f3a65'; g.fillRect(16,y+44,352,11);
  });
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.repeat.y=1/labels.length;
  const panel=new Mesh(new PlaneGeometry(.206,.077),new MeshBasicMaterial({map,toneMapped:false}));
  parent.add(panel);
  panel.position.set(-.349,.256,.15);
  const p=paint();
  p.box(0xffffff,.094,0,0,.188,.007,.001,0,false);
  const bar=p.mesh(panel);
  bar.position.set(-.094,-.025,.002);
  return s=>{
    let label='',fill=0;
    if (s.photo) { label='PHOTO FINISH'; fill=1; }
    else if (s.incoming && !s.incoming.hit) { label='DODGE!'; fill=1-s.incoming.t/1.32; }
    else if (s.draft) { label=s.draft===1?'PULL OUT':'DRAFT'; fill=s.draft; }
    else if (s.noticeTime) {
      label=s.notice;
      fill=label.startsWith('BUMP') ? s.comboTime/CHAIN : s.noticeTime/NOTICE;
    } else if (s.cars[0].jump) { label='CENTER'; fill=Math.min(1,s.straight/.13); }
    else if (s.sprint) { label='FINAL DASH'; fill=s.sprint; }
    else if (s.combo>1) { label='BUMP ×'+s.combo; fill=s.comboTime/CHAIN; }
    panel.visible=!!label;
    if (!label) return false;
    map.offset.y=1-(labels.indexOf(label)+1)/labels.length;
    bar.scale.x=fill;
    bar.material.color.setHex(s.draft?0x48ffed:0xffbe25);
    return true;
  };
}

// Stagger short runs of running lights. The cabinet and the player's view stay fixed.
export function finishLights(road) {
  const groups=[];
  for (let i=0;i<3;i++) {
    const p=paint();
    for (const side of [-1,1]) for (let j=0;j<8;j++) {
      p.box(0xffffff,side*.382,.083,-.135*(j*3+i+1),.047,.009,.105,0,false);
    }
    groups.push(p.mesh(road));
  }
  return (s,time)=>{
    for (let i=0;i<3;i++) {
      const m=groups[i];
      m.visible=!!s.sprint;
      if (m.visible) {
        m.material.color.setHex((Math.floor(time*8)+i)%3===0 ? 0xfffbbc : s.photo ? 0xffac10 : 0x10dadc);
        m.material.color.multiplyScalar(s.sprint);
      }
    }
  };
}
