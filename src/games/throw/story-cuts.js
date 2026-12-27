// Paper patterns for the first spread. Each drawing uses a 200-unit square.
// Parts overlap at their hinges, so a wing can close without exposing a gap.
const pearl = '#fff7d8';
function eyes(dot, x, y, size=4) {
  dot(x,y,size);
  dot(x+1,y-1,size*.35,pearl);
}

// Right wing patterns, reflected about the spine. The wrist, trailing edge
// and wingbeat are specific to the animal.
const wings = {
  rhamphorhynchus: [5, 'M3 -27L49 -53 99 9 52 -6 25 7 4 12Z',
    'M4 -26L49 -53 43 -22 99 9 52 -6Z','M4 12L43 -22 52 -6 25 7Z','M48 -46L81 -7 50 -33Z'],
  pterodactyl: [4, 'M2 -24L30 -10 59 -44 100 13 53 7 12 48 4 30Z',
    'M2 -24L30 -10 59 -44 53 7 7 31Z','M59 -44L100 13 53 7 12 48 27 1Z','M20 9L52 -31 30 12Z'],
  peregrine: [8, 'M3 -23L42 -47 76 -17 97 49 69 24 78 48 52 27 10 10Z',
    'M3 -23L42 -47 76 -17 42 -16Z','M42 -47L97 49 42 -16 10 10Z M38 21L59 -4 69 6 52 27Z',
    'M38 18L56 -9 60 -4 45 23Z M62 19L70 7 74 14 70 24Z'],
  comet: [6, 'M4 -36L43 -53 95 25 46 -4 7 2Z',
    'M4 -36L43 -53 46 -4Z','M43 -53L95 25 57 -8Z','M6 -24L45 -12 63 2 9 -13Z'],
  swallow: [10, 'M6 -19L38 -50 96 -64 59 -18 37 4 4 13Z',
    'M6 -19L38 -50 96 -64 45 -30Z','M4 13L45 -30 96 -64 37 4Z','M23 -9L57 -32 37 -11Z'],
  bat: [7, 'M4 -15L49 -60 85 -46 100 8Q73 -5 63 20Q42 8 28 37L5 24Z',
    'M4 -15L49 -60 28 37Z M49 -60L85 -46 100 8Z','M4 -15L28 37 4 24Z M49 -60L63 20 100 8Z',
    'M46 -53L63 20 52 -37 98 6Z'],
  manta: [3.8, 'M4 -36L51 -26 99 32 48 14 8 31Z',
    'M4 -36L51 -26 99 32 48 -3Z','M8 31L48 -3 99 32 48 14Z','M17 -19L40 -14 60 3 36 -7Z'],
  kiteRay: [4.8, 'M3 -39L64 -26 98 10 46 1 8 9Z',
    'M3 -39L64 -26 46 1Z','M64 -26L98 10 46 1 8 9Z','M14 -28L56 -19 74 -5 54 -12Z'],
  butterfly: [9, 'M0 -5L49 -58 94 -64 82 -9 57 6 72 28 46 69 11 54Z',
    'M0 -5L49 -58 94 -64 57 6Z M0 1L72 28 11 54Z','M94 -64L82 -9 57 6Z M11 54L72 28 46 69Z',
    'M32 -15L62 -43 74 -39 61 -17Z M23 33L41 19 54 35 39 47Z'],
  luna: [6, 'M0 -16L73 -64 92 -21 66 3 62 34 39 23 20 94 19 36 0 15Z',
    'M0 -16L73 -64 66 3Z M0 15L62 34 39 23 20 94Z','M73 -64L92 -21 66 3Z M8 2L62 34 66 3Z',
    'M58 -42Q35 -14 66 -17Q23 -5 58 -42 M19 15L32 12 43 25Z'],
  orchid: [7, 'M0 -15L35 -63 83 -52 92 -24 53 6 73 35 48 76 17 58 0 20Z',
    'M0 -15L35 -63 83 -52 0 5Z M0 5L73 35 17 58Z','M0 5L92 -24 53 6Z M17 58L73 35 48 76Z',
    'M23 -20L58 -45 75 -31 58 -13Z M25 29L45 20 57 38 41 52Z'],
};

