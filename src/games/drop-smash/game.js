import { Group, Vector3 } from 'three';
import { plan, clamp } from './layout.js';
import { stage } from './stage.js';
import { simulation } from './dynamics.js';
import { loadHavok } from './physics.js';
import { objectView } from './objects.js';
import { fluidsView } from './optics.js';
import { slimeView } from './slime.js';
import { confettiView } from './confetti.js';
import { gpuSpray } from './gpu-spray.js';
import { machinery } from './machinery.js';
import { joinery } from './joinery.js';
import { shades } from './shade.js';
import { controls, handsInFront } from './controls.js';
import { courtyardSound } from './audio.js';

const empty=[];
// Two local rolling windows. Sorting and allocation happen only on
// inspection, never during play. A rate change starts a fresh window.
function frameWindow(){
  const intervals=new Float32Array(900),cpu=new Float32Array(900);
  let hz=0,count=0,cursor=0;
  function summary(values){
    const sorted=values.slice(0,count).sort();
    return {p95:sorted[Math.ceil(count*.95)-1]??0,p99:sorted[Math.ceil(count*.99)-1]??0};
  }
  return {
    record(rate,dt,elapsed){
      if(rate!==hz){hz=rate;count=cursor=0;}
      if(!(dt>0&&dt<.1))return;
      intervals[cursor]=dt*1000;cpu[cursor]=elapsed;
      cursor=(cursor+1)%intervals.length;
      count=Math.min(count+1,intervals.length);
    },
    read(){
      const threshold=hz?1250/hz:14;
      let late=0;
      for(let i=0;i<count;i++)if(intervals[i]>threshold)late++;
      return {hz,count,late,intervalMs:summary(intervals),updateMs:summary(cpu)};
    },
  };
}
export default {
  create({PW,PH,room,group,head,space,world,listener}) {
    room.setPortal(false);
    const eye=group.worldToLocal(head.getWorldPosition(new Vector3()));
    const L=plan({PW,PH,eye:eye.clone(),glassZ:room.glassZ,space:space?.()});
    const root=new Group(),dock=new Group(),court=new Group();
    root.name='Drop & Smash';dock.name='Ledge';court.name='Staircase';
    dock.matrixAutoUpdate=court.matrixAutoUpdate=false;
    dock.matrix.copy(L.dock);court.matrix.copy(L.matrix);
    group.add(root);root.add(dock,court);
    const sound=courtyardSound(root,listener,L);
    const s=simulation(L,sound.play);
    const scenery=stage(root,court,s);
    const wood=joinery(), fixtures=machinery(root,dock,s,wood);
    const input=controls(s,root,world,eye), hands=handsInFront(world);
    const bodies=objectView(root,court,s), liquids=fluidsView(court,s,world?.renderer), shade=shades(root,s);
    s.spray=gpuSpray(court,s);
    const slime=slimeView(court,s), paper=confettiView(root,court,s);
    const timing=frameWindow(), goods=input.rack;
    let disposed=false, started=false, samples=0, late=0;
    function draw(){
      fixtures();shade(goods);bodies(goods);liquids.draw();slime();paper();s.spray.update();
    }
    draw();
    // Prewarm traverses synchronously. No geometry or shaders are created
    // by the async dependency; gate updates even on a host warm-up timeout.
    const ready=Promise.all([loadHavok(),sound.ready,wood.ready]).then(([H])=>{
      if(!disposed){s.init(H);started=true;}
    });
    return {
      get ready(){return ready;},
      state:{
        stats:s.stats,
        get performance(){return timing.read();},
        get targets(){return Object.fromEntries(input.targets.map(t=>[t.key,t.p.toArray()]));},
        get held(){return input.grips.filter(g=>g.t).map(g=>g.t.key);},
        get motion(){return {clock:s.clock,budget:s.budget};},
        get counts(){return {bodies:s.pool.filter(b=>b.live).length,waiting:s.pool.filter(b=>b.mode==='perch').length,
          loose:Object.fromEntries(Object.entries(s.loads).map(([name,a])=>[name,a.count])),slime:s.slimes.count,confetti:s.party.stairs.count,litter:s.litter.length,painted:s.film.covered()};},
        get view(){return {eye:eye.toArray(),origin:L.origin.toArray(),scale:L.size,dock:L.dock.toArray(),
          court:L.matrix.toArray(),steps:L.steps.length,ready:started&&!disposed};},
      },
      update(dt,t,touches,tracked=empty){
        if(disposed||!started)return;
        // A steady 72/80 Hz headset has a different deadline from 90 Hz.
        // Ignore resume gaps and isolated misses. Without XR frame-rate
        // reporting retain the prior 14 ms threshold.
        const start=performance.now();
        const hz=world?.renderer?.xr?.getSession?.()?.frameRate;
        if(dt>0 && dt<.1){
          if(dt>(hz ? 1.25/hz : .014))late++;
          if(++samples===30){
            if(late>=4)s.budget=clamp(s.budget-.2,.4,1);
            else if(late<=1)s.budget=Math.min(1,s.budget+.1);
            samples=late=0;
          }
        }
        root.worldToLocal(head.getWorldPosition(eye));
        sound.ensure();input.update(dt,tracked);hands.update();s.update(dt);scenery(dt);draw();
        timing.record(hz||0,dt,performance.now()-start);
      },
      dispose(){
        if(disposed)return;
        disposed=true;
        input.dispose();hands.dispose();sound.dispose();s.dispose();wood.dispose();liquids.dispose();
        root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
        // Host disposeTree owns all attached geometries and materials.
      },
    };
  },
};
