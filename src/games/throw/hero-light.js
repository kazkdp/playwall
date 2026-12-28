// One program for all the flying, swimming and walking GLBs except the
// hand-illustrated T-Rex. The instanced pups use their own fixed lighting pattern.
export const LIGHT_IDS = {
  dragon: 1, phoenix: 2, owl: 3, koi: 4, hammerhead: 5,
  whale: 6, wolf: 7, turtle: 8, wolfPup: 9,
};

// Normalised coordinates of the original sheet keep the designs attached
// when a wing flaps or the tail bends. Each hit owns its own travelling edge.
export const HERO_WASH = `
  vec3 paperLight = vec3(0.);
  diffuseColor.rgb = _cardstock;
  if (_rev > .001) {
    vec3 p = vNormPos;
    vec3 hit = clamp((_hitP-uBBoxMin) / max(uBBoxMax-uBBoxMin,vec3(.001)),0.,1.);
    float wing = abs(p.x-.5)*2.;
    float side = p.y-.5;
    float distanceFromHit = length(p-hit);
    float foldDelay = .085*_inkEdge*smoothstep(.0,.18,distanceFromHit);
    float front = 1.24*_rev - distanceFromHit - foldDelay + _grain;
    _mask = max(smoothstep(-.065,.04,front),smoothstep(.87,1.,_rev));
    _wetEdge = (1.-smoothstep(.012,.092,abs(front-.04))) * (1.-smoothstep(.78,1.,_rev));
    float mark = 0.;
    float shade = 0.;
    float path = 1.-p.z;
    if (uLightId == ${LIGHT_IDS.dragon}) {
      // A pair of swept spars and a narrow bright spine.
      float rib = abs(p.z-.77+.18*wing);
      mark = max(1.-smoothstep(.009,.026,abs(rib-.052)),1.-smoothstep(.012,.055,wing));
      shade = smoothstep(.72,.93,wing);
      path = .78*wing+.22*(1.-p.z);
    } else if (uLightId == ${LIGHT_IDS.phoenix}) {
      // Pointed quills flare in order, from the shoulders to the tips.
      float quill = abs(fract(wing*6. - p.z*1.85)-.5);
      float plume = p.z-.54-.26*wing;
      mark = (1.-smoothstep(.009,.032,abs(plume-.30*quill))) * smoothstep(.1,.28,wing);
      mark = max(mark,(1.-smoothstep(.018,.052,abs(wing-.38+.62*p.z)))*(1.-smoothstep(.32,.6,p.z)));
      shade = smoothstep(.31,.47,quill)*.75;
      path = mix(1.-p.z,wing,smoothstep(.1,.25,wing));
    } else if (uLightId == ${LIGHT_IDS.owl}) {
      // Crescent edging and dark bars on the outer flight feathers.
      float arc = wing + .84*(p.z-.58)*(p.z-.58);
      mark = 1.-smoothstep(.018,.042,abs(abs(arc-.73)-.085));
      mark = max(mark,(1.-smoothstep(.018,.054,abs(p.z-.78+.54*wing)))*step(wing,.27));
      shade = smoothstep(.78,.94,arc);
      path = arc;
    } else if (uLightId == ${LIGHT_IDS.koi}) {
      // Overlapping scallops down both sides with a dipped tail.
      vec2 tile = vec2(p.z*7.,p.y*3.2);
      tile.x += .5*mod(floor(tile.y),2.);
      vec2 q = fract(tile)-.5;
      float rim = abs(q.x+.19-1.55*q.y*q.y);
      float scales = smoothstep(.16,.3,p.z)*(1.-smoothstep(.7,.81,p.z));
      mark = scales*(1.-smoothstep(.046,.12,rim));
      mark = max(mark,1.-smoothstep(.035,.112,p.z));
      shade = .65*scales*smoothstep(.18,.47,q.x);
    } else if (uLightId == ${LIGHT_IDS.hammerhead}) {
      // A racing stripe splits into three gill slashes.
      float line = side-.055+.10*p.z;
      float gill = abs(abs(p.z-.67-.14*side)-.052);
      mark = max(1.-smoothstep(.013,.047,abs(line)),
        (1.-smoothstep(.006,.016,min(gill,abs(p.z-.67-.14*side))))*(1.-smoothstep(.09,.19,abs(side))));
      shade = smoothstep(.03,.22,side);
    } else if (uLightId == ${LIGHT_IDS.whale}) {
      // A chain of four-point stars above a curling wake.
      float wave = .74+.041*sin(15.*p.z);
      float y = p.y-wave;
      float axis = (p.z-.042)*7.;
      vec2 d = abs(vec2((fract(axis)-.5)*.35,y));
      float star = max(d.x,d.y)+2.35*min(d.x,d.y);
      float stars = 1.-smoothstep(.057,.092,star);
      float wake = 1.-smoothstep(.011,.036,abs(y+.106));
      float back = 1.-smoothstep(.009,.023,abs(wing-.065+.023*sin(12.*p.z)));
      mark = max(max(stars,.68*wake),.76*back*smoothstep(.79,.87,p.y));
      shade = smoothstep(.08,.23,y);
    } else if (uLightId == ${LIGHT_IDS.wolfPup}) {
      // A little neckerchief opens at the chest, then the brush tip lights.
      float collar = abs(p.z-.74+.16*wing-.12*side);
      float scarf = (1.-smoothstep(.015,.061,collar))*smoothstep(.36,.5,p.y);
      mark = max(scarf,1.-smoothstep(.105,.15,p.z));
      shade = .68*smoothstep(.72,.94,p.y);
      path = abs(p.z-.72)+.22*wing;
    } else if (uLightId == ${LIGHT_IDS.wolf}) {
      // Twin collar folds, bright socks and a dipped brush.
      float ruff = abs(p.z-.705-.20*(p.y-.58));
      mark = max(1.-smoothstep(.012,.032,abs(ruff-.044)),1.-smoothstep(.085,.135,p.z));
      mark = max(mark, .7*(1.-smoothstep(.10,.155,p.y)));
      shade = smoothstep(.54,.81,p.y);
      path = .64*(1.-p.z)+.36*(1.-p.y);
    } else if (uLightId == ${LIGHT_IDS.turtle}) {
      // Hexagonal shell plates and a luminous cuff on each flipper.
      vec2 grid = (p.xz-vec2(.5,.46))*vec2(8.,6.);
      vec2 cell = vec2(1.,1.73205);
      vec2 a = mod(grid+.5*cell,cell)-.5*cell;
      vec2 b = mod(grid,cell)-.5*cell;
      vec2 d = abs(dot(a,a)<dot(b,b) ? a : b);
      float rim = max(d.x,dot(d,vec2(.5,.866)));
      float shell = 1.-smoothstep(.35,.43,length((p.xz-vec2(.5,.46))*vec2(1.37,1.)));
      mark = mix(1.-smoothstep(.027,.06,abs(wing-.8)),smoothstep(.407,.493,rim),shell);
      shade = shell*(1.-smoothstep(.14,.42,rim));
      // Each scute lights as a single plate in order of distance from contact.
      vec2 plate = grid - (dot(a,a)<dot(b,b) ? a : b);
      vec2 centre = plate/vec2(8.,6.)+vec2(.5,.46);
      path = mix(wing,length(centre-hit.xz),shell);
    }

    // Use the undeformed sheet so a rainbow stays attached through the turn.
    vec3 ink = _isRb > .5 ? paperSpectrum(dot(p,vec3(.73,.52,.88))) : _tint;
    float sweep = foldPulse(_rev,.65*path+.35*length(p-hit));
    float light = mark*(.36+.74*sweep) + .18*_wetEdge;
    // The baked map supplies crease contrast only. Even a dark print
    // underneath receives the same pigment as the upper folds.
    float fold = (.66+.46*_key)*(1.-.38*_inkEdge)*(1.+_grain);
    float depth = mix(.82,1.,_inkMask)*(1.-.39*shade);
    vec3 dye = mix(ink*depth,vec3(1.,.97,.9),mark*.19)*fold;
    diffuseColor.rgb = mix(_cardstock,dye,_mask);
    paperLight = pigmentLight(ink,_mask,depth,_key,_wetEdge)
               + _mask*(ink*.24*sweep + mix(ink,vec3(1.,.97,.88),.38)*light)*(1.-.38*_inkEdge);
  }`;

