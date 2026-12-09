// Direct @babylonjs/havok WASM physics adapter used ONLY when IWSDK's PhysicsSystem
// is unavailable (e.g., PlayWall's standalone desktop previewer with a mock World).
// On Meta Quest and IWER, Slingshot Smash uses IWSDK's native PhysicsSystem directly.
import HavokPhysics from '@babylonjs/havok';

const STEP_DT = 1 / 60;

export function createDirectHavok(gravity = [0, -9.81, 0]) {
  let engine = null;
  let hpWorld = null;
  let ready = false;
  let destroyed = false;
  let accum = 0;

  const bodies = new Set();
  const pending = [];

  const initPromise = HavokPhysics().then(hk => {
    if (destroyed) return;
    engine = hk;
    hpWorld = engine.HP_World_Create()[1];
    engine.HP_World_SetGravity(hpWorld, gravity);
    ready = true;
    for (const item of pending) {
      if (!item.disposed) attachBody(item);
    }
    pending.length = 0;
  }).catch(err => {
    console.warn('Slingshot Smash: direct Havok init failed', err);
  });

  function makeShape(desc) {
    let shape;
    if (desc.type === 'Sphere') {
      shape = engine.HP_Shape_CreateSphere([0, 0, 0], desc.dimensions[0])[1];
    } else if (desc.type === 'Cylinder') {
      const r = desc.dimensions[0];
      const h = desc.dimensions[1];
      shape = engine.HP_Shape_CreateCylinder([0, -h * 0.5, 0], [0, h * 0.5, 0], r)[1];
    } else {
      shape = engine.HP_Shape_CreateBox([0, 0, 0], [0, 0, 0, 1], desc.dimensions)[1];
    }
    engine.HP_Shape_SetDensity(shape, desc.density ?? 1.0);
    engine.HP_Shape_SetMaterial(shape, [
      desc.friction ?? 0.6,
      desc.friction ?? 0.6,
      desc.restitution ?? 0.15,
      engine.MaterialCombine.MINIMUM,
      engine.MaterialCombine.MAXIMUM,
    ]);
    return shape;
  }

  function attachBody(rec) {
    const shape = makeShape(rec.shapeDesc);
    const body = engine.HP_Body_Create()[1];
    engine.HP_Body_SetShape(body, shape);

    const p = rec.mesh.position;
    const q = rec.mesh.quaternion;
    engine.HP_Body_SetQTransform(body, [[p.x, p.y, p.z], [q.x, q.y, q.z, q.w]]);
    engine.HP_Body_SetLinearDamping(body, rec.linearDamping ?? 0.08);
    engine.HP_Body_SetAngularDamping(body, rec.angularDamping ?? 0.14);
    engine.HP_Body_SetGravityFactor(body, rec.gravityFactor ?? 1.0);

    const massRes = engine.HP_Shape_BuildMassProperties(shape);
    const massProps = massRes[0] === engine.Result.RESULT_OK
      ? massRes[1]
      : [[0, 0, 0], 1, [1, 1, 1], [0, 0, 0, 1]];
    engine.HP_Body_SetMassProperties(body, massProps);
    engine.HP_Body_SetMotionType(
      body,
      rec.isStatic ? engine.MotionType.STATIC : engine.MotionType.DYNAMIC,
    );
    engine.HP_World_AddBody(hpWorld, body, false);

    rec.body = body;
    rec.shape = shape;
    if (rec.queuedVel) {
      engine.HP_Body_SetLinearVelocity(body, rec.queuedVel);
      rec.queuedVel = null;
    }
    if (rec.queuedAng) {
      engine.HP_Body_SetAngularVelocity(body, rec.queuedAng);
      rec.queuedAng = null;
    }
  }

  function addBody({ mesh, isStatic = false, shapeDesc, linearDamping = 0.08, angularDamping = 0.14, gravityFactor = 1.0 }) {
    const rec = {
      mesh,
      isStatic,
      shapeDesc,
      linearDamping,
      angularDamping,
      gravityFactor,
      body: null,
      shape: null,
      disposed: false,
      queuedVel: null,
      queuedAng: null,
      linVel: new Float32Array(3),
      angVel: new Float32Array(3),
    };
    bodies.add(rec);
    if (ready && !destroyed) attachBody(rec);
    else pending.push(rec);

    const handle = {
      isDirectHavok: true,
      object3D: mesh,
      getLinearVelocity() {
        return rec.linVel;
      },
      getAngularVelocity() {
        return rec.angVel;
      },
      addVelocity(vel, ang = null) {
        if (rec.disposed) return;
        if (rec.body && ready) {
          const cur = engine.HP_Body_GetLinearVelocity(rec.body)[1];
          engine.HP_Body_SetLinearVelocity(rec.body, [cur[0] + vel[0], cur[1] + vel[1], cur[2] + vel[2]]);
          if (ang) {
            const curA = engine.HP_Body_GetAngularVelocity(rec.body)[1];
            engine.HP_Body_SetAngularVelocity(rec.body, [curA[0] + ang[0], curA[1] + ang[1], curA[2] + ang[2]]);
          }
        } else {
          rec.queuedVel = rec.queuedVel
            ? [rec.queuedVel[0] + vel[0], rec.queuedVel[1] + vel[1], rec.queuedVel[2] + vel[2]]
            : [vel[0], vel[1], vel[2]];
          if (ang) {
            rec.queuedAng = rec.queuedAng
              ? [rec.queuedAng[0] + ang[0], rec.queuedAng[1] + ang[1], rec.queuedAng[2] + ang[2]]
              : [ang[0], ang[1], ang[2]];
          }
        }
      },
      setPosition(x, y, z) {
        mesh.position.set(x, y, z);
        if (rec.body && ready) {
          const q = mesh.quaternion;
          engine.HP_Body_SetQTransform(rec.body, [[x, y, z], [q.x, q.y, q.z, q.w]]);
        }
      },
      setMotionType(isStatic) {
        rec.isStatic = Boolean(isStatic);
        if (rec.body && ready) {
          engine.HP_Body_SetMotionType(
            rec.body,
            rec.isStatic ? engine.MotionType.STATIC : engine.MotionType.DYNAMIC,
          );
          if (!rec.isStatic) {
            engine.HP_Body_SetGravityFactor(rec.body, 1.0);
          }
        }
      },
      dispose() {
        if (rec.disposed) return;
        rec.disposed = true;
        bodies.delete(rec);
        if (rec.body && ready && !destroyed) {
          try {
            engine.HP_World_RemoveBody(hpWorld, rec.body);
            engine.HP_Body_Release(rec.body);
            engine.HP_Shape_Release(rec.shape);
          } catch { /* already released */ }
        }
        rec.body = null;
        rec.shape = null;
      },
    };
    return handle;
  }

  function step(dt) {
    if (!ready || destroyed) return;
    accum = Math.min(0.1, accum + dt);
    let substeps = 0;
    while (accum >= STEP_DT && substeps < 3) {
      engine.HP_World_Step(hpWorld, STEP_DT);
      accum -= STEP_DT;
      substeps++;
    }
    if (substeps === 0) return;

    for (const rec of bodies) {
      if (rec.isStatic || !rec.body || rec.disposed) continue;
      const qt = engine.HP_Body_GetQTransform(rec.body)[1];
      const pos = qt[0];
      const quat = qt[1];
      rec.mesh.position.set(pos[0], pos[1], pos[2]);
      rec.mesh.quaternion.set(quat[0], quat[1], quat[2], quat[3]);

      const lv = engine.HP_Body_GetLinearVelocity(rec.body)[1];
      const av = engine.HP_Body_GetAngularVelocity(rec.body)[1];
      rec.linVel[0] = lv[0]; rec.linVel[1] = lv[1]; rec.linVel[2] = lv[2];
      rec.angVel[0] = av[0]; rec.angVel[1] = av[1]; rec.angVel[2] = av[2];
    }
  }

  function dispose() {
    destroyed = true;
    for (const rec of [...bodies]) {
      rec.disposed = true;
      if (rec.body && engine && hpWorld) {
        try {
          engine.HP_World_RemoveBody(hpWorld, rec.body);
          engine.HP_Body_Release(rec.body);
          engine.HP_Shape_Release(rec.shape);
        } catch { /* ignore */ }
      }
    }
    bodies.clear();
    pending.length = 0;
    if (engine && hpWorld) {
      try { engine.HP_World_Release(hpWorld); } catch { /* ignore */ }
    }
    hpWorld = null;
  }

  return {
    get ready() { return ready; },
    initPromise,
    addBody,
    step,
    dispose,
  };
}
