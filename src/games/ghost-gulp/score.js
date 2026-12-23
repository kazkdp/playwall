// A lilting six-eight score. Numbers are semitones above A. The same
// chord cycle drives the game, combo bells and singing apparitions.
const roots=[0,-3,-5,-7,0,3,-5,-5];
const tune=[
  [12,null,15,19,20,19],[15,null,12,10,null,7],
  [8,12,null,15,19,15],[14,null,10,7,null,null],
  [12,19,20,22,24,22],[19,null,15,12,null,15],
  [17,15,14,12,8,5],[11,null,14,16,14,11],
];
const arrangements={
  // Key, instrument, upbeat timbre and tempo in dotted quarter notes.
  Nursery:     [0,'box','glass',68],
  Observatory: [3,'bell','box',72],
  Belfry:      [-2,'organ','bell',82],
  Greenhouse:  [5,'box','organ',83],
  Ballroom:    [2,'organ','box',92],
  Attic:       [-4,'box','latch',75],
  Furnace:     [-3,'organ','latch',94],
  Boathouse:   [0,'pluck','glass',77],
  Vault:       [3,'box','bell',88],
  Kitchen:     [2,'pluck','latch',96],
  Laboratory:  [-1,'glass','box',89],
  Clockworks:  [-2,'box','latch',90],
};
const combos=[0,3,7,10,12,15,19,22,24,22,19,15];
const bases={box:440,bell:880,glass:1100,pluck:110,organ:220,ah:330};
export const ratio=semitones=>2**(semitones/12);
export const pitch=(sound,n)=>220*ratio(n)/bases[sound];
export function signature(s) {
  return arrangements[s.room.name];
}
export function comboNote(s) {
  return signature(s)[0]+12+combos[Math.max(0,s.combo-1)%combos.length];
}
export function tempo(s) {
  return s.phase==='boss'?104:s.phase==='attract'?56:signature(s)[3]+s.chapter*3;
}

// Schedule slightly ahead against the audio clock. A stalled headset
// resumes at the current phrase without replaying missed bars.
export function score(play) {
  let beat=0,next=0,phase='',night=0;
  return (s,now)=>{
    if(phase!==s.phase || night!==s.night) {
      phase=s.phase;night=s.night;beat=0;next=now+.006;
    }
    if(phase!=='play' && phase!=='attract' && phase!=='boss') return;
    const step=20/tempo(s);
    if(now-next>.12) {
      beat+=Math.round((now-next)/step);
      next=now+.005;
    }
    if(next>now+.076) return;
    const [key,lead,accent]=signature(s);
    const i=beat%6, bar=Math.floor(beat/6)%8;
    const boss=phase==='boss', quiet=phase==='attract';
    const offset=Math.max(0,next-now);
    const root=key+roots[bar];
    if(i===0 || (!quiet && i===3)) {
      play('pluck',pitch('pluck',root-12+(i===3?7:0)),quiet?.042:.104,offset);
      if(boss || s.chapter===2) play('thump',boss?.81:1.17,.054,offset);
    }
    const n=tune[bar][i];
    if(n!==null && (!quiet || i%3===0)) {
      const sound=boss?'organ':lead;
      play(sound,pitch(sound,n+key-(boss?12:0)),quiet?.035:boss?.071:.058,offset);
    }
    if(!quiet && (i===2 || i===5)){
      play(accent,accent==='latch'?.64:pitch(accent,root+19),.029,offset);
      if(s.combo>=3 || boss) play('glass',pitch('glass',root+24),.033,offset+.061);
    }
    if(s.pressure>.4) play('box',pitch('box',root+24+(i%3)*3),.035,offset+.047);
    beat++;next+=step;
  };
}