function winged(kind) {
  return (part,{cut,dot,fill})=>{
    const [hz,...pattern]=wings[kind];
    const ray=kind==='manta'||kind==='kiteRay', kite=kind==='kiteRay';
    const moth=['orchid','luna','butterfly'].includes(kind);
    const tail={
      comet:'M-10 -6L-33 96 0 39 33 96 10 -6Z',
      swallow:'M-9 3L-49 69 0 35 49 69 9 3Z',
      peregrine:'M-9 0L-26 67 0 75 26 67 9 0Z',
      rhamphorhynchus:'M-6 1L-3 58 -15 73 0 97 15 73 3 58 6 1Z',
      manta:'M-7 7Q-3 39 19 61L5 93 27 61 5 7Z',
      kiteRay:'M-5 -5L11 28 -8 58 -9 77 7 95 22 83 1 70 1 60 23 27 5 -5Z',
    }[kind];
    if(tail) part([0,44,120],[0,6],(t,e)=>[.23*e*Math.sin(4*t-.7)],()=>{
      cut(kite?3:0,tail,'M0 0L0 97 -49 69Z','M0 0L33 96 0 75Z','M-15 74L0 68 15 74 0 79Z');
    });
    for(const s of [-1,1]) {
      part([s*50,0,206],[s*5,-8],(t,e)=>{
        const beat=Math.sin(hz*t);
        return [s*e*beat*(ray ? .16 : .09),0,0,1-e*(moth ? .7 : ray ? .25 : .47)*(.5-.5*beat)];
      },g=>{
        g.scale(s,1);
        cut(kite?(s<0?1:2):0,...pattern);
        if(kind==='orchid') dot(55,-28,8);
      });
    }
    part([0,-11,172],[0,0],null,()=>{
      if(moth){
        cut(0,'M0 -39L9 -24 4 17 0 46 -5 16 -9 -24Z','M0 -39V46L-9 -24Z');
        fill('M0 -30L-26 -61 -5 -26 5 -26 26 -61Z','#442239');
      } else if(ray){
        cut(0,kite?'M0 -83L21 -44 14 -7 0 12 -14 -7 -21 -44Z':'M-26 -56L0 -41 26 -56 23 0 0 36 -23 0Z',
          'M0 -83L0 32 -29 -5Z','M0 -12L26 -46 23 0 0 36Z','M-16 -24L0 -19 16 -24 0 -12Z');
        for(const s of [-1,1]) dot(s*11,-38,3.5);
      } else if(kind==='bat'){
        cut(0,'M-18 -48L0 -30 18 -48 14 -15 21 10 0 53 -21 10 -14 -15Z',
          'M-18 -48L0 -30 0 53 -21 10Z','M-20 -11L0 1 20 -11 0 23Z');
        dot(-7,-16,3);dot(7,-16,3);
      } else {
        const long=kind==='pterodactyl'||kind==='rhamphorhynchus';
        cut(0,long?'M0 -86L16 -23 10 9 0 35 -10 9 -16 -23Z':'M0 -67L14 -45 18 -12 0 37 -18 -12 -14 -45Z',
          'M0 -86V37L-18 -12Z','M-17 -19L0 0 17 -19 0 37Z','M-14 -28L0 -18 14 -28 0 -12Z');
        if(kind==='pterodactyl') cut(0,'M-5 -38L0 5 5 -38 0 -51Z','M0 -51L0 5 5 -38Z');
        for(const s of [-1,1]) dot(6*s,-38,3.2);
      }
    });
  };
}

