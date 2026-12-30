// GHOST SOUP rules, checked with simulated players (see simulate.mjs).
// Reference for docs/briefs/ghost-soup/BRIEF.md. No three.js, no DOM.
// Metres. x right, z out of the wall into the room. The floor is a grid.
export const CELL=.08, WET=.35;
export const TUNE={
  reach:1.1,            // suction spot, at most this far across the floor from the nozzle
  foot:.21,             // radius of the suction spot
  drain:3.6,            // soup depth removed per second in the middle of the spot
  roam:.45, flee:1.55, corner:.8,   // swimming speeds, m/s
  scare:.75, calm:1.2,  // a spot this close makes a ghost dive, for this long
  shallow:.55,          // m2. A smaller puddle is too small to dive in
  catchR:.24, catchT:.45,
  leakR:.5,             // a calm ghost refills the rim this close to itself
  leak:.024, minFloor:6,            // share of the floor per second per ghost
  weary:100, least:.2,  // leaking fades to a fifth over 100 s
  fair:.6,              // and never beats this share of what the player clears, so slow players win too
};

// open(x,z) says which floor is safe to play on.
export function newSoup(x0,z0,x1,z1,open=()=>true) {
  const nx=Math.max(1,Math.floor((x1-x0)/CELL)),nz=Math.max(1,Math.floor((z1-z0)/CELL));
  const g={x0,z0,nx,nz,area:0,wetArea:0,pace:0,sizes:[0],
    floor:new Uint8Array(nx*nz),soup:new Float32Array(nx*nz),pool:new Int16Array(nx*nz)};
  for(let k=0;k<nx*nz;k++) if(open(cellX(g,k),cellZ(g,k))) {g.floor[k]=1;g.area+=CELL*CELL;}
  return g;
}
export const cellX=(g,k)=>g.x0+(k%g.nx+.5)*CELL;
export const cellZ=(g,k)=>g.z0+(Math.floor(k/g.nx)+.5)*CELL;
export function cellAt(g,x,z) {
  const i=Math.floor((x-g.x0)/CELL),j=Math.floor((z-g.z0)/CELL);
  return i<0||j<0||i>=g.nx||j>=g.nz?-1:j*g.nx+i;
}
export const wet=(g,x,z)=>{const k=cellAt(g,x,z);return k>=0 && g.soup[k]>WET;};
function around(g,k,f) {
  const i=k%g.nx;
  if(i) f(k-1);
  if(i<g.nx-1) f(k+1);
  if(k>=g.nx) f(k-g.nx);
  if(k<g.nx*(g.nz-1)) f(k+g.nx);
}

// Label connected puddles. sizes[id] is in m2. Ten times a second is enough.
export function pools(g) {
  g.pool.fill(0);g.sizes.length=1;g.wetArea=0;
  const stack=[];
  for(let k=0;k<g.soup.length;k++) {
    if(g.pool[k] || g.soup[k]<=WET) continue;
    const id=g.sizes.length;
    let n=0;
    g.pool[k]=id;stack.push(k);
    while(stack.length) {
      const q=stack.pop();n++;
      around(g,q,r=>{if(!g.pool[r] && g.soup[r]>WET) {g.pool[r]=id;stack.push(r);}});
    }
    g.sizes.push(n*CELL*CELL);g.wetArea+=n*CELL*CELL;
  }
}

// Soup is jelly. It never levels out or creeps back by itself.
// Returns the amount taken, for the sound, the rumble and the stream.
// Call it every frame of play, with spot null while the gun is off.
export function slurp(g,spot,dt) {
  if(!spot) {g.pace*=Math.exp(-dt/4);return 0;}
  const n=Math.ceil(TUNE.foot/CELL);
  const ci=Math.floor((spot.x-g.x0)/CELL),cj=Math.floor((spot.z-g.z0)/CELL);
  let got=0;
  for(let j=Math.max(0,cj-n);j<=Math.min(g.nz-1,cj+n);j++)
    for(let i=Math.max(0,ci-n);i<=Math.min(g.nx-1,ci+n);i++) {
      const k=j*g.nx+i,d=Math.hypot(cellX(g,k)-spot.x,cellZ(g,k)-spot.z);
      if(d>TUNE.foot || !g.soup[k]) continue;
      const was=g.soup[k];
      g.soup[k]=Math.max(0,was-dt*TUNE.drain*(1.15-.6*d/TUNE.foot));
      got+=was-g.soup[k];
    }
  got*=CELL*CELL;
  g.pace+=(got/Math.max(dt,.001)-g.pace)*(1-Math.exp(-dt/4));
  return got;
}

export const newSwimmer=(x,z)=>({x,z,live:true,state:'swim',fear:0,think:0,debt:0,hold:0,goal:null});

