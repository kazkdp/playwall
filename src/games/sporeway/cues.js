// Sample (or family), gain, speed. No rendered songs or synthetic substitutes.
export const materials=['wood','rope','stone','leaf','ice','water','brass'];
export const cues={
  visitor:['chime',.41],pluck:['cork',.49,1.17],skid:['rope',.37,.86],bop:['wood',.38,.86],
  moss:['leaf',.35],step:['wood',.36],rustle:['leaf',.42],test:['wood',.49,.76],
  snap:['knock',.55],click:['knock',.55],tight:['rope',.37,.79],
  lock:['ratchet',.41],pop:['cork',.46],lean:['rope',.34,1.16],creak:['groan',.36],
  plink:['bubble',.39],chime:['chime',.35],bounce:['cork',.39,.83],
  land:['wood',.41,.77],palm:['hum',.45],hello:['giggle',.45],
  surprise:['oh',.49],puff:['sneeze',.47],flower:['harp',.37],
  wing:['wing',.45],ribbit:['croak',.5],lick:['swish',.43,1.18],
  gulp:['gulp',.46],spit:['bubble',.51,.8],splosh:['water',.46],
  drip:['bubble',.32,1.28],gloop:['bubble',.47,.75],patter:['water',.32,1.14],ting:['ice',.36],
  huff:['sigh',.42,.83],tread:['stone',.34],boing:['whistle',.41,.78],
  shoo:['swish',.44,.73],saved:['giggle',.47],gust:['gust',.41],
  pleat:['leaf',.42,.84],frost:['ice',.36,1.1],mallet:['marimba',.46],
  mason:['stone',.42,1.17],keystone:['knock',.51,.7],prism:['glass',.39,1.16],
  spill:['water',.36,1.22],douse:['bubble',.5,.81],
  tinkle:['glass',.35,1.3],ice:['ice',.41,.8],
  call:['oh',.5,.87],cheer:['cheer12',.5],
};

// Each has a preferred greeting, register and a second inflection on some
// greetings. Keep the sweep small even for the smallest cap.
export const cast={
  red:['oh',1.11,.15,'hum'],brown:['hum',.84],ink:['sigh',.93,.23,'oh'],
  parasol:['giggle',1.04,.32,'oh'],glow:['hum',1.16,.17,'hum'],
  puff:['sneeze',1.22],chanterelle:['giggle',.96],
};
export const warnings={
  wind:'gust',dragonfly:'bug',beetle:'wing',frog:'croak',
  acorn:'knock',rain:'rain',slip:'ratchet',hail:'ice',
  // The new guests also play a cue of their own (guests.js) as they arrive.
  fish:'swish',ladybirds:'bug',frost:'glass',jellyfish:'bubble',honey:'cork',floating:'harp',
};
export const scenery=[
  ['pond','ocean'],['bug','brass'],['croak','chime'],
  ['leaf','whistle'],['bug','leaf'],['ice','glass'],
];

export function surface(s,z){
  const row=s.track.row;
  const kind=row.length>1&&z>row[0].end.z?row[1].kind:row[0]?.kind;
  switch(kind){
    case 'arch':case 'stones':return 'stone';
    case 'rope':return 'rope';
    case 'links':{
      const links=s.def.links??s.def.parts?.[0].links;
      if(links?.some(link=>link==='rope'||link[0]==='rope'))return 'rope';
      break;
    }
    case 'prism':case 'fern':case 'zip':case 'vine':case 'lantern':return 'leaf';
    case 'ice':return 'ice';
    case 'dew':case 'boat':return 'water';
    case 'scales':case 'winder':return 'brass';
  }
  return s.world.map===5?'ice':'wood';
}
