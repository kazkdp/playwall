import { createFlight } from './flight.js';

const holdTime=.6, settleTime=.55;
const idle=[];

// One flight owns both the mapping and the course. Keep the scene and
// audio alive when changing flights, and reopen the matching record.
export function flightTrial(width,height,{mode='relative',glass,storage}={}){
  const start=mode=>createFlight(width,height,Math.random,{mode,glass,storage});
  let flight=start(mode), owner=null, held=0, settle=0;
  return {
    get state(){return flight.state;},
    get progress(){return held/holdTime;},
    get settling(){return settle>0;},
    step(dt,hands,touches,eye,area,press){
      const elapsed=Number.isFinite(dt)?Math.min(.05,Math.max(0,dt)):0;
      if(press!==owner){
        held=0;
        owner=press;
      }
      if(settle>0){
        // Wait for release and give the hand time to come down. In
        // particular, never set the new neutral up at the button.
        settle=press?settleTime:Math.max(0,settle-elapsed);
      }else if(press){
        held+=elapsed;
        if(held>=holdTime){
          flight=start(flight.state.flightMode==='hybrid'?'relative':'hybrid');
          held=0;
          settle=settleTime;
        }
      }
      // Until the hold completes, a brush must not simulate tracking
      // loss and move the original pilot's neutral to the button.
      return flight.step(dt,settle>0?idle:hands,touches,eye.z,eye.x,eye.y,area);
    },
  };
}
