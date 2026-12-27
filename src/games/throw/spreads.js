// Each entry is a solo or a formation, in peel order. The first animal
// gets the large illustration. Paper whale and GLB whale share a stamp.
import { rollPacks } from './packs.js';
import { isHero } from './paper-roster.js';
import { HERO_SEQUENCE } from './hero-roster.js';

const group = (kind,...sizes) => sizes.map(scale=>({kind,scale}));
const pups = group('wolfPup',.8,.78,.76,.74,.72);
const chapters = [
  null, // two quiet companions and three little hares
  ['peregrine','swallow','luna','dragonfly','butterfly'],
  ['trex','rhamphorhynchus','pterodactyl','bat','hummingbird'],
  ['koi','goldfish','betta','squid'],
  ['kiteRay','manta','jellyfish','hatchling','squid','betta'],
  ['fox','hare','phoenix','butterfly','plane','orchid'],
  ['wolf',pups,'luna','bat'],
  ['hammerhead','goldfish','thresher','sailfish'],
  ['owl','bat','swallow','shuriken','hummingbird','orchid','comet'],
  ['whale','angelfish','oarfish','manta','jellyfish','sailfish'],
  ['dragon','butterfly','turtle','hatchling','crane','dragonfly','peregrine'],
];

const scales = {
  manta:1.32, hatchling:1.09, butterfly:1.22, fox:.46, luna:1.05,
  orchid:1.04, dragonfly:1.22, hummingbird:1.22, oarfish:.94, kiteRay:.95,
  betta:1.08, plane:1.18, shuriken:1.16, pterodactyl:1.22, bat:1.18, jellyfish:1.2,
};
const pick=(items,random)=>items[Math.floor(random()*items.length)];

function remix(index,random) {
  const heroes = ['whale','kiteRay','phoenix','trex','oarfish','owl','wolf','hammerhead','dragon','koi','turtle'];
  const lead = heroes[index%heroes.length];
  const main = lead==='whale' && index%(2*heroes.length)===0
    ? [{kind:lead,scale:.88,paperWhale:true}] : lead;
  const guest=pick(['luna','squid','betta','comet','orchid','hummingbird','plane','shuriken'],random);
  if(lead==='wolf') return [main,pups,'crane',guest,'bat'];
  const companions = {
    owl:'bat', hammerhead:'goldfish', dragon:'swallow', turtle:'hatchling', koi:'goldfish',
  };
  const pack=companions[lead] ?? pick(['manta','hare','angelfish','jellyfish','butterfly','pterodactyl'],random);
  const extra=pick(['dragonfly','crane','hatchling','swallow'].filter(k=>k!==pack),random);
  return [main,pack,pack==='hare'?'fox':'peregrine',guest,extra];
}

export function roomLimit(page,items) {
  const base=page===1 ? 3 : page===2 ? 4 : items[0].kind==='wolf' ? 6 : 5;
  // Leave room for the shark or bird alongside its school.
  let limit=base;
  for(const item of items){
    const count=items.filter(s=>s.flock===item.flock).length;
    if(count>1 && item.kind!=='wolfPup') limit=Math.max(limit,count+(page===1?0:1));
  }
  return limit;
}

export function makeSpread(pageNum,available=HERO_SEQUENCE,random=Math.random) {
  const entries = pageNum===1
    ? [group(pick(['manta','butterfly'],random),1.24),group(pick(['crane','hatchling'],random),1),'hare']
    : chapters[pageNum-1] ?? remix(pageNum-chapters.length-1,random);
  // Replace the whole pup entry before budgeting. A missing wolf must
  // still leave five or more distinct drawings even on a solo bat roll.
  const roster = entries.includes(pups) && !available.includes('wolf')
    ? entries.flatMap(entry=>entry===pups ? ['dragonfly','butterfly'] : [entry])
    : entries;
  const groups = rollPacks(roster,[0,5,8,8][pageNum] ?? 10,random);
  const items=[];
  for(const [flock,entry] of groups.entries()){
    const members = typeof entry==='string' ? group(entry,scales[entry] ?? 1) : entry;
    for(const animal of members){
      let {kind,scale,paperWhale}=animal;
      if(!paperWhale && HERO_SEQUENCE.includes(kind) && !available.includes(kind)){
        // Keep an unavailable model from leaving an unwinnable empty slot.
        const alt = available.find(k=>!entries.includes(k)&&!items.some(s=>s.kind===k));
        if(alt) kind=alt;
        else {
          kind=['squid','luna','orchid','comet','betta','hummingbird','peregrine']
            .find(k=>!roster.includes(k) && !items.some(s=>s.kind===k));
          scale=scales[kind] ?? 1;
        }
      }
      items.push({...animal,kind,scale,flock,paperWhale});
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
  let start = 0;
  return items.map((item,id)=>{
    const [x,y,size]=positions[id];
    if (item.flock!==items[start].flock) start=id;
    const rank=id-start;
    const [leadX,leadY,leadSize]=positions[start];
    // Each youngster keeps its own touch area and stamp. Wake the family
    // in peel order, including when the group spans the gutter.
    const stamp = rank ? Math.min(size,leadSize*Math.sqrt(item.scale/items[start].scale)) : size;
    const grounded=['trex','wolf','wolfPup','hare','fox'].includes(item.kind);
    return {
      ...item,id,x:x*PW,y:y*PH,r:stamp*unit,touchRadius:size*unit,
      rot:grounded ? 0 : .12*Math.sin(4*id+items.length),
      storyDelay:Math.min(.98,Math.abs(leadX)*1.38+(.36-leadY)*.33+rank*.085),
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
  if (!next || active>=limit) return;
  // Wait for enough room for the whole family before starting its stagger.
  // Explicit touches can still call a group immediately.
  let count = 0;
  for (const f of list) {
    if (f.state==='wait' && f.queued && f.slot.flock===next.slot.flock) count++;
  }
  if (active+Math.min(limit,count)<=limit) return next;
}
