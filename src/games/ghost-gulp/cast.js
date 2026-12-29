// The cast shares one articulated pattern. A row specifies the dye, width,
// height, mouth, radius in metres, resistance in seconds, flight and costume.
export const GOLD=4, LIMIT=5;
function role(name,color,width,height,mouth,radius,effort,flight,costume) {
  const juice=name==='Bling'?4:['Pudding','Skipper','Button'].includes(name)?3:
    name==='Rascal'||name==='Dusk'?2:1;
  return {juice,name,color,width,height,mouth,radius,effort,flight,costume};
}
export const castList=[
  role('Pip',      0x61fbd5,.86,1.04,.123,.061,.29,'shy','tuft'),
  role('Pudding',  0xff83af,1.18,.88,.269,.108,.54*1.7,'bounce','bear'),
  role('Rascal',   0xb47aff,.99,1,.31,.073,.46,'tease','horn'),
  role('Zippy',    0x46baff,.85,1.13,.192,.065,.32,'dash','fin'),
  role('Bling',    0xffbe26,1,1,.253,.072,.65,'loop','crown'),
  role('Thimble',  0xf5edbd,.86,.89,.17,.061,.32,'bounce','rabbit'),
  role('Dusk',     0x896aff,.91,1.09,.28,.074,.51,'dive','bat'),
  role('Skipper',  0x22dabb,1.09,.9,.27,.100,.42*1.7,'loop','sailor'),
  role('Pipette',  0xff6bb9,.85,1.05,.18,.065,.34,'shy','flower'),
  role('Wick',     0xff8541,.82,1.13,.3,.067,.36,'dash','flame'),
  role('Button',   0x86ccff,1.13,.89,.22,.100,.52*1.7,'tease','cat'),
  role('Dewdrop',  0xb2ee53,.95,1.02,.24,.067,.35,'dive','sprout'),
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
