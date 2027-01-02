// Original phrases. MIDI pitches, then the gap to the next note in eighths.
// All six share the white keys. Every sample was tuned to E4 before encoding.
export const scores=[
  ['harp',    .286, [62,69,67,64,65,72,69,62], [2,1,1,2,1,1,2,3]], // Lily Ocean
  ['marimba', .239, [67,71,74,69,71,64,62,67], [1,1,2,1,2,1,2,3]], // Honeycomb Heights
  ['chime',   .323, [64,67,72,71,67,62,67,64], [2,2,1,1,2,1,2,3]], // Bluebell Hollow
  ['flute',   .261, [65,69,72,74,69,67,60,65], [1,1,2,2,1,1,2,3]], // Dandelion Meadow
  ['kalimba', .279, [69,64,67,72,71,64,62,69], [2,1,2,1,1,2,1,3]], // Lantern Grove
  ['glass',   .315, [72,67,64,69,62,64,67,60], [2,1,2,1,2,1,1,3]], // Frostlight Lake
];

const answers=['harp','marimba','kalimba'];
export function score(strike){
  let tune,joints,arrivals,phrase,beat,next,held,door,answerAt;
  function note(i,p,delay,gain,voice=tune[0]){
    strike(voice,p,gain,2**((tune[2][i]-64)/12),delay,true);
  }
  function reset(map,now){
    tune=scores[map];joints=arrivals=beat=phrase=0;
    door=held=false;answerAt=now;next=now+4+Math.random()*5;
  }
  function joint(p){
    // The ratchet finishes before the note blooms. A lock remains audible
    // even while the accompaniment is resting for a rescue.
    strike(tune[0],p,.51,2**((tune[2][joints++%8]-64)/12),.168,false,true);
  }
  function update(s,now,danger){
    const far=s.track.exit.start;
    if(danger){held=true;return}
    if(held){held=false;next=now+.65}
    // Give each arrival its own answering part. Spread a simultaneous group
    // over time instead of starting a chord with twenty attacks in one frame.
    if(arrivals<s.arrived&&now>=answerAt){
      answerAt=now+.112;
      const i=arrivals++;
      note(i%8,far,.055,.31,answers[i%3]);
    }
    if(!door&&s.phase==='open'){
      door=true;beat=0;next=now+.13;
    }
    if(now+.045<next)return;
    if(door){
      if(beat===8)return;
      const delay=Math.max(0,next-now);
      note(beat,far,delay,.46);
      // At the door the travellers answer across the room in a quiet canon.
      if(beat>=2&&beat%2===0)note(beat-2,s.track.entry.end,delay,.21,answers[beat/2-1]);
      next=Math.max(now,next)+tune[1]*tune[3][beat++];
      return;
    }
    // The more the player has built, the more of the phrase can be heard.
    // Change both the pickup and the rest. Never run a repeating backing track.
    const complete=arrivals===s.folk.length;
    const span=complete?8:Math.min(8,2+joints+arrivals);
    const i=(phrase+beat)%span;
    const pickup=beat%2?far:s.track.entry.end;
    const delay=Math.max(0,next-now);
    note(i,pickup,delay,.17);
    // Each arrival leaves its own answering tone in the pool. Let them
    // take turns instead of making the room louder with every new voice.
    if(arrivals&&beat===1){
      const singer=phrase%arrivals;
      note(singer%8,far,delay+.12,.14,answers[singer%3]);
    }
    if(++beat<Math.min(span,1+Math.floor(joints/2)+arrivals,3)){
      next=now+tune[1]*tune[3][i];
    }else{
      beat=0;
      phrase+=1+Math.floor(Math.random()*Math.min(3,span-1));
      next=now+7+Math.random()*11;
    }
  }
  return {reset,joint,update};
}