// Only a calm, swimming ghost leaks. It grows the rim of its own puddle and
// never starts a new island.
export function leak(g,w,ghosts,dt,time,random) {
  if(w.fear || w.state!=='swim') return;
  const full=TUNE.leak*Math.max(TUNE.minFloor,g.area)*Math.max(TUNE.least,1-time/TUNE.weary);
  const fair=TUNE.fair*g.pace/ghosts.filter(f=>f.live).length;
  w.debt+=Math.min(full,fair)*dt/(CELL*CELL);
  const own=g.pool[cellAt(g,w.x,w.z)];
  for(let tries=0;own && w.debt>=1 && tries<40;tries++) {
    const a=random()*Math.PI*2,r=Math.sqrt(random())*TUNE.leakR;
    const k=cellAt(g,w.x+r*Math.cos(a),w.z+r*Math.sin(a));
    if(k<0 || !g.floor[k] || g.soup[k]>WET) continue;
    let rim=false;
    around(g,k,q=>{if(g.pool[q]===own) rim=true;});
    if(rim) {g.soup[k]=1;w.debt--;}
  }
  w.debt=Math.min(w.debt,2);
}

function clearRun(g,x0,z0,x1,z1) {
  const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/(CELL*.5));
  for(let i=1;i<=n;i++) if(!wet(g,x0+(x1-x0)*i/n,z0+(z1-z0)*i/n)) return false;
  return true;
}
function nearestWet(g,w) {
  let best=Infinity,at=-1;
  for(let k=0;k<g.soup.length;k++) {
    if(g.soup[k]<=WET) continue;
    const d=(cellX(g,k)-w.x)**2+(cellZ(g,k)-w.z)**2;
    if(d<best) {best=d;at=k;}
  }
  return at;
}

// States: swim (eyes up), dive (hidden, cannot be caught), corner (puddle
// too small to dive), flop (dry floor). spot is null when the gun is off.
// Returns true when this ghost is caught.
export function swim(g,w,friends,spot,dt,random) {
  const near=spot?Math.hypot(w.x-spot.x,w.z-spot.z):Infinity;
  let k=cellAt(g,w.x,w.z);
  if(!wet(g,w.x,w.z)) {
    k=nearestWet(g,w);
    const dx=k<0?0:cellX(g,k)-w.x,dz=k<0?0:cellZ(g,k)-w.z,d=Math.hypot(dx,dz);
    if(k<0 || d>=.4) {
      w.state='flop';
      w.hold=near<TUNE.catchR+.1?w.hold+dt:Math.max(0,w.hold-dt);
      return w.hold>=TUNE.catchT;
    }
    const m=Math.min(1,2.4*dt/(d||1));
    w.x+=dx*m;w.z+=dz*m;
  }
  const small=(g.sizes[g.pool[k]]||0)<TUNE.shallow;
  w.fear=near<TUNE.scare?TUNE.calm:Math.max(0,w.fear-dt);
  w.state=small?'corner':w.fear?'dive':'swim';
  if((w.think-=dt)<=0 || !w.goal) {
    w.think=w.fear?.13:.9;w.goal=null;
    let best=-Infinity;
    for(let i=0;i<26;i++) {
      const a=random()*Math.PI*2,r=.12+random()*(w.fear?1.1:.8);
      const x=w.x+r*Math.cos(a),z=w.z+r*Math.sin(a);
      if(!clearRun(g,w.x,w.z,x,z)) continue;
      let v=random()*.25;
      if(spot) v+=1.6*Math.min(1.1,Math.hypot(x-spot.x,z-spot.z));
      for(let q=0;q<6;q++) if(wet(g,x+.2*Math.cos(q*1.047),z+.2*Math.sin(q*1.047))) v+=.09;
      // Ghosts huddle, which is what makes the big gulp at the end likely.
      for(const f of friends) if(f!==w && f.live) v-=.3*Math.min(1.5,Math.hypot(x-f.x,z-f.z));
      if(v>best) {best=v;w.goal={x,z};}
    }
  }
  if(w.goal) {
    const dx=w.goal.x-w.x,dz=w.goal.z-w.z,d=Math.hypot(dx,dz);
    const m=Math.min(1,(small?TUNE.corner:w.fear?TUNE.flee:TUNE.roam)*dt/(d||1));
    if(wet(g,w.x+dx*m,w.z+dz*m)) {w.x+=dx*m;w.z+=dz*m;} else w.goal=null;
  }
  w.hold=small && near<TUNE.catchR?w.hold+dt:Math.max(0,w.hold-dt);
  return w.hold>=TUNE.catchT;
}

// Everyone cornered in the same puddle hangs on and comes along.
export function gulp(g,w,friends) {
  const id=g.pool[cellAt(g,w.x,w.z)],all=[w];
  for(const f of friends) if(f!==w && f.live && id && g.pool[cellAt(g,f.x,f.z)]===id) all.push(f);
  for(const f of all) f.live=false;
  return all;
}
