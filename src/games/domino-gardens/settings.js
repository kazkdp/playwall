// Distances in metres, time in seconds. One pitch is the nominal centre spacing.
export const LIMIT = { tiles: 1100, timber: 400, metal: 180, voices: 10, seeds: 5, path: 108 };
export const pitch = .049, ballRadius = .044;
export const paint = {
  spiral: 0xf33138, bridge: 0x178afa, pyramid: 0xffbf0a, tree: 0x67bc32,
  helix: 0x9042dc, wall: 0xff6515, fan: 0x10bfc1, root: 0x45ad3a,
  gold: 0xffba31, honey: 0xe89c53, maple: 0xffca85, oak: 0xb46534
};
export const spectrum = [paint.spiral,paint.wall,paint.pyramid,paint.tree,paint.fan,paint.bridge,paint.helix];
export const families = ['spiral','bridge','pyramid','tree','helix','wall','fan'];
export const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x));
export const smooth = x => (x=clamp(x),x*x*(3-2*x));
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export function random(seed) {
  return () => ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
export function handForRound(round, area) {
  const decks = [
    ['spiral','helix','pyramid'], ['bridge','wall','tree','fan','spiral'],
    ['fan','pyramid','helix','bridge','wall'], ['tree','spiral','wall','helix','bridge']
  ];
  if (!round) return decks[0].slice(0,area<2 ? 2 : 3);
  const cards=decks[1+(round-1)%3].slice();
  if(round>3) cards.push(...cards.splice(0,round%5));
  return cards.slice(0, area<1.6 ? 2 : area<3 ? 3 : area<6 ? 4 : LIMIT.seeds);
}
