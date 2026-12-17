import { POTION_COLORS } from './levels.js';

// Drive effects from the current set of corks. Recomputing the targets also
// handles undo, restarts and auto-advance without accumulating old effects.
export function enchantment() {
  const effect = {
    cyan:'frost', amber:'sunlight', magenta:'bloom',
    emerald:'sprout', coral:'embers', violet:'stars',
  };
  const names=Object.values(effect);
  const params={}, targets={};
  for (const name of names) {
    params[name]={value:0};
    targets[name]=0;
  }
  return {
    params,
    set(colors) {
      for (const {id,hex} of POTION_COLORS) targets[effect[id]]=Number(colors.includes(hex));
    },
    update(dt) {
      for (const name of names) {
        const param=params[name];
        const speed=targets[name] ? (name==='sprout' ? 1.1 : 2.6) : 4;
        param.value+=(targets[name]-param.value)*(1-Math.exp(-dt*speed));
      }
    },
  };
}
