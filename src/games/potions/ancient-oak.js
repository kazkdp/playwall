// Fitted wall-space lighting. RG is the OpenGL normal XY, with cavity
// visibility and roughness in BA. The same shader runs before the map arrives.
export const OAK_FRAME = /* glsl */ `
  varying vec3 woodN;
  varying vec4 woodT;
  varying float dapple;
`;

export const ANCIENT_OAK = /* glsl */ `
  uniform sampler2D oakSurface;
  uniform float oakDetail;

  vec3 shadeOak(vec3 wood) {
    vec4 data=texture2D(oakSurface,st);
    float ao=mix(1.,data.b,oakDetail);
    float rough=mix(.87,data.a,oakDetail);
    vec2 xy=(data.rg*2.-1.)*oakDetail;
    vec3 n=normalize(woodN);
    vec3 t=normalize(woodT.xyz-n*dot(n,woodT.xyz));
    vec3 b=cross(n,t)*woodT.w;
    vec3 raised=normalize(n*sqrt(max(.015,1.-dot(xy,xy)))+t*xy.x+b*xy.y);
    vec3 view=normalize(eye-p);
    vec3 sun=vec3(-.66,.66,.36);
    float lit=max(0.,dot(raised,sun));
    float sky=.5+.5*n.y;
    float gap=.68+.36*dapple;
    float rim=1.-clamp(dot(n,view),0.,1.);
    float blue=max(0.,dot(raised,vec3(.83,.38,-.40)));
    float open=mix(.16,1.,ao);

    // A quiet heartwood panel helps the back row read through clear glass.
    // The lower roots and raised plates pick up honey light from upper left.
    float panel=(1.-smoothstep(.06,.21,abs(p.y/wallSize.y-.64*p.x/wallSize.x)))
               *(1.-smoothstep(.07,.2,abs(p.x)/wallSize.x));
    vec3 fill=mix(vec3(.49,.50,.67),vec3(1.28,1.27,1.56),sky);
    vec3 direct=gap*lit*vec3(3.37,2.74,1.89);
    vec3 light=fill*open+(direct+key*1.62)*(.55+.45*ao);
    vec3 c=wood*vec3(1.03,.96,1.)*light*(1.-.39*panel);
    // Rough bark has a very broad, faint lobe. The water-worn lip gets
    // a tighter glint that travels with the eye without a reflection pass.
    float polish=1.-rough;
    float shine=max(0.,dot(raised,normalize(sun+view)));
    float gloss=pow(shine,9.+71.*polish*polish);
    c+=vec3(1.,.78,.47)*gloss*lit*gap*open*(.032+.32*polish*polish);
    c+=rim*rim*open*(vec3(.065,.163,.218)*blue+vec3(.12,.072,.025)*lit);

    // The same light that travels up each vein also picks out the bark.
    c+=spill*(.12+.68*wood)*(.55+.45*ao+.24*raised.z);
    vec3 h=p-heartCentre;
    if(dot(h,h)<.0289) {
      float radial=length(h.xz/vec2(.078,.060));
      float pool=1.-smoothstep(.002,.074,abs(h.y));
      float inner=1.-smoothstep(.86,1.62,radial);
      float facing=max(0.,dot(raised,normalize(vec3(.0,.018,.0)-h)));
      c+=nectarLight*inner*pool*(.17+.27*facing+.32*polish);
    }
    return c;
  }
`;
