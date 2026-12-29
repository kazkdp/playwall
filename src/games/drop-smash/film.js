import { Color } from 'three';
import { clamp, count, far, near, tread } from './layout.js';

// Paint as a thin film on one long strip: tread, riser, tread, riser, ...,
// landing. Every cell holds a depth in millimetres and its pigment. Thick
// parts run, a coat stays behind, and nothing ever has to be thrown away
// because more paint just means a deeper film.
export const across=48, onTread=16, onRiser=10, onLanding=104;
const perStep=onTread+onRiser, size=across;
export const rows=count*perStep+onLanding;
export const filmTick=1/40, deepest=14;
const skin=1.2, stride=5;
const landingLength=far-near, firstLanding=count*perStep;
// The landing is worn into a shallow dish. Paint that gets this far runs into
// it, fills it like a pool and turns slowly with all its colours. In cells of
// the strip: middle and radii. Depth in millimetres.
export const pool={x:(across-1)/2,i:firstLanding+onLanding*.5,rx:across*.42,ri:onLanding*.4,deep:9};
// Three eddies, one inside the other two: middle, size and turn. The same
// numbers drive the picture and the paint itself.
export const eddies=[[0,0,1,1],[-.4,.2,.5,-1.5],[.42,-.22,.46,-1.3]];

