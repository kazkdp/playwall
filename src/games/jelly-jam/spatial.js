import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { choir } from './voices.js';

// The running XR listener follows the head. Put three mono Web Audio
// sources at the singers' mouths in its own context. Flat/offline renders
// can still use the wall's stereo bus when there is no listener.
export function stageSound(listener,stage,players) {
  const shared=audioOut();
  if (!shared) return null;
  const ears=listener?.();
  const ctx=ears?.context;
  if (!ctx || ctx.state!=='running') return choir(shared);
  const emitters = players.map((p,i) => {
    const source = new PositionalAudio(ears);
    source.setRefDistance(.78);
    source.setRolloffFactor(.46);
    source.setVolume(.36);
    source.position.set(i-1,p.top*.55,.29);
    const input=ctx.createGain();
    source.setNodeSource(input);
    stage.add(source);
    return {input,source};
  });
  const band=choir({ctx,noise:shared.noise,outputs:emitters.map(e=>e.input)});
  return {
    ...band, spatial:true,
    update() {
      players.forEach((p,i) => {
        const y = p.top*.55*(1-.435*p.squish)*(1-.75*p.melt)+p.hop;
        emitters[i].source.position.y = y;
      });
    },
    dispose() {
      band.dispose();
      for (const {input,source} of emitters) {
        source.disconnect();
        source.gain.disconnect();
        input.disconnect();
        source.removeFromParent();
      }
    },
  };
}
