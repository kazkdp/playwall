import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { tricks } from './feats.js';
import { names } from './crew.js';
import { compare, line } from './cup.js';

const plum = '#421961', gold = '#ffdc67', mint = '#70efda', white = '#fff9eb';
const colors = ['#cc96ff',mint,'#ffa445','#70c5ff','#ff86af','#b7f662'];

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
    ctx.roundRect(x,y,w,h,r);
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
  let page = '', pressed = '', held = 0, armed = true;
  function show(view, model) {
    page = view;
    zones.length = 0;
    card.visible = !!page;
    tab.visible = replay.visible = !page;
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
        box(ctx,u-63,v-58,126,103,48,found ? colors[i] : '#72438b');
        text(ctx,found ? '•ᴗ•' : '?',u,v,47,found ? plum : white);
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
      if (tab.visible && Math.hypot(t.x+x,t.y-y) < .056) return 'levels';
      if (replay.visible && Math.hypot(t.x-x,t.y-y) < .056) return 'retry';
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
      let id = '';
      for (let i = 0; i < tips.length && !id; i++) id = hit(tips[i]);
      if (!id) { armed = true; held = 0; pressed = ''; return false; }
      if (pressed !== id) { pressed = id; held = 0; }
      if (!armed || (held += Math.min(dt,.04)) < .055) return false;
      armed = false;
      action(id);
      return true;
    },
    dispose() { for (const map of maps) map.dispose(); },
  };
}
