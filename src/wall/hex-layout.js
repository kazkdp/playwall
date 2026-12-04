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

// Pick n cells spread across the middle row (or the closest rows) for games.
export function pickGameCells(cells, n) {
  if(!cells.length) return [];
  const rows=[...new Set(cells.map(c=>c.row))];
  const count=r=>cells.filter(c=>c.row===r).length;
  const score=r=>Math.abs(cellsY(cells,r))-count(r)*1e-3; // nearest the middle, fullest row wins ties
  const mid=rows.reduce((a,b)=>score(b)<score(a)-1e-9?b:a);
  const order=[mid,...rows.filter(r=>r!==mid).sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid))];
  const picked=[];
  for(const row of order) {
    const inRow=cells.filter(c=>c.row===row).sort((a,b)=>a.x-b.x);
    const need=n-picked.length; if(need<=0)break;
    if(inRow.length<=need) picked.push(...inRow);
    else for(let i=0;i<need;i++) picked.push(inRow[Math.round((i+.5)*inRow.length/need-.5)]);
  }
  return picked.slice(0,n).sort((a,b)=>a.x-b.x);
}
function cellsY(cells,row){return cells.find(c=>c.row===row).y;}

// The "go home" hex during a game: just below the middle of the wall's bottom
// edge, outside the play area, so games never sit under it and it is easy to reach.
export function homeCell(width, height, radius) {
  return {x:0, y:-height/2-radius*1.08, r:radius};
}
