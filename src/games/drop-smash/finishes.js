// Fragment snippets for the existing instanced props. All marks stay on
// the original surfaces, including when an item is tilted or fading out.
export const glassFinish = `
  // Thick glass seen from the side. Here s runs from the middle of the vessel to
  // its outline. Past that there is no filling behind the wall, only glass
  // that bends the light of the filling and the sky round the corner.
  float ndv=abs(dot(N,V)), s=sqrt(max(0.,1.-ndv*ndv)), aa=fwidth(s)+.004;
  vec3 dyed=vec3(floor(extra.w/1024.),mod(floor(extra.w/32.),32.),mod(extra.w,32.))/31.;
  dyed*=dyed;
  float wall=smoothstep(.87-aa,.87+aa,s);
  float bright=smoothstep(.872-aa,.885,s)*(1.-smoothstep(.9,.93,s));
  float dark=smoothstep(.93,.96,s)*(1.-smoothstep(.975,.995,s));
  float outer=smoothstep(.985,1.,s);
  // The heel is a solid puck, the lip a rolled bead.
  float foot=1.-smoothstep(-.9,-.86,p.y), lip=1.-smoothstep(.015,.035,abs(p.y-.89));
  float puck=foot*(.55+.45*sin(p.y*70.+3.*s));
  vec3 body=mix(vec3(.62,.86,.86),dyed*1.25+.06,.62)*(.72+.45*max(0.,light));
  c=body+vec3(.9,.97,1.)*(.62*bright+.4*outer+.35*lip+.4*puck)-.34*dark*(1.-.5*dyed)+.96*gloss;
  alpha=clamp(.05+.72*wall+.55*foot+.3*lip+.68*gloss+.25*bright,0.,.97);
  if(extra.x>1.5){
    // Polished gold, with a star pressed into the front. Nothing shows through.
    if(!gl_FrontFacing)discard;
    vec2 uv=vec2(atan(p.x,p.z)*.426,p.y+.26);
    float t=atan(uv.x,uv.y), k=abs(mod(t+.6283,1.2566)-.6283), star=length(uv)-.0135/(.21*sin(k)+.109*sin(.6283-k)), press=.75*(1.-smoothstep(.006,.02,abs(star)));
    float bend=R.y+.1*sin(5.*R.x+3.*p.y)-.5*press;
    vec3 sky=mix(vec3(.25,.1,.01),vec3(1.5,1.1,.5),smoothstep(-.35,.7,bend));
    sky=mix(sky,vec3(1.7,1.55,1.2),smoothstep(.72,.95,bend));
    c=tint*(.22+.4*max(0.,light))+tint*sky*.8+vec3(1.,.93,.7)*(spec*1.8+.35*arc+.25*fres);
    alpha=1.;
  }else if(extra.x>.5 && abs(p.y+.26)<.356){
    // A wrap of unbleached paper with a spot-colour paint drop.
    float y=p.y+.26;
    vec2 uv=vec2(atan(p.x,p.z)*.426,y);
    uv.x=mod(uv.x+.669,1.338)-.669;
    float drop=length(uv+vec2(0.,.043))-.112;
    drop=min(drop,max(abs(uv.x)+uv.y*.55-.109,-uv.y));
    float ink=max(1.-smoothstep(-.005,.006,drop),1.-smoothstep(.008,.016,abs(abs(y)-.29)));
    vec3 paper=mix(vec3(.99,.94,.8),tint,ink);
    paper+=.48*(1.-smoothstep(.016,.026,length(uv+vec2(.045,.064))));
    c=paper*(.58+.52*max(0.,light))+.08*gloss;
    if(abs(y)>.339)c*=.65;
    alpha=1.;
  }
`;

// data.x identifies the finish on the shared cylinder batch.
export const capFinish = `
  float a=atan(p.x,p.z);
  float finish=floor(data.x+.5);
  if(finish==1.){
    vec2 cell=floor(vec2(a*16.,p.y*12.)+p.xz*24.);
    float cork=fract(52.982*fract(dot(cell,vec2(.06711,.005837))));
    c=tint*(.37+.46*max(light,0.)+.24*cork-.23*step(.9,cork));
  }else if(finish==2.){
    if(abs(p.y)<.999){
      c*=.84+.13*cos(a*32.);
      if(p.y<-.54)c*=.68;
    }
  }else if(finish==4.){
    c=tint*vec3(1.,.72,.16)*(.5+.6*max(light,0.)+.5*max(0.,R.y))+.8*gloss;
    if(abs(p.y)<.999)c*=.86+.14*cos(a*32.);
  }else if(finish==3.){
    c=vec3(.64,.69,.69)*(.39+.49*max(light,0.)+.28*R.y)+.55*gloss;
    if(abs(p.y)<.999)c*=.84+.12*cos(a*48.)-.37*step(.48,abs(p.y));
  }
`;

export const melonFinish = `
  float a=atan(p.x,p.z);
  float grain=sin(63.*p.y+7.*sin(a*19.))*.18+.08*sin(119.*p.x+71.*p.z);
  float u=sin(11.*a+sin(21.*p.y)*.22+.14*cos(a*53.)+grain);
  float stripe=smoothstep(-.28,.13,u+.12*sin(41.*a));
  vec3 skin=mix(vec3(.024,.139,.029),vec3(.32,.61,.069),stripe);
  skin*=.88+.12*u+.35*grain+.065*sin(30.*a+6.*p.y);
  skin=mix(skin,vec3(.68,.73,.16),.53*smoothstep(.86,1.,-p.y));
  if(p.y>.989)skin=vec3(.16,.19,.044);
  c=skin*(.63+.54*max(0.,light))+.29*gloss+.09*fres;
`;

// Paint picked up on the way down: a few broken streaks round the body, the
// way it rolled, and some specks. Even a soaked one stays mostly itself.
// extra.y is how much there is and extra.z its colour, five bits a channel.
export const smearFinish = `
  if(extra.y>.01){
    vec3 dye=vec3(floor(extra.z/1024.),mod(floor(extra.z/32.),32.),mod(extra.z,32.))/31.;
    float t=atan(p.x,p.z);
    float streak=.5+.21*sin(p.y*13.+.9*sin(t*2.+1.)+.5*sin(t*5.))+.17*sin(t*2.-p.y*4.+1.3)+.12*sin(t*5.+p.y*23.);
    float speck=.5+.25*(sin(t*13.+4.*sin(p.y*17.))+sin(p.y*47.+3.*sin(t*9.)));
    float edge=max(streak-1.+min(extra.y,1.)*.42,.5*(speck-1.02+.1*min(extra.y,1.)));
    float cover=smoothstep(-.008,.012,edge)*step(abs(p.y),.86), rim=1.-smoothstep(.01,.05,edge);
    c=mix(c,dye*dye*(.55+.5*max(0.,light))*(1.-.22*rim)+.7*gloss,cover);
    alpha=mix(alpha,.98,cover);
  }
`;
