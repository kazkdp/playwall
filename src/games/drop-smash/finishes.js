// Fragment snippets for the existing instanced props. All marks stay on
// the original surfaces, including when an item is tilted or fading out.
export const glassFinish = `
  float edge=smoothstep(.45,.95,fres);
  float foot=1.-smoothstep(.012,.049,abs(p.y+.925));
  float lip=1.-smoothstep(.01,.03,abs(p.y-.89));
  float band=max(foot,lip);
  c=mix(vec3(.55,.84,.89),vec3(.09,.24,.23),edge)+.96*gloss+.32*band;
  alpha=clamp(.085+.58*fres+.61*gloss+.23*band+.27*edge,0.,.96);
  if(extra.x>.5 && abs(p.y+.26)<.356){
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
  }else if(finish==3.){
    c=vec3(.64,.69,.69)*(.39+.49*max(light,0.)+.28*R.y)+.55*gloss;
    if(abs(p.y)<.999)c*=.84+.12*cos(a*48.)-.37*step(.48,abs(p.y));
  }
`;

export const glazeFinish = `
  float dip=smoothstep(.16,.21,p.y+.026*sin(p.x*6.+p.z*4.));
  float clay=fract(52.982*fract(dot(floor((p.xy+p.z*vec2(.54,.21))*66.),vec2(.06711,.005837))));
  vec3 glaze=mix(tint*.82, mix(tint,vec3(1.,.91,.73),.4),dip);
  if(abs(p.y-.305)<.027 || p.y<-.86)glaze*=.52;
  if(length(p.xz)<.874 || p.y>.94)glaze=vec3(1.,.9,.71)*(.74+.25*p.y);
  c=glaze*(.5+.55*max(0.,light)-.18*step(.976,clay))+.82*gloss+.15*fres;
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

// Paint picked up on the way down, in streaks round the body. extra.y is how
// much there is and extra.z its colour, five bits a channel.
export const smearFinish = `
  if(extra.y>.01){
    vec3 dye=vec3(floor(extra.z/1024.),mod(floor(extra.z/32.),32.),mod(extra.z,32.))/31.;
    float t=atan(p.x,p.z);
    float streak=.5+.2*sin(p.y*9.+2.*sin(t*2.+p.y*3.))+.17*sin(t*3.-p.y*15.+1.3)+.13*sin(t*7.+p.y*31.);
    float cover=smoothstep(-.05,.05,streak-1.+min(extra.y,1.)*1.05)*step(abs(p.y),.86);
    c=mix(c,dye*dye*(.55+.5*max(0.,light))+.7*gloss,cover);
    alpha=mix(alpha,.98,cover);
  }
`;
