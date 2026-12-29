// Paper theatre. Two painted layers at real depths, with a tiny train
// running across the viaduct. PlaySystem owns the mask during the unfold.
import {
  AlwaysStencilFunc,
  CanvasTexture,
  EqualStencilFunc,
  Group,
  KeepStencilOp,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ReplaceStencilOp,
  SRGBColorSpace,
} from 'three';

function paint(layer) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = layer === 2 ? 384 : 1536;
  canvas.height = layer === 2 ? 96 : 768;
  const c = canvas.getContext('2d');
  function rect(x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  }
  function hill(x, y, w, h, col) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fill();
  }
  function triangle(x, y, w, h, col) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x - w, y);
    c.lineTo(x, y - h);
    c.lineTo(x + w, y);
    c.fill();
  }
  if (!layer) {
    const sky = c.createLinearGradient(0, 162, 0, 459);
    sky.addColorStop(0, '#549bd7');
    sky.addColorStop(1, '#ffe8b6');
    rect(0, 0, 1536, 768, sky);
    hill(859, 326, 36, 36, '#ffefaa');
    for (let i = 0; i < 11; i++) {
      const x = i * 161,
        y = 299 + Math.cos(i * 5) * 46;
      for (let j = -1; j < 2; j++) hill(x + 25 * j, y + 10 * Math.abs(j), 30, 19, '#fff3d7');
      hill(x, y + 15, 70, 10, '#fff3d7');
    }
    for (let i = 0; i < 19; i++) {
      const x = 86 * i,
        h = 91 + 42 * Math.sin(i * 2);
      triangle(x, 475, 132, h, '#87adba');
      triangle(x, 475 - h * 0.75, 33, h * 0.25, '#f4efda');
    }
    for (let i = 0; i < 14; i++) hill(i * 128, 515, 168, 116 + 25 * Math.sin(i * 5), '#77b694');
    rect(0, 481, 1536, 310, '#3a8b78');
  } else if (layer === 1) {
    for (let i = 0; i < 14; i++) {
      const x = 126 * i;
      hill(x, 521, 142, 84 + 31 * Math.sin(i * 2), '#aec965');
      for (let j = 0; j < 4; j++) {
        const u = x + 23 * j,
          y = 445 + 22 * Math.sin(i * 2 + j * 0.5);
        rect(u, y - 19, 20, 21, '#fff2bf');
        triangle(u + 10, y - 19, 14, j === 2 ? 24 : 12, j % 2 ? '#c45d42' : '#416783');
        rect(u + 6, y - 13, 7, 12, '#725547');
      }
    }
    rect(0, 490, 1536, 278, '#458d71');
    for (let i = 0; i < 32; i++) {
      const x = 48 * i;
      rect(x, 424, 48, 10, '#b95839');
      rect(x, 434, 9, 115, '#874f42');
      c.strokeStyle = '#bd6746';
      c.lineWidth = 7;
      c.beginPath();
      c.arc(x + 28, 457, 23, Math.PI, Math.PI * 2);
      c.stroke();
      hill(x, 605, 92, 64 + 37 * Math.sin(i * 0.58), '#69ae70');
      if (i % 3 !== 0) for (let j = 0; j < 3; j++) triangle(x, 551 - j * 17, 25 - j * 4, 43, '#246f66');
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const x = i * 96;
      rect(x + 6, 39, 84, 38, ['#cd5539', '#168879', '#eaa532', '#df3f2b'][i]);
      if (i < 3) for (let j = 0; j < 3; j++) rect(x + 14 + j * 25, 42, 17, 17, '#fff2c5');
      else {
        rect(x + 12, 16, 33, 36, '#a83932');
        rect(x + 66, 12, 17, 32, '#293b58');
      }
      rect(x + 4, i === 3 ? 11 : 30, i === 3 ? 46 : 88, 9, '#244660');
      for (const s of [26, 71]) hill(x + s, 81, 14, 14, '#263458');
    }
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function windowArt(parent, w, h) {
  const root = new Group();
  parent.add(root);
  const mask = new Mesh(
    new PlaneGeometry(w - 0.006, h - 0.006),
    new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
    }),
  );
  mask.renderOrder = -90;
  root.add(mask);
  const unit = Math.max(w, 1.5 * h);
  for (let i = 0; i < 3; i++) {
    const mesh = new Mesh(
      new PlaneGeometry(i === 2 ? 0.33 * unit : (i ? 4 : 12) * unit, i === 2 ? 0.0825 * unit : (i ? 2 : 6) * unit),
      new MeshBasicMaterial({ map: paint(i), alphaTest: 0.5, toneMapped: false }),
    );
    mesh.position.z = [-2.7, -0.59, -0.57][i];
    root.add(mesh);
  }
  const train = root.children[3];
  train.position.y = -0.064 * unit;
  function sync(t) {
    train.position.x = (((t * 0.105 + 1.15) % 2.6) - 1.3) * unit;
    mask.visible = !mask.material.userData.pwClip;
    if (!mask.visible) return false;
    for (const o of root.children) {
      const m = o.material;
      m.stencilWrite = true;
      m.stencilRef = 128;
      m.stencilFunc = o === mask ? AlwaysStencilFunc : EqualStencilFunc;
      m.stencilZPass = o === mask ? ReplaceStencilOp : KeepStencilOp;
    }
    return true;
  }
  sync(0);
  return sync;
}
