import { styles } from './styles.js';

// The singer positions and the player's bends choose the notes, while the
// actual onsets form a little, unquantised lead line. All pitches are MIDI.
const changes = [
  // bass, three melody notes, two high answers
  [48,52,55,60,64,67], // C
  [45,52,57,60,64,69], // Am
  [41,53,57,60,65,69], // F
  [43,50,55,59,62,67], // G
];
const progressions = [[0,2,3,0],[0,1,2,3],[0,3,1,2],[1,2,3,0]];
const bound = (n,lo,hi) => Math.max(lo,Math.min(hi,n));

export function arrange(notes,take=0,style=0,grand=false) {
  const beats = [];
  for (const n of notes) {
    const last = beats.at(-1);
    if (last && n.t-last.t < .075) {
      last.voices |= 1 << n.i;
      last.depth = Math.max(n.depth,last.depth);
    } else beats.push({...n,voices:1<<n.i});
  }
  if (beats.length < 3 && !grand) return null;
  if (!beats.length) return null;
  // In the big show the second pass answers the same rhythm in harmony.
  // If there was a long sustained note at the end, use it as a pedal tone.
  const main=beats.length;
  if (grand) {
    const cycle=beats.at(-1).t-beats[0].t+styles[style].pulse;
    for(let n=1;n<(main<3 ? 4 : 2);n++) {
      for(let i=0;i<main;i++) beats.push({...beats[i],t:beats[i].t+n*cycle});
    }
  }
  const gaps = beats.slice(1).map((n,i)=>n.t-beats[i].t);
  const sorted = [...gaps].sort((a,b)=>a-b);
  const pulse = bound(sorted[Math.floor(sorted.length/2)],.19,.54);
  const fast = gaps.some((gap,i) => gap<.31 && gaps[i+1]<.31 && gaps[i+2]<.31);
  const pattern = progressions[(take+beats[0].i)%progressions.length];
  const events = [];
  function add(i, at, duration, midi, depth, syllable, strength=1, accent=false) {
    events.push({ i, at, duration, midi, depth, syllable, strength, accent });
  }
  for (let k=0;k<beats.length;k++) {
    const n = beats[k], at = n.t-beats[0].t, gap = gaps[k] ?? pulse;
    const chord = changes[pattern[Math.floor(k/2)%4]];
    const repeat=grand && k>=main;
    const shift = (take + Math.floor(k/2) + (repeat ? 1 : 0))%3;
    const degree = (n.i+shift+(n.depth>.64 ? 2 : 0))%3;
    const weight=[.87,.7,.55,.98,.91][style];
    const length = bound(Math.min(n.duration+(style>=3 ? .32 : .08),gap*weight),.07,style>=3 ? .82 : .45);
    const words=[['la','woo','wa'],['da','doo','ba'],['hey','wa','oh'],['ah','oh','la'],['mm','oo','mm']];
    add(1,at,length,chord[1+degree],n.depth,words[style][(k+take)%3],1,true);
    const bass=style===1 && k%2 ? chord[2]-12 : chord[0];
    if (k%2===0 || (n.voices&1) || gap>.41 || style===1 || style===2 || grand) {
      add(0,at,Math.min(style===3 ? .75 : .38,gap*weight),bass,.38,
        style===4 ? 'mm' : style===3 ? 'ah' : k%4 ? 'dum' : 'boom',.87);
    }
    if (gap>.29 || (n.voices&4) || repeat) {
      const delay = (n.voices&4) || style===3 ? 0 : gap*[.49,.66,.5,0,.36][style];
      const word=['hee','doo','hey','ah','oo'][style];
      add(2,at+delay,Math.min(style>=3 ? .59 : .18,(gap-delay)*.84),
        chord[4+(k+take)%2],.19,!style && k%2===0 ? 'meep' : word,.68);
    }
    if (style || grand) {
      const beat=(a,off)=>events.push({part:'band',at:a,midi:chord[0],k,off,grand});
      beat(at,false);
      if (gap>.24) beat(at+gap*(style===1 ? .66 : .5),true);
    }
  }
  // A dominant pickup and a short, staggered resolution leave room to play.
  const end = beats.at(-1).t-beats[0].t+pulse;
  add(0,end,.19,43,.36,'dum',.8);
  add(2,end+.035,.14,62,.18,'boop',.67);
  const cadence = end + Math.max(pulse,.24);
  add(0,cadence,.49,48,.34,style===4 ? 'mm' : 'baa',.84);
  add(1,cadence+.035,.51,55,.08,style===4 ? 'oo' : 'la',.94);
  add(2,cadence+.07,.43,64,.21,style===4 ? 'mm' : 'hee',.74);
  return { events:events.sort((a,b)=>a.at-b.at), fast, pulse, length:cadence+.69 };
}
