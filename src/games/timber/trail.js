import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { BITES } from './bites.js';
import { star } from './board.js';

const ink = '#38194f', cream = '#fff6de', gold = '#ffce42', mint = '#79ffe1';
const W = 1080, H = 630, scale = .54/W;

function box(ctx,x,y,w,h,r,color) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x,y,w,h,r);
  else ctx.rect(x,y,w,h);
  ctx.fillStyle = color;
  ctx.fill();
}
function text(ctx, label, x, y, size, color, width) {
  ctx.font = '900 '+size+'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(label,x,y,width);
}
function sign(panel, label, accent) {
  const { ctx, mesh } = panel;
  if (!ctx) return;
  ctx.clearRect(0,0,360,240);
  box(ctx,0,0,360,240,84,ink);
  box(ctx,8,8,344,208,76,cream);
  box(ctx,20,20,320,184,68,accent);
  box(ctx,91,30,178,12,6,'#ffffffab');
  text(ctx,label,180,124,84,ink,275);
  mesh.material.map.needsUpdate = true;
}

// The stops and their hit areas share one path, winding across the bakery.
export function trail(root, PW, position, album, stages) {
  const maps = [], x = Math.min(.31, PW/2-.082);
  // A shallow offset on the smallest opening keeps both signs in frame.
  const z = Math.min(.112, .05+Math.max(0, PW-.6)*.45);
  function panel(name, px, py, w, h, width, height) {
    const canvas = globalThis.document?.createElement('canvas');
    if (canvas) { canvas.width = width; canvas.height = height; }
    const map = canvas && new CanvasTexture(canvas);
    if (map) { map.colorSpace = SRGBColorSpace; maps.push(map); }
    const mesh = new Mesh(new PlaneGeometry(w,h), new MeshBasicMaterial({
      map: map || null, transparent:true, depthWrite:false,
    }));
    mesh.name = name;
    mesh.position.set(px,py,z);
    mesh.renderOrder = 990;
    root.add(mesh);
    return {mesh, ctx:canvas?.getContext('2d')};
  }
  const tab = panel('MapSign',-x,position.y,.114,.076,360,240);
  const party = panel('PartySign',x,position.y,.114,.076,360,240);
  const { mesh:path, ctx } = panel('StarMap',0,position.y-.231,W*scale,H*scale,W,H);
  const stops = Array.from({length:BITES},(_,i)=>{
    const row = Math.floor(i/4), col = row%2 ? 3-i%4 : i%4;
    return { x:150+260*col, y:120+194*row };
  });
  let armed = 0, pressing = 0, pressed = null, held = 0;
  function draw(current) {
    if (!ctx) return;
    ctx.clearRect(0,0,W,H);
    box(ctx,0,0,W,H,68,ink);
    box(ctx,8,8,W-16,H-24,60,cream);
    const jam = ctx.createLinearGradient(0,0,0,H);
    jam.addColorStop(0,'#89397c'); jam.addColorStop(1,'#402061');
    box(ctx,18,18,W-36,H-44,50,jam);
    ctx.beginPath();
    for (const stop of stops) ctx.lineTo(stop.x, stop.y);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#e9728d'; ctx.lineWidth = 30; ctx.stroke();
    ctx.setLineDash([12,13]);
    ctx.strokeStyle = cream; ctx.lineWidth = 10; ctx.stroke();
    ctx.setLineDash([]);
    for (let i=0; i<stops.length; i++) {
      const {x,y} = stops[i], unlocked = i < album.unlocked;
      const name = stages[i].design.name, mask = album.pages[name].mask;
      box(ctx,x-105,y-78,210,166,53,ink);
      box(ctx,x-99,y-77,198,152,48,unlocked ? cream : '#896495');
      box(ctx,x-91,y-69,182,136,42,i===current ? mint : unlocked ? '#ffb09d' : '#604479');
      if (unlocked) {
        text(ctx,i+1,x,y-30,61,ink,150);
        for (let j=0;j<3;j++) star(ctx,x+(j-1)*51,y+29,24,mask & (1<<j) ? gold : '#916383');
      } else {
        ctx.beginPath(); ctx.arc(x,y-8,19,Math.PI,2*Math.PI);
        ctx.lineWidth=10; ctx.strokeStyle='#d3bbda'; ctx.stroke();
        box(ctx,x-30,y-10,60,45,12,'#d3bbda');
        text(ctx,i+1,x,y+15,31,ink,54);
      }
    }
    star(ctx,930,474,35,gold);
    text(ctx,album.total+' / '+BITES*3,930,548,47,cream,194);
    path.material.map.needsUpdate = true;
  }
  function reset(free) {
    path.visible = false;
    sign(tab,'Map',mint);
    sign(party,free ? 'Story' : 'Party',gold);
    armed = 0;
  }
  function hit(t) {
    if (!(Math.abs(t.d-root.position.z-z) <= .05)) return null;
    if (Math.abs(t.y-position.y)<.044 && Math.abs(Math.abs(t.x)-x)<.062) return t.x<0 ? 'map' : 'party';
    if (path.visible) {
      const u=t.x/scale+W/2, v=(path.position.y-t.y)/scale+H/2;
      for (let i=0;i<album.unlocked;i++) {
        if (Math.abs(stops[i].x-u)<112 && Math.abs(stops[i].y-v)<90) return i;
      }
    }
    return null;
  }
  reset(false);
  return {
    reset, get open() { return path.visible; },
    toggle(current) {
      path.visible = !path.visible;
      if (path.visible) draw(current);
      sign(tab,path.visible ? 'Close' : 'Map',mint);
    },
    update(dt,tips,ready) {
      tab.mesh.visible = party.mesh.visible = ready;
      // Require a fresh approach per hand, including after tracking loss.
      let id = null, hand = 0, next = 0;
      for (const tip of tips) {
        const bit = tip.id === 'left' ? 1 : 2;
        const zone = hit(tip);
        if (zone === null) { next |= bit; continue; }
        if (!ready || !(armed & bit)) continue;
        next |= bit;
        if (id === null) { id=zone; hand=bit; }
      }
      armed = next;
      if (pressed !== id || pressing !== hand) { pressed=id; pressing=hand; held=0; }
      if (id === null || (held += Math.min(dt,.04)) < .055) return null;
      armed = 0;
      return id;
    },
    dispose() { for (const map of maps) map.dispose(); },
  };
}
