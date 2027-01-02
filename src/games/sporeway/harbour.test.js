import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { V,survey,turned } from './layout.js';
import { center,height,widthAt,shape,leaf } from './berths.js';
import { simulation,start } from './simulation.js';
import { levels } from './levels.js';
import { Clay } from './craft.js';
import { harbour,styles } from './harbour.js';
import { later } from './later.js';

const layout=()=>turned(survey(1.22,.74,V(0,.2,.96),{z1:3.2,scanned:true,floorY:-1.25}));
const names=['Petal','Wax','Bluebell','Dandelion','Toadstool','Ice'];
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' vs '+y);

// A thin raised vein or bead of dew may stand proud of the walking
// surface. The surface itself, including every triangle, stays exact.
function relief(style,tag){
  if(style.name!=='Petal')return 0;
  return tag===23?.0021:tag===24?.0051:0;
}

test('each room surface follows the whole ramp and every change of width on all six trips',()=>{
  for(const style of styles)for(let trip=0;trip<6;trip++){
    const l={...layout(),trip,roomClear:true};
    l.dock=shape(l);
    const g=new Clay();
    for(const step of style.dock(g,l,null)){} // exhaust the incremental modeller
    const {position:p,part}=g.geometry().attributes;
    const top=i=>Math.round(part.getX(i))===20;
    let area=0;
    for(let i=0;i<p.count;i++){
      const d=.2-p.getZ(i),w=widthAt(l.dock,d),x=p.getX(i)+l.x-center(l,d),y=p.getY(i)+l.y-height(l,d);
      assert(y<=relief(style,part.getX(i))+1e-6&&Math.abs(x)<=w+.008001&&d>=-.008&&d<=.408,
        [style.name,trip,i,d,x,y,w].join(' '));
      if(top(i)){near(y,0);assert(Math.abs(x)<=w+1e-6)}
    }
    // Check inside the triangles too. A triangle skipping a kink in
    // the ramp would agree at all three corners but miss a foot here.
    for(let n=0;n<g.index.length;n+=3){
      const [a,b,c]=g.index.slice(n,n+3);
      if(!top(a)||!top(b)||!top(c))continue;
      const d=.2-(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
      near(l.y+(p.getY(a)+p.getY(b)+p.getY(c))/3,height(l,d));
      for(const [i,j] of [[a,b],[b,c],[c,a]]){
        const z=.2-(p.getZ(i)+p.getZ(j))/2;
        assert(Math.abs(l.x+(p.getX(i)+p.getX(j))/2-center(l,z))<=widthAt(l.dock,z)+1e-6);
      }
      area+=Math.abs((p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))-(p.getX(c)-p.getX(a))*(p.getZ(b)-p.getZ(a)))/2;
    }
    let expected=0;
    for(let j=0;j<8;j++)expected+=.05*(widthAt(l.dock,j*.05)+widthAt(l.dock,(j+1)*.05));
    near(area,expected);
  }
});

test('wall pads meet the glass and follow the rounded wallLeaf even on shallow surveys',()=>{
  for(const style of styles)for(const sill of [.065,.21]){
    const l={...layout(),sill},wall=leaf(l,true),g=new Clay(),{r}=wall;
    for(const step of style.dock(g,l,wall)){}
    const {position:p,part}=g.geometry().attributes;
    let front=false,back=false;
    for(let i=0;i<p.count;i++){
      const x=Math.abs(p.getX(i)),z=p.getZ(i),y=p.getY(i);
      const distance=Math.hypot(Math.max(0,x-wall.width/2+r),Math.max(0,Math.abs(z)-sill/2+r));
      assert(y<=relief(style,part.getX(i))+1e-6&&distance<=r+.008001,style.name+' '+i);
      if(Math.round(part.getX(i))!==20)continue;
      near(y,0);assert(distance<=r+1e-6);
      if(x<1e-6){front||=Math.abs(z+sill/2)<1e-6;back||=Math.abs(z-sill/2)<1e-6}
    }
    assert(front&&back);
  }
});

