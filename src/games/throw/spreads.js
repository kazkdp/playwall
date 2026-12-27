// Each entry is a solo or a formation, in peel order. The first animal
// gets the large illustration. Paper whale and GLB whale share a stamp.
import { rollPacks } from './packs.js';
import { isHero } from './paper-roster.js';
import { HERO_SEQUENCE } from './hero-roster.js';

const group = (kind,...sizes) => sizes.map(scale=>({kind,scale}));
const pups = group('wolfPup',.8,.78,.76,.74,.72);
const chapters = [
  null, // Opening groups are rolled together below.
  ['peregrine','swallow','luna','dragonfly','butterfly'],
  ['trex','rhamphorhynchus','pterodactyl','bat','hummingbird'],
  ['koi','goldfish','betta','squid'],
  ['kiteRay','manta','jellyfish','hatchling','squid','betta'],
  ['fox','crane','phoenix','butterfly','plane','orchid'],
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
  const pack=companions[lead] ?? pick(['manta','bat','angelfish','jellyfish','butterfly','pterodactyl'],random);
  const extra=pick(['dragonfly','crane','hatchling','swallow'].filter(k=>k!==pack),random);
  return [main,pack,pick(['fox','peregrine'],random),guest,extra];
}

export const ROOM_LIMIT = 8;

// The first two groups share five places. Keep the opening readable with
// a gliding family, two solo visitors and a fluttering group on the right.
function opening(random) {
  const rays=random()<.5 ? 2 : 3;
  return [
    group('manta',...[1.32,.99,.78].slice(0,rays)), 'crane', 'hatchling',
    group('butterfly',...[1.04,.87,.72].slice(0,5-rays)),
    pick(['luna','hummingbird','dragonfly'],random),
  ];
}

const swimmers = ['squid','sailfish','betta','thresher','hatchling','manta','jellyfish','angelfish'];
const flyers = ['crane','luna','butterfly','swallow','dragonfly','hummingbird','orchid','comet','peregrine'];

export function makeSpread(pageNum,available=HERO_SEQUENCE,random=Math.random) {
  const entries = pageNum===1 ? opening(random)
    : chapters[pageNum-1] ?? remix(pageNum-chapters.length-1,random);
  // Replace the whole pup entry before budgeting when its rig is absent.
  const roster = entries.includes(pups) && !available.includes('wolf')
    ? entries.flatMap(entry=>entry===pups ? ['dragonfly','butterfly'] : [entry])
    : entries;
  const budget=pageNum<=3 || pageNum===7 ? ROOM_LIMIT : 10;
  // Toys still have their own stamp, but never use an animal's place
  // in the first eight arrivals.
  const toys=roster.filter(k=>k==='plane' || k==='shuriken');
  const groups=rollPacks(roster.filter(k=>!toys.includes(k)),budget-toys.length,random);
  // Leave the last one or two solos in the book on longer pages. This
  // keeps the first eight places available to complete groups.
  let reserve = groups.reduce((n,g)=>n+(Array.isArray(g) ? g.length : 1),0)-ROOM_LIMIT;
  for(let i=groups.length-1;i>0 && reserve>0;i--){
    if(typeof groups[i]!=='string') continue;
    groups.push(...groups.splice(i,1));
    reserve--;
  }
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
  // A small pack roll leaves space for other one-hit visitors. Select
  // without replacement so each species keeps its own renderer identity.
  const pool=[4,5,8,10].includes(pageNum) ? swimmers : flyers;
  while (items.length<ROOM_LIMIT) {
    const kind=pick(pool.filter(k=>!items.some(item=>item.kind===k)),random);
    items.push({kind,scale:scales[kind] ?? 1,flock:items.at(-1).flock+1});
  }
  for(const kind of toys) items.push({kind,scale:scales[kind],flock:items.at(-1).flock+1});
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
    const grounded=['trex','wolf','wolfPup','fox'].includes(item.kind);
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
  let active=0;
  for(const f of list){
    if((f.state==='wait' && !f.queued) || f.state==='peel' || f.state==='out' || f.state==='fly') active++;
  }
  if(active>=limit) return;
  // If a whole pack won't fit yet, invite a smaller group or a solo
  // instead. Preserve the existing stagger for members already leaving.
  for(const next of list){
    if(next.state!=='wait' || !next.queued) continue;
    let count=0;
    for(const f of list){
      if(f.state==='wait' && f.queued && f.slot.flock===next.slot.flock) count++;
    }
    if(active+count<=limit) return next;
  }
}
