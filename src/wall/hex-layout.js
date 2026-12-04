// Pointy-top hexagon honeycomb that fits inside a width x height wall.
// Coordinates are wall-local metres, origin at the wall centre.
const SQ3 = Math.sqrt(3);

export function hexRadius(width, height) {
  return Math.max(.055, Math.min(.12, height/6.2, width/9));
}

export function hexLayout(width, height, radius=hexRadius(width,height), gap=.008) {
  const r=radius, w=SQ3*r, rowStep=1.5*r;
  const rows=Math.max(1, Math.floor((height-2*r)/rowStep)+1);
  const top=(rows-1)*rowStep/2;
  const cells=[];
  let evenCols=Math.max(1, Math.floor(width/w));
  if(evenCols%2===0 && evenCols>3) evenCols--; // odd count keeps a hex in the middle
  const evenLeft=-((evenCols-1)*w)/2;
  for(let row=0; row<rows; row++) {
    const y=top-row*rowStep;
    // Every other row sits half a hex across, so the rows nest like a
    // honeycomb. The middle row is always a full row, centred on the wall.
    const start=(row-Math.floor((rows-1)/2))%2 ? evenLeft-w/2 : evenLeft;
    for(let col=0; col<=evenCols; col++) {
      const x=start+col*w;
      if(Math.abs(x)+w/2<=width/2+1e-9 && Math.abs(y)+r<=height/2+1e-9) cells.push({x,y,row,col,r:r-gap});
    }
  }
  return {radius:r, rows, cells};
}

// Pick n cells for games as one cluster round the cell nearest the middle of
// the wall (7 makes a flower: one in the middle, six around).
// Order: the middle one first, then round the cluster from the top left.
export function pickGameCells(cells, n) {
  if(!cells.length||n<1)return [];
  const by=(x,y)=>(a,b)=>(Math.round((Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))*1e4))||(b.y-a.y)||(a.x-b.x);
  const first=cells.slice().sort(by(0,0))[0];
  const rest=cells.filter(c=>c!==first).sort(by(first.x,first.y)).slice(0,n-1);
  const turn=c=>{const a=Math.atan2(c.y-first.y,c.x-first.x);return ((Math.PI*5/6-a)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);};
  return [first,...rest.sort((a,b)=>turn(a)-turn(b))];
}

// The "go home" hex during a game: just below the middle of the wall's bottom
// edge, outside the play area, so games never sit under it and it is easy to reach.
export function homeCell(width, height, radius) {
  return {x:0, y:-height/2-radius*1.08, r:radius};
}
