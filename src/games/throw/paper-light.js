// Fold details live in the unposed sheet coordinates. Multiply every
// highlight by the local wash so white paper never lights up early.
export const paperLight = {
  crane: `
    if (vFold.z == 1.) {
      // Light fans out through the pleats, leaving a fine gilt hem.
      float span = abs(p.x);
      float fold = span + .29*p.z;
      float feather = floor(fold*28.);
      float age = uPaintAge - .16 - .065*feather;
      float gild = smoothstep(0.,.11,age);
      float flare = gild*(1.-smoothstep(.12,.35,age));
      float edge = smoothstep(.218,.28,span) + .65*(1.-smoothstep(.003,.007,abs(fold-.197)));
      float pleat = 1.-smoothstep(.014,.035,abs(p.z-.27*span+.026));
      vec3 foil = mix(hue,vec3(1.,.76,.27),.38);
      fluorescent += wet*(foil*edge*gild*.65 + mix(hue,paper,.44)*flare*(.33+.52*pleat));
      stock = mix(stock,foil,wet*gild*min(.58,edge*.52));
    }`,

  angelfish: `
    // A pearl edge moves along each dark stripe from dorsal fin to belly.
    float stripeEdge = 1.-smoothstep(.002,.006,abs(bar-.014));
    float current = p.y + .56*(uPaintAge-.51) - .86*stripe;
    float gleam = 1.-smoothstep(.008,.048,abs(current));
    float tilt = 1.-abs(dot(face,normalize(vViewPosition)));
    float tailFan = step(1.5,vFold.z)*smoothstep(.08,.14,p.z);
    vec3 pearl = mix(hue,paper,.46);
    fluorescent += wet*pearl*(body*stripeEdge*(.32+.32*tilt+.78*gleam)
                  + .23*gleam + tailFan*(.12+.45*gleam));`,

  fox: `
    // The chest ruff and folded cheek tufts catch the first light.
    // The brush answers with a moving chevron and a dipped paper tip.
    float bib = (1.-step(.5,vFold.z))*smoothstep(.135,.23,p.z)
              * smoothstep(.16,.24,p.y)*(1.-smoothstep(.32,.37,p.y));
    float tuft = (1.-step(1.5,vFold.z))*(1.-smoothstep(.02,.24,vFold.x));
    float ruff = max(bib,tuft*smoothstep(.18,.29,p.y));
    float breath = smoothstep(.12,.32,uPaintAge)*(1.-smoothstep(.36,.66,uPaintAge));
    fluorescent += wet*mix(hue,paper,.59)*ruff*(.36+.53*breath);
    if (vFold.z == 2.) {
      float brush = -p.z + .60*abs(p.x);
      float trail = 1.-smoothstep(.012,.077,abs(brush-.12-.59*uPaintAge));
      float tip = smoothstep(.47,.49,brush);
      float trim = 1.-smoothstep(.004,.012,abs(brush-.442));
      float flame = smoothstep(.51,.77,uPaintAge)*(1.-smoothstep(.8,1.19,uPaintAge));
      fluorescent += wet*mix(hue,paper,.54)*(tip*(.46+.62*flame)+.3*trim+.71*trail);
    }`,

  whale: `
    // Connect the stars separately in each painted section. Project one
    // chain along each flank and a second across the back and belly.
    if (vFold.z < .5) {
      float cell = (p.z+.63)/.224;
      float node = floor(cell+.5);
      float parity = mod(node,2.);
      float reach = smoothstep(-.87,-.65,p.z)*(1.-smoothstep(.74,.9,p.z));
      float side = abs(p.x);
      float y = side > abs(p.y) ? p.y-.067 : p.x;
      vec2 q = abs(vec2((cell-node)*.224,y-mix(-.038,.038,parity)));
      float lineY = mix(-.038,.038,abs(mod(cell,2.)-1.));
      float thread = 1.-smoothstep(.002,.008,abs(y+lineY));
      float sparkle = .5+.5*sin(uPhase*1.45+node*2.26);
      float points = max(q.x,q.y)+2.45*min(q.x,q.y);
      float radius = .027+.017*parity+.009*sparkle;
      float star = 1.-smoothstep(radius-.007,radius+.003,points);
      float reveal = dot(weight,vec4(uReveal[0],uReveal[1],uReveal[2],uReveal[3]));
      float ignite = smoothstep(.24,.65,reveal);
      float flare = ignite*(1.-smoothstep(.66,1.,reveal));
      // A shared third-hit flash, then a shooting star from nose to flukes.
      float shootingStar = 1.-smoothstep(.01,.18,abs(along+1.5*uCelebration.y-1.34));
      fluorescent += wet*mix(hue,paper,.6)*(.29*uCelebration.x+shootingStar*(.26+star));
      fluorescent += wet*reach*mix(hue,paper,.68)*
        (ignite*(.23*thread+star*(.58+.35*sparkle)) + flare*(.14+.67*star));
    }`,
};
