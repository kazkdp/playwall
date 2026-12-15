// Wall-local metres. The Blender source and the live mesh use the same points.
const { sin, cos, PI, min, max, abs } = Math;
export const trunkRadius = w => min(0.36, w * 0.23, max(0.22, w * 0.18));

export const boughY = (x,w,h) => .477*h + .009*cos(PI*x/trunkRadius(w)) + .003*sin(x*43);

function surface(name) {
  const position = [], uv = [], color = [], index = [];
  function grid(nx, ny, point, flip = false) {
    const base = position.length / 3;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const [x,y,z,u,v,r,g = r,b = g] = point(i / nx, j / ny);
        position.push(x,y,z);
        uv.push(u,v);
        color.push(r,g,b);
        if (i && j) {
          const d = base + j * (nx + 1) + i, a = d - nx - 2;
          if (flip) index.push(a,d,a+1, a,d-1,d);
          else index.push(a,a+1,d, a,d,d-1);
        }
      }
    }
  }
  return { name, position, uv, color, index, grid };
}

export function makeTree(w, h) {
  const trunk = surface('Hollow'), parts = [trunk];
  const r = trunkRadius(w), span = w/2 - r;
  const size = min(1, span / 0.32, h / 0.65);
  // A hollow, cool in shadow with reflected green light in the grain.
  trunk.grid(36, 28, (u,v) => {
    const a = 2*u-1, x = a*r, y = (v-0.5)*h;
    const groove = sin(25*a + 2*sin(5*v)) * sin(14*a - 3*v);
    const lip = a**4 + (1-a**4) * (2*v-1)**6;
    const z = (1-lip) * (-0.094 + 0.012*groove);
    const light = 0.055 + 0.029*groove + 0.34*lip;
    return [x,y,z, x*1.55 + 0.045*sin(5*v+a),y*1.18, light*0.65,light,light*1.26];
  });
  // The pendants hang from this bough. Keep their chains seated at its centre.
  const branch = surface('Jewel bough');
  parts.push(branch);
  branch.grid(40,10,(u,v) => {
    const x = (2*u-1)*r, a = 2*PI*v;
    const radius = .011+.006*(2*u-1)**2+.0018*sin(34*u+2*a);
    const l = .25+.15*sin(a)+.08*cos(a);
    return [x,boughY(x,w,h)+radius*cos(a),.031+radius*sin(a),v*.32,x*2.1,l,l,l*.8];
  },true);
  for (const side of [-1,1]) {
    const arch = surface(side < 0 ? 'Cottage' : 'Falls');
    parts.push(arch);
    // Sweep a bevel from the back of each reveal up to the knotted outer rim.
    arch.grid(80,10,(u,v) => {
      const a = 2*PI*u, c = cos(a), s = sin(a), m = max(abs(c),abs(s));
      const bump = 1 + 0.026*sin(5*a+side) + 0.022*cos(9*a+side);
      const ix = 0.5 + 0.434*c*bump, iy = 0.008 + 0.405*s*bump;
      const ox = 0.5 + 0.5*c/m, oy = 0.5*s/m;
      const x = side * (r + span * (ix+(ox-ix)*v));
      const y = (iy+(oy-iy)*v)*h;
      const ridge = sin(PI*v);
      const z = size * (-0.065*(1-v)**6 + ridge*(0.022+0.009*sin(17*a + v*6)));
      const l = 0.72*(0.24 + 0.44*ridge + 0.15*cos(18*a+v*5) + 0.11*s);
      return [x,y,z, x*1.8+0.05*sin(y*9),y*1.45, l,l*0.87,l*0.75];
    }, side > 0);

    // Forking buttress roots. Align the grain with each limb's tangent.
    const limbs = surface(side < 0 ? 'West roots' : 'East roots');
    parts.push(limbs);
    function limb(path, radius, seed) {
      let length = 0;
      const rings = 36;
      const rows = [];
      for (let i = 0; i <= rings; i++) {
        const t = i / rings;
        const [x,y] = path(t), [px,py] = path(t-0.001), [qx,qy] = path(t+0.001);
        const theta = Math.atan2(qy-py, qx-px);
        if (i) length += Math.hypot(qy-py, qx-px)/(0.002*rings);
        const offset = length*1.8;
        const ring = a => {
          const wave = 0.10*sin(5*a+9*t+seed)+0.06*cos(3*a-11*t);
          const rad = size * radius(t) * (1+wave);
          const dx = rad*cos(a)*sin(theta), dy = -rad*cos(a)*cos(theta);
          const X = x + dx, Y = y + dy;
          const z = size*0.014 + rad*0.78*sin(a);
          const l = .74*max(0.12, 0.34+0.38*sin(a) - 0.21*cos(a)*cos(theta) + wave*1.5);
          return [side*X,Y,z, a/(2*PI)*0.52+0.12*t,offset, l,l*0.93,l*0.78];
        };
        // Fill one strip at a time, sharing vertices along the whole branch.
        rows.push(ring);
      }
      limbs.grid(12,rings,(u,v) => rows[Math.round(v*rings)](u*PI*2), side > 0);
    }

    for (const outer of [0,1]) {
      const s = outer ? -1 : 1;
      const stem = t => [
        r + span*(outer + s*(0.016 + 0.19*(2*t-1)**4 + 0.028*sin(t*11 + side))),
        h*(t-0.5),
      ];
      limb(stem, t => 0.033 + 0.023*(2*t-1)**2 + 0.006*sin(12*t), s);
      limb(t => {
        const [x,y] = stem(t);
        return [x+0.035*size*sin(13*t+s+side),y];
      }, t => 0.008+0.009*sin(PI*t), 3*s);
    }
    for (const top of [-1,1]) {
      limb(t => [
        r*0.48 + (w/2-r*0.48)*t,
        top*h*(0.30+0.16*sin(PI*t*0.91)+0.016*cos(13*t+side)),
      ], t => 0.009+0.035*sin(PI*t)**0.6, top);
    }
  }
  return parts;
}
