import { costume } from './characters.js';
import { visitors, PEEP, STILTS } from './visitors.js';
import {
  T,
  V,
  group,
  Bake,
  canvas,
  mesh,
  output,
  sin,
  cos,
  clamp,
  ink,
  milk,
  gold,
  red,
  mint,
} from './art.js';

// Diner pictograms are painted at high resolution, never rasterised text.
function ticket(parent) {
  let paint;
  const map = canvas(768, 320, (g) => {
    paint = g;
  });
  const bubble = mesh(
    parent,
    new T.PlaneGeometry(0.46, 0.192),
    new T.MeshBasicMaterial({ map, alphaTest: 0.45 }),
  );
  function show(order) {
    const g = paint;
    g.clearRect(0, 0, 768, 320);
    const items = order.split(''),
      w = items.length * 208 + 68;
    function rect(c, x, y, w, h, r) {
      g.fillStyle = c;
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      g.fill();
    }
    function oval(c, x, y, w, h) {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, w, h, 0, 0, 7);
      g.fill();
    }
    const line = '#2d2141',
      white = '#fffce7';
    rect(line, 384 - w / 2, 5, w, 260, 68);
    rect(white, 393 - w / 2, 14, w - 18, 242, 61);
    oval(line, 349, 275, 25, 25);
    oval(white, 349, 275, 19, 19);
    oval(white, 310, 304, 12, 12);
    items.forEach((kind, i) => {
      g.save();
      g.translate(384 + 208 * (i - (items.length - 1) / 2), 135);
      if (kind === 'B') {
        rect(line, -91, -36, 182, 110, 33);
        rect('#ffae34', -81, 33, 162, 31, 18);
        rect('#904031', -84, 1, 168, 26, 14);
        rect('#71bb18', -94, -14, 188, 17, 7);
        rect('#ffb600', -85, -29, 170, 19, 9);
        rect(line, -90, -76, 180, 55, [58, 58, 10, 10]);
        rect('#ff9528', -81, -68, 162, 43, [47, 47, 6, 6]);
        for (let k = 0; k < 6; k++) oval(white, (k - 2.5) * 20, -43 - (k % 2) * 12, 5, 3);
      } else if (kind === 'S') {
        g.rotate(0.12);
        rect(line, -57, -61, 114, 154, 24);
        rect('#16a9e6', -48, -52, 96, 136, 16);
        rect('#ea1649', 16, -108, 15, 66, 6);
        rect(line, -66, -66, 132, 21, 9);
        rect(white, -61, -62, 122, 12, 5);
        for (let j = 0; j < 4; j++) oval(white, ((j % 2) - 0.5) * 36, 57 - j * 28, 10, 10);
      } else {
        g.fillStyle = '#c96820';
        g.beginPath();
        g.moveTo(-52, 3);
        g.lineTo(0, 109);
        g.lineTo(52, 3);
        g.fill();
        for (let j = 0; j < 3; j++) {
          oval(line, 0, 2 - j * 31, 70 - j * 13, 28);
          oval(j % 2 ? '#ffcf78' : '#ff69a0', 0, 2 - j * 31, 62 - j * 13, 20);
        }
        if (kind === 'T') {
          oval('#e7083e', 6, -93, 20, 20);
          for (let j = 0; j < 12; j++)
            rect(j % 2 ? '#592dc9' : '#02a7c1', sin(j * 2) * 34, -62 + 5 * j, 6, 13, 3);
        }
      }
      g.restore();
    });
    map.needsUpdate = true;
  }
  return { bubble, show };
}
// A convex visor with a sculpted edge. Draw both irises on the same surface,
// so they stay attached to the face even from the side or in stereo.
function eyes(parent, species) {
  const gaze = new T.Vector2(),
    goal = new T.Vector2(),
    expression = new T.Vector4();
  const one = species === 1,
    W = one ? 0.146 : 0.191,
    H = one ? 0.126 : 0.099;
  const dome = new T.PlaneGeometry(2, 2, 30, 16);
  const pos = dome.attributes.position;
  for (let j = 0; j < pos.count; j++) {
    const x = pos.getX(j),
      y = pos.getY(j);
    pos.setXYZ(
      j,
      x * W * Math.sqrt(1 - (one ? 0.01 : 0.17) * y * y),
      y * H * Math.sqrt(1 - (one ? 0.01 : 0.26) * x * x) + 0.01 * x * x,
      0.221 - 0.048 * x * x - 0.017 * y * y,
    );
  }
  const v = mesh(
    parent,
    dome,
    new T.ShaderMaterial({
      uniforms: {
        one: { value: +one },
        gaze: { value: gaze },
        mood: { value: expression },
        iris: { value: new T.Color([0xffa832, 0x68ffdb, 0xb989ff, 0xbfff39, 0x50cafa][species]) },
        grump: { value: +(species === 0 || species === 3) },
      },
      vertexShader: `varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform vec2 gaze;uniform vec4 mood;uniform float one,grump;uniform vec3 iris;
      float disk(vec2 p,float r){return 1.-smoothstep(r-.018,r+.018,length(p));}
      void main(){

        float rim=mix(pow(abs(p.x),3.5)+pow(abs(p.y),3.5),dot(p,p),one);
        if(rim>1.)discard;
        vec3 socket=mix(vec3(.005,.003,.016),vec3(.023,.016,.057),.52+.48*p.y);
        socket+=vec3(.029,.016,.039)*smoothstep(.55,.9,rim);
        socket+=vec3(.06,.067,.109)*smoothstep(.75,.97,p.y+.22*p.x);
        socket*=1.-.76*smoothstep(.85,.98,rim);
        float side=sign(p.x),wide=mood.y+.23*side*max(mood.w,0.);
        vec2 q=p-vec2((1.-one)*side*.433,0.)-gaze*.19;
        vec2 scale=mix(vec2(.221,.518),vec2(.59,.673),one)*(1.+.13*wide);
        vec2 st=q/scale;
        float lift=.44*grump-.15*wide+max(0.,-mood.w)*1.85;
        float brow=.99-lift+st.x*side*lift*.65;
        float opening=1.-.96*mood.x;
        float dist=max(length(vec2(st.x,st.y/opening))-1.,st.y-brow);
        vec2 pupil=st-gaze*vec2(.63,.51);
        float r=length(pupil);
        vec3 sclera=mix(vec3(.50,.76,.94),vec3(1.,.98,.82),smoothstep(-1.,.64,st.y));
        vec3 gem=mix(iris*.22,iris*1.36,(1.-smoothstep(-.74,.3,pupil.y)));
        gem*=.68+.32*smoothstep(.56,.67,r);
        gem=mix(gem,vec3(.021,.012,.051),smoothstep(.73,.8,r));
        gem=mix(gem,vec3(.006,.003,.018),disk(pupil,.52+.06*wide));
        vec3 eye=mix(sclera,gem,disk(pupil,.81));
        eye+=disk(pupil-vec2(-.236,.302),.215)+.84*disk(pupil-vec2(.267,.091),.08);
        eye+=.55*iris*disk(pupil-vec2(.26,-.49),.094);
        eye*=1.-.38*smoothstep(brow-.19,brow,st.y);
        if(mood.z>.0){
          dist=max(abs(st.y-.36+abs(st.x)*.8)-.152,abs(st.x)-.89);
          eye=mix(iris,vec3(1.),.75);
        }
        float aa=clamp(fwidth(dist),.013,.14);
        vec3 c=mix(socket,eye,1.-smoothstep(-aa,aa,dist));
        gl_FragColor=vec4(c,1.);
        ${output}
      }`,
    }),
    0,
    one ? 0.052 : 0.027,
    0,
  );
  return (dt, t, focus, happy, wrong, waiting) => {
    goal.set(clamp(focus.x * 0.86, -0.42, 0.42), clamp(focus.y * 0.85, -0.38, 0.31));
    gaze.lerp(goal, 1 - Math.exp(-9 * dt));
    expression.set(
      Math.max(0, 1 - Math.abs((t % 3.32) - 3.13) * 12),
      focus.z > 0.05 ? 0.88 : 0.06,
      +happy,
      wrong ? 1 : waiting ? -0.25 : 0,
    );
    v.rotation.z = wrong ? 0.132 : 0;
  };
}
export function cast(window, room, streetMat, mat, width, height, Y) {
  const note = ticket(window),
    customers = [];
  let request;
  function build(i) {
    const baby = i === 2,
      imp = i === 3,
      vip = i === 4;
    const scale = (baby ? 0.5 : vip ? 0.94 : imp ? 0.54 : 0.74) * Math.min(1, width / 1.15, height / 0.96);
    const body = group(window),
      face = group(body),
      hat = group(face),
      jaw = group(face, 0, -0.083, 0.095);
    body.scale.setScalar(scale);
    const c = costume(i, face, body, hat, jaw, streetMat);
    const look = eyes(face, i);
    const tilt = (Math.random() - 0.5) * 0.68;
    const paws = [-1, 1].map((s) => {
      const paw = new Bake().ball(c, 0, 0, 0, 0.073, 0.058, 0.062, 0.35);
      for (let j = -1; j <= 1; j++)
        paw
          .ball(c, 0.036 * j, 0.007, 0.046, 0.027, 0.036, 0.035)
          .ball(milk, 0.036 * j, 0.006, 0.071, 0.011, 0.014, 0.014);
      paw.ball(c, -s * 0.062, 0.016, 0.024, 0.026, 0.033, 0.039);
      const m = paw.finish(room, mat);
      m.scale.setScalar(scale);
      return m;
    });
    body.visible = false;
    paws.forEach((m) => (m.visible = false));
    return { i, body, scale, face, hat, jaw, paws, look, tilt, reach: 0 };
  }
  for (let i = 0; i < 5; i++) customers.push(build(i));
  let active = 0,
    peek = 0;
  const visit = visitors(window, room, streetMat, mat, width, height, Y);
  const point = V(),
    mouth = V(),
    paw = V();
  return {
    mouth,
    paw,
    order(i, want) {
      active = i;
      request = want;
      if (want) note.show(want);
    },
    update(dt, t, age, focus, eat, wrong, swipe, spin, tallOrder) {
      // Lean around a tall cone so the cherry cannot hide a whole eye.
      const amount = tallOrder ? 1 - clamp(eat * 3) : 0;
      peek += (amount - peek) * (1 - Math.exp(-9 * dt));
      const rise = 1 - (1 - clamp(age / 1.18)) ** 3;
      visit(active, t, age, eat, request, mouth);
      const top = height * 0.5 - Y;
      note.bubble.visible = !!request && rise > 0.85 && (eat === 0 || wrong);
      // Keep the silhouettes clear of the equipment at either edge.
      const tall = active === 4 || active === STILTS;
      const ticketScale = Math.min(0.91, width / 1.34, height / 1.02);
      note.bubble.position.set(
        active === PEEP ? 0 : Math.min(0.227, width * 0.185),
        Math.min(top - 0.155, active === PEEP ? 0.23 : tall ? 0.58 : 0.487),
        -0.052,
      );
      note.bubble.scale.setScalar(ticketScale * (0.99 + 0.02 * sin(t * 4)));
      for (const o of customers) {
        const { body, face, i, paws, hat, scale } = o,
          imp = i === 3;
        const live = imp ? swipe > 0 : i === active;
        body.visible = live;
        paws.forEach((m) => (m.visible = live));
        if (!live) continue;
        const dance = i === 1 && eat > 0.38,
          chew = eat > 0.32 && eat < 0.86;
        const x = imp ? Math.min(0.41, width * 0.32) : -0.045 - 0.133 * peek + 0.24 * (1 - rise);
        const y = Math.min(
          height * 0.5 - Y - 0.158 * scale,
          (i === 2 ? 0.14 : i === 4 ? 0.379 : 0.31) * scale + 0.045 + 0.042 * peek,
        );
        // A double sniff as food comes close. The baby raises itself on
        // tiptoe, the ogre leans in, and the VIP nods before the bite.
        const eager = focus.z > 0.05 && focus.z < 0.72 && !chew && !imp;
        o.reach += ((eager ? 1 : 0) - o.reach) * (1 - Math.exp(-6 * dt));
        const sniff = o.reach * Math.max(0, sin(age * 3.8)) ** 3;
        const bounce = i === 2 ? 0.032 * Math.max(0, sin(age * 5)) ** 2 : 0;
        body.position.set(
          x,
          y +
            bounce +
            0.009 * sniff +
            (imp ? (swipe - 1) * 0.52 : 0) +
            0.014 * sin(t * 4) +
            0.084 * (1 - rise) * Math.abs(sin(t * 12)),
          (imp ? -0.23 : -(0.294 - 0.019 * sniff) * scale) - 3 * (1 - rise),
        );
        body.rotation.y = spin * 6.28 * (imp ? 1 : 0);
        face.rotation.z =
          wrong && !imp
            ? 0.28 + 0.065 * sin(t * 54)
            : dance
              ? 0.22 * sin(t * 17)
              : 0.038 * sin(t * 3) + 0.105 * peek;
        face.rotation.y +=
          (clamp((focus.x - x) * 0.47, -0.32, 0.32) - face.rotation.y) * (1 - Math.exp(-5 * dt));
        face.rotation.x +=
          (clamp((y - focus.y) * 0.44, -0.12, 0.15) + sniff * (i === 4 ? 0.13 : 0.059) - face.rotation.x) *
          (1 - Math.exp(-5 * dt));
        face.scale.y = 1 + (i === 1 ? 0.056 : 0.017) * sin(t * 6);
        face.scale.x = 1 / face.scale.y;
        // The loose cap lifts a little on each hop.
        if (i === 2) hat.position.y = 0.207 + 0.36 * bounce;
        hat.rotation.z = o.tilt + sin(t * 8) * (i === 1 ? 0.29 : 0.081);
        o.jaw.rotation.x = chew ? Math.abs(sin((eat - 0.32) * 11)) * 0.97 : 0;
        o.jaw.position.y = -0.083 - 0.011 * sniff - (chew ? 0.072 * Math.abs(sin(eat * 12)) : 0.008);
        point.copy(focus).sub(body.position);
        point.z = focus.z;
        o.look(dt, t, point, chew && !wrong, wrong, age > 13);
        const reach = Math.min(1, swipe * 1.1);
        paws.forEach((m, j) => {
          const side = j * 2 - 1;
          if (imp) {
            m.position.set(x - 0.29 * reach + j * 0.35, 0.127 + (1 - reach) * 0.21, 0.24 * reach - 0.08);
            if (!j) paw.copy(m.position);
          } else {
            const grab = sin(Math.PI * clamp(eat * 1.6));
            m.position.set(
              x + 0.126 * peek + side * (0.17 - 0.098 * grab),
              0.072 + 0.25 * (1 - rise) + 0.022 * (1 + sin(t * 9 + j * 3)) + 0.146 * grab,
              0.078 + grab * 0.087,
            );
            if (wrong && j) m.position.set(0.205, y + 0.018, 0.046);
            if (age < 1.1)
              m.position.y += 0.17 * (1 - clamp((age - 0.65) / 0.18)) + 0.042 * Math.abs(sin(age * 19));
            m.visible = rise > 0.79;
          }
          m.rotation.z = -side * (0.16 + 0.14 * cos(t * 6));
        });
        if (!imp) {
          mouth.copy(body.position).add(V(0, -0.098 * scale, 0.2 * scale));
        }
      }
    },
  };
}
