// The cast shares one articulated pattern. A row specifies the dye, width,
// height, mouth, radius in metres, flight and costume.
function role(name,color,width,height,mouth,radius,flight,costume) {
  return {name,color,width,height,mouth,radius,flight,costume};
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
];
export const colors=castList.map(c=>c.color);

export const rooms=[
  {name:'Nursery',color:0xffb689},
  {name:'Observatory',color:0x8aeaff},
  {name:'Belfry',color:0xbf9dff},
  {name:'Greenhouse',color:0x8affab},
  {name:'Ballroom',color:0xff97d0},
  {name:'Attic',color:0xc0bbff},
  {name:'Furnace',color:0xff8156},
  {name:'Boathouse',color:0x61ffef},
  {name:'Vault',color:0xffdc63},
  {name:'Kitchen',color:0xffab62},
  {name:'Laboratory',color:0x77ffce},
  {name:'Clockworks',color:0xf4c788},
];
