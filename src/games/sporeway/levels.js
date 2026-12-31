// Edges: material, first and last node, optional lateral bow (toward
// the outside of the crossing). Heights are relative to the sill.
// 'air' and 'hand' are deliberate gaps, never inventory pieces.
export const levels=[
  ['The Fallen Log','sun','red',[[0,0],[1,0]],[['log',0,1]]],
  ['Two Little Logs','sun','red puff red',[[0,0],[.5,0],[1,0]],[['split',0,1],['split',1,2]]],
  ['The Wooden Arch','autumn','red chanterelle red',[[0,0],[.33,.14],[.67,.14],[1,0]],
    [['arch',0,1,.045],['arch',1,2,-.055],['arch',2,3,.045]]],
  ['The Bark Slide','rain','red puff chanterelle',[[0,.16],[.55,-.07],[1,-.12]],
    [['chute',0,1],['bank',1,2,.16]]],
  ['A Helping Hand','sun','red puff red chanterelle',[[0,0],[.44,0],[.56,0],[1,0]],
    [['split',0,1],['hand',1,2],['split',2,3]]],
  ['The Spring Cap','autumn','red chanterelle puff',[[0,0],[.36,0],[.7,.15],[1,.15]],
    [['spring',0,1],['air',1,2],['split',2,3]]],
  ['The Great Glide','rain','parasol',[[0,.1],[.29,.18],[.76,-.09],[1,-.09]],
    [['ramp',0,1],['air',1,2],['split',2,3]]],
  ['The Little Menace','sun','red puff chanterelle red',[[0,0],[.5,0],[1,0]],
    [['curve',0,1,.08],['split',1,2]],{bird:true}],
  ['The Heavy Packers','autumn','brown red brown',[[0,0],[.27,0],[.72,-.11],[1,-.11]],
    [['split',0,1],['seesaw',1,2],['curve',2,3,.06]]],
  ['The Spiral Tree','autumn','ink red ink',[[0,.21],[.21,.21],[.8,-.14],[1,-.14]],
    [['gate',0,1],['spiral',1,2],['climb',1,2,.25],['split',2,3]]],
  ['Firefly Hollow','night','glow red glow',[[0,-.09],[.37,-.09],[.63,.14],[1,.14]],
    [['split',0,1],['flower',1,2],['arch',2,3,.06]]],
  ['The Great Migration','night','red parasol ink glow brown puff chanterelle',[[0,0],[.22,0],[.43,0],[.77,.09],[1,.09]],
    [['gate',0,1],['curve',1,3,.22],['spring',1,2,-.07],['air',2,3],['arch',3,4],['canopy',1,3,.22]],
    {bird:true,count:20}],
  ['Leapfrog','rain','ink glow',[[0,0],[.25,0],[.75,0],[1,0]],
    [['split',0,1],['split',1,2],['split',2,3]],{relay:true,count:5}],
  ['Chestnut Run','sun','brown glow parasol puff chanterelle',[[0,.08],[.5,.08],[1,-.06]],
    [['curve',0,1,.12],['chute',1,2]],{bird:true}],
  ['Moon Garden','night','glow ink',[[0,-.09],[.23,-.09],[.5,.13],[1,0]],
    [['bank',0,1,.095],['flower',1,2],['chute',2,3]]],
].map(([name,mood,cast,nodes,edges,rules])=>({name,mood,cast:cast.split(' '),nodes,edges,count:12,...rules}));

export const species={
  red:{speed:.238,mass:1,stride:.052}, brown:{speed:.177,mass:2.3,stride:.044},
  ink:{speed:.211,mass:.92,stride:.051}, glow:{speed:.204,mass:.82,stride:.048},
  parasol:{speed:.198,mass:.7,stride:.057},
  puff:{speed:.185,mass:.85,stride:.036},
  chanterelle:{speed:.243,mass:.91,stride:.061},
};
