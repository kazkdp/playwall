import * as T from 'three';
import { batch, finish, mesh } from './stage.js';
import { colors, controls, gateZ, slope, stock } from './layout.js';

const oak=0xb9632a, honey=0xe7a34e, edge=0x80421f, brass=0xffbc51;
const pads=[0x6057ff,0xff376a,0xffa000,0x04e5ff,0x83df0e,0xff7240];

export function machinery(root,dock,s){
  const {L}=s, b=batch(), wood=finish(false);
  const angle=-Math.atan(slope), depth=L.front, length=depth*Math.hypot(1,slope);
  b.box(oak,0,slope*depth/2-.032,depth/2,2*L.lane,.061,length,2,.008,angle);
  for(let j=0;j<12;j++){
    const width=L.lane/6;
    b.box(j%3===0?0xd88a3d:honey,-L.lane+width*(j+.5),slope*depth/2,depth/2,
      width-.004,.01,length,2,.004,angle);
  }
  b.box(edge,0,slope*depth/2+.045,depth/2,.026,.094,length,2,.006,angle);
  for(let i=0;i<184;i++){
    const x=Math.sin(i*371.33)*L.lane*.97,z=(i*.618%1)*depth;
    const r=.003+.012*(i%8)/7;
    b.add(new T.CylinderGeometry(r,r,.001,7).scale(1,1,i%11===0?4:1),
      colors[i%6],x,slope*z+.0064,z,1,angle);
  }
  b.finish(dock,wood).name='Launch plank';
  const rim=batch();
  for(const side of [-1,1]){
    rim.box(oak,side*(L.half+.018),(L.top+L.bottom)/2,L.glassZ,.036,L.top-L.bottom,.069,2,.007);
    rim.box(brass,side*(L.half+.018),L.bottom+.118,L.glassZ,.043,.052,.08,3,.005);
  }
  rim.box(honey,0,L.top,L.glassZ,L.PW+.076,.035,.072,2,.007);
  rim.box(edge,0,L.origin.y+.03,L.glassZ+.207,L.PW+.06,.138,.052,2,.014);
  rim.box(oak,0,L.origin.y+.04,L.glassZ+.22,L.PW+.045,.117,.028,2,.01);
  rim.finish(root,wood).name='Balcony fascia';
  const crate=batch(), rack=new T.Group();root.add(rack);
  rack.matrixAutoUpdate=false;rack.matrix.copy(L.rack);
  crate.box(edge,-.31,.002,.009,.625,1.586,.036,2,.01);
  for(let i=0;i<4;i++){
    const y=.423-.392*i;
    crate.box(honey,-.31,y-.017,.143,.628,.037,.299,2,.007);
    crate.box(oak,-.31,y+.018,.281,.63,.063,.032,2,.008);
    for(const x of [-.58,-.04]) crate.pin(brass,x,y+.02,.3,.012,.009,3,Math.PI/2);
  }
  for(const x of [-.61,0]) crate.box(oak,x,0,.065,.044,1.59,.144,2,.007);
  crate.finish(rack,wood).name='Flush market rack';
  const ring=mesh(rack,new T.TorusGeometry(.108,.008,6,36),new T.MeshBasicMaterial({color:0xffd04e}));
  ring.rotation.x=Math.PI/2;
  const bars=[-1,1].map(side=>{
    const bar=batch();
    bar.box(0xe27728,0,.042,0,L.lane-.03,.085,.036,2,.009);
    bar.box(0xffc863,0,.081,0,L.lane-.046,.013,.037,1,.004);
    for(const x of [-1,1])bar.pin(brass,x*(L.lane/2-.065),.014,0,.018,.05,3,0,Math.PI/2);
    const obj=bar.finish(dock,wood);
    obj.position.set(side*L.lane/2,.005,gateZ);
    return obj;
  });
  const buttons=controls.map((key,i)=>{
    const p=L.handles[key],r=L.pad, button=batch();
    button.pin(0x542e25,0,0,0,r*1.04,.016,3,Math.PI/2);
    button.pin(brass,0,0,.008,r,.01,3,Math.PI/2);
    button.pin(pads[i],0,0,.015,r*.88,.017,1,Math.PI/2);
    const white=0xfffce9;
    if(key==='pit') {
      for(let j=0;j<2;j++)button.add(new T.TorusGeometry(r*(.23+.31*j),r*.073,6,24),white,0,0,.025,1);
    }else if(key==='stairs'){
      for(let j=-1;j<=1;j++)button.box(white,j*r*.35,-j*r*.24,.026,r*.36,r*.2,.006,1);
    }else if(key==='rinse'){
      button.ball(white,0,-r*.12,.023,r*.34);
      button.add(new T.ConeGeometry(r*.32,r*.6,10),white,0,r*.24,.023,1);
    }else if(key==='slow'){
      button.box(edge,0,0,.024,r*.39,r*1.32,.006,1,.004);
      button.pin(brass,0,0,.033,r*.29,.018,3,Math.PI/2);
    }else for(let j=-1;j<=1;j++){
      button.box(white,j*r*.39,-.08*r,.024,r*.25,r*.68,.006,1,.003);
      button.box(white,j*r*.39,.32*r,.024,r*.13,r*.26,.006,1);
    }
    const obj=button.finish(root,wood);obj.position.copy(p);obj.name=key;
    return obj;
  });
  return ()=>{
    for(let i=0;i<2;i++)bars[i].rotation.x=-s.bars[i]*Math.PI*.5;
    const slot=stock.indexOf(s.waveType);
    ring.position.set(slot%2?-.158:-.464,.435-.392*(slot>>1),.15);
    for(let i=0;i<buttons.length;i++){
      const key=controls[i], o=buttons[i];
      o.position.z=L.handles[key].z-(s.pressed[key]||0)*.014;
      if(!i)o.position.y=L.handles[key].y+(s.slow?-.014:.014);
    }
  };
}
