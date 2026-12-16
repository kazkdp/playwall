// The shelf and its glass are in room space. From a sideways lean even
// a well-spaced ledge can project across Home. Reserve only the apparent
// ring and cord, in each eye. Neither play targets nor poses move.
//
// Use the final projected vertex so this works for instances, bent glass,
// metal and sprites. Reconstruct an eye-space ray. Flat varyings hold the
// two ends of the pull in the same space, including on asymmetric frusta.
export function homeSight(group,magic) {
  const seen=new WeakSet();
  const uniforms={
    rackWall:{value:group.matrixWorld},
    rackSocket:magic.home,
    rackPull:magic.homePull,
  };
  function protect(material) {
    if(seen.has(material)) return;
    seen.add(material);
    const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'-rack-home';
    material.onBeforeCompile=function(shader,renderer) {
      compile.call(this,shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      const main=/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/;
      shader.vertexShader=shader.vertexShader.replace(main,`
        uniform mat4 rackWall;
        uniform vec3 rackSocket,rackPull;
        varying vec3 rackRay;
        flat out vec3 rackA,rackB;
        void rackVertex() {
      `)+`
        void main() {
          rackVertex();
          mat4 eyeFromWall=viewMatrix*rackWall;
          rackA=(eyeFromWall*vec4(rackSocket.xy,.014,1.)).xyz;
          rackB=(eyeFromWall*vec4(rackPull,1.)).xyz;
          rackRay=vec3((gl_Position.xy+projectionMatrix[2].xy*gl_Position.w)
            /vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-gl_Position.w);
        }
      `;
      shader.fragmentShader=shader.fragmentShader.replace(main,`
        varying vec3 rackRay;
        flat in vec3 rackA,rackB;
        void reserveRing() {
          vec3 ray=normalize(rackRay);
          vec3 line=rackB-rackA;
          vec3 crossSection=line-ray*dot(ray,line);
          float t=clamp(-dot(rackA,crossSection)/max(1.e-8,dot(crossSection,crossSection)),0.,1.);
          vec3 centre=rackA+t*line;
          float along=dot(centre,ray);
          vec3 gap=centre-ray*along;
          if(along>0. && dot(gap,gap)<.065*.065) discard;
        }
        void main() {
          reserveRing();
      `);
    };
  }
  return object=>object.traverse(child=>{
    if(child.material) protect(child.material);
  });
}