// Swimmers in profile. Their tail stock sits inside the body crease.
function swimmer(kind) {
  return (part,{cut,dot})=>{
    const sail=kind==='sailfish', shark=kind==='thresher', fan=kind==='betta';
    if(sail) part([-9,-34,109],[-7,-7],(t,e)=>[0,0,0,1,1-.36*e*(.5+.5*Math.sin(7*t))],()=>{
      cut(0,'M-60 0L-44 -44 -14 -65 22 -73 34 -25 29 0Z',
        'M-46 -48L15 -6 -11 -67Z M-4 -71L15 -6 22 -73Z','M-60 0L-44 -44 15 -6Z M15 -6L22 -73 35 -23Z',
        'M-37 -48L15 -6 -32 -52Z M-11 -66L15 -6 -5 -66Z');
    });
    if(shark) part([11,-26,70],[0,0],null,()=>{
      cut(0,'M-14 -10L-7 -53 36 -8Z','M-7 -53L4 -15 36 -8Z');
    });
    part([-59,0,180],[-35,1],(t,e)=>[e*Math.sin(7*t)*(shark ? .22 : .32),0,0,1-e*.23*(1-Math.cos(7*t))],()=>{
      if(shark) cut(0,'M-25 -6L-59 -55 -96 -82 -66 -36 -52 -2 -67 29 -36 11 -22 8Z',
        'M-25 -6L-59 -55 -96 -82 -39 0Z','M-52 -2L-25 -6 -67 29Z');
      else if(sail) cut(0,'M-31 -6L-91 -46 -59 1 -91 45 -31 8Z','M-31 -6L-91 -46 -59 1Z','M-59 1L-91 45 -31 8Z');
      else cut(0,fan?'M-7 0L-42 -53 -79 -67 -68 -40 -98 -39 -93 4 -73 48 -31 70 -6 32Z':'M-19 2L-83 -59 -77 -17 -97 4 -73 15 -84 60 -18 18Z',
        'M-9 8L-97 -38 -74 -62Z M-9 8L-91 26 -73 48Z','M-9 8L-99 8 -86 -14Z M-9 8L-47 70 -16 65Z',
        'M-16 9L-86 -30 -79 -20Z M-16 9L-74 35 -64 37Z');
    });
    part([22,0,171],[0,0],null,()=>{
      if(shark||sail) {
        cut(0,sail?'M-54 0L-6 -17 39 -21 61 -8 98 -5 59 1 18 19 -21 14Z':'M-48 3L-6 -16 51 -19 94 1 59 18 16 24Z',
          'M-49 2L53 -25 94 1 35 -5Z','M-47 2L94 1 32 31Z',
          'M29 -12L35 10 39 11Z M36 -13L43 9 46 9Z M43 -14L50 7 53 7Z');
        eyes(dot,sail?47:62,-5,3.8);
      } else {
        cut(0,fan?'M-27 9L-23 -19 -42 -71 -13 -65 19 -35 61 -28 94 2 66 14 63 54 38 29 -12 49Z':
          'M-42 5L-13 -24 -17 -59 25 -34 69 -26 92 6 62 30 2 41Z',
          'M-42 5L-42 -71 40 -42 7 -3 92 6Z','M-42 5L24 11 10 52Z M39 -32L62 30 29 44Z',
          'M-9 -29L7 -22 25 30 12 35Z M52 11L74 8 64 16Z');
        eyes(dot,62,-7,5);
      }
    });
    part([4,20,88],[22,4],(t,e)=>[.34*e*Math.sin(t*8)],()=>{
      cut(0,shark?'M24 4L-21 54 -6 13Z':'M24 0L-22 20 -30 42 8 23Z','M24 0L-30 42 -22 20Z','M24 0L-21 54 8 23Z');
    });
  };
}

