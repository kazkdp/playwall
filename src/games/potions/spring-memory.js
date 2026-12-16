// The shop inventory is authoritative. A second delivery of an existing
// colour never starts another flower. Undo can reverse any point of opening.
import { POTION_COLORS } from './levels.js';

export function springMemory() {
  const buds=POTION_COLORS.map(({hex})=>({hex,age:0,open:0}));
  const delay=1.65, duration=2.1;
  function update(stock,dt) {
    let count=0;
    for(const bud of buds) {
      if(stock.get(bud.hex)>0) {
        count++;
        bud.age=Math.min(delay+duration,bud.age+dt);
      } else {
        bud.age=bud.open>0 ? Math.max(0,bud.age-2*dt) : 0;
      }
      const u=Math.max(0,Math.min(1,(bud.age-delay)/duration));
      bud.open=u*u*(3-2*u);
    }
    return count;
  }
  return {buds,update};
}
