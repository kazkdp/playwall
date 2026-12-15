// A small stage set behind both arches. The outline follows the skyline in
// valley.webp in a 920 by 368 reference frame (origin at the upper left).
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial,
} from '@iwsdk/core';
import { trunkRadius } from './tree-shape.js';

const skyline = [
  [0,0],[125,0],[146,54],[153,90],[185,104],[207,106],[228,98],[250,106],
  [261,122],[261,92],[256,85],[273,79],[290,84],[289,93],[286,94],[292,126],
  [308,145],[324,157],[339,160],[348,166],[364,190],[353,190],[346,226],
  [356,237],[380,239],[410,264],[442,266],[461,253],[495,243],[517,238],
  [534,217],[551,210],[583,213],[603,167],[632,149],[655,139],[680,135],
  [686,104],[700,93],[712,89],[733,77],[765,70],[787,63],[814,31],[848,0],[920,0],
];

// Project from one reference pose ONCE. Every surface then stays fixed in
// metres for both eyes, including when a player leans around the tree.
export function createValley(w, h, art, magic) {
  const width = (w/2 + trunkRadius(w)) * 1.96;
  const height = Math.max(h * 1.04, width * .38);
  const eye = Math.min(1.28, .87 + .19*w);
  const xyz = [], uv = [], layer = [], indices = [];
  function point(x, y, depth, plane) {
    const k = depth / eye;
    const u = x / 920, v = 1 - y / 368;
    xyz.push((u-.5)*width*(1+k), (v-.5)*height*(1+k)-.045*k, -depth);
    uv.push(u,v);
    layer.push(plane);
  }

  // The distant ridges use the centre of the illustration, normally hidden
  // by the trunk. Overscan the view for close and oblique approaches.
  for (const y of [-2300,2668]) for (const x of [-4300,5220]) point(x,y,4.8,0);
  indices.push(0,2,1, 1,2,3);

  // Extrude the painted house and cliff silhouettes against the mountains.
  // The path and pond run down towards the sill, closer than either building.
  const edge = [[-1300,0],[-95,0],...skyline,[1015,0],[2220,0]];
  const rows = 24;
  for (let j=0; j<edge.length; j++) {
    const [x,top] = edge[j];
    const far = 1.04 + .64 * Math.max(0, Math.min(1, (x-355)/240));
    for (let i=0; i<=rows; i++) {
      const y = i === rows ? 1400 : top + (368-top)*i/(rows-1);
      const bank = Math.max(0,Math.min(1,(y-241)/127));
      const depth = .25 + (far-.25)*(1-bank)**1.6;
      const p = xyz.length/3;
      point(x,y,depth,1);
      if (i && j) {
        const a = p-rows-2;
        indices.push(a,a+1,p, a,p,p-1);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv,2));
  geo.setAttribute('layer', new Float32BufferAttribute(layer,1));
  geo.setIndex(indices);
  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { art:{value:art}, frame:{value:[w,h]}, ...magic },
    vertexShader: `
      attribute float layer;
      varying vec3 eye, pos, coords;
      void main() {
        eye = (inverse(modelMatrix) * vec4(cameraPosition,1.)).xyz;
        coords = vec3(uv,layer);
        pos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos,1.);
      }`,
    fragmentShader: `
      uniform sampler2D art;
      uniform vec2 frame;
      uniform vec3 enchant;
      uniform float time, wind, sunlight;
      float litPane(vec2 p, vec2 centre, vec2 radius) {
        vec2 d=(p-centre)/radius;
        return max(0.,1.-dot(d,d)*.45);
      }
      // Small pairs of swifts against the far ridge. Wing stroke is fastest
      // at the tip, with pauses to glide between beats.
      float swift(vec2 p, float phase) {
        vec2 d=p*vec2(78.,31.);
        float x=abs(d.x);
        float stroke=sin(phase*9.)*smoothstep(-.5,.3,sin(phase*2.7));
        float y=x*(.74+stroke*.71-x*.7);
        return (1.-smoothstep(.045,.18,abs(d.y-y)))*(1.-smoothstep(.56,1.,x));
      }
      varying vec3 eye, pos, coords;
      void main() {
        vec2 hit = mix(eye.xy,pos.xy,eye.z/max(.001,eye.z-pos.z));
        if (eye.z <= 0. || any(greaterThan(abs(hit),frame*.5))) discard;
        vec2 p = coords.xy;
        vec3 c;
        if (coords.z < .5) {
          // Distant, cool ridge. A layer of sunlit haze moves over it.
          float u = .538 + .095*sin((p.x-.5)*4.8);
          float v = .47+(p.y-.5)*1.12;
          float haze = 1.-smoothstep(.22,.51,v);
          v = clamp(v,.24,.90);
          float sky = smoothstep(.71,.92,v);
          c = texture2D(art,vec2(u+.005*sky*sin(time*.08),v)).rgb;
          c = mix(c,vec3(1.,.74,.37),.10+.55*sky);
          c = mix(c,vec3(.34,.50,.47),haze*.86);
          c = mix(c,vec3(.51,.78,1.),smoothstep(.94,1.6,p.y));
          c += vec3(.18,.13,.075)*pow(.5+.5*sin(21.*p.y+9.*p.x+time*.19),5.);
          float flight = fract(time*.039+.13);
          vec2 bird = vec2(1.45-flight*1.9,.81+.043*sin(10.*flight));
          if(abs(p.x-bird.x)<.08 && abs(p.y-bird.y)<.08) {
            float wings = swift(p-bird,time)+swift(p-bird-vec2(.037,.024),time+.45);
            c = mix(c,vec3(.15,.12,.14),.84*wings);
          }
        } else {
          vec2 q = clamp(p,.001,.999);
          float water = smoothstep(.56,.65,q.x)*(1.-smoothstep(.25,.292,q.y));
          float fall = (1.-smoothstep(.018,.058,abs(q.x-.724-.13*q.y)))
                       *smoothstep(.27,.34,q.y)*(1.-smoothstep(.69,.81,q.y));
          float flow = sin(q.y*119.+time*6.+5.*sin(q.x*110.));
          q.y += .002*water*sin(q.y*180.+q.x*42.+time*2.3)+.002*fall*flow;
          // Rings spread out from the base of the falls. Compress their
          // vertical radius in the painted perspective.
          float radius=length((q-vec2(.757,.284))*vec2(1.,1.28));
          float rings=sin(radius*182.-time*5.3)*water*(1.-smoothstep(.05,.17,radius));
          q.y+=.003*rings;
          c = texture2D(art,q).rgb;
          c+=vec3(.11,.22,.24)*max(0.,rings)*smoothstep(.26,.6,c.b);
          float glint = water*pow(max(0.,flow),16.)*.45 + fall*(.5+.5*flow)*.23;
          c += glint*smoothstep(.22,.75,c.b)*vec3(.8,.97,1.);
          if(q.x<.45) {
            float flicker=.84+.08*sin(3.1*time)+.08*sin(7.2*time);
            float panes=litPane(q,vec2(.138,.466),vec2(.034,.078))+
                        litPane(q,vec2(.252,.65),vec2(.015,.036))+
                        litPane(q,vec2(.355,.454),vec2(.014,.043));
            float dapple=sin(q.x*77.+q.y*12.+wind)+cos(q.y*37.-time*.37);
            c*=.94+.12*smoothstep(.15,1.8,dapple);
            c+=vec3(1.,.49,.08)*(.08*litPane(q,vec2(.24,.42),vec2(.06,.10))+
              panes*(.28+.11*sin(time*1.6))*flicker);
          }
          c += enchant*(.035+glint*.75);
          // Recede into forest shadow at extreme angles.
          c = mix(c,vec3(.012,.028,.017),.97*smoothstep(.0,.085,length(p-q)));
        }
        float shaft=p.x+.30*p.y+wind*.008;
        float rays=pow(.5+.5*sin(74.*shaft+.25*sin(time*.38)),9.);
        c+=vec3(1.,.70,.31)*(.07+.18*sunlight)*(.34+.66*rays)*
          smoothstep(.12,.75,p.y)*(1.-smoothstep(.04,.23,abs(shaft-.48)));
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geo,material);
  mesh.name = 'Valley through the roots';
  // Let the opaque frame reject hidden fragments before shading the water.
  mesh.renderOrder = 1;
  // Place moving mist and smoke just in front of the matching painted surfaces.
  function anchor(x,y,depth) {
    const k=depth/eye;
    return [(x/920-.5)*width*(1+k), (.5-y/368)*height*(1+k)-.045*k, -depth];
  }
  return { mesh, chimney:anchor(273,82,1.02), spray:anchor(691,251,1.28) };
}