// Rotate each successive fold about the moving end of the previous one.
// Adjacent segments meet at exactly the same point throughout the ripple.
function spine(dragon) {
  return (part,{cut,dot})=>{
    const joints=dragon?[[49,-31],[14,-9],[-35,-17],[-49,34]]:[[58,0],[14,-9],[-29,10],[-62,-7]];
    function bend(i){
      return (t,e)=>{
        let dx=0,dy=0,a=0;
        for(let j=0;j<=i;j++){
          a=e*(dragon ? .17 : .24)*Math.sin(5*t-j*1.45);
          if(j===i) break;
          const x=joints[j+1][0]-joints[j][0], y=joints[j+1][1]-joints[j][1];
          dx+=(Math.cos(a)-1)*x-Math.sin(a)*y;
          dy+=Math.sin(a)*x+(Math.cos(a)-1)*y;
        }
        return [a,dx,dy];
      };
    }
    if(dragon){
      part([14,55,181],joints[3],bend(3),()=>{
        cut(3,'M-67 25L-38 19 -12 43 22 45 60 24 47 44 94 49 59 60 77 76 26 63 -11 76 -56 58Z',
          'M-67 25L-38 19 0 57 94 49 22 45Z','M-56 58L0 57 59 60 -11 76Z','M27 52L60 40 48 50 80 50 35 56Z');
      });
      part([-49,4,112],joints[2],bend(2),()=>{
        cut(2,'M-17 -27L-69 -39 -58 -21 -85 -6 -64 -2 -73 23 -47 49 -26 29 -39 9 -16 -4Z',
          'M-69 -39L-48 1 -26 29 -39 9 -16 -4Z','M-73 23L-48 1 -47 49Z','M-52 -19L-60 6 -49 17Z');
      });
      part([6,-22,126],joints[1],bend(1),()=>{
        cut(1,'M61 -25L26 4 -12 9 -48 -21 -28 -20 -32 -44 0 -26 18 -37 22 -23 48 -48Z',
          'M-32 -44L2 -8 48 -48 22 -23 0 -26Z','M-48 -21L2 -8 61 -25 26 4 -12 9Z',
          'M-13 -20L-4 -15 -9 -9Z M4 -18L15 -21 11 -14Z');
      });
      part([55,-42,103],joints[0],bend(0),()=>{
        cut(0,'M29 -26L52 -52 26 -84 63 -63 78 -67 74 -50 98 -36 87 -23 64 -25 48 -11Z',
          'M26 -84L63 -63 98 -36 55 -40Z','M29 -26L55 -40 87 -23 48 -11Z','M50 -50L77 -55 71 -48Z');
        eyes(dot,66,-44);dot(88,-36,2);
      });
    } else {
      part([-73,-6,73],joints[3],bend(3),()=>{
        cut(3,'M-52 -15L-82 -22 -99 6 -78 -5 -57 7Z','M-99 6L-82 -22 -52 -15Z');
      });
      part([-44,-1,86],joints[2],bend(2),()=>{
        cut(2,'M-71 -16L-52 -25 -47 -11 -30 -9 -19 9 -32 24 -54 5 -68 4Z',
          'M-68 -10L-34 9 -19 9 -49 -28Z','M-68 4L-32 24 -34 9Z');
      });
      part([-8,1,93],joints[1],bend(1),()=>{
        cut(1,'M-40 1L-27 -13 -18 -4 -9 -26 0 -17 13 -33 26 -7 11 8 -30 21Z',
          'M-40 1L-9 -26 26 -7 -21 9Z','M-30 21L-21 9 26 -7Z','M-10 5L-19 -8 0 1Z');
      });
      part([54,-4,112],joints[0],bend(0),()=>{
        cut(0,'M4 -17L33 -21 11 -47 48 -32 73 -25 95 -3 73 14 48 12 33 36 24 9 9 5Z',
          'M11 -47L95 -3 41 -6 4 -17Z','M24 9L41 -6 95 -3 33 36Z','M41 -8L47 6 53 -10Z');
        eyes(dot,69,-9);
      });
    }
  };
}

function hare(part,{cut,dot}){
  for(const s of [-1,1]) {
    part([26,-48,124],[36,-15],(t,e)=>[s*.25*e*Math.sin(8*t+s)],g=>{
      g.translate(36,-15);g.rotate(s*.31);
      cut(0,'M0 6L-16 -38 -10 -78 6 -46 10 1Z','M0 6L-10 -78 6 -46Z','M3 -7L-11 -59 -7 -25Z');
    });
  }
  part([0,21,210],[0,0],null,()=>{
    cut(0,'M-56 9L-88 -12 -95 14 -71 31Z','M-88 -12L-71 31 -95 14Z');
    cut(0,'M-77 18L-55 -21 -20 -32 22 -12 46 35 71 47 79 60 35 60 15 41 -32 46 -60 61Z',
      'M-77 18L-20 -32 22 -12 14 14Z','M-77 18L14 14 35 60 -60 61Z','M-4 -8L22 -12 46 35 16 21Z');
    cut(0,'M8 -10L31 -38 63 -39 91 -9 74 10 37 13Z',
      'M8 -10L31 -38 91 -9 36 -12Z','M8 -10L36 -12 74 10 37 13Z');
    eyes(dot,59,-16);dot(88,-8,3);
  });
  part([-31,32,108],[-38,16],(t,e)=>[e*.34*Math.sin(10*t)],()=>{
    cut(0,'M-67 18L-38 -7 -13 18 -24 40 4 54 6 62 -59 62Z',
      'M-38 -7L-13 18 -59 62Z','M-67 18L-38 -7 -59 62Z');
  });
}

