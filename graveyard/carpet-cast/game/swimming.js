import { vertexSpace, fragmentSpace } from './portals.js';
import { lightField } from './water.js';

// Motion is supplied by the existing rescue simulation. All deformation is
// local to the mesh, so expression and banking do not move a contact point.
export const vertexShader=vertexSpace+`
  attribute vec2 joint;
  uniform vec4 motion; // tail phase, thrust, surprise, attention
  uniform float species;
  varying vec2 st;
  varying vec2 tag;
  varying vec3 pigment,n;
  void main(){
    vec3 p=position, normalLocal=normal;
    float part=joint.x,weight=joint.y;
    tag=joint; st=uv; pigment=color;
    float t=motion.x, u=clamp(.5-p.z,0.,1.);
    float phase=t-u*5.65;
    float amp=(.041+.081*motion.y)*smoothstep(.14,1.,u);
    float bend=amp*sin(phase);
    float slope=amp*(1.86*sin(phase)-5.65*cos(phase));
    if(part==3.){
      if(species==0. && motion.z<0.)p.y-=motion.z*.017*uv.x;
      float blink=pow(max(0.,cos(t*.094)),610.);
      p.y=weight+(p.y-weight)*(1.-.92*blink+.14*motion.z);
    }
    if(part==4.){
      if(species==0. && motion.z<0.){
        p.y+=motion.z*(.045*(1.-weight)-.011);
        p.z-=motion.z*.009;
      }
      p.y+=(uv.x-.5)*weight*(.006*sin(t)+motion.w*.021);
    }
    if(species==3.){
      if(part==7.)p.xy*=1.-.26*weight*(1.-motion.z);
      float bulge=motion.z*smoothstep(0.,.19,u)*(1.-smoothstep(.42,.8,u));
      p.xy*=vec2(1.+.52*bulge,1.+.43*bulge);
      normalLocal.xy/=vec2(1.+.52*bulge,1.+.43*bulge);
    }
    if(species==4.){
      if(part==5. || part==6.){
        float stroke=sin(t-weight*.86+(part==6.?1.8:0.));
        float angle=stroke*(part==6.?.31:.65);
        float reach=abs(p.x)-.115;
        p.x=sign(p.x)*(.115+reach*cos(angle));
        p.y+=reach*sin(angle);
        p.z+=.071*weight*stroke;
        float c=cos(angle),s=sign(p.x)*sin(angle);
        normalLocal.xy=mat2(c,s,-s,c)*normalLocal.xy;
      }
      float neck=1.-smoothstep(.08,.29,u);
      p.y+=neck*(.021*sin(t)+.041*motion.w);
      p.x+=neck*.023*sin(t*.51);
    }else if(species==5.){
      float arc=pow(abs(p.x)*1.65,1.56);
      float wave=t-abs(p.x)*3.5+p.z*3.;
      p.y+=arc*.186*sin(wave);
      normalLocal.x-=sign(p.x)*normalLocal.y*arc*(.51*sin(wave)-.62*cos(wave));
      p.x+=bend*.32;
    }else{
      if(part==5.){
        float flutter=sin(t*(species==3.?2.64:.81)-weight);
        p.y+=weight*(species==6.?.062:.029)*flutter;
        p.z+=weight*.021*cos(t*1.13);
      }
      if(species==6.){
        p.y+=bend;
        normalLocal.z+=slope*normalLocal.y;
      }else{
        p.x+=bend;
        normalLocal.z+=slope*normalLocal.x;
        if(part==2.)p.x+=weight*.013*sin(phase*1.17+2.*uv.y);
      }
    }
    float roll=(species==4.?.083:species==5.?.095:.041)*sin(t*.54)*(1.-motion.w*.76);
    mat2 bank=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
    p.xy=bank*p.xy;
    normalLocal.xy=bank*normalLocal.xy;
    projectPoint(p);
    n=mat3(stage*modelMatrix)*normalLocal;
  }`;

