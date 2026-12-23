// The cast shares one articulated pattern. A row specifies the dye, width,
// height, mouth, radius in metres, resistance in seconds, flight and costume.
export const GOLD=4, BOSS=5, LIMIT=10;
function role(name,color,width,height,mouth,radius,effort,flight,costume) {
  return {name,color,width,height,mouth,radius,effort,flight,costume};
}
export const castList=[
  role('Pip',      0x61fbd5,.86,1.04,.123,.061,.29,'shy','tuft'),
  role('Pudding',  0xff83af,1.18,.88,.269,.087,.54,'bounce','bear'),
  role('Rascal',   0xb47aff,.99,1,.31,.073,.46,'tease','horn'),
  role('Zippy',    0x46baff,.85,1.13,.192,.065,.32,'dash','fin'),
  role('Bling',    0xffbe26,1,1,.253,.072,.65,'loop','crown'),
  role('Baron',    0xff6a55,1.14,1.03,.39,.196,3.3,'royal','horn'),
  role('Thimble',  0xf5edbd,.86,.89,.17,.061,.32,'bounce','rabbit'),
  role('Dusk',     0x896aff,.91,1.09,.28,.074,.51,'dive','bat'),
  role('Skipper',  0x22dabb,1.09,.9,.27,.078,.42,'loop','sailor'),
  role('Pipette',  0xff6bb9,.85,1.05,.18,.065,.34,'shy','flower'),
  role('Wick',     0xff8541,.82,1.13,.3,.067,.36,'dash','flame'),
  role('Button',   0x86ccff,1.13,.89,.22,.076,.52,'tease','cat'),
  role('Dewdrop',  0xb2ee53,.95,1.02,.24,.067,.35,'dive','sprout'),
  role('Maestro',  0x9784ff,1.08,1.08,.36,.184,3.6,'royal','bat'),
  role('Duchess',  0xff85be,1.21,.94,.37,.196,3.45,'royal','cat'),
  role('The Glutton',0xffa449,1.28,.91,.45,.191,3.5,'royal','feast'),
  role('The Twins',0x65dfee,.94,1.02,.3,.169,3.28,'royal','twin'),
  role('Grandfather Clock',0xeabc80,1.04,1.18,.26,.184,3.61,'royal','clock'),
  role('Phantom King',0x7667df,1.12,1.09,.408,.198,3.85,'royal','phantom'),
];
export const sovereigns=[BOSS,13,14,15,16,17,18];
export const royal=k=>castList[k].flight==='royal';
export const points=k=>royal(k)?10:k===GOLD?5:1;
export const colors=castList.map(c=>c.color);

// Each room has a resident cast, entry choreography, cadence, and window light.
function room(name,kinds,pattern,interval,color) {
  return {name,kinds,pattern,interval,color};
}
export const rooms=[
  room('Nursery',     [0,6,1,6,9], 'train', .94,0xffb689),
  room('Observatory', [3,8,0,3,4], 'orbit', .79,0x8aeaff),
  room('Belfry',      [7,2,7,11,0],'dive',  .84,0xbf9dff),
  room('Greenhouse',  [9,12,0,12,6],'pairs',.84,0x8affab),
  room('Ballroom',    [1,8,1,9,2], 'orbit', .8,0xff97d0),
  room('Attic',       [2,11,0,11,7],'peek', .87,0xc0bbff),
  room('Furnace',     [10,2,10,3,1],'dive', .72,0xff8156),
  room('Boathouse',   [8,3,8,6,12],'train', .76,0x61ffef),
  room('Vault',       [4,2,1,4,11],'pairs', .83,0xffdc63),
  room('Kitchen',     [1,6,10,2,1],'peek',  .82,0xffab62),
  room('Laboratory',  [12,3,9,7,10],'orbit',.74,0x77ffce),
  room('Clockworks',  [2,0,8,3,11],'train', .79,0xf4c788),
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
  const bag=rooms.slice(), kings=sovereigns.slice();
  let previous, lastKing;
  return {random,night:0,deal(){
    if(!bag.length) bag.push(...rooms);
    if(!kings.length) kings.push(...sovereigns);
    shuffle(bag,random);
    shuffle(kings,random);
    if(bag.at(-1)===previous) bag.reverse();
    if(kings.at(-1)===lastKing) kings.reverse();
    const hunts=[bag.pop(),bag.pop(),bag.pop()];
    previous=hunts[2];
    lastKing=kings.pop();
    return {hunts,king:lastKing,night:++this.night};
  }};
}
