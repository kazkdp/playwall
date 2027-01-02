import { spans } from './spans.js';
import { random } from './craft.js';
// Edges: material, first and last node. Both docks stay at the surveyed sill.
// Only interior nodes vary. 'hand' is a deliberate gap, never a piece.
// A `rope` is pulled off its reel (rope.js),
// `wheels` turn on the spot (wheels.js), a `vine` swings (vine.js) and `links`
// snap together in any order (links.js).
// `trouble` is what goes wrong on the way over (incidents.js).
// The original introductions run up to The Flower Wheel. Space out
// discoveries beyond it, with a solo before each new combination.
const solos=[
  ['The Fallen Log','red',[[0,0],[1,0]],[['log',0,1]]],
  ['The Rope Walk','red puff red',[[0,0],[1/3,0],[2/3,0],[1,0]],
    [['link',0,1],['link',1,2],['link',2,3]],{links:['rope','shell','rope'],trouble:'wind'}],
  ['Acorn Scales','ink red ink',[[0,0],[.14,.24],[1,0]],[['cup',0,1],['ladder',1,2]],{scales:true,count:6}],
  ['The Toadstool Steps','red puff chanterelle',[[0,0],[1,0]],[['stones',0,1]],{stones:true}],
  ['The Curled Fern','red puff chanterelle',[[0,0],[1,0]],[['frond',0,1]],{fern:true,trouble:'dragonfly'}],
  ['The Leaf Lift','red chanterelle puff',[[0,0],[1,0]],[['zip',0,1]],{zip:true,count:9}],
  ['The Long Rope','red chanterelle puff',[[0,0],[1,0]],[['rope',0,1]],{rope:true}],
  ['The Peacock Fan','red chanterelle parasol',[[0,0],[1,0]],[['fan',0,1]],{fan:true}],
  ['Lilies and a Helping Hand','red puff red chanterelle',[[0,0],[.44,0],[.56,0],[1,0]],
    [['petals',0,1],['hand',1,2],['petals',2,3]],{wheels:{looks:['lily','lily']}}],
  ['The Snail Winder','red puff brown',[[0,0],[1,0]],[['mat',0,1]],{winder:true}],
  ['The Drawbridge','red chanterelle puff',[[0,0],[1,0]],[['draw',0,1]],{draw:true}],
  ['The Shell Ferry','red parasol puff',[[0,0],[1,0]],[['ferry',0,1]],{boat:true,count:9}],
  ['The Walnut Cradle','red puff chanterelle red',[[0,0],[1,0]],[['swing',0,1]],{vine:{look:'walnut'},count:9}],
  ['The Flower Wheel','brown red puff',[[0,0],[1,0]],[['petals',0,1]],{wheels:{looks:['daisy','daisy','daisy']}}],
  ['The Concertina Lantern','glow red puff',[[0,0],[1,0]],[['lantern',0,1]],{lantern:true,count:7}],
  // Six units wide. Three, two and one fit exactly. Another two hangs slack.
  ['Short and Long','red chanterelle red',[[0,0],[.25,0],[.5,0],[.75,0],[1,0]],
    [['link',0,1],['link',1,2],['link',2,3],['link',3,4]],
    {links:[['cane',1],['rope',3],['shell',2],['rope',2]],units:6}],
  ['The Starfish Steps','red parasol puff',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['starfish','starfish','starfish']}}],
  ['The Vine Swing','glow red puff',[[0,0],[1,0]],[['swing',0,1]],{vine:{look:'pod'},count:9}],
  ['The Pine Cone Turn','brown red chanterelle',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['cone','cone','cone']}}],
  ['The Great Migration','red parasol ink glow brown puff chanterelle',[[0,0],[.25,0],[.5,0],[.75,0],[1,0]],
    [['link',0,1],['link',1,2],['link',2,3],['link',3,4]],{links:['log','bloom','bloom','log'],count:20}],
  ['The Toadstool Turn','puff glow red chanterelle',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['toadstool','toadstool','toadstool']}}],
  ['The Ice Path','puff chanterelle ink',[[0,0],[1,0]],[['ice',0,1]],{ice:true,count:7}],
  ['The Two Bells','ink glow',[[0,0],[.42,0],[.58,0],[1,0]],
    [['swing',0,1],['ledge',1,2],['swing',2,3]],{vine:{look:'bell'},count:6}],
  ['The Moth Garden','glow puff parasol',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['moth','moth','moth'],geared:true}}],
  ['The Keystone Arch','brown ink puff',[[0,0],[1,0]],[['arch',0,1]],{arch:true,count:7}],
  ['Moon Garden','glow ink',[[0,0],[1/3,0],[2/3,0],[1,0]],
    [['link',0,1],['link',1,2],['link',2,3]],{links:['log','bloom','log']}],
  ['The Blue Poppies','puff red chanterelle',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['poppy','poppy','poppy'],geared:true}}],
  ['Riding the Breeze','parasol puff parasol',[[0,0],[1,0]],[['swing',0,1]],{vine:{look:'puff'},count:9}],
  ['Crystal and Bud','glow chanterelle red',[[0,0],[1,0]],[['prism',0,1]],{prism:true,count:7}],
  // Keep The Honeycomb Walk on the lighter Frostlight Lake harbour.
  ['The Honeycomb Walk','brown chanterelle red',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['comb','comb','comb']}}],
  ['The Singing Planks','brown red glow',[[0,0],[1,0]],[['chimes',0,1]],{chimes:true,count:7}],
  // Seven units to choose from for a gap of six.
  ['The Patchwork Path','ink red chanterelle brown',[[0,0],[.25,0],[.5,0],[.75,0],[1,0]],
    [['link',0,1],['link',1,2],['link',2,3],['link',3,4]],
    {links:[['bloom',2],['log',2],['cane',1],['shell',2]],units:6}],
  ['The Dew Run','parasol puff ink',[[0,0],[1,0]],[['dew',0,1]],{dew:true,count:7}],
  ['The Rolling Logs','glow brown chanterelle',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['log','log','log'],roll:true}}],
  ['The Crystal Slices','ink glow red',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['geode','geode','geode']}}],
  ['A Thousand Wishes','red parasol ink puff glow chanterelle brown',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['daisy','geode','lily','comb','moth']},count:16}],
].map(([name,cast,nodes,edges,rules],solo)=>({name,solo,cast:cast.split(' '),nodes,edges,count:12,...rules}));
export const species={
  red:{speed:.238,mass:1,stride:.052}, brown:{speed:.177,mass:2.3,stride:.044},
  ink:{speed:.211,mass:.92,stride:.051}, glow:{speed:.204,mass:.82,stride:.048},
  parasol:{speed:.198,mass:.7,stride:.057},
  puff:{speed:.185,mass:.85,stride:.036},
  chanterelle:{speed:.243,mass:.91,stride:.061},
};

