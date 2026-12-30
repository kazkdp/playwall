import { V,ease } from './layout.js';
const target=V();
function change(b,name){b.mode=name;b.time=0;b.from.copy(b.p)}
export function visit(s,dt,fall){
  const b=s.bird,l=s.layout;
  if(b.done) return;
  b.time+=dt;
  if(b.mode==='away'){
    if(!s.folk.some(a=>a.mode==='walk' && a.p.z>l.sill+.08)) return;
    b.home.set(l.x+l.sign*.2,l.y+.24,l.depth*.51);
    b.p.copy(b.home);b.p.y+=.46;b.p.x+=l.sign*.45;
    change(b,'call');s.emit('bird',b.p);
  }
  if(b.mode!=='retreat' && b.mode!=='carry'){
    for(const h of s.palms) if(h.seen && !h.grip && h.p.distanceTo(b.p)<.67 && h.velocity.length()>.085){
      change(b,'retreat');s.emit('shoo',b.p);break;
    }
  }
  const t=b.time;
  switch(b.mode){
    case 'call':
      if(t>1){change(b,'land');s.emit('wing',b.p)}
      break;
    case 'land':
      b.p.lerpVectors(b.from,b.home,ease(t/.95));
      if(t>.95) change(b,'study');
      break;
    case 'study':
      if(t>1.25){
        for(const a of s.folk) if(a.mode==='walk' && a.p.z>l.sill+.06 && a.p.z<l.depth-l.sill){
          b.victim=a;break;
        }
        if(!b.victim || s.track.edges.some(e=>e.roof&&e.piece)){change(b,'retreat');s.emit('shoo',b.p)}
        else {change(b,'swoop');s.emit('wing',b.p)}
      }break;
    case 'swoop': {
      const a=b.victim;
      if(a.mode!=='walk'){change(b,'retreat');break}
      target.copy(a.p);target.y+=.11;
      b.p.lerpVectors(b.from,target,ease(t/.66));
      if(t>=.66){a.mode='bird';change(b,'carry');s.emit('surprise',b.p)}
      break;
    }
    case 'carry':
      b.p.copy(b.from);b.p.y+=ease(t/.8)*.24;b.p.x+=l.sign*.11*ease(t/.8);
      b.victim.p.copy(b.p);b.victim.p.y-=.11;
      if(t>.86){fall(s,b.victim);change(b,'retreat');s.emit('wing',b.p)}
      break;
    case 'retreat':
      b.p.copy(b.from);b.p.y+=t*.61;b.p.x+=l.sign*t*.69;
      if(t>1.24) b.done=true;
  }
  if(b.p.distanceTo(s.eye)<.42){
    if(b.mode==='carry') fall(s,b.victim);
    change(b,'retreat');b.done=true;
  }
}
