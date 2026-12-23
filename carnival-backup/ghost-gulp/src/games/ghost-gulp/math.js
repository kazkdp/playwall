export const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
export const smooth=t=>(t=clamp(t),t*t*(3-2*t));
export const mix=(a,b,t)=>a+(b-a)*t;