// A row follows its solo introduction. Order matters for the walk, but
// either end can be built first. Links offer any two of three equal lengths.
const interludes=[
  ['The Flower Wheel','Petal Post','rope wheels','lily'],
  ['Short and Long','Two Ways to Bloom','links fern'],
  ['The Starfish Steps','The Harbour Snail','winder boat'],
  ['The Vine Swing','A Fiddlehead Mooring','fern vine','pod'],
  ['The Pine Cone Turn','The Feather Gate','fan draw'],
  ['The Great Migration','The Towline','rope boat'],
  ['The Toadstool Turn','The Nutcracker','winder stones'],
  ['The Two Bells','A Basket of Stars','links wheels','starfish'],
  ['The Moth Garden','Moonrise','stones fan'],
  ['The Blue Poppies','The Garden Gate','wheels draw','poppy'],
  ['The Singing Planks','Honey on the Breeze','wheels vine','puff'],
  ['The Crystal Slices','The Lantern Chain','fern rope'],
  ['Moon Garden','Moonlit Toadstools','lantern stones'],
  ['Riding the Breeze','The First Thaw','ice fern'],
  ['A Thousand Wishes','The Dancing Garden','chimes wheels','daisy'],
  ['The Honeycomb Walk','The Coral Stair','arch stones'],
  ['The Patchwork Path','First Light','prism fern'],
  ['The Rolling Logs','The Thirsty Garden','dew wheels','lily'],
];
const petals=['daisy','lily','comb','moth','poppy','starfish','cone','geode','toadstool'];
const pods=['walnut','puff','pod','bell'];
const paths=['cane','rope','shell','bloom','log'];
// Keep the first combinations deliberate. The second piece can always
// be worked first and no second grip is needed to keep the first open.
const partners={
  arch:{look:'carnelian',with:['stones','wheels','fan']},
  prism:{look:'peach',with:['fern','stones','wheels']},
  dew:{look:'violet',with:['wheels','fern','stones']},
  lantern:{look:'moon',with:['stones','boat','wheels']},
  ice:{look:'iris',with:['fern','stones','fan']},
  chimes:{look:'plum',with:['wheels','fern','fan']},
};
const colours=[0xd6402c,0xffaa24,0x8056da,0x27bda9,0x408cdc,0xef6389];
function together(name,row,seed,look){
  const rand=random(seed+3741),pick=a=>a[Math.floor(rand()*a.length)];
  const cast=Array.from({length:3},()=>pick(Object.keys(species)));
  const parts=row.map(kind=>{
    if(partners[kind])return {[kind]:seed%2||seed<interludes.length?partners[kind].look:true};
    if(kind==='links')return {links:[0,1,2].map(i=>paths[(seed+i)%paths.length]),units:2};
    if(kind==='wheels')return {wheels:{looks:[petals.includes(look)?look:pick(petals)]}};
    if(kind==='vine')return {vine:{look:pods.includes(look)?look:pick(pods)}};
    return {[kind]:true};
  });
  return {name,parts,row,cast,count:5+Math.floor(rand()*3),colour:pick(colours),rise:(rand()-.5)*.12};
}
export const levels=solos.flatMap(d=>{
  const i=interludes.findIndex(([after])=>d.name===after);
  if(i<0)return [d];
  const [,name,pair,look]=interludes[i];
  return [d,together(name,pair.split(' '),i,look)];
});

