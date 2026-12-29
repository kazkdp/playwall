import { BoxGeometry, Color, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, SphereGeometry } from 'three';

function hills(g,w,h) {
  const sky=g.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#64cafa');sky.addColorStop(.62,'#fff3c7');
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  g.fillStyle='#fffcef';
  for(const x of [.35,.65])for(let j=-1;j<=1;j++){
    g.beginPath();g.ellipse((x+j*.038)*w,(x*.35+.18+Math.abs(j)*.021)*h,.043*w,.032*h,0,0,7);g.fill();
  }
  for(const [i,col] of ['#609d96','#85bd45','#aedb53','#3f9558'].entries()){
    g.fillStyle=col;g.beginPath();g.moveTo(0,h);
    for(let j=0;j<=48;j++)g.lineTo(w*j/48,h*(.51+i*.063+Math.sin(j*.22+2*i)*.047));
    g.lineTo(w,h);g.fill();
    if(i===1)for(let j=11;j<34;j++){
      g.fillStyle=['#ed4544','#ffb32a','#9062d4'][Math.floor(j/4)%3];
      g.fillRect(j*w/48,h*(.515+Math.sin(j*.22+2)*.047),w*.016,h*.054);
    }
  }
}
export default {
  id: 'domino-gardens', title: 'Domino Gardens', room: true, hideWallOutline: true,
  color: 0x66cc57, order: 230,
  icon(g, w, h) {
    hills(g,w,h);
    for(let i=0;i<3;i++){
      g.fillStyle=['#ef343c','#ffb90f','#1282ed'][i];
      g.fillRect(w*(.23+i*.196),.32*h,.153*w,.36*h);
      g.fillStyle='#fffae3';
      for(let j=-1;j<=1;j++){
        g.beginPath();g.arc(w*(.307+i*.196+j*.031),h*(.5+j*.112),w*.017,0,7);g.fill();
      }
    }
  },
  preview: {back:hills,build(group,{r,depth}){
    const tiles=new InstancedMesh(new BoxGeometry(.155*r,.56*r,.115*r),new MeshStandardMaterial(),6);
    const ball=new Mesh(new SphereGeometry(.155*r,12,8),new MeshStandardMaterial({color:0xffbc24,metalness:.25,roughness:.27}));
    group.add(tiles,ball);tiles.frustumCulled=false;
    const obj=new Object3D();
    for(let i=0;i<6;i++)tiles.setColorAt(i,new Color([0xff3937,0xff6d1a,0xffc818,0x6cd536,0x1da1ff,0xa954e5][i]));
    return {update(dt,time){
      const t=time%3.6;
      ball.position.set(r*(-.91+.338*Math.min(1,t*2.7)),r*(-.14+.22*Math.max(0,1-t*2.7)),depth*.44);
      for(let i=0;i<6;i++){
        const u=Math.min(1,Math.max(0,(t-.32-i*.195)*3.1),Math.max(0,(3.47-t)*2.6));
        obj.rotation.z=-1.24*u*u;
        obj.position.set((i*.23-.55)*r,-.31*r,depth*.44+Math.sin(i*.7)*r*.08);
        obj.translateY(.28*r);obj.updateMatrix();tiles.setMatrixAt(i,obj.matrix);
      }
      tiles.instanceMatrix.needsUpdate=true;
    }};
  }},
  load: () => import('./game.js'),
};
