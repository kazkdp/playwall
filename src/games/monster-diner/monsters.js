import { visitors, PEEP, STILTS } from './visitors.js';
import { T, V, group, Bake, canvas, mesh, output, sin, cos, clamp, ink, milk, gold, red, mint } from './art.js';

// Diner pictograms are painted at high resolution, never rasterised text.
function ticket(parent) {
  let paint;
  const map = canvas(768, 320, (g) => {
    paint = g;
  });
  const bubble = mesh(parent, new T.PlaneGeometry(0.46, 0.192), new T.MeshBasicMaterial({ map, alphaTest: 0.45 }));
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
          for (let j = 0; j < 12; j++) rect(j % 2 ? '#592dc9' : '#02a7c1', sin(j * 2) * 34, -62 + 5 * j, 6, 13, 3);
        }
      }
      g.restore();
    });
    map.needsUpdate = true;
  }
  return { bubble, show };
}
function eyes(parent, one) {
  const gaze = new T.Vector2(),
    expression = new T.Vector4();
  const v = mesh(
    parent,
    new T.PlaneGeometry(0.324, 0.143),
    new T.ShaderMaterial({
      uniforms: { one: { value: +one }, gaze: { value: gaze }, mood: { value: expression } },
      vertexShader: `varying vec2 p;void main(){p=(uv-.5)*vec2(4.54,2.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform vec2 gaze;uniform vec4 mood;uniform float one;
      void main(){
        vec2 q=p-gaze;float side=sign(q.x);q.x-=side*(1.-one)*.93;
        float wide=mood.y+one*.32+mood.w*side*.27;
        float lid=mix(.62,.048,mood.x);
        float d=length(q/vec2(.387+wide*.45,lid*(1.+wide*.36)))-1.;
        if(mood.w<-.1)d=max(d,q.y-.32-q.x*side*.55);
        if(mood.z>.1)d=max(abs(q.y-.33+abs(q.x)*1.16)-.105,abs(q.x)-.44);
        if(d>.08)discard;
        vec3 color=mix(vec3(.09,.85,1.),vec3(.94,1.,.82),smoothstep(-.44,.51,q.y));
        if(wide>.4&&mood.z<.1&&mood.x<.4){
          if(length(q)<.31)color=vec3(.013,.045,.084);
          if(length(q-vec2(-.115,.136))<.105)color=vec3(1.);
        }
        gl_FragColor=vec4(color,1.);
        ${output}
      }`,
    }),
    0,
    0.026,
    0.211,
  );
  return (dt, t, focus, happy, wrong, waiting) => {
    gaze.lerp(
      new T.Vector2(clamp(focus.x * 0.48, -0.36, 0.36), clamp(focus.y * 0.46, -0.23, 0.21)),
      1 - Math.exp(-7 * dt),
    );
    expression.set(
      Math.max(0, 1 - Math.abs((t % 3.32) - 3.13) * 12),
      focus.z > 0.05 ? 0.54 : 0.08,
      +happy,
      wrong ? 1 : waiting ? -0.24 : 0,
    );
    v.rotation.z = wrong ? 0.16 : 0;
  };
}
const paints = [0x66ca36, 0x19c3bf, 0xff7c38, 0xff6ca1, 0x9264fd, 0x76b9fa];
export function cast(window, room, streetMat, mat, width, height, Y) {
  const note = ticket(window),
    customers = [];
  let request;
  function build(i) {
    const ogre = i === 0,
      jelly = i === 1,
      baby = i === 2,
      imp = i === 3,
      vip = i === 4;
    const scale = (baby ? 0.5 : vip ? 0.94 : imp ? 0.54 : 0.74) * Math.min(1, width / 1.15, height / 0.96);
    const body = group(window),
      face = group(body),
      hat = group(face),
      jaw = group(face, 0, -0.083, 0.095);
    body.scale.setScalar(scale);
    const c = vip ? 0xe4e8ff : paints[(i + Math.floor(Math.random() * paints.length)) % paints.length];
    const fur = new Bake()
      .ball(c, 0, -0.354, 0, 0.228, 0.29, 0.163, 0.18)
      .ball(milk, 0, -0.35, 0.12, 0.155, 0.199, 0.054);
    for (const s of [-1, 1])
      fur.ball(vip ? red : ink, s * 0.053, -0.227, 0.178, 0.061, 0.036, 0.025, 0.5, [0, 0, s * 0.24]);
    fur.ball(gold, 0, -0.227, 0.204, 0.023).finish(body, streetMat);
    const head = new Bake().ball(
      c,
      0,
      0,
      0,
      ogre ? 0.304 : 0.252,
      jelly ? 0.28 : 0.218,
      0.193,
      jelly ? 1.24 : 0.24,
      undefined,
      28,
    );
    if (imp)
      for (const s of [-1, 1])
        head
          .ball(c, s * 0.302, 0.044, 0, 0.163, 0.087, 0.054, 0.26, [0, 0, 0.54 * s])
          .ball(0xff8495, s * 0.31, 0.044, 0.038, 0.116, 0.052, 0.024, 0.3, [0, 0, 0.54 * s]);
    if (vip || baby)
      for (let j = 0; j < 24; j++)
        head.ball(
          c,
          0.226 * cos(j * 0.262),
          0.197 * sin(j * 0.262),
          0.024,
          0.049,
          0.05 + 0.017 * cos(j),
          0.073,
          0.09,
          undefined,
          9,
        );
    if (ogre || vip)
      for (const s of [-1, 1])
        head.line(
          milk,
          [
            [s * 0.214, 0.093, 0],
            [s * 0.272, 0.169, 0.012],
            [s * 0.256, 0.229, 0.024],
          ],
          0.026,
        );
    head
      .box(0x110e22, 0, 0.024, 0.148, 0.38, 0.18, 0.115, 0.056, 0.08)
      .box(0x130b20, 0, -0.104, 0.138, 0.249, 0.122, 0.08, 0.038)
      .ball(0xff4066, 0, -0.134, 0.18, 0.089, 0.026, 0.018);
    for (const s of [-1, 1])
      head
        .ball(0xff836b, s * 0.185, -0.054, 0.147, 0.033, 0.014, 0.009)
        .drum(milk, s * 0.084, -0.072, 0.192, 0.017, 0.035, 0.001, 0.6, undefined, 8);
    head.finish(face, streetMat);
    const look = eyes(face, jelly);
    const chin = new Bake().ball(c, 0, -0.031, 0.032, ogre ? 0.207 : 0.147, 0.067, 0.088, 0.38);
    if (ogre) for (const s of [-1, 1]) chin.drum(milk, s * 0.124, 0.012, 0.085, 0.003, 0.079, 0.021);
    chin.finish(jaw, streetMat);
    const trim = new Bake();
    if (ogre) {
      trim.drum(gold, 0, 0.036, 0, 0.075, 0.07, 0.06, 2).ring(red, 0, 0.009, 0, 0.061, 0.009);
      for (let k = 0; k < 6; k++)
        trim.drum(gold, 0.059 * cos(k * 1.047), 0.083, 0.059 * sin(k * 1.047), 0, 0.073, 0.031, 2, undefined, 6);
    } else if (jelly) {
      for (const s of [-1, 1])
        trim
          .line(
            ink,
            [
              [s * 0.05, 0.012, 0],
              [s * 0.084, 0.106, 0],
              [s * 0.117, 0.134, 0],
            ],
            0.009,
          )
          .ball(mint, s * 0.117, 0.134, 0, 0.034, 0.034, 0.034, -1);
    } else if (vip) {
      trim
        .drum(red, 0, 0.054, 0, 0.055, 0.108, 0.074)
        .line(
          gold,
          [
            [0, 0.11, 0],
            [0.074, 0.13, 0],
            [0.095, 0.045, 0],
          ],
          0.006,
        )
        .ball(gold, 0.095, 0.03, 0, 0.012, 0.029, 0.012);
    } else
      trim
        .ball(imp ? ink : red, 0, 0.023, 0, 0.116, 0.067, 0.119)
        .ball(gold, 0, 0.091, 0, 0.019)
        .ball(milk, 0, 0.008, 0.097, 0.099, 0.013, 0.087);
    trim.finish(hat, streetMat);
    hat.position.set(0.036, jelly ? 0.228 : 0.175, 0);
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
    return { i, body, scale, face, hat, jaw, paws, look, tilt };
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
        body.position.set(
          x,
          y + (imp ? (swipe - 1) * 0.52 : 0) + 0.014 * sin(t * 4) + 0.084 * (1 - rise) * Math.abs(sin(t * 12)),
          (imp ? -0.23 : -0.294 * scale) - 3 * (1 - rise),
        );
        body.rotation.y = spin * 6.28 * (imp ? 1 : 0);
        face.rotation.z =
          wrong && !imp
            ? 0.28 + 0.065 * sin(t * 54)
            : dance
              ? 0.22 * sin(t * 17)
              : 0.038 * sin(t * 3) + 0.105 * peek;
        face.scale.y = 1 + (i === 1 ? 0.056 : 0.017) * sin(t * 6);
        face.scale.x = 1 / face.scale.y;
        hat.rotation.z = o.tilt + sin(t * 8) * (i === 1 ? 0.29 : 0.081);
        o.jaw.rotation.x = chew ? Math.abs(sin((eat - 0.32) * 11)) * 0.97 : 0;
        o.jaw.position.y = -0.083 - (chew ? 0.072 * Math.abs(sin(eat * 12)) : 0.008);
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
