import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { tricks } from './feats.js';
import { names } from './crew.js';
import { compare, line } from './cup.js';

const plum = '#421961', gold = '#ffdc67', mint = '#70efda', white = '#fff9eb';
const colors = ['#cc96ff',mint,'#ffa445','#70c5ff','#ff86af','#b7f662'];

// The album echoes each silhouette so a child can find a friend by sight.
function portrait(ctx,i,x,y) {
  if (!ctx) return;
  const color=colors[i];
  function oval(dx,dy,rx,ry,tint,angle=0) {
    ctx.fillStyle=tint;
    ctx.beginPath();
    ctx.ellipse(x+dx,y+dy,rx,ry,angle,0,Math.PI*2);
    ctx.fill();
  }
  for (const s of [-1,1]) {
    if (i===3) {
      oval(s*62,15,26,9,color,s*.39);
      oval(s*11,-46,7,20,mint,s*.72);
      oval(s*25,-59,11,7,'#c2fff8');
    } else if (i===4) {
      oval(s*23,-46,13,33,color,s*.26);
      oval(s*23,-47,6,24,'#ffd0cf',s*.26);
    } else if (i===5) {
      for(let k=-1;k<=1;k++) oval(s*67,k*19,21,8,mint,-k*s*.51);
    }
  }
  const glaze=ctx.createLinearGradient(x,y-49,x,y+44);
  glaze.addColorStop(0,white);
  glaze.addColorStop(.3,color);
  glaze.addColorStop(1,color);
  oval(0,0,i===1?43:i===4?51:61,i===1?60:45,glaze);
  if(i===0) {
    oval(-9,-42,36,19,'#ed2856',-.23);
    oval(-13,-60,10,10,white);
  }
  if(i===1) oval(-3,-60,7,15,color,-.62);
  oval(-28,-21,11,5,white,-.54);
  for (const s of [-1,1]) {
    oval(s*21,0,6,8,plum);
    oval(s*21-2,-2,2,2,white);
    oval(s*30,11,7,4,'#ff8591');
  }
  ctx.beginPath();
  ctx.arc(x,y+6,11,.45,Math.PI-.45);
  ctx.strokeStyle=plum;
  ctx.lineWidth=4;
  ctx.stroke();
}

