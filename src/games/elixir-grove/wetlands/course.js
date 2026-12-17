// All coordinates here are in the same miniature metres as the hull.
// Depth, centre, half width. The skiff never needs a second return lane.
const sections=[
  [0,-.62,1.76],[1.65,-.38,1.45],[2.8,.76,1.70],[3.9,1.54,1.45],
  [5.2,1.24,1.52],[7,-.81,1.65],[8.8,-1.01,1.47],[10.4,.18,1.15],
  [12,.56,1.04],[14,.12,1.28],[17,-1.66,1.7],[22,1.33,1.45],
  [28,2,1.86],[40,-3,2.7],
];
export const BERTH=3.9, BRIDGE=12;
export function course(d) {
  let i=1;
  while(i<sections.length-1 && d>sections[i][0]) i++;
  const a=sections[i-1],b=sections[i],p=sections[Math.max(0,i-2)],q=sections[Math.min(sections.length-1,i+1)];
  const span=b[0]-a[0],t=(d-a[0])/span;
  function cubic(k) {
    const m=span*(b[k]-p[k])/(b[0]-p[0]),n=span*(q[k]-a[k])/(q[0]-a[0]);
    return a[k]+t*((b[k]-a[k])*t*(3-2*t)+(1-t)*(m*(1-t)-n*t));
  }
  return {x:cubic(1),width:cubic(2)};
}