function hummingbird(part,{cut,dot}){
  function wing(){
    cut(0,'M-5 12L-61 -82 -12 -57 3 -20Z','M-5 12L-61 -82 -12 -57Z','M-5 12L-34 -48 3 -20Z',
      'M-20 -45L-12 -40 -6 -12Z');
  }
  part([-24,-30,124],[-5,6],(t,e)=>[.6+e*.28*Math.sin(17*t),0,0,1,1-.58*e*(1+Math.sin(t*17))],wing);
  part([0,12,214],[0,0],null,()=>{
    cut(0,'M-95 50L-49 11 -21 -2 14 -11 24 -31 44 -31 53 -20 98 -33 54 -12 30 14 -11 32 -40 27 -76 66 -69 42Z',
      'M-95 50L-21 -2 44 -31 10 8Z','M-76 66L10 8 54 -12 9 33Z','M16 -5L45 -14 27 9Z');
    eyes(dot,36,-19,3.5);
  });
  part([-24,-30,124],[-5,6],(t,e)=>[-.22+.22*e*Math.sin(17*t),0,0,1,1-.72*e*(1+Math.sin(17*t-.7))],wing);
}

function dragonfly(part,{cut,dot}){
  for(const side of [-1,1]) for(const y of [-1,1]) {
    part([side*46,y*24,117],[side*4,-4],(t,e)=>[side*y*.23*e*Math.sin(14*t+y),0,0,1-.36*e*(1+Math.sin(t*14))],g=>{
      g.translate(0,-5);g.scale(side,y);
      cut(0,'M3 0L72 14 94 33 79 40 21 21Z','M3 0L72 14 94 33Z','M3 0L79 40 21 21Z','M48 19L77 23 84 32Z');
    });
  }
  part([0,11,189],[0,0],null,()=>{
    cut(0,'M-12 -53L0 -67 12 -53 8 -31 13 -15 0 94 -13 -15 -8 -31Z',
      'M0 -67L12 -53 0 94Z','M-13 -15L0 -25 13 -15 0 1Z','M-8 16H8V23H-8Z M-6 37H6V43H-6Z');
    dot(-7,-51,4);dot(7,-51,4);
  });
}

function swimmerArms(jelly){
  return (part,{cut,dot})=>{
    for(const i of [-1,0,1]){
      const x=i*(jelly?31:14);
      part([x,42,126],[x,0],(t,e)=>[e*.23*Math.sin(7*t+i)-i*.14,0,0,1,1-e*.18*(1+Math.cos(6*t+i))],g=>{
        g.translate(x,0);
        cut(0,'M-9 -12L-4 22 -18 53 2 89 -8 52 9 24 8 -12Z','M0 0L-14 50 2 89 9 24Z');
      });
    }
    part([0,-31,183],[0,0],(t,e)=>[0,0,0,1+e*.11*Math.sin(6*t),1-e*.1*Math.sin(6*t)],()=>{
      if(jelly) cut(0,'M-80 -2L-52 -54 -14 -73 28 -66 63 -37 79 3 47 -4 24 11 0 1 -25 12 -54 -3Z',
        'M-80 -2L-14 -73 28 -66 -25 12Z M28 -66L47 -4 79 3Z','M-52 -54L-25 12 -14 -73Z M28 -66L24 11 47 -4Z',
        'M-51 -31L-25 -58 -30 -39Z');
      else cut(0,'M0 -92L53 -31 61 -2 28 -15 21 17 -21 17 -28 -15 -61 -2 -53 -31Z',
        'M0 -92L0 16 -28 -15Z M0 -92L53 -31 61 -2Z','M0 -92L-53 -31 -61 -2Z M0 -92L28 -15 0 16Z',
        'M-16 -37L0 -50 16 -37 0 -42Z');
      const y=jelly?-16:3;
      for(const s of [-1,1]) eyes(dot,s*12,y,3.5);
    });
  };
}

export const storyCuts = {
  ...Object.fromEntries(Object.keys(wings).map(kind=>[kind,winged(kind)])),
  sailfish:swimmer('sailfish'), thresher:swimmer('thresher'),
  goldfish:swimmer('goldfish'), betta:swimmer('betta'),
  dragon:spine(true), oarfish:spine(false),
  jellyfish:swimmerArms(true), squid:swimmerArms(false),
  hare, hummingbird, dragonfly,
};
