import {trackClear} from './envelope.js';
import {Vector3} from 'three';
import {radius} from './valley-route.js';

const r=.30, half=Math.PI/2;
// Constant grade with short eased ends. A full revolution must gain enough
// height even where the entry and exit tangents approach the next turn.
function ramp(s,len){
  const e=Math.min(.12,len*.2);
  if(s<=0)return 0;
  if(s>=len)return 1;
  if(s<e)return s*s/(2*e*(len-e));
  if(s>len-e)return 1-ramp(len-s,len);
  return (s-e/2)/(len-e);
}

// Walk from each socket towards the berth. On crossed routes the left
// socket serves the right lobe, with the train reversing heading at the mine.
function lobe(sign,width,d,angle,crossed,spiral,height,high,lift,swoop){
  // In a narrow bay, join the spiral part-way around the first half turn.
  if(!crossed)angle=Math.acos(Math.max(0,1-(width-radius)/(2*r)));
  const bend=crossed?half:angle;
  const run=crossed?(radius-r*(1-Math.cos(angle)))/Math.sin(angle):0;
  const throat=d-r-2*r*Math.sin(bend)-run*Math.cos(angle);
  const entry=r*bend+run+throat;
  const crossing=throat+r*angle+run;
  const line=width-r-(crossed?-radius:radius)-r*(1-2*Math.cos(bend))-run*Math.sin(angle);
  if(throat<.1199||line<-.00001)return;
  const arc=entry+line, end=arc+(bend+half+(spiral?2*Math.PI:0))*r;
  const length=end+width-r;
  const level=swoop?(crossed?(high?.41:-.41):spiral?-.39:0):
    (crossed?(high ? .174 : -.174):(spiral ? -.154 : 0))+lift;
  if(Math.abs(level)>.37*((crossed?crossing:arc)-.18))return;
  const top=spiral?arc:crossed?crossing+.08:.08;
  const bottom=spiral?end:length-.36;
  if(Math.abs(height-level)>.37*(bottom-top-.12))return;
  function at(s){
    let x=crossed?-radius:radius,z=0;
    let a=0,remaining=s;
    function move(len,k=0){
      const t=Math.min(remaining,len),b=a+t*k;
      x+=k?(Math.cos(a)-Math.cos(b))/k:t*Math.sin(a);
      z+=k?(Math.sin(b)-Math.sin(a))/k:t*Math.cos(a);
      remaining-=t;a=b;
    }
    move(throat);
    move(angle*r,1/r);
    move(run);
    move((bend-angle)*r,1/r);
    move(line);
    move(end-arc,-1/r);
    move(width-r);
    const rise=level*ramp(s-.06,(crossed?crossing:arc)-.06);
    const y=rise+(height-level)*ramp(s-top,bottom-top);
    return new Vector3(sign*x,y,z);
  }
  const spans=[];
  if(high)spans.push(crossing);
  if(spiral)spans.push(end-.44);
  return {at,length,width,spans};
}

export function adventure(spec,limits,depth,clear,mineFits){
  const crossed=spec.shape!=='spiral',climb=spec.shape!=='eight';

  for(let d=depth;d>=1.1399;d=d>1.14?Math.max(1.14,d-.06):0){
    // Raise both crossing decks together so separation never changes.
    const profiles=mineFits||d<1.65?[{}]:[{},{lift:.16}];
    if(!mineFits&&d>=2.22)profiles.unshift({swoop:true});
    for(const {lift=0,swoop=false} of profiles){
      const height=swoop?(climb?.43:0):(climb ? .398 : .095)+lift;
      if(mineFits&&!mineFits(height,d))continue;
      // Steeper crossing angles need less lateral space on long runs.
      let angle=half;
      if(crossed){
        for(angle=!mineFits&&d>=1.65?1.05:.78;angle<1.36;angle+=.025){
          const run=(radius-r*(1-Math.cos(angle)))/Math.sin(angle);
          if(d-3*r-run*Math.cos(angle)>=.12)break;
        }
        if(angle>=1.36)continue;
      }
      function fit(sign,coil,high){
        const limit=limits[sign<0?0:1];
        const minWidth=coil?(crossed?1.15:.72):.46;
        for(let w=limit;w>=minWidth;w=w===minWidth?0:Math.max(minWidth,w-.045)){
          const side=lobe(sign,w,d,angle,crossed,coil,height,high,lift,swoop);
          if(!side)break;
          let ok=true;
          for(let t=0;t<side.length+.02;t+=.02){
            const s=Math.min(t,side.length);
            const station=side.length-s<.62;
            const fits=mineFits?clear(side.at(s),.17,station?.26:.11,station?.44:.26)
              :trackClear(clear,side,s,spec,side.spans.find(d=>Math.abs(d-s)<=.28));
            if(!fits){ok=false;break}
          }
          if(ok)return side;
        }
      }
      // A sofa can force the coil onto the opposite wing. Switch which
      // approach dives beneath the crossing along with it.
      let first,last;
      if(crossed){
        first=fit(1,false,!spec.reverse);last=fit(-1,climb,!!spec.reverse);
        if(climb&&(!first||!last)){
          first=fit(1,true,false);last=fit(-1,false,true);
        }
      }else{
        if(spec.coil!==1)first=fit(-1,true,false);
        if(spec.coil!==-1)last=fit(1,true,false);
        if((!first&&!last)||(spec.twin&&(!first||!last)))continue;
        first??=fit(-1,false,false);
        last??=fit(1,false,false);
      }
      if(!first||!last)continue;
      const flat=first.length+last.length;
      const variant=crossed?(climb?"crossed spiral":spec.reverse?"under first":"over first"):
        first.spans.length?(last.spans.length?"twin coils":"left coil"):"right coil";
      return {variant,lifted:lift>0,flat,centre:first.length,depth:d,height,width:Math.max(first.width,last.width),
        spans:[...first.spans,...last.spans.map(s=>flat-s)],
        at:s=>s<=first.length?first.at(s):last.at(flat-s)};
    }
  }
}