// Like the ball, the controls use the wall-local index tips already
// tracked by the host. No ray, pinch or extra hand model is needed.
export function menu(root, PW, p, action) {
  const zones = [], maps = [];
  const x = Math.min(.42, PW*.39), y = p.restY+.22, z = .14;
  function panel(name, w, h, px, py, pixels) {
    const canvas = globalThis.document?.createElement('canvas');
    if (canvas) { canvas.width = pixels; canvas.height = pixels*h/w; }
    const map = canvas && new CanvasTexture(canvas);
    if (map) { map.colorSpace = SRGBColorSpace; maps.push(map); }
    const m = new Mesh(new PlaneGeometry(w,h), new MeshBasicMaterial({
      map: map || null, transparent:true, depthWrite:false, depthTest:false,
    }));
    m.name = name;
    m.renderOrder = 990;
    m.position.set(px,py,z);
    root.add(m);
    return { mesh:m, ctx:canvas?.getContext('2d') };
  }
  function box(ctx, x, y, w, h, r, color) {
    if (!ctx) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x,y,w,h,r);
    else ctx.rect(x,y,w,h);
    ctx.fill();
  }
  function text(ctx, label, x, y, size, color = white, max = 936) {
    if (!ctx) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 ' + size + 'px sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(label, x, y, max);
  }
  function disc(id, x, label) {
    const control = panel(id,.098,.098,x,y,192);
    box(control.ctx,2,2,188,188,94,white);
    box(control.ctx,11,11,170,170,85,plum);
    text(control.ctx,label,96,99,113,gold);
    return control.mesh;
  }
  const tab = disc('SnackMenu',-x,'☰'), replay = disc('Replay',x,'↻');
  const {mesh:card,ctx} = panel('PartyBook',.54,.405,0,p.restY+.355,1024);
  const scale = .54/1024;
  function button(id, label, left, top, w, color = mint) {
    box(ctx,left,top,w,119,36,color);
    text(ctx,label,left+w/2,top+62,44,plum,w-30);
    zones.push({id, x:(left+w/2-512)*scale, y:card.position.y+(384-top-60)*scale,
      w:w*scale/2, h:60*scale});
  }
  let page = '', pressed = '', held = 0, armed = 0, pressing = 0;
  function show(view, model) {
    page = view;
    pressed = '';
    armed = pressing = held = 0;
    zones.length = 0;
    card.visible = !!page;
    tab.visible = !page && p.phase === 'rest';
    replay.visible = false;
    if (!page) return;
    const {album, index, stages, cup, mode} = model;
    ctx?.clearRect(0,0,1024,768);
    box(ctx,0,0,1024,768,74,white);
    box(ctx,10,10,1004,748,68,plum);
    const title = t => text(ctx,t,512,81,59,gold);
    const row = (s,y) => text(ctx,s,512,y,39);
    if (view === 'pass') {
      title('Player 2');
      row('Player 1  •  ' + line(cup.scores[0]),220);
      row('Pass the headset',357);
      row('Three swings per board',447);
      button('ready','Ready',80,578,864);
    } else if (view === 'results') {
      if (mode === 'family') {
        const diff = compare(...cup.scores);
        title(diff ? 'Player ' + (diff > 0 ? 1 : 2) + ' wins!' : 'A tie!');
        row('1    ' + line(cup.scores[0]),230);
        row('2    ' + line(cup.scores[1]),329);
      } else {
        title(mode === 'daily' ? 'Daily challenge' : 'Bonus round');
        row(line(cup.scores[0]),226);
        row('Best    ' + line(cup.best[mode]),328);
      }
      button(mode,'Again',54,570,435,gold);
      button('resume','Story',532,570,435);
    } else if (view === 'party' || view === 'friends') {
      title(view === 'party' ? 'Party time!' : 'Your jelly friends');
      for (let i = 0; i < names.length; i++) {
        const u = 206+(i%3)*306, v = 216+183*Math.floor(i/3);
        const found = album.friends & (1<<i);
        if (found) portrait(ctx,i,u,v);
        else {
          box(ctx,u-63,v-58,126,103,48,'#72438b');
          text(ctx,'?',u,v,47);
        }
        text(ctx,found ? names[i] : '…',u,v+86,41);
      }
      button('levels','Levels',44,585,281);
      if (album.complete) button('cups','Bonus',359,585,294,gold);
      button('resume',view === 'party' ? 'Mirror' : 'Back',688,585,292);
    } else if (view === 'cups') {
      title('Party games');
      row('Three boards   •   Three swings each',172);
      button('bonus','Bonus smash',64,233,428,gold);
      button('daily','Daily challenge',529,233,428);
      button('family','Two players',64,390,893);
      button('levels','Back',64,578,893,white);
    } else {
      const info = stages[index].design, page = album.pages[info.name];
      title(info.name);
      button('prev','‹',46,145,141);
      button('next','›',837,145,141);
      text(ctx,'Level ' + (index+1) + '   •   Best ' + (page.best || '–'),512,203,44,white,613);
      for (let i = 0; i < 3; i++) {
        text(ctx, (page.mask & (1<<i) ? '★ ' : '☆ ') + ['Rescue','Par ' + info.par,'Trick'][i],
          208+i*304,315,44,page.mask & (1<<i) ? gold : white);
      }
      row(tricks[index],393);
      button('play','Play',45,452,286,gold);
      button('demo','Show me',368,452,286);
      button('friends','Friends',691,452,286);
      if (album.complete) button('cups','Party games',45,601,427,gold);
      button('back',mode === 'tour' ? 'Back' : 'Story',album.complete ? 506 : 45,601,album.complete ? 471 : 932,white);
    }
    if (ctx) card.material.map.needsUpdate = true;
  }
  function hit(t) {
    if (!(Math.abs(t.d-root.position.z-z) <= .052)) return '';
    if (!page) {
      if (Math.hypot(t.x+x,t.y-y) < .056) return 'levels';
      if (Math.hypot(t.x-x,t.y-y) < .056) return 'retry';
    }
    for (let i = 0; i < zones.length; i++) {
      const a = zones[i];
      if (Math.abs(a.x-t.x) <= a.w && Math.abs(a.y-t.y) <= a.h) return a.id;
    }
    return '';
  }
  show('');
  return {
    show, get page() { return page; },
    update(dt, tips, allowReplay) {
      tab.visible = !page && p.phase === 'rest';
      replay.visible = tab.visible && allowReplay;
      // Each hand must enter from outside. A fingertip already on a new
      // control (or reacquired there after tracking loss) isn't a tap.
      let id = '', hand = 0, next = 0;
      for (const tip of tips) {
        const bit = tip.id === 'left' ? 1 : 2;
        const zone = hit(tip);
        if (!zone) { next |= bit; continue; }
        if (!(armed & bit) || (!page && !(zone === 'retry' ? replay.visible : tab.visible))) continue;
        next |= bit;
        if (!id) { id = zone; hand = bit; }
      }
      armed = next;
      if (pressed !== id || pressing !== hand) { pressed = id; pressing = hand; held = 0; }
      if (!id || (held += Math.min(dt,.04)) < .055) return false;
      action(id);
      return true;
    },
    dispose() { for (const map of maps) map.dispose(); },
  };
}