export function paintFilm(s){
  const {L,random}=s, n=rows*across, width=L.max-L.min;
  const depth=new Float32Array(n), thin=new Float32Array(n), hue=[0,1,2].map(()=>new Float32Array(n));
  const touched=new Uint8Array(rows).fill(1), coat=new Float32Array(n), lip=new Float32Array(across), live=new Float32Array(rows);
  const tint=new Color(), at={x:0,z:0,y:0};
  // Millilitres that make one cell a millimetre deep.
  const cell=width/across*(tread/onTread)*1000;
  const state={depth,thin,hue,live,touched,turn:0,width,dirty:true,front:-1,flow:0,where:0};
  const bed=new Float32Array(n), stirred=hue.map(()=>new Float32Array(n)), spot=[0,0];
  let spin=0;
  const channels=[thin,...hue], [red,green,blue]=hue;
  let debt=0,front=-1,dripping=0;
  // Uneven stone: fingers form where the coat is thin.
  const noise=[];
  for(let i=0;i<1024;i++)noise[i]=random();
  function rough(x,y){
    const X=Math.floor(x),Y=Math.floor(y),u=x-X,v=y-Y,f=(a,b)=>noise[(a*57+b*131)&1023];
    return (f(X,Y)*(1-u)+f(X+1,Y)*u)*(1-v)+(f(X,Y+1)*(1-u)+f(X+1,Y+1)*u)*v;
  }
  for(let x=0;x<across;x++){
    lip[x]=.12+.8*rough(x*.29,7.3);
    for(let i=firstLanding;i<rows;i++){
      const e=((x-pool.x)/pool.rx)**2+((i-pool.i)/pool.ri)**2;
      bed[i*across+x]=-pool.deep*Math.max(0,1-e)+.5*rough(x*.37,i*.21);
    }
    for(let i=0;i<rows;i++)coat[i*across+x]=.16+.26*rough(x*.31,i*.13)+.13*rough(x*.83+40,i*.71);
  }
  const riser=i=>i<count*perStep&&i%perStep>=onTread;
  // Row on the strip for a distance down the flight.
  function rowAt(d){
    if(d>=near)return Math.min(rows-1,count*perStep+Math.floor((d-near)/landingLength*onLanding));
    const id=Math.max(0,Math.floor(d/tread));
    return id*perStep+Math.min(onTread-1,Math.floor((d-id*tread)/tread*onTread));
  }
  function place(i,x){
    const id=Math.floor(i/perStep);
    at.x=L.min+(x+.5)/across*width;
    if(i>=count*perStep){at.y=L.landing.y;at.z=-near-(i-count*perStep+.5)/onLanding*landingLength;}
    else{
      const k=i-id*perStep;
      at.z=-(id*tread+Math.min(1,(k+.5)/onTread)*tread);at.y=L.steps[id].y-Math.max(0,k-onTread)*.0175;
    }
    return at;
  }
  // Rows that changed since they were last drawn.
  const touch=k=>{touched[Math.floor(k/across)]=1;};
  function add(k,mm,r,g,b,t){
    const room=Math.min(mm,deepest-depth[k]);
    if(room<=0)return;
    touch(k);depth[k]+=room;thin[k]+=t*room;hue[0][k]+=r*room;hue[1][k]+=g*room;hue[2][k]+=b*room;
  }
  // Lay `ml` of a colour round a point. A big pour has a ragged edge and runs
  // on over the lip of the tread it lands on.
  function pour(px,pz,ml,color,radius,runny=0){
    const X=(px-L.min)/width*across-.5, I=rowAt(-pz)+.5, R=Math.max(.8,radius/width*across);
    const x0=Math.max(0,Math.ceil(X-R*1.35)),x1=Math.min(across-1,Math.floor(X+R*1.35));
    const i0=Math.max(0,Math.ceil(I-R*1.35)),i1=Math.min(rows-1,Math.floor(I+R*1.35));
    const seed=random()*50, weight=(x,i)=>{
      const dx=(x-X)/R,di=(i-I)/R,q=Math.hypot(dx,di);
      const edge=R<2?1.1:.62+.7*rough(seed+2.2+1.6*dx/(q+.1),seed+2.2+1.6*di/(q+.1));
      return q<edge?1-.55*q/edge:0;
    };
    if(i1>=firstLanding)settle(.05);
    let sum=0;
    for(let i=i0;i<=i1;i++)for(let x=x0;x<=x1;x++)sum+=weight(x,i);
    if(!sum)return;
    tint.set(color);
    // Pigments multiply, like real paint: yellow over blue goes green.
    const r=Math.log(clamp(tint.r,.012,1)),g=Math.log(clamp(tint.g,.012,1)),b=Math.log(clamp(tint.b,.012,1));
    const mm=ml/cell/sum;
    for(let i=i0;i<=i1;i++){
      live[i]=1;
      for(let x=x0;x<=x1;x++){const w=weight(x,i);if(w)add(i*across+x,mm*w,r,g,b,runny);}
    }
    state.dirty=true;
  }
  // Carry a depth from one cell to another with its pigment.
  function carry(a,b,mm){
    const room=Math.min(mm,deepest-depth[b]);
    if(room<=1e-5)return 0;
    const share=room/depth[a];
    touch(a);touch(b);
    depth[a]-=room;depth[b]+=room;
    let v=thin[a]*share;thin[a]-=v;thin[b]+=v;
    v=red[a]*share;red[a]-=v;red[b]+=v;
    v=green[a]*share;green[a]-=v;green[b]+=v;
    v=blue[a]*share;blue[a]-=v;blue[b]+=v;
    return room;
  }
  // Where the paint now at a place in the pool came from. `a` is how far the
  // pool has turned since the colours were last put down.
  function whirl(x,i,a){
    let u=(x-pool.x)/pool.rx, v=(i-pool.i)/pool.ri;
    for(const [cx,cy,size,way] of eddies){
      const dx=(u-cx)/size, dy=(v-cy)/size, k=Math.max(0,1-dx*dx-dy*dy), t=a*way*k*k;
      if(!k)continue;
      const c=Math.cos(t), s=Math.sin(t);
      u=cx+size*(c*dx-s*dy);v=cy+size*(s*dx+c*dy);
    }
    spot[0]=pool.x+u*pool.rx;spot[1]=pool.i+v*pool.ri;
    return spot;
  }
  // The picture turns smoothly on its own. Now and then the colours themselves
  // are moved to match, which keeps the streaks sharp for a long time.
  const cubic=t=>t<1?1-2.5*t*t+1.5*t*t*t:t<2?2-4*t+2.5*t*t-.5*t*t*t:0;
  function settle(least=0){
    const a=state.turn;
    if(a<=least)return;
    state.turn=0;
    const i0=Math.ceil(pool.i-pool.ri),i1=Math.min(rows-1,Math.floor(pool.i+pool.ri));
    for(let i=i0;i<=i1;i++)for(let x=0;x<across;x++){
      const k=i*across+x, h=depth[k];
      for(let c=0;c<3;c++)stirred[c][k]=hue[c][k];
      if(h<.05)continue;
      const [X,I]=whirl(x,i,a), X0=Math.floor(X), I0=Math.floor(I);
      let sum=0,r=0,g=0,b=0;
      for(let q=I0-1;q<=I0+2;q++)for(let p=X0-1;p<=X0+2;p++){
        if(p<0||p>=across||q<firstLanding||q>=rows)continue;
        const l=q*across+p, d=depth[l];
        if(d<.05)continue;
        const w=cubic(Math.abs(X-p))*cubic(Math.abs(I-q));
        sum+=w;r+=w*red[l]/d;g+=w*green[l]/d;b+=w*blue[l]/d;
      }
      if(sum<.4)continue;
      stirred[0][k]=clamp(r/sum,-4.5,0)*h;stirred[1][k]=clamp(g/sum,-4.5,0)*h;stirred[2][k]=clamp(b/sum,-4.5,0)*h;
    }
    for(let k=i0*across,end=(i1+1)*across;k<end;k++)for(let c=0;c<3;c++)hue[c][k]=stirred[c][k];
    touched.fill(1,i0,i1+1);state.dirty=true;
  }
  // Paint arriving sets the pool turning, and it takes a while to come to rest.
  function stir(dt){
    if(!spin)return;
    if(sample(0,-near-(pool.i-firstLanding)/onLanding*landingLength)<.8){spin=0;return;}
    state.turn+=spin*dt;spin*=Math.exp(-dt/11);
    if(state.turn>1)settle();
    if(spin<.012){spin=0;settle();}
  }
  // Paint finding its level in the pool leaves the colours on top alone.
  // Only a thin place takes the colour of what runs into it.
  function slide(a,b,mm){
    const before=depth[b];
    if(before<skin)return carry(a,b,mm);
    const room=Math.min(mm,deepest-before);
    if(room<=1e-5)return 0;
    const lose=1-room/depth[a], gain=1+room/before;
    touch(a);touch(b);
    depth[a]-=room;depth[b]+=room;
    for(const c of channels){c[a]*=lose;c[b]*=gain;}
    return room;
  }
  // What comes off the last step glides over the pool in streams, each in its
  // own colour. The eddies then draw them out into marbling.
  const streams=[];
  let owed=0;
  function feed(k,mm){
    owed+=mm;
    if(owed<6||streams.length>=20||depth[k]<.05)return;
    owed=0;
    streams.push({x:k%across+random()-.5,i:firstLanding,way:(random()-.5)*.9,left:20+random()*62,r:1.1+random()*1.6,
      c:[red[k]/depth[k],green[k]/depth[k],blue[k]/depth[k]]});
  }
  function glide(){
    let n=0;
    for(const a of streams){
      // Forward, with a drift that bends round the middle of the pool.
      const u=(a.x-pool.x)/pool.rx, v=(a.i-pool.i)/pool.ri, pace=.35+.5*Math.min(1,a.left/20);
      a.x=clamp(a.x+pace*(.45*a.way-.55*v*(1-Math.min(1,u*u))),0,across-1);
      a.i+=pace*(.75+.5*u);a.left-=pace;
      const R=a.r*Math.min(1,.4+a.left/12), x0=Math.max(0,Math.ceil(a.x-R)),x1=Math.min(across-1,Math.floor(a.x+R));
      const i0=Math.max(firstLanding,Math.ceil(a.i-R)),i1=Math.min(rows-1,Math.floor(a.i+R));
      let wet=0;
      for(let i=i0;i<=i1;i++)for(let x=x0;x<=x1;x++){
        const k=i*across+x, h=depth[k], q=Math.hypot(x-a.x,i-a.i)/R;
        if(h<.3||q>=1)continue;
        const w=.75*Math.min(1,2.2*(1-q));
        for(let c=0;c<3;c++)hue[c][k]+=(a.c[c]*h-hue[c][k])*w;
        touch(k);wet++;
      }
      if(wet)state.dirty=true;
      if(a.left>0&&wet&&a.i<rows)streams[n++]=a;
    }
    streams.length=n;
  }
  // On the landing the paint finds its own level over the dish.
  function spread(i,x,k){
    const h=depth[k], m=h-.6*coat[k];
    if(m<=.02)return 0;
    const level=h+bed[k], most=m*.12, rate=.2+.05*thin[k]/h;
    let moved=0;
    const to=(l,least)=>{const over=level-depth[l]-bed[l];if(over>least)moved+=slide(k,l,Math.min(most,over*rate));};
    if(i<rows-1)to(k+size,.06);
    if(i>firstLanding)to(k-size,.06);
    if(x)to(k-1,.06);
    if(x<across-1)to(k+1,.06);
    // Deep paint also moves in bigger strides, but only over wet ground.
    const leap=(l,ok)=>{if(ok&&depth[l]>.5)to(l,.12);};
    if(h>1){
      leap(k+stride*size,i+stride<rows);leap(k-stride*size,i-stride>=firstLanding);
      leap(k-stride,x>=stride);leap(k+stride,x+stride<across);
    }
    return moved;
  }
  function tick(){
    if(streams.length)glide();
    let flow=0,pick=0;
    for(let i=rows-1;i>=0;i--){
      if(live[i]<=0)continue;
      const wall=riser(i), land=i>=count*perStep, edge=!land&&i%perStep===onTread-1, foot=!land&&i%perStep===perStep-1;
      const washed=front>=0&&i<front;
      let moved=0;
      for(let q=0;q<across;q++){
        const x=i&1?q:across-1-q, k=i*size+x;
        if(washed&&depth[k])drain(k,.045);
        const h=depth[k];
        if(h<.004){if(h)drain(k,1);continue;}
        if(land&&!washed){moved+=spread(i,x,k);continue;}
        const keep=washed?0:coat[k], m=h-keep, quick=washed?4:1+1.9*thin[k]/h;
        // Paint has a little body: a thin remainder does not creep for ever.
        if(m<=(washed||wall||edge?0:.12))continue;
        if(i<rows-1){
          let f=0;
          if(wall)f=(.1+.26*m)*quick;
          else if(edge){const over=m-(washed?0:lip[x]/Math.sqrt(quick));if(over>0)f=(.1+.16*over)*quick*over/m;}
          else f=(land?.012+.02*m:.035+.085*m)*quick+Math.max(0,.13*(h-depth[k+size]))*(land?1:.6);
          if(f>0){
            const go=carry(k,k+size,m*Math.min(.82,f));
            moved+=go;
            if(i===firstLanding-1){spin=Math.min(.75,spin+.003*go);feed(k,go);}
            if(edge&&go>.004){flow+=go;if(random()*flow<go)pick=k;}
          }
        }else if(washed)drain(k,.4);
        // Level out: sideways everywhere, and back up a tread that is filling.
        const left=depth[k];
        if(left>keep){
          const g=wall?.05:foot?.1:.17;
          const rate=g*Math.min(1,.45+m*.5), floor=keep*.92;
          if(x){const over=left-Math.max(depth[k-1],floor);if(over>.05)moved+=carry(k,k-1,over*rate);}
          if(x<across-1){const over=left-Math.max(depth[k+1],floor);if(over>.05)moved+=carry(k,k+1,over*rate);}
          if(!wall&&i&&(land?i>count*perStep:i%perStep)){
            const over=depth[k]-Math.max(depth[k-size],keep);
            if(over>.12)moved+=carry(k,k-size,over*.13);
          }
        }
      }
      if(moved>.02){live[i]=1;for(const j of [i-1,i+1])if(j>=0&&j<rows)live[j]=Math.max(live[j],.5);state.dirty=true;}
      else live[i]=washed&&i<rows?live[i]-.004:live[i]-.05;
    }
    state.flow+=(flow-state.flow)*.3;state.where=pick;
  }
  function drain(k,share){
    touch(k);
    depth[k]*=1-share;if(depth[k]<.02)share=1,depth[k]=0;
    for(const c of channels)c[k]*=1-share;
    state.dirty=true;
  }
  function update(dt){
    stir(dt);
    debt+=dt;
    while(debt>=filmTick){
      debt-=filmTick;tick();
      // Single drips and glugs where paint goes over an edge, never a loop.
      // They thin out with the flow and then stop.
      dripping+=filmTick*clamp(state.flow*.3-.35,0,4.5);
      if(dripping>=1){
        dripping=random()*.7-.35;
        const p=place(Math.floor(state.where/across)+onRiser,state.where%across), much=clamp(state.flow/5);
        s.play('drip',p,.09+.17*much,1.25-.5*much+.25*random());
      }
    }
  }
  const column=x=>clamp(Math.floor((x-L.min)/width*across),0,across-1);
  const cellAt=(x,z)=>rowAt(-z)*across+column(x);
  const mix=(h,r,g,b)=>tint.setRGB(Math.exp(r/h),Math.exp(g/h),Math.exp(b/h)).getHex();
  const colorOf=k=>mix(depth[k]||1,hue[0][k],hue[1][k],hue[2][k]);
  function sample(x,z){return depth[cellAt(x,z)];}
  // Colour of a wet spot, or null where the stone is bare.
  function colorAt(x,z){const k=cellAt(x,z);return depth[k]<.3?null:colorOf(k);}
  // A thin mark in one cell.
  function dab(k,mm,color){
    tint.set(color);
    add(k,mm,Math.log(clamp(tint.r,.012,1)),Math.log(clamp(tint.g,.012,1)),Math.log(clamp(tint.b,.012,1)),0);
    state.dirty=true;
  }
  // Something wide rolls over one row. It lifts paint where the film is wet
  // and lays it down again where the stone is dry, so none is made or lost.
  // `coat` holds millimetres of one cell, then the three pigment sums.
  function roll(x0,x1,z,coat){
    const i=rowAt(-z);
    for(let x=column(x0),end=column(x1);x<=end;x++){
      const k=i*across+x, h=depth[k];
      if(h>.5&&coat[0]<34){
        const mm=Math.min(.35*h,1.1),share=mm/h;
        coat[0]+=mm;for(let c=0;c<3;c++){coat[c+1]+=hue[c][k]*share;hue[c][k]*=1-share;}
        touch(k);thin[k]*=1-share;depth[k]-=mm;state.dirty=true;
      }else if(h<.22&&coat[0]>.6){
        // A worn coat prints patchily.
        const mm=Math.min(.26,.05+coat[0]*.012)*(.45+rough(x*.7,i*.37));
        if(mm<.05)continue;
        const share=mm/coat[0];
        add(k,mm,coat[1]/coat[0],coat[2]/coat[0],coat[3]/coat[0],0);
        for(let c=0;c<4;c++)coat[c]*=1-share;
        state.dirty=true;
      }
    }
  }
  const coatColor=coat=>mix(coat[0],coat[1],coat[2],coat[3]);
  // Water has come down as far as this distance. Everything above it rinses.
  function wash(d){
    state.front=front=d===null?-1:rowAt(d)+1;
    if(d!==null)for(let i=0;i<front;i++)if(live[i]<.2)live[i]=.2;
  }
  function clear(){depth.fill(0);for(const c of channels)c.fill(0);live.fill(0);touched.fill(1);state.front=front=-1;state.turn=spin=owed=streams.length=0;state.flow=dripping=0;state.dirty=true;}
  function covered(){let c=0;for(let k=0;k<n;k++)if(depth[k]>.1)c++;return c/n;}
  return Object.assign(state,{pour,update,sample,colorAt,cellAt,colorOf,dab,roll,coatColor,wash,clear,covered,rowAt,place});
}
