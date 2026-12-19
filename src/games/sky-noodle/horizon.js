import { CanvasTexture, SRGBColorSpace } from '@iwsdk/core';

// Four small panoramic gouache skies in one atlas. Reserve a generous
// bleed for off-axis views and keep the highest contrast below the track.
const palettes=[
  ['#393573','#9463ac','#f8a187','#92659c','#624789','#38366c','#ffe7ad'],
  ['#112955','#246496','#86dada','#38869c','#20587e','#153c60','#ddfff6'],
  ['#4c2968','#b35478','#ff935e','#b24656','#7d385d','#472953','#ffea91'],
  ['#0c1344','#272565','#39868d','#3d558a','#232c62','#111940','#befff2'],
];
export function horizon(){
  const canvas=document.createElement('canvas');
  const w=896,h=544;
  canvas.width=2*w;canvas.height=2*h;
  const g=canvas.getContext('2d');
  function oval(x,y,a,b,color){
    g.beginPath();g.ellipse(x,y,a,b,0,0,2*Math.PI);
    g.fillStyle=color;g.fill();
  }
  for(let i=0;i<4;i++){
    let seed=i+3;
    const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
    const c=palettes[i];
    g.save();g.translate(i%2*w,(i>>1)*h);
    g.beginPath();g.rect(0,0,w,h);g.clip();
    const wash=g.createLinearGradient(0,30,0,416);
    wash.addColorStop(0,c[0]);wash.addColorStop(.53,c[1]);wash.addColorStop(.84,c[2]);wash.addColorStop(1,c[3]);
    g.fillStyle=wash;g.fillRect(0,0,w,h);
    const x=i%2?277:615,y=i===2?294:209;
    const glow=g.createRadialGradient(x,y,4,x,y,141);
    glow.addColorStop(0,c[6]+'88');glow.addColorStop(1,c[6]+'00');
    g.fillStyle=glow;g.fillRect(x-141,y-141,282,282);
    const r=i===2?61:26;
    oval(x,y,r,r,c[6]);
    if(i===3){
      oval(x+10,y-5,23,23,'#314674');
      for(let n=0;n<290;n++)oval(random()*w,random()*330,random()*1.3,.91,'#b9ffecac');
      for(let j=0;j<w;j+=3){
        const u=j/w;
        const sy=254-82*Math.sin(8*u+.2)-20*Math.cos(19*u);
        const band=g.createLinearGradient(0,sy-110,0,sy+15);
        band.addColorStop(0,'#45edff00');band.addColorStop(.8,'#59e9c74a');band.addColorStop(1,'#59ffd500');
        g.fillStyle=band;g.fillRect(j,sy-110,3,125);
      }
    }else for(let n=0;n<22;n++){
      const cx=random()*w,cy=random()*213+124,a=random()*48+23;
      oval(cx,cy,a*1.3,3,c[6]+'29');
      for(let k=0;k<5;k++)oval(cx+(random()-.5)*a*1.47,cy-2,a*(.16+random()*.31),2+random()*7,c[6]+'19');
    }
    for(let k=0;k<3;k++){
      g.beginPath();g.moveTo(-12,h);
      for(let j=-12;j<=w+18;j+=9){
        const high=334+k*38-65*Math.abs(Math.cos(j*.009+1.12))**4;
        const b=high+15*Math.sin(j*.061+k*8)+11*Math.sin(j*.021+7*k)-random()*11;
        if(i===1)g.lineTo(j,b-38*Math.max(0,Math.sin(j*.037)));
        else if(i===2){g.lineTo(j,b-18);g.lineTo(j+7,b-19);}
        else g.lineTo(j,b);
      }
      g.lineTo(w+18,h);g.closePath();g.fillStyle=c[k+3];g.fill();
      if(!k)for(let j=0;j<21;j++)oval(random()*w,313+random()*49,25+random()*67,2,c[6]+'21');
    }
    if(i===3 || i===1){
      const lake=g.createLinearGradient(0,368,0,491);
      lake.addColorStop(0,c[3]);lake.addColorStop(1,c[5]);g.fillStyle=lake;g.fillRect(0,368,w,h-368);
      for(let j=0;j<240;j++)oval(random()*w,368+random()*89,random()*23+.5,.7,c[6]+'30');
    }
    g.restore();
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  return map;
}
