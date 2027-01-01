// Edges: material, first and last node. Both docks stay at the surveyed sill.
// Only interior nodes vary. 'hand' is a deliberate gap, never a piece.
// A `rope` is pulled off its reel (rope.js),
// `wheels` turn on the spot (wheels.js), a `vine` swings (vine.js) and `links`
// snap together in any order (links.js).
// `trouble` is what goes wrong on the way over (incidents.js).
// Every kind of crossing comes once before any comes back, so a short visit
// sees them all (Kas, 2027-01-01). The others are new designs of those kinds.
export const levels=[
  ['The Fallen Log','red',[[0,0],[1,0]],[['log',0,1]]],
  ['The Rope Walk','red puff red',[[0,0],[1/3,0],[2/3,0],[1,0]],
    [['link',0,1],['link',1,2],['link',2,3]],{links:['rope','shell','rope'],trouble:'wind'}],
  ['Acorn Scales','ink red ink',[[0,0],[.14,.24],[1,0]],[['cup',0,1],['ladder',1,2]],{scales:true,count:6}],
  ['The Toadstool Steps','red puff chanterelle',[[0,0],[1,0]],[['stones',0,1]],{stones:true}],
  ['The Curled Fern','red puff chanterelle',[[0,0],[1,0]],[['frond',0,1]],{fern:true,trouble:'dragonfly'}],
  ['The Leaf Lift','red chanterelle puff',[[0,0],[1,0]],[['zip',0,1]],{zip:true,count:9}],
  ['The Long Rope','red chanterelle puff',[[0,0],[1,0]],[['rope',0,1]],{rope:true}],
  ['The Peacock Fan','red chanterelle parasol',[[0,0],[1,0]],[['fan',0,1]],{fan:true,trouble:'hail'}],
  ['Lilies and a Helping Hand','red puff red chanterelle',[[0,0],[.44,0],[.56,0],[1,0]],
    [['petals',0,1],['hand',1,2],['petals',2,3]],{wheels:{looks:['lily','lily']}}],
  ['The Snail Winder','red puff brown',[[0,0],[1,0]],[['mat',0,1]],{winder:true}],
  ['The Drawbridge','red chanterelle puff',[[0,0],[1,0]],[['draw',0,1]],{draw:true,trouble:'beetle'}],
  ['The Shell Ferry','red parasol puff',[[0,0],[1,0]],[['ferry',0,1]],{boat:true,count:9}],
  ['The Walnut Cradle','red puff chanterelle red',[[0,0],[1,0]],[['swing',0,1]],{vine:{look:'walnut'},count:9}],
  ['The Flower Wheel','brown red puff',[[0,0],[1,0]],[['petals',0,1]],{wheels:{looks:['daisy','daisy','daisy']},trouble:'frog'}],
  // Six units wide. Three, two and one fit exactly. Another two hangs slack.
  ['Short and Long','red chanterelle red',[[0,0],[.25,0],[.5,0],[.75,0],[1,0]],
    [['link',0,1],['link',1,2],['link',2,3],['link',3,4]],
    {links:[['cane',1],['rope',3],['shell',2],['rope',2]],units:6}],
  ['The Starfish Steps','red parasol puff',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['starfish','starfish','starfish']}}],
  ['The Vine Swing','glow red puff',[[0,0],[1,0]],[['swing',0,1]],{vine:{look:'pod'},count:9}],
  ['The Pine Cone Turn','brown red chanterelle',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['cone','cone','cone']},trouble:'acorn'}],
  ['The Great Migration','red parasol ink glow brown puff chanterelle',[[0,0],[.25,0],[.5,0],[.75,0],[1,0]],
    [['link',0,1],['link',1,2],['link',2,3],['link',3,4]],{links:['log','bloom','bloom','log'],trouble:'dragonfly',count:20}],
  ['The Toadstool Turn','puff glow red chanterelle',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['toadstool','toadstool','toadstool']},trouble:'slip'}],
  ['The Two Bells','ink glow',[[0,0],[.42,0],[.58,0],[1,0]],
    [['swing',0,1],['ledge',1,2],['swing',2,3]],{vine:{look:'bell'},count:6}],
  ['The Moth Garden','glow puff parasol',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['moth','moth','moth'],geared:true}}],
  ['Moon Garden','glow ink',[[0,0],[1/3,0],[2/3,0],[1,0]],
    [['link',0,1],['link',1,2],['link',2,3]],{links:['log','bloom','log'],trouble:'rain'}],
  ['The Blue Poppies','puff red chanterelle',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['poppy','poppy','poppy'],geared:true},trouble:'wind'}],
  ['Riding the Breeze','parasol puff parasol',[[0,0],[1,0]],[['swing',0,1]],{vine:{look:'puff'},count:9}],
  ['The Honeycomb Walk','brown chanterelle red',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['comb','comb','comb']}}],
  // Seven units to choose from for a gap of six.
  ['The Patchwork Path','ink red chanterelle brown',[[0,0],[.25,0],[.5,0],[.75,0],[1,0]],
    [['link',0,1],['link',1,2],['link',2,3],['link',3,4]],
    {links:[['bloom',2],['log',2],['cane',1],['shell',2]],units:6,trouble:'dragonfly'}],
  ['The Rolling Logs','glow brown chanterelle',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['log','log','log'],roll:true}}],
  ['The Crystal Slices','ink glow red',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['geode','geode','geode']}}],
  ['A Thousand Wishes','red parasol ink puff glow chanterelle brown',[[0,0],[1,0]],[['petals',0,1]],
    {wheels:{looks:['daisy','geode','lily','comb','moth']},count:16}],
].map(([name,cast,nodes,edges,rules])=>({name,cast:cast.split(' '),nodes,edges,count:12,...rules}));
export const species={
  red:{speed:.238,mass:1,stride:.052}, brown:{speed:.177,mass:2.3,stride:.044},
  ink:{speed:.211,mass:.92,stride:.051}, glow:{speed:.204,mass:.82,stride:.048},
  parasol:{speed:.198,mass:.7,stride:.057},
  puff:{speed:.185,mass:.85,stride:.036},
  chanterelle:{speed:.243,mass:.91,stride:.061},
};
