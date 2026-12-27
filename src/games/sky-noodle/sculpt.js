import {
  BufferGeometry, Color, Euler, Float32BufferAttribute, Mesh, Vector3,
} from '@iwsdk/core';
import { TAU } from './flight.js';

export const GOLD = 1, LIGHT = 2;
const palette = new Map();
const v = new Vector3(), n = new Vector3(), euler = new Euler();

// Indexed surfaces with a shared finish attribute. Bake rigid parts of each
// articulated piece together, including the tiny markings on the face.
export class Sculpt {
  xyz = [];
  normals = [];
  colors = [];
  surface = [];
  indices = [];

  vertex(p, normal, color, finish, u, h) {
    this.xyz.push(p.x, p.y, p.z);
    this.normals.push(normal.x, normal.y, normal.z);
    let rgb = palette.get(color);
    if (!rgb) { rgb = new Color(color); palette.set(color,rgb); }
    this.colors.push(rgb.r, rgb.g, rgb.b);
    this.surface.push(u, h, finish);
  }

  grid(cols, rows, sample, poles = false) {
    const base = this.xyz.length / 3;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        sample(i / cols, j / rows, i, j);
        if (i === cols || j === rows) continue;
        const a = base + j * (cols + 1) + i, b = a + cols + 1;
        if (!poles || j>0) this.indices.push(a, a + 1, b);
        if (!poles || j<rows-1) this.indices.push(b, a + 1, b + 1);
      }
    }
  }

  oval(center, radius, color, finish = 0, rot = [0,0,0], sides = 10) {
    euler.set(...rot);
    const [x,y,z] = radius, c = new Vector3(...center);
    this.grid(sides, Math.max(4, Math.round(sides * .48)), (u,h) => {
      const a = TAU * u, b = Math.PI * (h - .5);
      const dx = Math.sin(a) * Math.cos(b), dy = Math.sin(b), dz = Math.cos(a) * Math.cos(b);
      v.set(dx*x, dy*y, dz*z).applyEuler(euler).add(c);
      n.set(dx/x, dy/y, dz/z).normalize().applyEuler(euler);
      this.vertex(v, n, color, finish, u, h);
    }, true);
  }

  // Tapered cubic brushstroke. Each control point includes the radius.
  sweep(points, color, finish = 0, sides = 6, steps = 8, flat = 1) {
    const p = new Vector3(), dir = new Vector3(), side = new Vector3(), axis = new Vector3();
    const [a,b,c,d] = points;
    let r, slope;
    this.grid(sides, steps, (u,h,i,j) => {
      if (!i) {
        const t = 1 - h;
        const value = k => t*t*t*a[k] + 3*t*t*h*b[k] + 3*t*h*h*c[k] + h*h*h*d[k];
        const deriv = k => 3*(t*t*(b[k]-a[k]) + 2*t*h*(c[k]-b[k]) + h*h*(d[k]-c[k]));
        p.set(value(0), value(1), value(2)); r = value(3);
        dir.set(deriv(0), deriv(1), deriv(2));
        slope = deriv(3) / Math.max(.001, dir.length()); dir.normalize();
        if (!j) side.set(Math.abs(dir.x) < .85 ? 1 : 0, Math.abs(dir.x) < .85 ? 0 : 1, 0);
        axis.crossVectors(side, dir).normalize(); side.crossVectors(dir, axis);
      }
      const sn = Math.sin(u*TAU), cs = Math.cos(u*TAU);
      v.copy(p).addScaledVector(side, sn*r).addScaledVector(axis, cs*r*flat);
      n.copy(side).multiplyScalar(sn).addScaledVector(axis, cs/flat).addScaledVector(dir, -slope).normalize();
      this.vertex(v, n, color, finish, u, h);
    });
  }

  geometry() {
    const g = new BufferGeometry();
    for (const [name, values] of [['position',this.xyz], ['normal',this.normals], ['color',this.colors], ['surface',this.surface]]) {
      g.setAttribute(name, new Float32BufferAttribute(values, 3));
    }
    g.setIndex(this.indices);
    return g;
  }
  mesh(parent, material) {
    const m = new Mesh(this.geometry(), material);
    parent.add(m);
    return m;
  }
}

// Mochi can straddle the glass. Clip only the submerged
// fragments by intersecting the eye ray with the rounded opening. All
// scenery uses the cheaper 0x80 stencil test instead.
export const pane = `
  uniform vec3 aperture;
  uniform float tunnel;
  varying vec3 point;
  varying vec3 eye;
  void clipGlass() {
    if (tunnel>.5 && point.z>=aperture.z) discard;
    if (eye.z <= aperture.z || dot(point-eye,point-eye)<.245*.245) discard;
    if (point.z < aperture.z) {
      vec2 hit = mix(eye.xy,point.xy,(eye.z-aperture.z)/(eye.z-point.z));
      float r = min(.05,min(aperture.x,aperture.y)*.16);
      vec2 q = abs(hit)-aperture.xy+r;
      if (length(max(q,vec2(0.))) > r) discard;
    }
  }`;
