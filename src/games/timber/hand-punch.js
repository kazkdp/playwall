import { BufferGeometry, NoBlending, ShaderMaterial, SkinnedMesh } from 'three';

// Match the installed AnimatedHand depth inset. Reuse its live rig and
// buffers, but own the final transparent-black pass before outline 999.
export function handPunch(world) {
  const mat = new ShaderMaterial({
    uniforms: { outlineThickness: { value: .0012 } },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      uniform float outlineThickness;
      void main() {
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        vec3 transformed = position - normal * outlineThickness;
        #include <skinning_vertex>
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
      }`,
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
    transparent: true, blending: NoBlending, depthTest: true, depthWrite: false,
  });
  const empty = new BufferGeometry();
  function side(name) {
    const clone = new SkinnedMesh(empty, mat);
    clone.name = 'SnackHand-' + name;
    clone.renderOrder = 998;
    clone.frustumCulled = false;
    clone.matrixAutoUpdate = false;
    let skin = null, model = null;
    function find(o) {
      if (!skin && o.isSkinnedMesh && o.renderOrder !== 999 && o !== clone) skin = o;
    }
    function drop() {
      clone.removeFromParent();
      clone.geometry = empty;
      clone.skeleton = null;
      skin = model = null;
    }
    return {
      drop,
      sync() {
        const xr = world?.input?.xr;
        const current = xr?.visualAdapters?.hand?.[name]?.visual?.model;
        if (!current) { if (model) drop(); return; }
        if (model !== current || !skin?.parent || clone.parent !== skin.parent) {
          drop();
          model = current;
          model.traverse(find);
          if (!skin?.parent) return;
          clone.geometry = skin.geometry;
          clone.skeleton = skin.skeleton;
          clone.bindMode = skin.bindMode;
          clone.bindMatrix.copy(skin.bindMatrix);
          clone.bindMatrixInverse.copy(skin.bindMatrixInverse);
          skin.parent.add(clone);
        }
        // SDK adapters may cache their last model while the hand is
        // missing or a controller has taken over this side.
        clone.visible = skin.visible && (!xr.getPrimaryInputSource || !!xr.getPrimaryInputSource(name)?.hand);
        clone.matrix.copy(skin.matrix);
        clone.matrixWorldNeedsUpdate = true;
      },
    };
  }
  const left = side('left'), right = side('right');
  return {
    material: mat,
    update() { left.sync(); right.sync(); },
    dispose() { left.drop(); right.drop(); empty.dispose(); mat.dispose(); },
  };
}
