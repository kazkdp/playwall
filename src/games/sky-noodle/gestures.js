import { Vector3 } from '@iwsdk/core';

// Short-lived, distance-sampled path. Playback uses resampled positions,
// never time spent moving fast. It also stays clear of the face and ring.
export function gestures() {
  const points = Array.from({length:112},()=>new Vector3());
  const trail = Array.from({length:48},()=>new Vector3());
  const fingers = new Float32Array(4);
  let count = 0, began = 0, changed = 0, duration = 0, direction = 1;
  let drawing=false;
  let fingerTravel = 0, fingerStart = -1, hasFingers = false;

  function clear() {
    if (count || duration) {
      for(const p of points) p.set(0,0,0);
      for(const p of trail) p.set(0,0,0);
    }
    count=duration=0; drawing=false;
    fingers.fill(0); fingerStart=-1;
    fingerTravel=0; hasFingers=false;
  }
  function flex(shape,time) {
    const curls = shape?.fingers;
    if(!curls) return false;
    if(time-fingerStart>.75) { fingerStart=time; fingerTravel=0; }
    for(let i=0;i<4;i++) {
      const c=curls[i];
      if(!Number.isFinite(c)) continue;
      const delta = Math.abs(c-fingers[i]);
      if(hasFingers && delta>.039) fingerTravel += Math.min(.21,delta);
      if(!hasFingers || delta>.039) fingers[i]=c;
    }
    hasFingers=true;
    return fingerTravel>1.62;
  }

  function sample(p,t,still,shape) {
    if(flex(shape,t)) return 'wiggle';
    // A hover is an invitation to start drawing. Time the stroke from
    // its first movement and retire abandoned strokes after the dance cue.
    if((count>1 && (t-began>3.85 || t-changed>.56)) || count===points.length) count=0;
    if(!count) { drawing=false; points[0].copy(p); count=1; began=changed=t; return; }
    const d = p.distanceTo(points[count-1]);
    if(d>.165) { clear(); return; }
    if(d>.016) {
      if(count===1) began=t;
      points[count++].copy(p); changed=t;
    }
    else if(still<.37) return;
    if(count<12 || t-began<.41) return;
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
    let travel=0,signed=0,turns=0,sign=0,dxSum=0,dySum=0;
    for(let i=0;i<count;i++) {
      const q=points[i];
      x0=Math.min(x0,q.x); x1=Math.max(x1,q.x);
      y0=Math.min(y0,q.y); y1=Math.max(y1,q.y);
      z0=Math.min(z0,q.z); z1=Math.max(z1,q.z);
      if(!i) continue;
      const prev=points[i-1], dx=q.x-prev.x,dy=q.y-prev.y;
      travel+=q.distanceTo(prev);
      dxSum+=Math.abs(dx); dySum+=Math.abs(dy);
      signed+=(prev.x-points[0].x)*dy-(prev.y-points[0].y)*dx;
      if(Math.abs(dx)>.009) {
        if(sign && sign*dx<0) turns++;
        sign=Math.sign(dx);
      }
    }
    const w=x1-x0, h=y1-y0, depth=z1-z0;
    drawing=travel>.27 && travel>1.28*Math.hypot(w,h,depth);
    if(travel<.305 || Math.max(w,h,depth)<.096) return;
    if(turns>=3 && w>.085 && h<.065 && dySum<dxSum*.48 && t-began<2.9) return 'wave';
    const close = points[0].distanceTo(points[count-1])<Math.min(.073,.34*Math.max(w,h));
    // The waist of a figure eight crosses its start in a new direction.
    // Require a matching tangent before treating that crossing as a loop.
    const a=points[0], b=points[2], c=points[count-3], end=points[count-1];
    const dot=(b.x-a.x)*(end.x-c.x)+(b.y-a.y)*(end.y-c.y);
    const aligned=dot>.43*a.distanceTo(b)*c.distanceTo(end);
    if(close && w>.087 && h>.078 && Math.abs(signed)>.63*w*h) {
      // A notch in the top edge, with one high lobe on each side.
      let left=-1,right=-1,middle=-1;
      for(let i=0;i<count;i++) {
        const {x,y}=points[i], u=(x-x0)/w;
        if(u<.36) left=Math.max(left,y);
        else if(u>.64) right=Math.max(right,y);
        else if(Math.abs(u-.5)<.078) middle=Math.max(middle,y);
      }
      direction=Math.sign(signed);
      if(Math.min(left,right)>middle+.075*h && middle>y0+.42*h) return 'heart';
      if(aligned) return 'loop';
    }
    if(still<.37 || t-changed<.29 || travel<.42 || travel<1.38*Math.max(w,h,depth)) return;
    const factor = Math.min(1.25,.43/Math.max(w,.001),.26/Math.max(h,.001),.19/Math.max(depth,.001));
    let k=1, dist=0;
    for(let i=0;i<trail.length;i++) {
      const length=travel*i/(trail.length-1);
      while(k<count-1 && dist+points[k-1].distanceTo(points[k])<length) {
        dist+=points[k-1].distanceTo(points[k++]);
      }
      const a=points[k-1],b=points[k];
      const q=trail[i].lerpVectors(a,b,Math.min(1,(length-dist)/a.distanceTo(b)));
      q.set((q.x-(x1+x0)*.5)*factor,(q.y-(y1+y0)*.5)*factor,(q.z-(z1+z0)*.5)*factor);
    }
    duration=Math.max(1.32,Math.min(2.6,travel*2.38));
    count=0;
    return 'dance';
  }

  function replay(t,out) {
    if(!duration) return true;
    const u=Math.max(0,Math.min(1,t/duration))*(trail.length-1);
    const k=Math.min(trail.length-2,Math.floor(u));
    out.lerpVectors(trail[k],trail[k+1],u-k);
    return t>=duration;
  }
  return { sample, clear, replay, get drawing(){return drawing;}, get direction(){return direction;} };
}
