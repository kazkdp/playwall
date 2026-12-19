// Ribbon Run. x/y are fractions of the playable window. Negative z
// measures sky pilot depth, positive z a fraction of the available room.
// Normals point along the timed lap. The same apertures work in reverse.
const layout=[
  // Launch, roll left, draw the high bow across the room.
  [ 0,    0,   -.255, [0,0,-1],        .154],
  [-.06, .03, -.46,  [-.38,.11,-1],   .119],
  [-.34, .04, -.657, [-1.2,.04,-.80], .135],
  [-.55, .04, -.711, [-1,.36,.53],    .123],
  [-.56, .45,  .44,  [ .57,.21,1],    .139],
  [ .28, .52,  .58,  [ .86,-.08,-1],  .138],

  // Dive on the right, curl under the launch line, sweep back out.
  [ .63, .26, -.34,  [ .21,-.25,-1],  .131],
  [ .50,-.05, -.67,  [-.55,-.36,-1],  .121],
  [ .14,-.15, -.90,  [-1,.18,-.44],   .123],
  [-.64,-.43, -.81,  [-.56,-.11,1],   .116],
  [-.37,-.35, -.395, [ .11,.02,1],    .132],
  [-.39,-.27,  .52,  [ .65,.04,1],    .141],

  // A shorter high return, then bank out and across the finish.
  [ .62,-.25,  .77,  [ .71,.22,-1],   .139],
  [ .54, .18, -.23,  [-.22,.44,-1],   .138],
  [ .04, .46, -.475, [-1,.08,-.49],   .117],
  [-.52, .32, -.32,  [-.42,-.24,1],   .127],
  [-.62, .02,  .46,  [ .46,-.12,1],   .142],
  [ .51,-.16,  .56,  [ .43,0,-1],     .148],
];

const rings=layout.map(([x,y,z,normal,radius])=>({x,y,z,normal,radius}));
// Drift in the plane of the hoop so it cannot score a hovering head.
// Amplitude in radii, frequency in Hz, vane speed in radians per second.
rings[8].drift={axis:'up',amp:.30,freq:.27,phase:0};
rings[10].shutter={speed:.91,phase:.62,span:Math.PI};

export const showcase={
  id:'ribbon-run-1',world:0,par2:45,par3:25,rings,
  // One five-note run per sweep. Indices in links are zero-based.
  beads:[3,7,16].map(from=>({from,to:from+1,count:5})),
  shortcuts:[
    {at:9,x:-.27,y:.145,z:-.743,normal:[-.12,.14,1],radius:.081},
  ],
};

export const finishDuration=3.2;
export const clearCore=.36;