// Reserve one unseen pairing every third trip. Between discoveries take
// the oldest pair, even when the game resumes directly at a later seed.
// Carriers always come last. A second carrier would share the same riders.
// The scales keep their full cup and sloping ladder. Never share the rack
// or leave less than a palm's clearance between the hoist and a second grip.
const shareable=Object.keys(spans).filter(k=>k!=='scales');
const builders=shareable.filter(k=>!spans[k].carrier);
export const pairs=builders.flatMap(first=>shareable
  .filter(last=>!partners[last]&&(!partners[first]||partners[first].with.includes(last))&&
    last!==first&&last!=='links'&&spans[first].min+spans[last].min<=.83&&
    !(first==='links'&&(last==='draw'||spans[last].carrier)))
  .map(last=>[first,last]));
const recent=levels.filter(d=>d.row).map(d=>d.row);
const unseen=pairs.filter(p=>!recent.some(r=>r.join()===p.join()));
const order=[];
function nextPair(){
  const i=order.length;
  // A discovery sits between the most recent walk and the oldest.
  // Keep its reverse out of both seats, including across a resume.
  const pool=unseen.length&&i%3===0?unseen:recent;
  let j=pool===recent?0:Math.floor(random(19237+i*701)()*pool.length);
  for(let n=0;n<pool.length;n++){
    const [a,b]=pool[j];
    const reverse=r=>r[0]===b&&r[1]===a;
    if(!reverse(recent.at(-1))&&(pool===recent||!reverse(recent[0])))break;
    j=(j+1)%pool.length;
  }
  const [a,b]=pool.splice(j,1)[0];
  recent.push([a,b]);order.push([a,b]);
}
// Once the reserve is exhausted the oldest-first queue is periodic.
// Bound both the cost of a deep resume and the memory held between rooms.
while(unseen.length)nextPair();
export const repeatFrom=levels.length+order.length;
export function crossing(index){
  if(index<levels.length)return levels[index];
  const i=index-levels.length,row=order[i]??recent[(i-order.length)%recent.length];
  return together(row.map(k=>spans[k].name).join(' and '),row,Math.imul(index,7919)>>>0);
}
