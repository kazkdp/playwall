// x/y are fractions of the playable window. Negative z is sky pilot
// depth, positive z is a fraction of the available room. Indices in
// links are zero-based. A changed layout gets its own record key.
const layout=[
  [ 0,    0,   -.255, [0,0,-1],        .154],
  [-.06, .03, -.46,  [-.38,.11,-1],   .119],
  [-.34, .04, -.657, [-1.2,.04,-.80], .135],
  [-.61, .06, -.725, [-1.1,.80,-.78], .123],
  [-.44, .45, -.84,  [ .76,.80,-.91], .108],
  [ .06, .52, -.90,  [1,-.12,-.69],   .108],
  [ .55, .24, -.825, [ .52,-.21,1],   .111],
  [ .54,-.23, -.61,  [-.04,-.17,1],   .115],
  [ .60,-.29,  .31,  [ .30,.08,1],    .121],
  [1.12, .32,  .69,  [-.24,.53,1],    .142],
  [-.48, .54,  .88,  [-1,-.28,-.61],   .136],
  [-1.22,-.25, .36,  [ .14,-.58,-1],  .135],
];

const rings=layout.map(([x,y,z,normal,radius])=>({x,y,z,normal,radius}));
// Drift in the plane of the hoop so it cannot score a hovering head.
// Amplitude in radii, frequency in Hz, vane speed in radians per second.
rings[5].drift={axis:'up',amp:.33,freq:.27,phase:0};
rings[7].shutter={speed:.91,phase:.62,span:Math.PI};

export const showcase={
  id:'test-track-1',world:0,par2:45,par3:25,rings,
  beads:[
    {from:2,to:3,count:6,rise:.19},
    {from:9,to:10,count:5,rise:.55},
  ],
  shortcuts:[
    {at:6,x:.17,y:-.035,z:-.72,normal:[0,-.29,1],radius:.076},
  ],
};

export const finishDuration=3.2;
export const clearCore=.36;
