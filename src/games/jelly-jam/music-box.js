import { Mesh, MeshBasicMaterial, Group, PlaneGeometry, SphereGeometry, TorusGeometry,
  CylinderGeometry, CanvasTexture, SRGBColorSpace } from '@iwsdk/core';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { gold } from './sugar.js';
import { crank } from './hands.js';
import { styles } from './styles.js';

// A printed enamel inlay on the music box. Update the single texture only
// when the key clicks into another style.
function plate() {
  const canvas=document.createElement('canvas');
  canvas.width=768;
  canvas.height=192;
  const g=canvas.getContext('2d');
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  const material=new MeshBasicMaterial({map,transparent:true,toneMapped:false});
  function draw(style) {
    g.clearRect(0,0,768,192);
    const colour=['#73209c','#006959','#b11677','#a3173d','#304695'][style];
    g.beginPath();
    g.roundRect(4,4,760,184,76);
    const fill=g.createLinearGradient(0,4,0,188);
    fill.addColorStop(0,colour); fill.addColorStop(.88,'#230e36'); fill.addColorStop(1,colour);
    g.fillStyle=fill;
    g.fill();
    g.strokeStyle='#ffec99'; g.lineWidth=7; g.stroke();
    g.save();
    g.clip();
    g.fillStyle='#ffffff15';
    g.beginPath(); g.ellipse(365,-54,543,136,-.053,0,Math.PI*2); g.fill();
    g.restore();
    g.textAlign='center'; g.textBaseline='middle';
    g.fillStyle='#fff3bf'; g.shadowColor='#301139'; g.shadowBlur=6; g.shadowOffsetY=5;
    g.font='bold 100px sans-serif';
    g.fillText(styles[style].name,384,83);
    g.shadowBlur=0; g.shadowOffsetY=0;
    for(const sign of [-1,1]) {
      g.save(); g.translate(384+sign*276,97);
      g.fillStyle='#ffda63';
      g.beginPath();
      for(let j=0;j<8;j++) {
        const r=j%2 ? 11 : 30;
        g.lineTo(.79*r*Math.cos(j*.7854),r*Math.sin(j*.7854));
      }
      g.fill(); g.restore();
    }
    for(let j=0;j<5;j++) {
      g.fillStyle=j===style ? '#ffdc55' : '#fff0df66';
      g.beginPath(); g.arc(384+(j-2)*35,154,j===style ? 10 : 6,0,Math.PI*2); g.fill();
    }
    map.needsUpdate=true;
  }
  return {material,draw};
}

export function musicBox(stage) {
  const brass=gold(), root=new Group(), spindle=new Group();
  stage.add(root);
  root.position.set(0,crank.y,.546);
  root.rotation.x=-.21;
  const label=plate();
  function fit(parent,geo,mat,x,y,z) {
    const mesh=new Mesh(geo,mat);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  fit(root,new RoundedBoxGeometry(.927,.231,.124,3,.057),brass,-.025,0,0);
  fit(root,new PlaneGeometry(.681,.184),label.material,-.13,0,.064);
  const inset=new MeshBasicMaterial({color:0x591733,toneMapped:false});
  fit(root,new CylinderGeometry(.105,.105,.014,42),inset,crank.x,0,.068).rotation.x=Math.PI/2;
  fit(root,new TorusGeometry(.107,.015,9,42),brass,crank.x,0,.069);
  root.add(spindle);
  spindle.position.set(crank.x,0,.082);
  fit(spindle,new CylinderGeometry(.045,.045,.056,18),brass,0,0,0).rotation.x=Math.PI/2;
  fit(spindle,new RoundedBoxGeometry(crank.r+.029,.037,.03,2,.014),brass,crank.r*.5,0,.03);
  const knob=fit(spindle,new SphereGeometry(.049,18,12),brass,crank.r,0,.067);
  const ruby=new MeshBasicMaterial({color:0xf7235a,toneMapped:false});
  fit(spindle,new SphereGeometry(.036,18,10),ruby,crank.r,0,.089);
  let index=-1,spin=0;
  return (t,dt,state)=>{
    if (index!==state.style) {
      index=state.style;
      label.draw(index);
    }
    spin+=(state.turns-spin)*(1-Math.exp(-dt*8));
    spindle.rotation.z=.32-spin*2*Math.PI+.13*Math.sin(t*4)*state.nearBox;
    knob.scale.setScalar(1+state.nearBox*.18);
    ruby.color.setRGB(1,.027+state.nearBox*.34,.11+.09*state.flourish);
  };
}