// Eye centre on the right cheek in normalised, unposed model coordinates,
// then radius in model units. Reflecting x keeps both sides on the same fold.
export const EYES = {
  dragon: [.524,.639,.908,.012],
  phoenix: [.517,.527,.916,.010],
  owl: [.545,.675,.941,.033],
  koi: [.613,.583,.882,.025],
  hammerhead: [.894,.199,.919,.023],
  whale: [.619,.689,.762,.021],
  wolf: [.661,.79,.903,.018],
  turtle: [.544,.462,.925,.021],
  trex: [.609,.915,.887,.047],
};

// Print last so the ink holds through every wash, even rainbow paint.
// The quiet paper rim makes it readable against deep blues and purples.
export const EYE_INK = `
  vec3 cheek = vec3(.5+abs(vNormPos.x-.5),vNormPos.yz);
  vec3 delta = (cheek-uEye.xyz)*(uBBoxMax-uBBoxMin)/uEye.w;
  float radius = length(delta);
  float rim = 1.-smoothstep(1.,1.26,radius);
  float pupil = 1.-smoothstep(.74,.98,radius);
  vec3 inkEye = mix(vec3(.94,.86,.68),vec3(.009,.005,.017),pupil);
  float glint = 1.-smoothstep(.08,.21,length(vec2(delta.z+.19,delta.y-.28)));
  inkEye += vec3(.48)*glint*pupil;
  diffuseColor.rgb = mix(diffuseColor.rgb,inkEye,rim);
  paperLight = mix(paperLight,inkEye*.28,rim);`;
