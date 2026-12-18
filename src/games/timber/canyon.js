import * as T from 'three';
import { finish, mesh, paint, windowed } from './art.js';

function opening(root, PW, PH) {
  const inset = .004, x = PW / 2 - inset, y = PH / 2 - inset;
  const r = Math.min(.05, Math.min(PW, PH) * .08) - inset;
  const s = new T.Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI);
  const mask = mesh(root, new T.ShapeGeometry(s, 6), new T.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: 128, stencilWriteMask: 0x80,
    stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp,
  }));
  mask.renderOrder = -90;
}

function sky(root, eye) {
  // The entire rear hemisphere closes even grazing views through the mask.
  const g = new T.SphereGeometry(13, 48, 40, Math.PI, Math.PI);
  const p = g.attributes.position, colors = new Float32Array(p.count * 3);
  const c = new T.Color(), high = new T.Color(0x329cdb), horizon = new T.Color(0xffefc5);
  for (let i = 0; i < p.count; i++) {
    c.copy(horizon).lerp(high, T.MathUtils.smoothstep(p.getY(i), -1, 5));
    c.toArray(colors, i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  mesh(root, g, windowed(new T.MeshBasicMaterial({
    side: T.BackSide, vertexColors: true, toneMapped: false,
  }))).position.y = eye;
  const far = paint();
  far.oval(0xffeda1, -2.6, eye + 1.67, -9, 1.22, 1.22, .26);
  for (let i = 0; i < 12; i++) {
    const x = -8 + i * 1.5, h = .52 + .4 * Math.cos(i * 2.3);
    far.add(new T.CylinderGeometry(.49, .77, 1, 7), 0xd99478, x, eye - 2 + h, -7.3, 2.2, 3, 1.9);
    if (i % 3 === 0) {
      for (let j = 0; j < 3; j++) far.oval(0xfff9df, x + .6 * j, eye + 1.18 + h, -6.8, 1.42, .22 + (j % 2) * .25, .6);
    }
  }
  mesh(root, far.geometry(), finish(0, true, true));
}

export function canyon(root, PW, PH, eye, floor) {
  opening(root, PW, PH);
  sky(root, eye);
  const rock = paint(), half = PW * .475;
  // Strata close each side behind the stepped buttes. The floor continues
  // out under the window, leaving the plinth lip visible from above.
  rock.box(0xca815f, 0, floor - 3.32, -5, 18, .55, 10);
  for (const s of [-1, 1]) {
    rock.box(0xbb6951, s * (half + 2.38), floor - 1.35, -3.81, .68, 3.8, 8, 0, -s * .42);
    for (let i = 0; i < 8; i++) {
      const z = -.87 - i * .9, x = s * (half + .93 + .43 * i);
      const top = floor + .44 + .14 * i + .41 * Math.cos(i * 2 + s);
      for (let j = 0; j < 4; j++) {
        const height = j === 0 ? .12 : j === 1 ? .31 : j === 2 ? .18 : 4.3;
        const y = top - height / 2 - [0, .12, .43, .61][j];
        rock.add(new T.CylinderGeometry(.48, .55, 1, 7),
          [0xffc57e, 0xe8844c, 0xffac61, 0xba5340][j], x, y, z, 1.24 + j * .047, height, 1.5, 0, i);
      }
    }
  }
  rock.soft(0xd08a54, 0, floor - .365, -1.5, half * 1.9, .56, 1.8);
  rock.box(0x9a593d, 0, floor - .72, -1.5, half * 1.77, .28, 1.72);
  rock.box(0xbd7045, 0, floor - 2.03, -1.5, half * 1.65, 2.5, 1.6);
  rock.soft(0xf7c581, 0, floor - .055, -1.5, half * 2, .11, 1.9);
  for (let i = 0; i < 9; i++) {
    const x = half * (i - 4) / 4.5;
    rock.box(i % 2 ? 0xb36639 : 0xffda88, x, floor - .049, -.549, half * .135, .036, .009, 0, 0, -.28);
  }
  mesh(root, rock.geometry(), finish());
}