export const fragmentShader=fragmentSpace+lightField+`
  uniform sampler2D paint;
  uniform vec4 motion;
  uniform vec3 variation;
  uniform float species,basin;
  varying vec2 st,tag;
  varying vec3 pigment,n;

  vec3 eyeColor(){
    vec2 q=st-vec2(.108*motion.w+.034*sin(motion.x*.28),.049*cos(motion.x*.32));
    if(species==0.)q.y-=min(0.,motion.z)*.17;
    float d=length(q);
    vec3 iris=species==4.||species==6.?vec3(.018,.40,.43):vec3(.76,.27,.034);
    iris*=.45+.68*max(0.,-q.y);
    vec3 c=mix(vec3(.006,.004,.018),iris,smoothstep(.45,.53,d));
    c=mix(c,vec3(.019,.009,.027),smoothstep(.6,.727,d));
    c=mix(c,vec3(.98,.93,.77),smoothstep(.74,.83,d));
    c=mix(c,vec3(.073,.025,.022),smoothstep(.89,.965,length(st)));
    c+=vec3(.09,.17,.23)*smoothstep(.17,.59,q.y)*(1.-smoothstep(.58,.79,d));
    c=mix(c,vec3(1.),1.-smoothstep(.115,.201,length(q-vec2(.197,.329))));
    c+=.73*(1.-smoothstep(.043,.096,length(q+vec2(.305,.232))));
    return c;
  }

  vec3 fin(vec3 c,float rim){
    float u=st.x,v=st.y;
    float ray=sin(58.*v+.83*sin(u*3.+v));
    c*=.86+.14*ray;
    // Honey-coloured fin rays with a dark margin and a thin lit edge.
    if(species<2.5){
      float edge=u+.011*ray;
      float dark=smoothstep(.73,.83,edge);
      if(species==1.&&tag.x<2.5&&pigment.r>.5)dark*=.28;
      c=mix(c,vec3(.012,.01,.034),dark);
      c=mix(c,vec3(.94,.85,.62),smoothstep(.94,1.,edge)*.91);
    }
    return c+vec3(.16,.084,.022)*rim*u;
  }

  void main(){
    aperture(basin);
    vec3 N=normalize(n),V=normalize(eyeP-localP);
    if(dot(N,V)<0.)N=-N;
    float part=floor(tag.x+.5);
    vec3 c=pigment;
    if(part==1.||part==8.||part==9.){
      vec3 skin=texture2D(paint,st).rgb;
      if(part==1.)c=skin;
      if(part==8.)c=mix(pigment,skin,smoothstep(.12,.93,tag.y));
      if(part==9.)c=mix(vec3(.96,.88,.67),skin,smoothstep(-.15,.05,tag.y));
    }
    float rim=pow(1.-clamp(dot(N,V),0.,1.),2.65);
    if(species==4.&&(part==5.||part==6.)){
      float marks=length(fract(st*vec2(8.,6.)+vec2(.5*floor(st.y*6.),0.))-.5);
      c*=.62+.53*smoothstep(.26,.39,marks);
    }else if(part==2.||part==5.)c=fin(c,rim);
    if(part==4.){
      float d=abs(st.x-.5);
      c=mix(vec3(.065,.008,.015),vec3(.55,.115,.07),smoothstep(.24,.39,d));
      c=mix(c,vec3(.98,.57,.23),smoothstep(.39,.5,d));
    }
    vec3 key=vec3(-.46,.796,.385);
    float light=clamp(.46+.54*dot(N,key),0.,1.);
    float shine=pow(max(0.,dot(N,normalize(key+V))),32.);
    float depth=basin>.5?hole.y-localP.y:pane.z-localP.z;
    float wet=smoothstep(-.12,.1,depth);
    vec3 net=lightAt(localP);
    vec3 shade=mix(vec3(.31,.34,.51),vec3(1.23,1.17,1.05),light);
    c*=shade*variation;
    c+=vec3(.071,.12,.175)*max(0.,-N.y);
    c+=vec3(.33,.74,.86)*rim*(.26+.54*max(0.,N.y));
    c+=vec3(.31,.36,.38)*shine;
    c+=wet*(.045+c)*vec3(.24,.43,.41)*net.x*light;
    if(part==3.)c=eyeColor();
    vec3 haze=basin>.5?vec3(.002,.067,.20):vec3(.005,.196,.395);
    c=mix(c,haze,.97*smoothstep(.08,basin>.5?2.64:6.42,depth));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;