test('swept bounds including sails, seeds and mist, both tacks and the folded plank',()=>{
  for(const i of names.keys()){
    const root=new Group(),s=simulation(layout(),undefined,i),port=harbour(root,{});
    port(s);
    const {position:p,part}=root.getObjectByName(names[i]+' ship').geometry.attributes;
    for(let j=0;j<p.count;j++){
      const tag=Math.round(part.getX(j)),z=p.getZ(j);
      let x=Math.abs(p.getX(j)),y=p.getY(j);
      // Bound sin over its full period. Only the deployed gangway can
      // reach beyond the swept box, and it extends outwards from x=.12.
      if(tag===12){y+=.002+.13*x;x=.12}
      const dy=tag===10?.022:0;
      if(tag===3)x+=.002;
      const dz=tag===3?[.015,.006,0,0,0,.007][i]:0;
      assert(x<=.21&&z-dz>=-.28&&z+dz<=.33&&y-dy>=-.08&&y+dy<=.43,
        [names[i],tag,x,y,z].join(' '));
    }
    const panel=root.getObjectByName(names[i]+' door').geometry.attributes.position;
    for(let j=0;j<panel.count;j++)assert(Math.abs(panel.getZ(j))<=.03);
    port.dispose();
  }
});

const key=m=>[m.vertexShader,m.fragmentShader,m.side,m.alphaToCoverage,m.vertexColors].join('|');
test('all thirty visits and the return use the prepared set, retire the last and have warm shaders',()=>{
  const root=new Group(),s=simulation(layout()),port=harbour(root,{}),live=new Set();
  const warm=later({}),programs=new Set(warm.map(key));
  const watch=()=>root.traverse(o=>{
    if(!o.isMesh)return;
    for(const item of [o.material,o.geometry])if(!live.has(item)){
      live.add(item);item.addEventListener('dispose',()=>live.delete(item));
    }
    if(o.name!=='Door film')assert(programs.has(key(o.material)),o.name);
  });
  let ready;
  for(let trip=0;trip<=levels.length;trip++){
    start(s,trip);port(s);watch();
    const stage=root.getObjectByName('Floating docks'),active=stage.children.find(o=>o.isGroup);
    assert.equal(active.name,names[trip%6]);
    assert(active.visible&&active.children.length===4);
    if(ready)assert.equal(active,ready);
    assert.equal(live.size,7); // film pair and four geometries sharing one material
    s.phase='crossing';
    port(s);
    ready=stage.children.at(-1);
    assert(!ready.visible&&!ready.children.length);
    for(let j=0;j<64;j++){
      port(s);watch();
      assert.equal(stage.children.length,3);
      assert(!ready.visible&&active.visible);
    }
    assert.equal(ready.children.length,4);
    assert.equal(live.size,12);
  }
  port.dispose();
  assert.equal(root.children.length,0);assert.equal(live.size,0);
  for(const m of warm)m.dispose();
});

test('jump into, past and away from a half-built set, then close during preparation',()=>{
  const s=simulation(layout()),root=new Group(),port=harbour(root,{}),pending=new Set();
  for(const [i,level] of [0,1,29,0].entries()){
    start(s,level);port(s);
    const stage=root.getObjectByName('Floating docks');
    assert.equal(pending.size,0);
    assert.equal(stage.children[1].name,names[level%6]);
    s.phase='crossing';
    for(let i=0;i<48&&!stage.children[2]?.children.length;i++)port(s);
    const m=stage.children[2].children[0];
    for(const res of [m.material,m.geometry]){
      pending.add(res);res.addEventListener('dispose',()=>pending.delete(res));
    }
    // A jump to the pending trip promotes the boat and finishes its docks.
    if(level===29||!i){
      start(s,level+1);port(s);
      assert.equal(stage.children[1].children[0],m);
      assert.equal(stage.children[1].children.length,4);
      start(s,7);port(s);
    }
  }
  port.dispose();assert.equal(pending.size,0);
});
