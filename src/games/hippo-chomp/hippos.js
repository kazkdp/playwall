import { Group, CylinderGeometry, Mesh, ShaderMaterial, Vector4, Color } from 'three';
import { carving, PAINT, CHEEKS, INK, BRASS, IVORY } from './paint.js';
import { ANGLES } from './pond.js';

// A bent enamel visor. Draw both eyes in its UV space, in one pass.
function visor(head) {
  const look = new Vector4();
  const m = new Mesh(new CylinderGeometry(.069,.069,.052,22,1,true,Math.PI-1,2),
    new ShaderMaterial({
      uniforms: { look: { value: look } },
      vertexShader: `
        varying vec2 v;
        void main() {
          v = uv;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 v;
        uniform vec4 look;
        float disk(vec2 p,float r) {
          return 1.-smoothstep(r-.035,r+.035,length(p));
        }
        void main() {
          float side = sign(v.x-.5);
          vec2 p = vec2((v.x-.5)*5.3-side*1.02,(v.y-.5)*2.);
          vec3 col = vec3(.014,.008,.043)+.045*pow(v.y,4.);
          if (look.w != 0.) {
            float curve = look.w>0. ? .21-1.35*p.x*p.x : -.14+abs(p.x)*.64;
            float line = 1.-smoothstep(.085,.15,abs(p.y-curve));
            col += vec3(line*(1.-smoothstep(.43,.51,abs(p.x))));
            if(look.w<0.) col += vec3(.08,.68,1.)*disk(p-vec2(side*.35,-.45),.15);
          } else {
            vec2 pupil = p-vec2(look.x*.20,look.y);
            col = mix(col,vec3(1.,.96,.79),disk(p*vec2(1.18,1.),.66+.16*look.z));
            col = mix(col,vec3(.035,.012,.07),disk(pupil,.33-.10*look.z));
            col += vec3(disk(pupil-vec2(-.09,.13),.092));
          }
          gl_FragColor = vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    }));
  m.position.set(0,.055,-.004);
  m.rotation.x = .42;
  head.add(m);
  return look;
}

function hippo(root,angle,i) {
  const base = new Group(), sled = new Group();
  root.add(base); base.rotation.y = angle; base.add(sled);
  if (!i) base.scale.y = .87; // keep sight of the funnel over Red’s hat
  const body = carving(), face = carving(), lower = carving();
  const c = PAINT[i], light = CHEEKS[i];
  body.ball(c,0,.062,.305,.085,.065,.079);
  body.ball(light,0,.093,.315,.061,.036,.06);
  body.box(INK,0,-.012,.303,.157,.037,.117);
  body.box(c,0,.007,.305,.154,.02,.117);
  for (const side of [-1,1]) {
    body.ball(c,side*.07,.035,.302,.03,.031,.045);
    for (let j=-1;j<=1;j++) body.ball(IVORY,side*.089,.028,.31+j*.015,.011,.009,.007);
    body.ball(BRASS,side*.061,.062,.351,.014);
    face.ball(c,side*.053,.079,.018,.021,.022,.017,side*-.44);
    face.ball(light,side*.053,.08,.006,.014,.015,.01);
    lower.box(IVORY,side*.041,.024,-.088,.015,.026,.013);
    lower.ball(IVORY,side*.041,.037,-.088,.0075,.006,.0065);
    face.ball(INK,side*.032,.036,-.093,.009,.006,.008);
    for (let j=0;j<3;j++) face.ball(c,side*(.048+j*.005),.024+j%2*.005,-.098+j*.003,.003);
  }
  // Little boater hats with a coloured band and a brass rivet.
  face.ball(c,0,.04,0,.074,.055,.062);
  face.drum(BRASS,0,.09,.002,.047,.007);
  face.drum(IVORY,0,.102,.002,.032,.019,.035);
  face.drum(c,0,.098,.002,.035,.008);
  face.ball(BRASS,0,.099,-.033,.006);
  face.ball(light,0,.014,-.066,.071,.035,.047);
  face.ball(0x792342,0,-.01,-.065,.061,.014,.042);
  lower.ball(c,0,.015,-.059,.068,.016,.05);
  lower.ball(0x661b39,0,.025,-.059,.061,.01,.043);
  lower.ball(0xff6875,0,.031,-.069,.042,.007,.027);
  // The neck is part of the lower sled. Pull its rear ring back to the shell.
  lower.drum(c,0,.061,.017,.044,.034,.044,18,Math.PI/2);
  const shell = body.mesh(base);
  const head = face.mesh(sled), chin = lower.mesh(sled), eyes = visor(head);
  const positions = chin.geometry.attributes.position;
  const rear = [];
  for (let j=0;j<positions.count;j++) if (positions.getZ(j)>.03) rear.push(j);
  chin.frustumCulled = false;
  let lastReach = -1;
  const hot = new Color(0xff2012);
  function pose(sim,t) {
    const h = sim.hippos[i], cheer = sim.winner===i;
    const sneeze = h.sneeze, jaw = cheer ? .5+.4*Math.sin(t*14) : h.jaw;
    const reach = h.reach*.185;
    sled.position.set(0,cheer ? .023*Math.abs(Math.sin(t*9)) : .005*h.jaw,.278-reach);
    if (reach !== lastReach) {
      for (let j=0;j<rear.length;j++) positions.setZ(rear[j],.034+reach);
      positions.needsUpdate = true;
      lastReach = reach;
    }
    head.position.y = .048;
    head.rotation.x = jaw*.51 + (sneeze>.7 ? .2 : 0);
    head.rotation.z = sneeze ? .135*Math.sin(t*55)*sneeze : .046*Math.sin(t*3+i);
    chin.scale.x = 1+.08*jaw;
    shell.scale.y = 1-.12*h.reach+.06*Math.sin(t*4+i);
    eyes.set(-h.gaze,-.15+.13*h.near,sim.gold>0 ? 1 : 0,cheer ? 1 : sneeze ? -1 : 0);
    const heat = Math.min(1,sneeze*10);
    shell.material.emissive.copy(hot).multiplyScalar(heat*.95);
    head.material.emissive.copy(shell.material.emissive);
    chin.material.emissive.copy(shell.material.emissive);
    shell.material.color.setRGB(1,1-.92*heat,1-.92*heat);
    head.material.color.copy(shell.material.color);
    chin.material.color.copy(shell.material.color);
  }
  return pose;
}

export function actors(root) {
  const pose = ANGLES.map((a,i)=>hippo(root,a,i));
  const prize = carving();
  prize.drum(BRASS,0,0,0,.046,.024,.038);
  prize.ring(0xffed86,0,-.008,0,.04,.004);
  for (let i=0; i<7; i++) {
    const a = i*Math.PI*2/7, x = .04*Math.sin(a), z = .04*Math.cos(a);
    prize.drum(BRASS,x,.026,z,.003,.042,.019,5);
    prize.ball(0xffed86,x,.047,z,.006);
    prize.ball(i%2 ? 0xff3652 : 0x15dce7,x*1.1,.001,z*1.1,.006);
  }
  const crown = prize.mesh(root);
  return (sim,t) => {
    for (let i=0;i<4;i++) pose[i](sim,t);
    crown.visible = sim.winner>=0;
    if (crown.visible) {
      const h = sim.hippos[sim.winner], k = Math.min(1,sim.celebrate*3.5);
      const height = sim.winner ? .18 : .158;
      crown.position.set(h.x*.278,height+.083*Math.sin(k*Math.PI)+.023*Math.abs(Math.sin(t*9)),h.z*.278);
      crown.rotation.y = t*2;
      crown.scale.setScalar(k+.38*Math.sin(k*Math.PI));
    }
  };
}
