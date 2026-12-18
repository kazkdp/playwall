// Short, interruptible acoustic envelopes, driven by the same clock as
// the singers. Never schedule the next bar ahead of a player's touch.
export function pit(ctx,noise,outputs,start) {
  const notes=new Set();
  let last=-1;
  function strike(midi,volume,duration,pan=1,type='sine',delay=0,slide=0,attack=.006) {
    if (notes.size>=36) return;
    const t=ctx.currentTime+delay,amp=ctx.createGain();
    // A new tap can cancel the attack before a delayed note has begun.
    amp.gain.value=0;
    let source;
    if (type==='brush') {
      source=ctx.createBufferSource();
      source.buffer=noise;
      const filter=ctx.createBiquadFilter();
      filter.type='highpass';
      filter.frequency.value=midi;
      source.connect(filter).connect(amp);
    } else {
      source=ctx.createOscillator();
      source.type=type;
      const f=440*2**((midi-69)/12);
      source.frequency.setValueAtTime(f,t);
      if (slide) source.frequency.exponentialRampToValueAtTime(f*slide,t+duration*.57);
      source.connect(amp);
    }
    amp.connect(outputs[pan]);
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.linearRampToValueAtTime(volume,t+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
    notes.add(amp);
    start(source,t,duration+.01,()=>{ notes.delete(amp); amp.disconnect(); });
  }
  return {
    hush() {
      const t=ctx.currentTime;
      for (const amp of notes) {
        amp.gain.cancelScheduledValues(t);
        amp.gain.setTargetAtTime(0,t,.008);
      }
    },
    chime(kind,style) {
      if (kind==='spring') {
        strike(55,.078,.24,1,'triangle',0,2.3);
        strike(67,.052,.24,1,'sine',.087,.65);
      } else if (kind==='five') {
        strike(2200,.085,.086,1,'brush');
        strike(72,.069,.16);
      } else {
        const pitches=kind==='turn' ? style.steps :
          kind==='baby' ? [76,79,84] : [60,64,67,72];
        pitches.forEach((m,i)=>{
          strike(m,.09,.36,i%3,'sine',i*.083);
          strike(m+12,.028,.22,i%3,'sine',i*.083);
        });
      }
    },
    backing({midi:m,k,off,grand,live,power=0},style) {
      if (ctx.currentTime-last<.064) return;
      last=ctx.currentTime;
      const level=grand ? 1 : live ? .45+.4*power : .78;
      const minor=m===45;
      const note=(pitch,v,len,pan,wave)=>strike(pitch,level*v,len,pan,wave);
      if (style===1) {
        // Walking upright bass and brushed, swung seventh chords.
        if (!off) note(m-12+[0,minor?3:4,7,10][k%4],.174,.38,0,'triangle');
        else {
          note(m+10,.073,.21,2);
          note(m+(minor?15:16),.068,.25,2);
        }
        note(2800,.052,off ? .16 : .074,1,'brush');
      } else if (style===2) {
        if (!off) {
          strike(53,.143*level,.18,0,'sine',0,.39);
          note(m-12,.15,.205,1,'triangle');
          if (k%2) note(950,.096,.102,1,'brush');
        } else {
          note(5400,.071,.12,2,'brush');
          note(m+19,.068,.15,2,'triangle');
        }
      } else if (style===3) {
        if (!off) {
          strike(m-12,.112*level,.72,0,'triangle',0,0,.094);
          strike(m+7,.082*level,.64,2,'sine',0,0,.12);
        } else note(m+12,.048,.34,1);
      } else if (style===4) {
        const p=m+(off ? 19 : 12);
        note(p,.075,.78,off?2:0);
        strike(p+12,.022*level,.51,1,'sine',.047);
      } else {
        note(m+(off?19:12),.084,.35,off?2:1,'triangle');
        note(off?4600:1200,.039,.069,1,'brush');
      }
      if ((grand || power>.67) && !off) {
        note(m-12,.103,.36,0);
        if (k%2===0) note(m+24,.046,.31,2);
      }
    },
  };
}
