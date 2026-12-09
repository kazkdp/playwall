import * as T from '@iwsdk/core';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { inPool, makePool, makeBall, disposeTree } from './visuals.js';
import { createAudio } from './audio.js';

import { addBlink } from './face.js';

const clamp = T.MathUtils.clamp;
const modelURL = new URL('./seal.glb', import.meta.url).href;

export default {
  create({ PW, PH, group, world, head, listener, room, space }) {
    // Own top-level entity permits the ball to leave the wall's stencil.
    const root = new T.Group();
    const entity = world?.createTransformEntity?.(root);
    if (!entity) group.add(root);
    const anchor = new T.Group(); anchor.position.z = room?.glassZ ?? 0; root.add(anchor);
    const waterY = -PH * .23;
    const scale = Math.min(PW * .43, PH * .68, .8);
    const depth = -Math.max(.4, scale * 1.31);
    const limit = PW * .36, radius = clamp(PH * .1, .065, .12);
    const pool = makePool(anchor, PW, PH, waterY);
    const audio = createAudio(anchor, listener);
    const seal = new T.Group(); anchor.add(seal);
    seal.scale.setScalar(scale); seal.rotation.y = .54;
    seal.position.set(0, waterY + .05 * scale, depth);
    const nose = new T.Object3D(); nose.position.set(-.163, .164, .66); seal.add(nose);
    const ball = makeBall(radius); anchor.add(ball);
    const poolMaterial = ball.material, roomMaterial = poolMaterial.clone(); inPool(ball);
    // Split a straddling sphere at the actual glass plane in world space.
    const outerHalf = new T.Mesh(ball.geometry, roomMaterial);
    ball.add(outerHalf);
    const pane = new T.Plane(), planeUniform = { value: new T.Vector4() };
    for (const [material, sign] of [[poolMaterial, 1], [roomMaterial, -1]]) {
      material.customProgramCacheKey = () => 'seal-pane-' + sign;
      material.onBeforeCompile = shader => {
        shader.uniforms.pane = planeUniform;
        shader.vertexShader = 'uniform vec4 pane; varying float paneDistance;\n' + shader.vertexShader.replace(
          '#include <project_vertex>', '#include <project_vertex>\npaneDistance = dot(pane, modelMatrix * vec4(transformed, 1.0));');
        shader.fragmentShader = 'varying float paneDistance;\n' + shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (paneDistance * ' + sign.toFixed(1) + ' > 0.0) discard;');
      };
    }
    // Change toys between serves, after the player has had time to learn each one.
    const toys = [
      { tint: 0xffffff, size: 1, flight: 1.3, arc: .18 },
      { tint: 0xffb5d7, size: 1.25, flight: 1.75, arc: .27 },
      { tint: 0xabf4de, size: .90, flight: 1.12, arc: .12 },
    ];
    let toy = toys[0], pendingSplash = false;
    const shadow = new T.Mesh(new T.CircleGeometry(1, 36).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({color: 0x124956, transparent:true, opacity:.22, depthWrite:false}));
    anchor.add(shadow); inPool(shadow);
    const bones = new Map(), rest = new Map(), tracked = new Map();
    const start = new T.Vector3(), end = new T.Vector3(), eye = new T.Vector3();
    const point = new T.Vector3(), nosePosition = new T.Vector3(), previousBall = new T.Vector3();
    const delta = new T.Vector3(), offset = new T.Vector3(), relative = new T.Vector3();
    const rotation = new T.Quaternion(), euler = new T.Euler();
    let face, blinkAt = 2.3, blinkNumber = 0, speed = 0, attention = 0, lift = 0;
    let ready = false, disposed = false, elapsed = 0, clock = 0;
    let mode = 'balance', duration = 1, apex = .15, plannedX = 0, servingSide = 1;
    let recovery = 0, slapCount = 0;
    const state = { returns: 0, sealSaves: 0, winners: 0, stretchSaves: 0, celebrations: 0, loadError: false };
    room?.setPortal?.(false);

    function syncFrame() {
      group.updateWorldMatrix(true, false);
      if (entity) {
        group.getWorldPosition(root.position); group.getWorldQuaternion(root.quaternion);
      }
      root.updateWorldMatrix(true, true);
    }
    syncFrame();
    new GLTFLoader().load(modelURL, gltf => {
      if (disposed) { disposeTree(gltf.scene); return; }
      gltf.scene.position.set(.53, 0, .15);
      seal.add(gltf.scene); inPool(gltf.scene);
      gltf.scene.traverse(node => {
        if (node.isSkinnedMesh) face = addBlink(node);
        if (node.isBone) { bones.set(node.name, node); rest.set(node.name, node.quaternion.clone()); }
      });
      if (bones.has('Head')) {
        seal.updateWorldMatrix(true, true); bones.get('Head').attach(nose);
      }
      ready = true;
    }, undefined, error => {
      if (!disposed) { state.loadError = true; console.error('Seal Volleyball model load failed', error); }
    });

    function mouth() {
      nose.getWorldPosition(nosePosition); anchor.worldToLocal(nosePosition);
      nosePosition.y += radius * toy.size * .98; return nosePosition;
    }
    function fly(nextMode, target, seconds, height) {
      mode = nextMode; elapsed = 0; start.copy(ball.position); end.copy(target);
      duration = seconds; apex = height;
    }
    function selectBall() {
      toy = toys[Math.floor(state.returns / 4) % toys.length];
      ball.scale.setScalar(toy.size);
      poolMaterial.color.setHex(toy.tint); roomMaterial.color.setHex(toy.tint);
    }
    function serve(stretch = 0) {
      servingSide *= -1;
      point.set(eye.x + servingSide * .14, eye.y - .32, Math.max(.22, eye.z - .35));
      if (mode === 'balance') {
        let nearest = Infinity;
        for (const hand of tracked.values()) {
          const distance = hand.distanceToSquared(eye);
          if (hand.z <= .10 || distance >= nearest || distance > 1) continue;
          nearest = distance;
          point.set(clamp(hand.x, eye.x - .38, eye.x + .38),
            clamp(hand.y, eye.y - .65, eye.y - .15),
            clamp(hand.z, Math.max(.12, eye.z - .65), Math.max(.22, eye.z - .18)));
        }
      }
      recovery = stretch * Math.sign(plannedX - seal.position.x);
      point.x += recovery * .07;
      const bounds = space?.();
      const r = radius * toy.size;
      let arc = Math.min(toy.arc + stretch * .20, PH * .42);
      if (bounds) {
        point.x = clamp(point.x, bounds.x0 + r, bounds.x1 - r);
        point.y = clamp(point.y, bounds.floorY + r, bounds.ceilY - r);
        point.z = clamp(point.z, .12, bounds.z1 - anchor.position.z - r);
        arc = Math.min(arc, Math.max(0, bounds.ceilY - r - Math.max(point.y, ball.position.y)));
      }
      fly('outbound', point, toy.flight + stretch * .45, arc);
      audio.play('nose', start);
    }
    function returnBall(handX, velocityX, velocityY) {
      // Aim comes from contact position and direction, capped so force brings no bonus.
      const aim = clamp((ball.position.x - handX) / (radius + .07) * .72 + velocityX * .24, -1, 1);
      plannedX = clamp(ball.position.x * .45 + aim * PW * .58, -PW * .49, PW * .49);
      point.copy(mouth()); point.x = plannedX; point.y = waterY + scale * .42;
      const scoop = T.MathUtils.smoothstep(velocityY, .05, .85);
      fly('inbound', point, .95 + .30 * scoop, .17 + .22 * scoop);
      state.returns++; audio.play('tap', start);
    }
    function readHands(dt, touches, hands) {
      const seen = new Set();
      for (const [items, prefix] of [[hands, 'grip'], [touches, 'tip']]) {
        for (const hand of items) {
          const key = prefix + hand.id;
          const contact = hand.shape?.palm ?? hand;
          const z = (contact.z ?? contact.d) - anchor.position.z;
          if (![contact.x, contact.y, z].every(Number.isFinite)) continue;
          point.set(contact.x, contact.y, z); seen.add(key);
          const previous = tracked.get(key);
          if (previous && mode === 'outbound' && ball.position.z > 0) {
            delta.subVectors(point, previous);
            // Ignore a teleport after tracking loss. Swept relative motion catches quick swipes.
            if (delta.lengthSq() < .32 ** 2) {
              offset.subVectors(previous, previousBall);
              relative.subVectors(previousBall, ball.position).add(delta);
              const fraction = clamp(-offset.dot(relative) / (relative.lengthSq() || 1), 0, 1);
              if (offset.addScaledVector(relative, fraction).length() < radius * toy.size + .07) {
                const grip = prefix === 'grip' ? hand : hands.find(h => h.id === hand.id);
                grip?.buzz?.(.18, 35);
                returnBall(point.x, clamp(delta.x / dt, -2.5, 2.5), clamp(delta.y / dt, -2, 2));
              }
            }
          }
          if (previous) previous.set(contact.x, contact.y, z);
          else tracked.set(key, new T.Vector3(contact.x, contact.y, z));
        }
      }
      for (const key of tracked.keys()) if (!seen.has(key)) tracked.delete(key);
    }
    function pose(name, pitch, yaw, roll) {
      const bone = bones.get(name); if (!bone) return;
      rotation.setFromEuler(euler.set(pitch, yaw, roll));
      bone.quaternion.copy(rest.get(name)).multiply(rotation);
    }
    function animateSeal(dt) {
      let targetX = seal.position.x;
      // Leave the last part of a wide save to the head and body lean.
      const swimLimit = limit - radius * .50;
      if (mode === 'inbound') targetX = clamp(plannedX, -swimLimit, swimLimit);
      if (mode === 'balance') targetX = 0;
      const desiredSpeed = clamp((targetX - seal.position.x) * 6, -PW * .85, PW * .85);
      speed = T.MathUtils.damp(speed, desiredSpeed, 11, dt);
      seal.position.x += speed * dt;
      const lean = speed / PW;
      const inbound = mode === 'inbound';
      const reach = inbound ? clamp((plannedX - seal.position.x) / radius, -1, 1) * T.MathUtils.smoothstep(elapsed / duration, .55, .96) : 0;
      const prepare = mode === 'balance' ? T.MathUtils.smoothstep(elapsed, .85, 1.4) :
        inbound ? T.MathUtils.smoothstep(elapsed / duration, .60, .94) : 0;
      const strike = mode === 'outbound' ? Math.sin(Math.PI * clamp(elapsed / .34, 0, 1)) : 0;
      const miss = mode === 'drop' ? Math.sin(Math.PI * clamp(elapsed / .65, 0, 1)) : 0;
      const breath = Math.sin(clock * 2.45);
      lift = T.MathUtils.damp(lift, -.064 * prepare + .12 * strike - .10 * miss, 16, dt);
      seal.position.y = waterY + scale * (.075 + .018 * breath + lift);
      seal.rotation.z = T.MathUtils.damp(seal.rotation.z, -lean * .29 - reach * .24 - (mode === 'outbound' ? recovery * .28 * Math.exp(-elapsed * 3) : 0), 8, dt);
      seal.rotation.x = T.MathUtils.damp(seal.rotation.x, .12 * prepare - .19 * strike + .15 * miss, 13, dt);
      const focus = mode === 'balance' || mode === 'celebrate' ? eye : ball.position;
      attention = T.MathUtils.damp(attention, clamp((focus.x - seal.position.x) / (PW * .46), -1, 1), 9, dt);
      // Show the muzzle in profile while balancing, then turn into the rally.
      const facing = mode === 'balance' ? .93 : .51;
      seal.rotation.y = T.MathUtils.damp(seal.rotation.y, facing + attention * .20, 5, dt);
      pose('Neck', -.035 * breath, attention * .12, .035 * prepare);
      pose('Head', .055 * prepare - .09 * strike, attention * .11,
        .08 * miss + (mode === 'balance' ? .045 * Math.sin(clock * 1.7) : 0));
      pose('Spine', .022 * breath, lean * .14, 0);
      pose('Hips', 0, lean * .18, 0);
      const paddle = Math.sin(clock * 4.8) * (.07 + Math.abs(lean) * .21);
      const beat = mode === 'celebrate' ? Math.sin(Math.PI * clamp((elapsed - .10) / .34, 0, 1)) +
        Math.sin(Math.PI * clamp((elapsed - .55) / .34, 0, 1)) : 0;
      pose('Foreflipper.L', beat * .80 + paddle + strike * .18, 0, lean * .19);
      pose('Foreflipper.R', -beat * .80 - paddle - strike * .18, 0, -lean * .19);
      if (face) {
        const age = clock - blinkAt;
        const blink = T.MathUtils.smoothstep(age, 0, .075) * (1 - T.MathUtils.smoothstep(age, .095, .23));
        face.morphTargetInfluences[0] = Math.max(blink, .46 * strike);
        if (age > .23) blinkAt = clock + [3.3, 2.5, .34, 4.1][blinkNumber++ % 4];
      }
      pool.followSeal(seal.position.x, depth, scale, lift, lean);
      pose('Hind flippers', Math.sin(clock * 4) * .035, 0, 0);
    }
    function update(dt, time, touches = [], hands = []) {
      if (disposed) return;
      dt = clamp(dt, .001, .05); syncFrame(); clock += dt; pool.update(dt, clock);
      if (head) { head.getWorldPosition(eye); anchor.worldToLocal(eye); }
      else eye.set(0, .3, 1.2);
      ball.visible = ready;
      if (!ready) return;
      // Wait on the nose during portal opening and while both inputs are absent.
      if (mode === 'balance' && !touches.length && !hands.length) elapsed = 0;
      else elapsed += dt;
      animateSeal(dt);
      previousBall.copy(ball.position);
      if (mode === 'balance') {
        ball.position.copy(mouth()); if (elapsed > 1.4) serve();
      } else if (mode === 'drop') {
        ball.position.y -= dt * (.5 + elapsed * 1.9);
        if (pendingSplash && ball.position.y - radius * toy.size <= waterY) {
          pendingSplash = false;
          pool.splash(ball.position.x, ball.position.z);
          point.set(ball.position.x, waterY, ball.position.z);
          audio.play('splash', point);
        }
        if (elapsed > .65) {
          mode = state.returns && !state.celebrations ? 'celebrate' : 'balance';
          if (mode === 'celebrate') state.celebrations++;
          else selectBall();
          elapsed = 0;
        }
      } else if (mode === 'celebrate') {
        ball.visible = false;
        if (slapCount < 2 && elapsed >= .43 + slapCount * .45) {
          const flipper = bones.get(slapCount ? 'Foreflipper.R' : 'Foreflipper.L');
          if (flipper) {
            flipper.getWorldPosition(point); anchor.worldToLocal(point); point.y = waterY;
            pool.splash(point.x, point.z); audio.play('splash', point);
          }
          slapCount++;
        }
        if (elapsed > .99) { selectBall(); mode = 'balance'; elapsed = 0; }
      } else {
        const progress = clamp(elapsed / duration, 0, 1);
        ball.position.lerpVectors(start, end, progress);
        ball.position.y += 4 * progress * (1 - progress) * apex;
        if (mode === 'outbound' && elapsed > duration) {
          const fall = elapsed - duration;
          ball.position.y -= .65 * fall + 1.4 * fall * fall;
        }
        ball.rotation.x += dt * 2.6; ball.rotation.z += dt * .8;
        if (mode === 'inbound' && progress > .55 && Math.abs(plannedX) <= limit + radius) {
          const meet = mouth(), blend = (progress - .55) / .45;
          ball.position.lerp(meet, blend * blend);
        }
        if (mode === 'inbound' && progress >= 1) {
          if (Math.abs(plannedX) <= limit + radius && Math.abs(plannedX - seal.position.x) < radius + scale * .13) {
            ball.position.copy(mouth()); state.sealSaves++;
            const stretch = T.MathUtils.smoothstep(Math.abs(plannedX - seal.position.x), radius * .16, radius * .90);
            if (stretch > .4) state.stretchSaves++;
            serve(stretch);
          } else {
            state.winners++; mode = 'drop'; elapsed = 0;
            pendingSplash = true;
          }
        }
      }
      readHands(dt, touches, hands);
      if (mode === 'outbound' && elapsed >= duration + .3) { mode = 'drop'; elapsed = 0; }
      shadow.visible = ball.visible && ball.position.z < -.03 && ball.position.y > waterY;
      shadow.position.set(ball.position.x,waterY+.004,ball.position.z);
      shadow.scale.setScalar(radius*toy.size*(1.15+Math.max(0,ball.position.y-waterY)*.6));
      shadow.material.opacity = .26/(1+Math.max(0,ball.position.y-waterY)*2);
      const r = radius * toy.size;
      ball.material = ball.position.z >= r ? roomMaterial : poolMaterial;
      outerHalf.visible = Math.abs(ball.position.z) < r;
      pane.normal.set(0, 0, 1); pane.constant = 0;
      pane.applyMatrix4(anchor.matrixWorld);
      planeUniform.value.set(pane.normal.x, pane.normal.y, pane.normal.z, pane.constant);
    }
    return {
      state, update,
      dispose() {
        disposed = true; audio.dispose();
        ball.material = poolMaterial; disposeTree(root);
        entity?.dispose({ disposeResources: false });
      },
    };
  },
};
