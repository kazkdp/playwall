import { Matrix4, Vector3 } from 'three';

// Both transforms are fixed to the glass. Court depth d increases along -z.
export const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
export const stock = [
  'marbles', 'soda', 'dice', 'spring',
  'egg', 'beads', 'ice', 'honey',
  'paint', 'melon', 'water', 'bottle',
  'cake', 'jelly', 'dye', 'flask',
];
export const shelfY = row => -.055 - row * .226;
export const limits = { near:.72, far:3.52 };
export const upper = -.68;
export const floorY = (L,lift) => L.low+(upper-L.low)*lift;
export const batchSize = 10;

// The lanes widen equally into the distance. The surfaces continue right
// to the window edges, including behind the trim when viewed off-axis.
export function span(L,d) {
  return L.half+L.flare*clamp(d-limits.near,0,limits.far-limits.near);
}

export function plan({ PW, PH, eye, glassZ, space = {}, boxes = [] }) {
  const floor=space.floorY ?? -1.4, height=clamp(eye.y-floor,.83,2.05);
  const scale=clamp(.43+height*.245,.67,.86);
  const width=PW-.009, half=width/2;
  const shelfTop=floor+clamp(height*.81,.82,1.38);
  const origin={x:0,y:shelfTop,z:glassZ+.71*scale};
  const edge=(half+.022)/scale;
  const columns=Array.from({length:4},(_,i)=>[-edge-.092-i*.176,-.54]);

  // The two large sockets share one carriage. Keep the home ring clear
  // in x/y, since the host reserves its cylinder at every depth.
  const slotX=edge+.31/scale;
  const slotLevel=-.666;
  const slots=[-1,1].map((side,i)=>({
    side,x:slotX+i*.346,y:slotLevel,z:-.444,half:.154
  }));
  const handles={
    gate:[slotX+.37,slotLevel+.39,-.394],
    tip:[slotX+.37,slotLevel+.64,-.394],
    slow:[columns[3][0],-.845,-.478],
    lift:[columns[0][0],-.845,-.478], rinse:[columns[0][0]-.264,-.845,-.478]
  };
  const blocked=boxes.some(b=>b.max.y>shelfTop-.95*scale && b.min.y<shelfTop+.16*scale &&
    b.max.x>-half-.74*scale && b.min.x<half+.74*scale && b.min.z<origin.z && b.max.z>glassZ);

  const start=limits.near, count=9, top=-.94, tread=.214;
  const size=clamp(PW*.68,.70,.99);
  const lip=clamp(height*.13-.037,.08,.20);
  const rise=clamp((height-lip)*.062,.044,.094);
  const steps=Array.from({length:count},(_,i)=>({
    id:i, near:start+i*tread, far:start+(i+1)*tread, y:top-i*rise,
  }));
  const landing={id:-1,y:top-rise*count,near:steps.at(-1).far,far:limits.far};
  const low=top-(lip-.04)/size;
  const deck={id:-2,y:low,near:start,far:limits.far};
  const sill=floor+.025, lintel=floor+height*.87+.09;
  const sections=[[0,lintel,-glassZ,half],[0,sill,-glassZ,half]];
  const matrix=new Matrix4().makeScale(size,size,size)
    .setPosition(0,floor+lip-top*size,glassZ-.024+start*size);
  const toCourt=matrix.clone().invert().multiply(new Matrix4().makeScale(scale,scale,scale)
    .setPosition(origin.x,origin.y,origin.z));

  // Ten visible places on two tilting shelves. On narrow walls use
  // extra rows so the bottles stay full-size and on their own half.
  const n=clamp(Math.floor(half/(scale*.182)),2,5);
  const rows=Math.ceil(batchSize/n), spacing=.182;
  const tray={x:Math.max(half/2/scale,n*spacing/2+.012), y:(lintel-shelfTop)/scale+.068,
    half:n*spacing/2+.015,cols:n,rows,pivot:.7,front:.46};
  return {origin,eye:{...eye},scale,sections,steps,handles,landing,deck,tread,rise,top,
    low,bottom:landing.y,end:landing.near,glassZ,matrix,size,toCourt,columns,slots,tray,blocked,
    half:(half+.012)/size,flare:half/1.15};
}

export function seat(tray,index) {
  const row=Math.floor(index/tray.cols);
  const count=Math.min(tray.cols,batchSize-row*tray.cols);
  return {row,offset:(index%tray.cols-(count-1)*.5)*.182};
}

export function project(L,eye,x,y,d) {
  const p=new Vector3(x,y,-d).applyMatrix4(L.matrix);
  const t=(eye.z-L.glassZ)/(eye.z-p.z);
  return {x:eye.x+t*(p.x-eye.x),y:eye.y+t*(p.y-eye.y),t};
}
export function through(L,eye,target) {
  const p=project(L,eye,...target);
  return p.t>0 && Math.abs(p.x)<L.sections[0][3] && p.y<L.sections[0][1] && p.y>L.sections[1][1];
}

export function surface(L,x,d,lift) {
  if (d<limits.near || d>limits.far || Math.abs(x)>span(L,d)) return null;
  if(x<0) {
    L.deck.y=floorY(L,lift);
    return L.deck;
  }
  return L.steps[Math.floor((d-limits.near)/L.tread)] ?? L.landing;
}
