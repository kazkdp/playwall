// Passthrough hand mask adapted locally from PlayWall Potion Pour.
import { ShaderMaterial, NoBlending } from '@iwsdk/core';

const VERT = `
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
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export function createHandPunch(world) {
  const mat = new ShaderMaterial({
    uniforms: { outlineThickness: { value: 0.0012 } }, // same inset as the SDK's stencil hand
    vertexShader: VERT,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
    transparent: true,
    blending: NoBlending,
    depthWrite: false,
    depthTest: true,
  });
  const worn = { left: null, right: null };

  function findSkin(model) {
    let skin = null;
    model?.traverse((o) => {
      if (!skin && o.isSkinnedMesh && o.renderOrder !== 999 && !o.userData.dinerPunch) skin = o;
    });
    return skin;
  }

  function drop(side) {
    const w = worn[side];
    if (!w) return;
    w.clone.removeFromParent();
    worn[side] = null;
  }

  return {
    update() {
      for (const side of ['left', 'right']) {
        const model = world?.input?.xr?.visualAdapters?.hand?.[side]?.visual?.model ?? null;
        const skin = findSkin(model);
        if (!skin || !skin.parent) {
          drop(side);
          continue;
        }
        if (worn[side]?.skin !== skin) {
          drop(side);
          const clone = skin.clone();
          clone.material = mat;
          clone.renderOrder = 998; // after the game, before the SDK's outline (999)
          clone.frustumCulled = false;
          clone.userData.dinerPunch = true;
          skin.parent.add(clone);
          worn[side] = { skin, clone };
        }
        worn[side].clone.visible = skin.visible;
      }
    },
    get active() {
      return !!(worn.left || worn.right);
    },
    dispose() {
      drop('left');
      drop('right');
      mat.dispose();
    },
  };
}

// Desktop hits use the very same targets and collision rules as palms. Drag
// between controls or click each one. No canvas handlers affect XR playback.
export function mouse(world, room, targets, T, unlock) {
  const dom = world?.renderer?.domElement,
    ray = new T.Raycaster(),
    xy = new T.Vector2();
  let pending = null,
    down = false,
    hand = null;
  function move(e) {
    if (!down || !world.camera || world.renderer.xr?.isPresenting) return;
    const rect = dom.getBoundingClientRect();
    xy.set((2 * (e.clientX - rect.left)) / rect.width - 1, 1 - (2 * (e.clientY - rect.top)) / rect.height);
    ray.setFromCamera(xy, world.camera);
    let closest = Infinity;
    hand = null;
    for (const point of targets()) {
      const p = room.localToWorld(point.clone()),
        d = ray.ray.distanceToPoint(p);
      if (d < 0.085 && d < closest) {
        closest = d;
        hand = { id: 'mouse', x: point.x, y: point.y + room.position.y, z: point.z };
      }
    }
  }
  function press(e) {
    unlock();
    down = true;
    move(e);
    pending = hand;
  }
  function release() {
    hand = null;
    down = false;
  }
  dom?.addEventListener('pointerdown', press);
  dom?.addEventListener('pointermove', move);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  return {
    read: () => {
      const current = hand ?? pending;
      pending = null;
      return current;
    },
    dispose() {
      dom?.removeEventListener('pointerdown', press);
      dom?.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    },
  };
}

// The hub filters the home ring by X/Y alone. On narrow walls that also
// removes a hand at the soda machine, half a metre in front of the ring.
// Recover only the room-side palm from the same IWSDK joints. The full
// ring travel (55 mm rest + 240 mm pull) stays reserved, including a margin.
export function wingPalm(world, side, inverse, T) {
  const xr = world?.input?.xr,
    adapter = xr?.visualAdapters?.hand?.[side];
  const grip = world?.player?.gripSpaces?.[side];
  if (!grip || !xr?.getPrimaryInputSource?.(side)?.hand || !adapter?.visual?.model?.visible) return null;
  const spaces = adapter.jointSpaces,
    poses = adapter.jointTransforms;
  if (!spaces?.length || !poses) return null;
  const point = (name) => {
    const i = spaces.findIndex((j) => j.jointName === name);
    return i < 0 ? null : new T.Vector3().fromArray(poses, 16 * i + 12);
  };
  const palm = point('middle-finger-metacarpal'),
    knuckle = point('middle-finger-phalanx-proximal');
  if (!palm || !knuckle || palm.distanceToSquared(knuckle) < 1e-6) return null;
  palm.lerp(knuckle, 0.55).applyMatrix4(grip.matrixWorld).applyMatrix4(inverse);
  return palm.z > 0.327 && palm.x > 0.28 ? palm : null;
}
