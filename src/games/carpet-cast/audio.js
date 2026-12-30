import { PositionalAudio } from 'three';

// Own the nodes, borrow the listener. No context, voices or audio until play.
export function sound(root,listener,extra){
  const voices=[],live=new Set();
  let ctx,noise,bus=0;
  function init(){
    const ear=listener?.();
    if(!ear?.context)return;
    ctx=ear.context;
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    for(let i=0;i<5;i++){
      const speaker=new PositionalAudio(ear), input=ctx.createGain();
      speaker.setNodeSource(input);speaker.setRefDistance(1);
      root.add(speaker); voices.push({speaker,input});
    }
  }
  function play(event,p,kind){
    if(!ctx)init();
    if(!ctx)return;
    const {speaker,input}=voices[event==='open'?0:1+(bus++%4)];
    speaker.position.copy(p);
    function sweep(a,b,d,level,delay=0,air=false){
      const now=ctx.currentTime+delay;
      const gain=ctx.createGain(), source=air?ctx.createBufferSource():ctx.createOscillator();
      let tone=source;
      if(air){
        source.buffer=noise;source.loop=event==='open';
        tone=ctx.createBiquadFilter();tone.type='lowpass';source.connect(tone);
      }
      tone.frequency.setValueAtTime(a,now);tone.frequency.exponentialRampToValueAtTime(b,now+d);
      gain.gain.setValueAtTime(.00001,now);
      gain.gain.exponentialRampToValueAtTime(level,now+Math.min(.11,d*.26));
      if(!source.loop)gain.gain.exponentialRampToValueAtTime(.00001,now+d);
      tone.connect(gain);gain.connect(input);
      source.onended=()=>{source.disconnect();tone.disconnect();gain.disconnect();live.delete(source);};
      live.add(source);source.start(now);
      if(!source.loop)source.stop(now+d+.02);
    }
    if(extra&&extra(event,sweep,kind))return;
    switch(event){
      case 'open':sweep(180,375,1,.036,0,true);sweep(105,332,.7,.047);sweep(527,980,1,.022,.16);break;
      case 'spill':
        // A rolling impact at the sill, then the softer hiss of the ebb.
        sweep(330,2300,1.88,.102,0,true);
        sweep(540,160,1.82,.145,.74,true);
        sweep(2550,720,1.84,.082,1.46,true);
        sweep(1580,260,1.77,.058,3.23,true);
        break;
      case 'miss':sweep(430,870,.17,.021,0,true);break;
      case 'plop':sweep(622,157,.19,.07);sweep(350,910,.127,.035,.09);break;
      case 'ready':sweep(214,781,.155,.087);sweep(520,296,.23,.061,.1);break;
      case 'tug':sweep(510,185,.16,.047,0,true);break;
      case 'lift':sweep(270,1120,.74,.031);break;
      case 'breach':
        sweep(1700,260,.48,.118,0,true);
        if(kind==='puff'){sweep(225,711,.39,.05);sweep(615,143,.47,.045,1.03);}
        else if(kind==='clown'||kind==='angel'){
          for(let i=0;i<3;i++)sweep(414+i*113,840+i*140,.19,.035,i*.127);
        }else sweep(kind==='tang'?2020:737,160,kind==='tang'?.5:1.24,.082,.18,true);
        break;
      case 'release':sweep(527,955,.44,.026);break;
      case 'call':sweep(145,87,2,.066);sweep(290,174,1.9,.023);break;
      case 'parade':for(let i=0;i<5;i++)sweep(243+i*112,822+i*116,.99,.032,i*.14);break;
    }
  }
  return {play,dispose(){
    for(const source of live){source.stop();source.disconnect();}
    live.clear();
    for(const {speaker,input} of voices){
      input.disconnect();speaker.panner.disconnect();speaker.gain.disconnect();speaker.removeFromParent();
    }
    voices.length=0;ctx=null;noise=null;
  }};
}
