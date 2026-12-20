import { projectSky } from './vista.js';
import {
  BufferGeometry, Color, Euler, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3, Vector4,
} from '@iwsdk/core';
import { portrait } from './portrait.js';
import { TAU } from './flight.js';

export const GOLD = 1, LIGHT = 2, GLASS = 3, MINT = 4, HAIR = 5, SCALE = 6;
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

// Pip spans the glass in one continuous mesh. Clip only the submerged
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

export function enamel(uniforms) {
  return new ShaderMaterial({
    uniforms: {
      expression:{value:new Vector4(0,0,.6,0)}, focus:{value:new Vector4(0,0,0,0)},
      breeze:{value:new Vector4()}, regal:{value:0}, fade:{value:1}, ...uniforms,
    },
    vertexColors: true,
    vertexShader: `
      attribute vec3 surface;
      uniform mat4 toStage;
      ${projectSky}
      uniform vec4 breeze;
      uniform float clock, regal;
      varying vec3 point, eye, N, paint, detail;
      varying float front;
      void main(){
        mat4 local = toStage * modelMatrix;
        vec3 v = position;
        front = position.z;
        if (regal>0. && abs(surface.z-1.)<.1 && position.y>.67) {
          float grow=(position.y-.67)*regal;
          v.y+=grow*.61;
          v.x+=sign(v.x)*grow*.19;
          v.z-=grow*.29;
        }
        if (abs(surface.z-5.)<.1 && breeze.w>0.) {
          float flutter = sin(4.8*clock+surface.y*4.-2.7*position.x);
          float amount = surface.y*surface.y*breeze.w*(1.+.65*regal);
          v.x += amount*(.067*flutter-breeze.x);
          v.y += amount*(.058*flutter-breeze.y);
          v.z -= amount*breeze.z;
        }
        point = (local * vec4(v,1.)).xyz;
        eye = (toStage * vec4(cameraPosition,1.)).xyz;
        N = normalize(mat3(local)*normal);
        paint = color;
        detail = surface;
        gl_Position=projectSky(point,modelViewMatrix * vec4(v,1.),push);
      }`,
    fragmentShader: `
      ${pane}
      ${portrait}
      varying float front;
      uniform float clock, pearl, sun, flash, regal, fade, celestial;
      varying vec3 N, paint, detail;
      void main(){
        clipGlass();
        // Object-space dissolve keeps the two eyes in agreement.
        if(fade<1. && fract(dot(floor(point*413.),vec3(.119,.521,.795)))>fade) discard;
        vec3 normal = normalize(N);
        vec3 view = normalize(eye-point);
        vec3 key = normalize(vec3(-.53,.82,.58));
        float diff = dot(normal,key)*.5+.5;
        float rim = 1.-max(0.,dot(normal,view));
        float halfDot = max(0.,dot(normal,normalize(view+key)));
        float f = detail.z;
        vec3 c = paint;
        float shine = .024;
        if (f>9.5) {
          c = mix(c,vec3(1.,.664,.235),detail.y*.74);
          c *= .77+.24*detail.y;
          shine=.093;
        } else if (f>7.5) {
          // Warm light through the pinna, without transparency or refraction.
          c = mix(c,vec3(1.,.54,.244),.43*rim+.32*detail.y);
          c += vec3(.28,.073,.012)*max(.0,-normal.x);
        } else if (f > 3.5) {
          if (f < 4.5 || f > 5.5) {
            c = mix(c,vec3(.134,.134,.59)+.18*cos(vec3(0.,2.,4.)+point.x*8.+clock),celestial);
            c = mix(c,vec3(.71,.67,1.) * (.5+c.g*.6), pearl);
            c = mix(c,vec3(.1,.39,.95) * (.5+c.g*.6), sun);
          }
          if (f > 6.5) {
            float aa = clamp(max(fwidth(detail.x),fwidth(detail.y))*.61,.003,.034);
            if(front>0.) c = facePaint(detail.xy,c,view,aa);
            shine = .009;
          } else if (f > 5.5) {
            float ventral = smoothstep(.302,.337,min(detail.x,1.-detail.x));
            vec2 tile = detail.xy*vec2(14.,36.);
            tile.x += .5 * mod(floor(tile.y),2.);
            float arc = length((fract(tile)-vec2(.5,.04))*vec2(.82,.5));
            float edge = smoothstep(.35,.44,arc)* (1.-smoothstep(.44,.53,arc));
            c += vec3(.145,.089,.18) * edge * (.6+.4*cos(clock*2.+tile.y)) * (1.-smoothstep(.3,1.7,fwidth(tile.y)));
            c += .088*(.5+.5*cos(vec3(0.,2.,4.)+rim*8.+tile.y*.34+clock*.74));
            float rib = smoothstep(.32,.47,abs(fract(tile.y*.68+.17*ventral)-.5));
            c = mix(c,vec3(1.,.849,.59)*(1.-.183*rib),ventral);
            c += regal*vec3(.75,.345,.063)*(.047+edge*.29+rim*.36);
            c += celestial*vec3(.91,.64,.28)*step(.971,fract(sin(dot(floor(tile),vec2(21.3,8.91)))*253.4))*(1.-smoothstep(.09,.22,arc));
            c += rim*vec3(.19,.048,.16);
          } else if (f > 4.5) {
            c = mix(c,vec3(1.,.55,.25),detail.y*.55);
            float strand = detail.x*37.7+detail.y*3.;
            c *= (.61+.43*smoothstep(.02,.48,detail.y))*(.96+.126*cos(strand)+.049*cos(3.*strand));
            shine = .112;
          }
        } else if(f > 2.5) {
          shine = .36;
          c += vec3(.032,.061,.11)*smoothstep(.58,.91,detail.y);
        } else if(f > 1.5) {
          gl_FragColor = vec4(c*1.2,1.);
          #include <colorspace_fragment>
          return;
        } else if(f > .5) {
          c *= .58+.58*smoothstep(-.35,.1,normal.y);
          c += vec3(.86,.62,.18)*pow(max(0.,1.-abs(normal.y+.28)),9.);
          shine = 1.8;
          c += regal*vec3(.56,.38,.071);
        }
        vec3 lit = c * mix(vec3(.25,.21,.39),vec3(1.12,1.05,.98),smoothstep(.12,.98,diff));
        lit += shine * vec3(1.,.89,.75) * pow(halfDot, f > 2.5 && f < 3.5 ? 85. : 34.);
        lit += (vec3(1.,.65,.39)*(.078+.58*diff) + flash*vec3(.55,.41,.11))*rim*rim*rim;
        lit += vec3(1.,.57,.31)*pow(max(0.,dot(normal,normalize(vec3(-.81,.54,-.72)))),4.)*.43;
        gl_FragColor = vec4(lit,1.);
        #include <colorspace_fragment>
      }`,
  });
}
