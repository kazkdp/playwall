import {CanvasTexture,LinearFilter,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace} from 'three';

function p95(values){
 if(!values.length)return null;
 values.sort((a,b)=>a-b);
 return values[Math.ceil(.95*values.length)-1];
}

// Frame cadence and workload are independent. A healthy 72 Hz session
// still has a 13.9 ms display interval, even if drawing only takes 6 ms.
export function samplingWindow(){
 const intervals=[],updates=[],gpu=[];
 let last,rate,elapsed=0,total=0,missed=0;
 function clear(){
   last=undefined;
   intervals.length=updates.length=gpu.length=elapsed=0;
 }
 return {
   clear,
   frame(now,hz,work,draw){
     if(rate!==hz||now-last>1000||now<=last)clear();
     rate=hz;
     const dt=now-last;
     last=now;
     if(!Number.isFinite(dt))return;
     elapsed+=dt;
     intervals.push(dt);updates.push(work);
     if(draw>0)gpu.push(draw);
     if(elapsed<1000)return;
     total+=elapsed;
     // Count slots across the window to tolerate callback jitter.
     const lost=hz?Math.max(0,Math.round(elapsed*hz/1000)-intervals.length):null;
     missed+=lost??0;
     const stats={fps:1000*intervals.length/elapsed,hz,interval:p95(intervals),
       js:p95(updates),gpu:p95(gpu),lost,missed,total};
     clear();last=now;
     return stats;
   }
 };
}

// A single asynchronous sample in flight. Never wait for a GPU result.
// Time the SDK scene render, leaving other scenes and existing hooks alone.
export function gpuTimer({renderer,scene}){
 const gl=renderer.getContext?.();
 const ext=gl?.getExtension('EXT_disjoint_timer_query_webgl2');
 if(!ext||!scene)return;
 const before=scene.onBeforeRender,after=scene.onAfterRender;
 let next=0,query,armed=false,active=false,depth=0,disposed=false;
 function start(...args){
   before.apply(this,args);
   if(disposed||depth++||!armed)return;
   armed=false;
   if(gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY))return;
   query=gl.createQuery();
   if(!query)return;
   gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
   active=true;
 }
 function finish(...args){
   if(!disposed&&--depth===0&&active){
     gl.endQuery(ext.TIME_ELAPSED_EXT);
     active=false;
   }
   after.apply(this,args);
 }
 scene.onBeforeRender=start;
 scene.onAfterRender=finish;
 return {
   poll(now){
     if(now<next||active||gl.isContextLost())return;
     next=now+80;
     let ms;
     const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
     if(query){
       if(!disjoint&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))return;
       if(!disjoint)ms=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
       gl.deleteQuery(query);query=null;
     }
     armed=true;
     return ms;
   },
   dispose(){
     disposed=true;
     if(scene.onBeforeRender===start)scene.onBeforeRender=before;
     if(scene.onAfterRender===finish)scene.onAfterRender=after;
     if(active)gl.endQuery(ext.TIME_ELAPSED_EXT);
     if(query)gl.deleteQuery(query);
   }
 };
}

const ms=value=>value==null?'n/a':value.toFixed(1)+' ms';
export function performanceMonitor({group,PW,PH,room,world}){
 if(typeof document==='undefined'||new URLSearchParams(location.search).get('perf')!=='1'||!world?.renderer)return;
 const canvas=document.createElement('canvas');
 canvas.width=768;canvas.height=328;
 const g=canvas.getContext('2d');
 if(!g)return;
 const map=new CanvasTexture(canvas);
 map.colorSpace=SRGBColorSpace;
 map.generateMipmaps=false;map.minFilter=LinearFilter;
 const width=Math.min(.65,PW*.47,PH*.93),height=width*canvas.height/canvas.width;
 const card=new Mesh(new PlaneGeometry(width,height),new MeshBasicMaterial({
   map,toneMapped:false,depthTest:false,depthWrite:false,transparent:true
 }));
 card.position.set((PW-width)/2-.012,(PH-height)/2-.012,room.glassZ+.022);
 card.renderOrder=10000;
 card.visible=false;
 group.add(card);
 const {renderer}=world,meter=samplingWindow(),timer=gpuTimer(world);
 let started,session;
 function draw(state,s){
   const {render,memory}=renderer.info;
   const budget=s.hz?750/s.hz:null;
   const secs=Math.floor(s.total/1000);
   const time=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
   const lines=[
     '#'+state.round+'  '+state.world+'   '+state.phase+'   '+time,
     s.fps.toFixed(1)+' FPS   '+(s.hz?s.hz+' Hz':'Hz n/a')+'   Frame P95 '+ms(s.interval),
     'Missed est.  '+(s.hz?s.lost+' recent   '+s.missed+' total':'n/a'),
     'P95   Game JS '+ms(s.js)+'   GPU '+ms(s.gpu),
     '75% work target   '+ms(budget),
     render.calls+' calls    '+(render.triangles/1000).toFixed(1)+'k tris    '+memory.textures+' textures'
   ];
   g.fillStyle='#071d29';g.fillRect(0,0,canvas.width,canvas.height);
   g.font='bold 36px sans-serif';
   for(let i=0;i<lines.length;i++){
     const warn=i===2&&s.lost||i===3&&budget&&Math.max(s.js,s.gpu)>budget;
     g.fillStyle=warn?'#ffb261':i===0?'#6bf5de':'#f4f6fa';
     g.fillText(lines[i],21,46+i*51,726);
   }
   map.needsUpdate=true;card.visible=true;
 }
 return {
   begin(){started=performance.now()},
   end(state){
     const now=performance.now(),xr=renderer.xr;
     const current=xr?.getSession();
     if(session!==current){session=current;meter.clear()}
     if(document.hidden||session&&session.visibilityState!=='visible'){
       meter.clear();return;
     }
     const hz=session?.frameRate||null;
     const at=xr?.getFrame()?.predictedDisplayTime??started;
     const stats=meter.frame(at,hz,now-started,timer?.poll(now));
     if(stats)draw(state,stats);
   },
   dispose(){
     timer?.dispose();
     card.removeFromParent();card.geometry.dispose();card.material.dispose();map.dispose();
   }
 };
}
