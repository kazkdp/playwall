// Profiles in radii, from the turned foot to the inside of the lip. The same
// dimensions drive the shell, liquid, rolling support and fracture surfaces.
export const profiles = [
  [[.78,-2.16],[.96,-2.12],[1,-2],[1,.47],[.94,.73],[.53,1.17],[.44,1.32],[.42,1.89],[.51,1.94],[.5,2.06],[.35,2.08],[.34,1.9]],
  [[.68,-1.57],[.91,-1.46],[1,-1.18],[.98,.29],[.87,.63],[.53,.96],[.48,1.24],[.57,1.28],[.55,1.46],[.41,1.46],[.4,1.28]],
  [[.79,-1.24],[.96,-1.19],[1,-1.04],[1,.72],[.97,.82],[.83,.94],[.84,1.04],[.91,1.06],[.9,1.16],[.74,1.16],[.75,1.03]],
  [[.79,-1.56],[.95,-1.51],[1,-1.39],[1,.59],[.96,.76],[.81,.94],[.64,1.05],[.62,1.26],[.71,1.29],[.71,1.4],[.54,1.43],[.54,1.26]],
  [[.71,-2.41],[.92,-2.36],[1,-2.21],[.97,-1.56],[.85,-.87],[.84,-.38],[.96,.32],[.92,.61],[.55,1.17],[.41,1.46],[.34,2.04],[.46,2.1],[.45,2.23],[.28,2.24],[.28,2.08]],
  [[.8,-1.51],[.96,-1.45],[1,-1.32],[1,.5],[.96,.61],[.57,.85],[.51,.94],[.51,1.2],[.62,1.26],[.61,1.36],[.46,1.37],[.45,1.2]],
  [[.54,-1.22],[.71,-1.17],[.94,-.91],[1,-.58],[.98,-.21],[.84,.17],[.57,.44],[.38,.57],[.36,.92],[.48,.96],[.47,1.1],[.33,1.11],[.32,.96]],
];

// Approximate wall gauge (mm), axial centre of mass in radii relative
// to the belly, and rolling resistance. Positive balance favours the neck.
function vessel(shape, cap, inertia, retention, wobble, gauge, balance, drag, contents, count=0, size=0) {
  return {shape, cap, inertia, retention, wobble, gauge, balance, drag, contents, count, size};
}
export const bottles = {
  bottle:  vessel(0,0xbf6b33,.72,.91,.018,2.1,-.33,.40,'water'),
  flask:   vessel(1,0x7e45c9,.52,.83,.107,2.8,.21,.67,'water'),
  beads:   vessel(2,0xf19328,.55,.93,.026,2.7,-.08,.43,'bead'),
  honey:   vessel(2,0xffb51c,.69,.79,.049,2.4,-.28,.82,'honey'),
  marbles: vessel(3,0x02aaa6,.51,.89,.063,2.6,-.19,.44,'marble',9,.0215),
  soda:    vessel(4,0xec3254,.63,.96,.035,1.4,.13,.32,'fizz'),
  dice:    vessel(5,0x3152c4,.43,.78,.124,3.0,-.32,.66,'die',6,.015),
  spring:  vessel(6,0x92ca26,.39,.84,.15,3.2,.09,.76,'ball',5,.024),
};

// A single pair of meshes per profile repeats around the axis. The mating
// edges share an offset, even where the glass narrows into the neck.
export const sectors=5;
export function shardCentre(shape,upper) {
  const p=profiles[shape];
  return ((upper ? p.at(-2)[1]:p[0][1])-.39)*.5;
}
