import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, TextureLoader } from 'three';

export const rng=seed=>()=>((seed=seed*16807%2147483647)/2147483647);

// Intersect the eye ray with the actual window, even for the boat's
// reflection, wake and lamp sprites. The trim hides the join at z = 0.
export const clip=`
 uniform vec2 size;
 uniform vec3 aperture;
 varying vec3 eye,wp;
 void edge(){
   vec2 uv=mix(eye.xy,wp.xy,eye.z/max(.001,eye.z-wp.z))/size;
   float a=uv.x/aperture.x;
   if(eye.z<=.01||abs(a)>1.||uv.y<-.5||uv.y>aperture.y-aperture.z*a*a) discard;
 }`;
export const localEye='eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;';

// Only use the hills and sky above the painted lake. A distant plane
// anchors the ridges as the viewer leans. Never sample across the shore.
export function sky(parent,uniforms,url) {
  const loaded={value:0};
  const map=new TextureLoader().load(url,()=>{loaded.value=1;},undefined,()=>{loaded.value=0;});
  // Display-space gouache colours match the unlit wetland palette.
  const mat=new ShaderMaterial({
    uniforms:{...uniforms,painting:{value:map},loaded},
    depthWrite:false,side:DoubleSide,
    vertexShader:`
      varying vec3 eye,wp;
      void main(){
        ${localEye}
        wp=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
        gl_Position.z=gl_Position.w*.999998;
      }`,
    fragmentShader:`
      ${clip}
      uniform sampler2D painting;
      uniform float level,loaded;
      uniform vec3 metric;
      void main(){
        edge();
        vec2 slope=(wp.xy-eye.xy)/max(eye.z,.001);
        float x=(wp.x+10.*slope.x)/(size.x*(1.+10.*metric.z/1.60));
        float outer=max(0.,abs(x)-.391);
        x=sign(x)*(min(abs(x),.391)+.108*outer/(outer+.108));
        float y=(wp.y-level+20.*slope.y)/(size.y*(1.+20.*metric.z/1.60));
        vec3 air=mix(vec3(.85,.908,.90),vec3(.338,.68,.95),smoothstep(.03,.47,y));
        vec3 col=texture2D(painting,vec2(.5+x,.123+1.94*clamp(y,0.,.45))).rgb;
        col=mix(air,col,loaded*(1.-smoothstep(.39,.45,y)));
        col=mix(vec3(.64,.784,.77),col,.28+.72*smoothstep(-.02,.16,y));
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const {x,y}=uniforms.size.value;
  const plane=new Mesh(new PlaneGeometry(x,y),mat);
  plane.name='Distant mountain light';
  plane.renderOrder=-10;
  parent.add(plane);
  return map;
}
