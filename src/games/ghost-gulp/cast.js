// The cast shares one articulated pattern. A row specifies the dye, width,
// height, mouth, radius in metres, flight and costume.
export const GOLD=4, LIMIT=5;
// Newcomers with a trick of their own. They never appear in a room's list.
export const CREEPER=12, SPLITTER=13, MORSEL=14;
function role(name,color,width,height,mouth,radius,flight,costume) {
  const juice=name==='Bling'?4:['Pudding','Skipper','Button','Shush','Gobble'].includes(name)?3:
    ['Rascal','Dusk','Nibble'].includes(name)?2:1;
  return {juice,name,color,width,height,mouth,radius,flight,costume};
}
export const castList=[
  role('Pip',      0x61fbd5,.86,1.04,.123,.061,'shy','tuft'),
  role('Pudding',  0xff83af,1.18,.88,.269,.108,'bounce','bear'),
  role('Rascal',   0xb47aff,.99,1,.31,.073,'tease','horn'),
  role('Zippy',    0x46baff,.85,1.13,.192,.065,'dash','fin'),
  role('Bling',    0xffbe26,1,1,.253,.072,'loop','crown'),
  role('Thimble',  0xf5edbd,.86,.89,.17,.061,'bounce','rabbit'),
  role('Dusk',     0x896aff,.91,1.09,.28,.074,'dive','bat'),
  role('Skipper',  0x22dabb,1.09,.9,.27,.100,'loop','sailor'),
  role('Pipette',  0xff6bb9,.85,1.05,.18,.065,'shy','flower'),
  role('Wick',     0xff8541,.82,1.13,.3,.067,'dash','flame'),
  role('Button',   0x86ccff,1.13,.89,.22,.100,'tease','cat'),
  role('Dewdrop',  0xb2ee53,.95,1.02,.24,.067,'dive','sprout'),
  role('Shush',    0x5a4fd0,.84,1.12,.12,.078,'shy','hood'),
  role('Gobble',   0xff5ad1,1.22,.98,.33,.138,'loop','brood'),
  role('Nibble',   0xff8be0,.95,.95,.22,.060,'dash','tuft'),
];
export const colors=castList.map(c=>c.color);

// Each room has a resident cast, entry choreography, cadence, and window light.
function room(name,kinds,pattern,interval,color) {
  return {name,kinds,pattern,interval,color};
}
export const rooms=[
  room('Nursery',     [0,5,1,5,8], 'train', .94,0xffb689),
  room('Observatory', [3,7,0,3,4], 'orbit', .79,0x8aeaff),
  room('Belfry',      [6,2,6,10,0],'dive',  .84,0xbf9dff),
  room('Greenhouse',  [8,11,0,11,5],'pairs',.84,0x8affab),
  room('Ballroom',    [1,7,1,8,2], 'orbit', .8,0xff97d0),
  room('Attic',       [2,10,0,10,6],'peek', .87,0xc0bbff),
  room('Furnace',     [9,2,9,3,1],'dive', .72,0xff8156),
  room('Boathouse',   [7,3,7,5,11],'train', .76,0x61ffef),
  room('Vault',       [4,2,1,4,10],'pairs', .83,0xffdc63),
  room('Kitchen',     [1,5,9,2,1],'peek',  .82,0xffab62),
  room('Laboratory',  [11,3,8,6,9],'orbit',.74,0x77ffce),
  room('Clockworks',  [2,0,7,3,10],'train', .79,0xf4c788),
];

function shuffle(bag,random) {
  for(let i=bag.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [bag[i],bag[j]]=[bag[j],bag[i]];
  }
}

// Deal without replacement. The first room after a reshuffle cannot be
// the one just completed. A seedable random source makes replays testable.
export function season(random=Math.random) {
  const bag=rooms.slice();
  let previous;
  return {random,deal(){
    if(!bag.length) bag.push(...rooms);
    shuffle(bag,random);
    if(bag.at(-1)===previous) bag.reverse();
    return previous=bag.pop();
  }};
}
