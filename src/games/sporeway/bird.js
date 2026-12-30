import { Clay,paint,group } from './craft.js';
import { V,ease } from './layout.js';

export function bird(root,u){
  const mat=paint(u),body=group(root),head=group(body,0,.055,.041);
  const cinnamon=0xb45228,teal=0x345865,blue=0x436e78,ivory=0xffdb99;
  const post=group(root),branch=new Clay();
  branch.cord([V(-.19,-.29,0),V(-.068,-.229,0),V(0,-.124,-.005),V(0,-.083,0)],
    [.032,.026,.017,.014],0x774223,9);
  branch.cord([V(0,-.09,-.088),V(0,-.087,0),V(0,-.084,.087)],[.011,.018,.012],0x875332,9);
  for(let i=0;i<5;i++)branch.leaf(0,-.087,i%2?.065:-.071,i*2.4,.058,.016,.017,0x769634);
  branch.mesh(post,mat);
  const trunk=new Clay();
  trunk.lathe(0,0,0,[[-.055,0],[-.05,.03,.048,ivory],[-.028,.057,.07,ivory],
    [.004,.064,.075,cinnamon],[.032,.06,.069,cinnamon],[.057,.042,.052],[.064,0]],teal,20,.015);
  for(const sign of [-1,1]){
    trunk.cord([V(.022*sign,-.03,0),V(sign*.019,-.063,.012)],.004,0xd68636);
    for(let i=-1;i<=1;i++)trunk.cord([V(sign*.019,-.063,.012),V(sign*.019+.009*i,-.072,.029)],[.003,.001],0xfcb542);
  }
  trunk.mesh(body,mat);
  const face=new Clay();
  face.lathe(0,0,0,[[-.04,.013],[-.031,.045,.047,cinnamon],[-.012,.054,.054,cinnamon],
    [.02,.051,.052],[.04,.038,.036],[.049,.02,.019],[.052,0]],blue,19,.01);
  const eyes=[];
  for(const sign of [-1,1]){
    face.bean(sign*.028,.002,.039,.022,.022,.013,ivory);
    const eye=new Clay();
    eye.bean(0,0,0,.011,.014,.009,0x241629,13,9);
    eye.bean(-.003,.006,.008,.0036,.0036,.0018,0xffffff);
    const m=eye.mesh(head,mat);m.position.set(sign*.03,.005,.051);eyes.push(m);
    face.leaf(0,.045,-.01,sign*2.87,.057,.011,.028,teal);
  }
  face.cord([V(0,-.005,.035),V(0,-.01,.059),V(0,-.02,.084)],[.021,.014,0],0xffad33,10);
  face.mesh(head,mat);
  const tail=group(body,0,0,-.054),fan=new Clay();
  for(let i=-2;i<=2;i++)fan.leaf(0,0,0,Math.PI+i*.15,.119-Math.abs(i)*.01,.017,.038,i%2?teal:blue);
  fan.mesh(tail,mat);
  const wings=[];
  for(const sign of [-1,1]){
    const g=new Clay(),wing=group(body,sign*.044,.024,0);
    for(let i=0;i<9;i++){
      const a=sign*(1.17+i*.17);
      g.leaf(0,0,0,a,.14-i*.004,.023,-.012,i%2?blue:teal);
      g.leaf(0,.008,0,a,.09-i*.003,.021,.01,i%2?0x75a29d:0x97b8a5);
      g.leaf(0,.018,0,a,.054,.018,.006,teal);
    }
    g.mesh(wing,mat);wings.push(wing);
  }
  return s=>{
    const b=s.bird;
    post.visible=!!s.def.bird && b.mode!=='away' && !b.done;
    if(post.visible){
      post.position.copy(b.home);post.rotation.y=s.layout.sign<0?Math.PI:0;
      post.scale.setScalar(b.mode==='call'?ease(b.time*2):b.mode==='retreat'?1-ease(b.time):1);
    }
    body.visible=b.mode!=='away'&&!b.done;
    if(!body.visible)return;
    const t=s.clock,rest=b.mode==='study',leaving=b.mode==='retreat';
    body.position.copy(b.p);body.position.y+=rest?-.009*Math.exp(-b.time*6)*Math.sin(b.time*16):.007*Math.sin(t*19);
    body.rotation.set(.14*Math.sin(t*7),s.layout.sign*(leaving?1.42:-1.37),.12*Math.cos(t*5));
    body.scale.setScalar(leaving?1-ease((b.time-.67)*2):ease((t-1)*2));
    head.rotation.set(rest?.23*Math.sin(t*5):-.07,.28*Math.sin(t*4),rest?.48*Math.sin(t*6):leaving?-.31:.06);
    if(rest && b.victim){
      const p=b.victim.p;
      head.rotation.y=Math.atan2((p.z-b.p.z)*-s.layout.sign,Math.abs(p.x-b.p.x))*.67;
      head.rotation.x=.36+.12*Math.sin(t*9);
      body.rotation.x=body.rotation.z=0;
    }
    tail.rotation.x=.28*Math.sin(t*11-.6);
    for(let i=0;i<2;i++){
      eyes[i].scale.y=leaving?.35:.97+.1*Math.sin(t*4);
      wings[i].rotation.z=(i?1:-1)*(rest?-1.32:Math.sin(t*29)*.84);
      wings[i].rotation.y=(i?1:-1)*(rest?.88:.09);
    }
  };
}
