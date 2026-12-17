// Depth, centre and half width in miniature metres. Keep the courier's
// berth fixed. The river slips behind the left shoulder after the arch.
export const INLET=.82, BERTH=3.9, BRIDGE=7.32, EXIT=11.7;
// The masonry and its broken reflection use the same profile.
export const ARCH_RADIUS=.91, SPRING_LINE=.08, ARCH_RISE=.44;
export const DECK=.65, DECK_DROP=.19;
export const archHeight=t=>SPRING_LINE+ARCH_RISE*Math.sqrt(Math.max(0,1-t*t));

const sections=[
  // Enter laterally from behind the near meadow. Retain the original
  // station before the berth so the voyage and its tangents stay fixed.
  [INLET,-5.28,1.65],[1.37,-2.53,1.92],[2.12,-.52,1.73],
  [2.8,.73,1.76],[BERTH,1.54,1.51],
  [4.6,1.07,1.37],[5.8,-.59,1.34],[6.46,-.25,1.04],
  [BRIDGE,.38,.79],[8.1,.46,.86],[9.1,-.31,.96],
  [10.3,-2.29,.89],[EXIT,-3.61,.79],[13,-3.84,.77],
];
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

// Invert a short arc-length table so lateral travel through the tight
// bend doesn't make the hull accelerate. Fit once per wall, no frame work
// beyond the binary search. Distances respect the scenery's XZ scale.
export function sailingDepth(metric) {
  const n=160,step=(EXIT-BERTH)/n,distances=new Float32Array(n+1);
  let last=course(BERTH).x;
  for(let i=1;i<=n;i++) {
    const x=course(BERTH+i*step).x;
    distances[i]=distances[i-1]+Math.hypot((x-last)*metric.x,step*metric.z);
    last=x;
  }
  return u=>{
    const d=u*distances[n];
    let a=0,b=n;
    while(b-a>1) {
      const m=(a+b)>>1;
      if(d<distances[m]) b=m;
      else a=m;
    }
    return BERTH+step*(a+(d-distances[a])/(distances[b]-distances[a]));
  };
}
