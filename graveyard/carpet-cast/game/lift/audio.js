import {sound} from '../audio.js';

// Short, shaped surface sounds on Carpet Cast's existing positional buses.
// No perpetual sources. Motion excites the drum by distance, never by time alone.
export function machineSound(root,listener,l){
  const bus=sound(root,listener,(event,sweep,power=1)=>{
    const k=.91+.18*Math.random();
    switch(event){
      case 'grasp':sweep(274,129,.11,.028);break;
      case 'stop':case 'latch':
        sweep(207,108,.18,.053);sweep(884,694,.13,.018,.04);break;
      case 'pawl':
        sweep(1090*k,711,.051,.018*power);sweep(333*k,196,.067,.026*power);break;
      case 'wind':
        sweep(760*k,410,.16,.05*power,0,true);
        sweep(141*k,106*k,.12,.015*power);break;
      case 'tension':sweep(245*k,313*k,.19,.013);sweep(316*k,232,.16,.01,.07);break;
      case 'slew':sweep(271*k,165,.19,.041,0,true);sweep(162,125,.14,.014);break;
      case 'wet':sweep(640,170,.26,.047);sweep(1400,376,.32,.077,0,true);break;
      case 'drain':sweep(1720,436,.78,.076,0,true);break;
      case 'scoop':case 'bubble':sweep(334*k,702*k,.105,.023);break;
      case 'drip':sweep(594*k,1076*k,.076,.011);break;
      case 'slide':sweep(795,2380,.76,.06,0,true);break;
      case 'enter':sweep(1904,338,.36,.09,0,true);sweep(357*k,854*k,.23,.033);break;
      case 'family':
        for(let i=0;i<5;i++)sweep(306+i*89,739+i*144,.49,.03,i*.146);break;
      default:return false;
    }
    return true;
  });
  let tick=0,wind=0,creak=0,swing=0,air=0;
  function step(s,dt){
    wind-=dt;creak-=dt;swing-=dt;air-=dt;
    const power=Math.min(1,Math.abs(s.speed)*.42+.29);
    const tooth=Math.round(s.drum*1.91);
    if(tooth!==tick){
      if(Math.abs(tooth-tick)>=2||power<.44){tick=tooth;bus.play('pawl',l.pivot,power);}
    }
    if(Math.abs(s.speed)>.012){
      if(wind<=0){wind=.084;bus.play('wind',l.pivot,power);}
      if(creak<=0&&s.speed>0){creak=.43;bus.play('tension',s.net);}
    }
    if(Math.abs(s.swivelSpeed)>.02&&swing<=0){swing=.107;bus.play('slew',l.pivot);}
    if(s.submersion>.85&&air<=0){air=.67+Math.random();bus.play('bubble',s.net);}
  }
  return {...bus,step};
}
