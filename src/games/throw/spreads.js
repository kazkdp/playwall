// Each entry is a solo or a formation, in peel order. The first animal
// gets the large illustration. Paper whale and GLB whale share a stamp.
import { isHero } from './paper-roster.js';
import { HERO_SEQUENCE } from './hero-roster.js';

const group = (kind,...sizes) => sizes.map(scale=>({kind,scale}));
const chapters = [
  ['manta','crane','hatchling','butterfly','hare'],
  ['peregrine',group('swallow',1,.83),'luna','dragonfly','fox'],
  ['trex','rhamphorhynchus',group('pterodactyl',1.22,.86),group('bat',1.14,.83)],
  ['koi',group('angelfish',1,.83,.73),'betta',group('goldfish',1.22,.86),'squid'],
  ['kiteRay',group('manta',1.22,.86),group('jellyfish',1.14,.83),'hatchling','squid','betta'],
  ['phoenix',group('crane',1,.79),'comet','plane',group('butterfly',1.18,.85),'orchid'],
  ['wolf',group('wolfPup',.8,.78,.76,.74,.72),'luna',group('bat',1.18,.81)],
  ['hammerhead','thresher','sailfish',group('goldfish',1.2,.87,.72),'squid',group('angelfish',1,.83)],
  ['owl',group('swallow',1,.84,.72),'orchid','shuriken','hummingbird',group('bat',1.18,.85),'comet'],
  ['whale',group('jellyfish',1.2,.85),'betta','oarfish',group('manta',1.2,.85),'sailfish','hatchling'],
  ['dragon',group('crane',1,.82),'rhamphorhynchus','turtle','peregrine','thresher','fox',group('dragonfly',1.2,.87)],
];

const scales = {
  manta:1.32, hatchling:1.09, butterfly:1.22, hare:1.12, fox:.46, luna:1.05,
  orchid:1.04, dragonfly:1.22, hummingbird:1.22, oarfish:.94, kiteRay:.95,
  betta:1.08, plane:1.18, shuriken:1.16,
};
const pairs = [
  group('manta',1.26,.81), group('goldfish',1.22,.84), group('jellyfish',1.16,.85),
  group('angelfish',1,.83), group('swallow',1,.78), group('butterfly',1.16,.85),
  group('pterodactyl',1.18,.82), group('bat',1.19,.86), group('crane',1,.8),
];
const solos = ['squid','hatchling','betta','sailfish','thresher','peregrine','luna',
  'rhamphorhynchus','comet','orchid','dragonfly','hummingbird','plane','shuriken'];

function remix(index) {
  const heroes = ['whale','kiteRay','phoenix','trex','oarfish','owl','wolf','hammerhead','dragon','koi','turtle'];
  const lead = heroes[index%heroes.length];
  // Alternate both whale builds. Never issue two schools of the same kind
  // since flock mates share a sheet and have one render slot per rank.
  const first = Math.floor(Math.random()*pairs.length);
  const second = (first+1+Math.floor(Math.random()*(pairs.length-1)))%pairs.length;
  const start = Math.floor(Math.random()*solos.length);
  const solo = n=>solos[(start+n)%solos.length];
  const main = lead==='whale' && index%(2*heroes.length)===0
    ? [{kind:lead,scale:.88,paperWhale:true}] : lead;
  if(lead==='wolf') return [main,group('wolfPup',.8,.78,.76,.74,.72),pairs[first],solo(0)];
  const guest = ['fox','hare',solo(8)][index%3];
  return [main,pairs[first],solo(0),solo(3),pairs[second],guest,solo(6)];
}

export function makeSpread(pageNum,available=HERO_SEQUENCE) {
  const groups = chapters[pageNum-1] ?? remix(pageNum-chapters.length-1);
  const items=[];
  for(const [flock,entry] of groups.entries()){
    const members = typeof entry==='string' ? group(entry,scales[entry] ?? 1) : entry;
    for(const animal of members){
      let {kind,scale,paperWhale}=animal;
      if(kind==='wolfPup' && !available.includes('wolf')){
        if(items.some(s=>s.flock===flock)) continue;
        kind='dragonfly';
        scale=1.2;
      }
      if(!paperWhale && HERO_SEQUENCE.includes(kind) && !available.includes(kind)){
        // Keep an unavailable model from leaving an unwinnable empty slot.
        const alt = available.find(k=>!groups.includes(k)&&!items.some(s=>s.kind===k));
        if(alt) kind=alt;
        else { kind='butterfly'; scale=1.12; }
      }
      items.push({kind,scale,flock,paperWhale});
    }
  }
  return items;
}

// Centres and radii are fractions of the full book. Leave the top outside
// corners open for the inked page number and timer, including on narrow walls.
const left = {
  3:[[-.232,.122,.188],[-.35,-.226,.126],[-.131,-.213,.139]],
  4:[[-.235,.132,.184],[-.376,-.226,.104],[-.239,-.232,.103],[-.099,-.218,.101]],
};
const right = {
  2:[[.158,.146,.157],[.298,-.178,.171]],
  3:[[.133,.213,.141],[.34,.014,.143],[.167,-.225,.151]],
  4:[[.143,.285,.123],[.343,.065,.135],[.116,-.039,.126],[.277,-.253,.132]],
  5:[[.141,.285,.116],[.343,.092,.121],[.129,.017,.114],[.32,-.206,.128],[.123,-.256,.115]],
  6:[[.135,.307,.106],[.342,.115,.113],[.129,.059,.106],[.341,-.109,.102],[.13,-.207,.114],[.337,-.329,.098]],
};

export function layoutPage(items,PW,PH) {
  const count = items.length>=9 ? 4 : 3;
  const positions = [...left[count],...right[items.length-count]];
  const unit = Math.min(PW*.6,PH);
  return items.map((item,id)=>{
    const [x,y,size]=positions[id];
    const grounded=['trex','wolf','wolfPup','hare','fox'].includes(item.kind);
    return {
      ...item,id,x:x*PW,y:y*PH,r:size*unit,
      rot:grounded ? 0 : .12*Math.sin(4*id+items.length),
      storyDelay:Math.abs(x)*1.38+(.36-y)*.33,
      state:'on_page',colors:null,rainbow:false,
      sectionColors:isHero(item.kind) ? [null,null,null,null] : null,
    };
  });
}

// Reservations count until the animal is painted. Slots already returning
// are free, so a fast player can keep painting throughout the celebration.
export function nextPeel(list,limit) {
  let next,active=0;
  for (const f of list) {
    if (f.state==='wait' && f.queued) next ??= f;
    else if (f.state==='wait' || f.state==='peel' || f.state==='out' || f.state==='fly') active++;
  }
  return active<limit ? next : undefined;
}
