// Shared by the painted bank and the two real runners rooted in it.
// x and t are the lateral fraction and the distance up to the shore.
export function meadowPoint(x,t,size,water) {
  const {sin,cos,abs,max}=Math;
  const edge=max(0,abs(x)-.19);
  const bank=sin(t*3.14159)*(.073+edge*(.24+.14*sin(14*t+23*x)));
  const f=t+bank+.016*sin(24*x+5*t)*sin(t*3.14159);
  const beach=water-.022+.018*cos(23*x)+.008*sin(54*x);
  return [x*size.x,-.54*size.y*(1-f)+beach*f,-.024-t*(1.01+.12*sin(12*x+2*t))];
}
