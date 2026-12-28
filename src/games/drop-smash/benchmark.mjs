// Run with Node in a fresh process per rate. No renderer, display or XR
// session. An overrun here is CPU work exceeding one nominal interval.
import { PerformanceObserver } from 'node:perf_hooks';
import { Group, Vector3 } from 'three';
import { simulation } from './dynamics.js';
import { plan, aim } from './layout.js';
import { loadHavok } from './physics.js';
import { objectView } from './objects.js';
import { fluidsView } from './optics.js';
import { gpuSpray } from './gpu-spray.js';

const hz=Number(process.argv[2]??90);
if(hz!==72&&hz!==90)throw Error('Expected 72 or 90');
const H=await loadHavok();
const L=plan({PW:1.4,PH:.84,eye:new Vector3(0,.24,.772),glassZ:-.018,space:{floorY:-1.38}});
let seed=17131;
const s=simulation(L,undefined,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
s.init(H);
const court=new Group(),objects=objectView(new Group(),court,s),fluids=fluidsView(court,s);
s.spray=gpuSpray(court,s);
const gc=[],samples=[];
const observer=new PerformanceObserver(list=>gc.push(...list.getEntries()));
observer.observe({entryTypes:['gc']});
function report(phase){
  samples.sort((a,b)=>a-b);
  const at=q=>Number(samples[Math.floor(q*samples.length)].toFixed(2));
  console.log({phase,hz,frames:samples.length,p50:at(.5),p95:at(.95),p99:at(.99),
    overBudget:samples.filter(t=>t>1000/hz).length,breaks:s.stats.breaks,rockets:s.stats.rockets});
  samples.length=0;
}
const rack=[];
try{
  for(let run=0;run<4;run++){
    s.press('pit');s.press('pit');
    for(let i=0;i<3;i++){
      const jar=s.spawn('marble-jar',L.stairs.mid,-1,-4.7);
      s.marbles.spill(jar,216);s.retire(jar);
    }
    s.waveType='paint-bottle';s.press('leftWave');s.press('leftBar');
    s.waveType='cola';s.press('rightWave');s.press('rightBar');
    for(let i=0;i<6*hz;i++){
      const start=performance.now();
      if(i===Math.round(280*hz/90)){
        s.press('pit');s.press('pit');s.press('pit');
        s.launch(s.spawn('cola',L.pit.mid,0,-aim));
      }
      if(i===Math.round(410*hz/90))s.press('rinse');
      s.update(1/hz);objects(rack);fluids();s.spray.update();
      samples.push(performance.now()-start);
    }
    if(!run||run===3)report(run?'warm':'cold');
    s.press('pit');s.press('pit');s.press('pit');
  }
}finally{
  s.dispose();
  await new Promise(resolve=>setTimeout(resolve,100));
  observer.disconnect();
  console.log({gcEvents:gc.length,maxGcMs:gc.reduce((max,e)=>Math.max(max,e.duration),0).toFixed(2)});
}
