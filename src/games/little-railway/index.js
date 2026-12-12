export default {
  id: 'little-railway',
  title: 'The Little Railway',
  order: 170,
  color: 0x19ba88,
  room: true,
  icon(g, w, h) {
    g.fillStyle='#13483c';g.fillRect(0,0,w,h);
    g.fillStyle='#ffdc83';g.fillRect(.22*w,.45*h,.56*w,.2*h);
    g.fillRect(.56*w,.26*h,.21*w,.25*h);g.fillRect(.27*w,.32*h,.09*w,.19*h);
    for(const x of [.34,.65]){
      g.beginPath();g.arc(w*x,.68*h,w*.09,0,Math.PI*2);g.fillStyle='#c04e38';g.fill();
    }
  },
  load: () => import('./game.js')
};
