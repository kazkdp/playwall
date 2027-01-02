import { skyUniforms,lightScene } from './daylight.js';
import { Matrix4 } from 'three';
import { audioOut,disposeGame } from '../kit.js';
import { group } from './craft.js';
import { V,survey,turned,furnitureInGlass,viewer,clamp,ease } from './layout.js';
import { simulation,advance,start,prepare } from './simulation.js';
import { construction } from './pieces.js';
import { maps,transition } from './landscape.js';
import { woodland } from './woodland.js';
import { harbour } from './harbour.js';
import { travellers } from './travellers.js';
import { scares } from './scares.js';
import { swayUniforms,bendBridge } from './wind.js';
import { effects } from './effects.js';
import { cutout } from './cutout.js';
import { later,laterClocks } from './later.js';
import { audio } from './audio.js';

// The completed count is the entire route seed. A private browser can
// deny storage without affecting this session or a hand in mid-grip.
const saved='sporeway.finished';
function resume(){
  try{
    const n=Number(globalThis.localStorage?.getItem(saved));
    if(Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER)return n;
  }catch{}
  return 0;
}

export default {
  create({group:parent,room,PW,PH,world,head,space}){
    room?.setPortal?.(false);
    const z=room?.glassZ??0,root=group(parent,0,0,z);
    root.name='Sporeway';
    root.updateWorldMatrix(true,false);
    const inverse=new Matrix4().copy(root.matrixWorld).invert();
    const eye=head?head.getWorldPosition(V()).applyMatrix4(inverse):V(0,.19,.97);
    const boxes=furnitureInGlass(room?.furniture?.()??[],inverse);
    const layout=turned(survey(PW,PH,eye,space?.()??{},boxes,z));
    root.position.z+=layout.depth;root.rotation.y=Math.PI;
    root.updateWorldMatrix(true,false);
    const transient=group(root);
    const uniforms={...skyUniforms(),clock:{value:0},night:{value:0},harvest:{value:0},welcome:{value:0}};
    const audioBus=audio(audioOut),mask=cutout(world),fx=effects(transient);
    const state=simulation(layout,(event,p,type)=>{
      if(event==='cheer'){
        try{globalThis.localStorage?.setItem(saved,String(state.level+1))}catch{}
      }
      audioBus.play(event,p,type);fx.emit(event,p);
      if(state.level && (event==='snap'||event==='click'))for(const a of state.folk)
        if(a.mode==='walk'&&a.wait>.05&&a.id)a.cheerAt=state.clock+.12+a.id*.081;
    },resume());
    const groves=woodland(root,layout,uniforms,world?.renderer),bending={...uniforms,...swayUniforms()},bridge=construction(root,bending);
    const crowd=travellers(root,uniforms),scare=scares(transient,uniforms),port=harbour(root,uniforms);
    const warmMaterials=later(uniforms,bending,state.world.map!==0);
    laterClocks(root,uniforms);
    // These worlds are heavy to draw. A headset that shows 90 pictures a second
    // leaves 11 ms for each, and a late one is shown again, smeared, as the head
    // turns. At 72 there are 14 ms, for the same picture. Put back on leaving.
    let usualRate=0;
    function calmScreen(on){
      const session=world?.renderer?.xr?.getSession?.(),want=on?72:usualRate;
      if(!session?.updateTargetFrameRate||!want||on&&(!(session.frameRate>72)||!session.supportedFrameRates?.includes(72)))return;
      usualRate=on?session.frameRate:0;
      session.updateTargetFrameRate(want).catch(()=>{});
    }
    let playing=false,quality=1;
    function draw(dt){
      const s=state;
      quality=clamp(quality+(dt>.017?-.017:.004),.35,1);
      const scene=transition(s);
      uniforms.clock.value=s.world.time;
      lightScene(s,uniforms);
      const progress=s.arrived/s.folk.length;
      const greeting=s.level===0?ease((s.clock-3.58)*3)*ease((4.65-s.clock)*2):0;
      const last=s.reveal;
      uniforms.welcome.value=.08+.21*greeting+(.28*progress+.09*s.door+.55*last);
      s.detail=.155+.405*quality;
      if(s.phase==='crossing'&&!s.upcoming)s.upcoming=prepare(s,s.level+1);
      groves.update(s,quality);port(s);bridge(s,scene);crowd(s);bendBridge(s,root,bending);
      transient.visible=s.fold>0;
      scare(s);fx.update(s,dt,quality);
    }
    draw(0);
    // Dev probe for emulator checks, e.g. __sporeway.go(1) for The Rope Walk.
    const probe={state,z,go:i=>start(state,i)};
    if(import.meta.env?.DEV)window.__sporeway=probe;
    return {
      state,warmMaterials,
      // Words for the readout above the play area (src/readout.js).
      debug:()=>({place:maps[state.world.map].name,note:`${state.def.name}, detail ${quality.toFixed(2)}, ${state.phase}`}),
      opened(){
        if(playing||state.phase==='disposed')return;
        playing=true;audioBus.open();calmScreen(true);
      },
      update(dt,time,touches,hands){
        if(!playing)return;
        if(head){
          // Where the player is and faces, to leave out the bank behind them.
          viewer(head,root,state.eye,state.gaze??=V());
        }
        mask.update();audioBus.update(state,root,head);
        advance(state,dt,hands,touches);draw(dt);
      },
      dispose(){
        if(state.phase==='disposed')return;
        if(import.meta.env?.DEV && window.__sporeway===probe)delete window.__sporeway;
        calmScreen(false);playing=false;state.phase='disposed';mask.dispose();audioBus.dispose();groves.dispose();
        for(const m of warmMaterials)m.dispose();
        root.removeFromParent();disposeGame(root);
      },
    };
  },
};
