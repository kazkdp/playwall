// Slingshot Smash — Mixed-Reality Havok 3D Physics Destruction Campaign for PlayWall (IWSDK 1.2.0).
// - 200-level campaign across 5 themed 2.5D curved shadowbox worlds (40 stages per world, 25 bosses).
// - Lazily registers IWSDK PhysicsSystem (Havok WASM) without touching any PlayWall hub or config files.
// - Wall-frame auto-height brass & walnut rails span the PlayWall window, tracking eye height when idle
//   and locking rock-solid during deep 84 cm across-the-room elastic draws.
// - Curated finite Shot Queue Rack with unmistakable 3D silhouettes (Iron Cannonball, 3-Orb Orbiting
//   Cluster Pod, Spiky Sizzling-Fuse Bomb), 1-3 spinning 3D Gold Stars on stage clear, localStorage
//   campaign persistence, and gentle Out-of-Shots auto-retry.
// - Six tactile world physics gadgets: Rolling Boulders, Glass-Link Pendulum Drops, Brass Ricochet
//   Plates, Glacial Ice Sliders, Swaying Bridge Platforms, and Cursed Obsidian Hazard Urns.
import {
  Group, Mesh, BoxGeometry, MeshBasicMaterial, InstancedMesh, PlaneGeometry,
  Vector3, Quaternion, Matrix4, Box3,
  PhysicsSystem, PhysicsBody, PhysicsShape, PhysicsManipulation,
  PhysicsState, PhysicsShapeType,
  SceneUnderstandingSystem, DepthSensingSystem, DepthOccludable,
  XRPlane, XRMesh,
} from '@iwsdk/core';
import { animateSpillIn } from '../kit.js';
import {
  AMMO_TYPES, MATERIAL_SPECS,
  computeSlingshotLaunch, computePseudoHapticPull, computeTriSplitVelocities,
  evaluateImpactDamage, computeBlastImpulse,
  countRemainingCrystals, computeStageStars, clampRailHeight,
} from './ballistics.js';
import { frameWorld } from './world-config.js';
import { TOTAL_LEVELS, LEVELS, getLevel, getMood } from './levels.js';
import {
  loadCampaignProgress, saveCampaignProgress, recordLevelClear,
  getTotalStars, getWorldIndexForLevel, getLevelInWorld,
} from './campaign.js';
import { createMaterialLibrary } from './materials.js';
import { createFortressDiorama, applyPortalStencil, createSoftShadowTexture, SLINGSHOT_PORTAL_REF } from './diorama.js';
import { createSlingshotRig } from './slingshot-rig.js';
import { createDestructionVfx } from './vfx.js';
import { createSlingshotAudio } from './audio.js';
import { createDirectHavok } from './havok-direct.js';
import { createFortKit, kitOffset } from './fort-kit.js';
import { createFortUniforms } from './fort-render.js';
import { createImps } from './imps.js';
import { createLanterns } from './lanterns.js';
import { createJellies } from './jelly.js';
import { createFortFx, createClipUniforms, windowClip } from './fort-fx.js';
import { FIREWORK, JELLY } from './fort-config.js';

const MAX_PULL = 0.84;
const RELOAD_DELAY = 0.42;
const SETTLE_GRACE = 0.65;
const CELEBRATE_DUR = 2.75;
const OUT_OF_SHOTS_HOLD = 1.45;
const PROJ_MAX_LIFE = 7.5;
const PROJ_MAX_COUNT = 12;
const FURNITURE_LABELS = ['table', 'desk', 'couch', 'sofa', 'chair', 'bed', 'storage'];

const _v0 = new Vector3();
const _v1 = new Vector3();
const _v2 = new Vector3();
const _headWorld = new Vector3();
const _headLocal = new Vector3();
const _scaleScratch = new Vector3();
const _box = new Box3();
const _corner = new Vector3();
const _shadowMat4 = new Matrix4();
const _shadowQ = new Quaternion();
const _shadowPos = new Vector3();
const _shadowScale = new Vector3();

export default {
  create({ PW, PH, group, world = null, head = null, listener = null, origin = null }) {
    // ---- 1. Lazily Enable IWSDK Havok PhysicsSystem (or Direct Havok WASM in Desktop Preview) ----
    const hasIwsdkPhysics = typeof world?.registerSystem === 'function';
    const hasStencil = Boolean(
      world?.renderer?.getContext?.()?.getContextAttributes?.()?.stencil
      ?? world?.renderer?.getContextAttributes?.()?.stencil,
    );
    let physicsSys = hasIwsdkPhysics ? (world?.getSystem?.(PhysicsSystem) ?? null) : null;
    let directHavok = null;
    // PlayWall keeps physics off app-wide; remember if this game turned it on so dispose() can turn it off again.
    let ownsPhysicsSys = false;
    if (hasIwsdkPhysics && !physicsSys) {
      try {
        world.registerSystem(PhysicsSystem, {
          configData: {
            useWorker: false,
            gravity: [0, -9.81, 0],
            updateFrequency: 60,
            interpolation: true,
          },
        });
        physicsSys = world.getSystem(PhysicsSystem);
        ownsPhysicsSys = Boolean(physicsSys);
      } catch (err) {
        console.warn('Slingshot Smash: PhysicsSystem registration failed', err);
      }
    }
    if (!physicsSys) {
      directHavok = createDirectHavok([0, -9.81, 0]);
    }

    // ---- 2. Wall <-> World Transform Sync ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld);
    const toWall = new Matrix4().copy(toWorld).invert();
    const wallPos = new Vector3();
    const wallQ = new Quaternion();
    const wallInvQ = new Quaternion();
    let worldFloorY = 0;
    let roomFloorY = -1.35;
    let detectedPlaneFloorY = null;

    function recomputeFloor() {
      if (detectedPlaneFloorY !== null) {
        worldFloorY = detectedPlaneFloorY;
      } else if (Math.abs(wallPos.y) > 0.25) {
        worldFloorY = 0;
      } else if (head) {
        head.getWorldPosition(_v0);
        worldFloorY = _v0.y - 1.35;
      } else {
        worldFloorY = 0;
      }
      roomFloorY = worldFloorY - wallPos.y;
    }

    function readFrame() {
      toWall.copy(toWorld).invert();
      toWorld.decompose(wallPos, wallQ, _scaleScratch);
      wallInvQ.copy(wallQ).invert();
      recomputeFloor();
    }
    readFrame();

    // Unclipped room-space container synced to PlayWall's transform
    const free = new Group();
    const freeEntity = world ? world.createTransformEntity(free) : null;
    if (!freeEntity) {
      group.add(free);
    } else {
      free.position.copy(wallPos);
      free.quaternion.copy(wallQ);
      free.updateMatrixWorld(true);
    }

    // Optional DepthOccludable container for VFX flying through the living room
    const hasDepthSensing = Boolean(world?.getSystem?.(DepthSensingSystem));
    const vfxContainer = new Group();
    let vfxEntity = null;
    if (hasDepthSensing && freeEntity) {
      vfxEntity = world.createTransformEntity(vfxContainer, { parent: freeEntity });
      try { vfxEntity.addComponent(DepthOccludable, { mode: 'HardOcclusion' }); } catch { /* optional */ }
    } else {
      free.add(vfxContainer);
    }

    // ---- 3. Subsystems: Materials, Multi-World Diorama, Catapult Rig, VFX, 3D Spatial Audio ----
    const useDepthWindow = !hasIwsdkPhysics;
    const lib = createMaterialLibrary();
    // Fix the world's heights for this player and room once: meadow on the real floor, deck just under
    // where the sling rests for this head height, painted hill line low in the window (world-config.js).
    let openHeadY = null;
    let openHeadZ = null;
    if (head && typeof head.getWorldPosition === 'function') {
      head.getWorldPosition(_v0).applyMatrix4(toWall);
      if (Number.isFinite(_v0.y)) { openHeadY = _v0.y; openHeadZ = _v0.z; }
    }
    const framing = frameWorld({
      PW, PH, slingY: clampRailHeight(openHeadY, PH), eyeY: openHeadY, eyeZ: openHeadZ,
    });
    const diorama = createFortressDiorama({
      PW, PH, wallGroup: group, freeGroup: free, lib, framing, renderer: world?.renderer ?? null, useStencil: hasStencil, useDepthWindow,
    });
    const rig = createSlingshotRig({ PW, PH, freeGroup: free, lib });
    const vfx = createDestructionVfx(vfxContainer);
    const audio = createSlingshotAudio({ listener, parent: free });

    // ---- 3b. Hybrid Fort Kit: batched blocks, kit props, Soot-Imps, lanterns, jelly, firework payoffs ----
    const fortUniforms = createFortUniforms();
    const clipUniforms = createClipUniforms(PW, PH);
    const stencil = (m) => applyPortalStencil(m, hasStencil);
    const fortOrder = useDepthWindow ? 6 : 0;
    const fortKit = createFortKit({ parent: free, applyStencil: stencil, uniforms: fortUniforms, renderOrder: fortOrder });
    const imps = createImps({ kit: fortKit, layer: fortKit.props.imp, parent: free, applyStencil: stencil, renderOrder: fortOrder });
    const lanterns = createLanterns({ layer: fortKit.props.lantern, parent: free, applyStencil: stencil, uniforms: fortUniforms, renderOrder: fortOrder });
    const jellies = createJellies({ parent: free, applyStencil: stencil, renderOrder: fortOrder });
    const fortFx = createFortFx({ parent: vfxContainer, clip: clipUniforms, audio });
    // debris and sparks behind the wall only show through the window (never floating beside the wall)
    vfx.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) windowClip(m, clipUniforms); });
    const SUN_DIR_WALL = new Vector3(1.6, 2.6, 1.4).normalize();
    const lanternHits = [];
    const _eye = new Vector3();
    const _lanternPt = new Vector3();
    const deckBounds = { y: 0, x0: -0.75, x1: 0.75, z0: 0, z1: 0 };

    if (useDepthWindow) {
      rig.root.traverse(o => { if (o.isMesh && o.renderOrder < 11) o.renderOrder = 11; });
    }

    // Clone portal-stencilled variants for all fortress & gadget materials so pieces behind z = -0.02
    // stay razor-sharp inside the PlayWall frame, then unclip seamlessly into the room on breakout!
    const portalMatKeys = [
      'stone', 'stoneCracked', 'wood', 'woodCracked', 'glass', 'glassCracked', 'ice',
      'barrel', 'brass', 'brightBrass', 'goldStarMat', 'darkIron', 'boulderMat', 'walnut', 'leather',
      'crystalMat', 'crystalCoreGlow', 'cursedObsidian', 'cursedGlow', 'fuseGlow',
    ];
    const portalMats = {};
    const roomMatToPortal = new Map();
    const portalMatToRoom = new Map();
    for (const k of portalMatKeys) {
      const rm = lib.materials[k];
      if (!rm) continue;
      const pm = applyPortalStencil(rm.clone(), hasStencil);
      // Material.clone() drops shader hooks: keep the rim / crack / ice-parallax code on the portal copy too.
      pm.onBeforeCompile = rm.onBeforeCompile;
      pm.customProgramCacheKey = rm.customProgramCacheKey;
      portalMats[k] = pm;
      roomMatToPortal.set(rm, pm);
      portalMatToRoom.set(pm, rm);
    }

    // Portal copies follow the room materials' world textures (map, normal map, bump fallback, tint).
    lib.onTexturesUpdated(() => {
      for (const k of ['wood', 'woodCracked', 'walnut', 'stone', 'stoneCracked', 'boulderMat']) {
        const rm = lib.materials[k]; const pm = portalMats[k];
        if (!rm || !pm) continue;
        pm.map = rm.map;
        pm.normalMap = rm.normalMap;
        pm.normalScale.copy(rm.normalScale);
        pm.bumpMap = rm.bumpMap;
        pm.color.copy(rm.color);
        pm.needsUpdate = true;
      }
    });
    vfx.setFogColor(diorama.activeTheme?.fogColor);
    // Every block, gadget and the brass sling pick up the meadow world's sky/sun reflections (one PMREM,
    // zero extra draw calls). Metals reflect more, matte wood and stone just a soft sheen.
    const envMats = [];
    for (const m of [...Object.values(lib.materials), ...Object.values(portalMats), ...fortKit.materials]) {
      if (m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && !envMats.includes(m)) envMats.push(m);
    }
    const iceMats = [fortKit.propMats.icePillar, fortKit.propMats.iceCube].flatMap(p => [p.room, p.portal]);
    diorama.worldDiorama.onEnvironment((tex) => {
      for (const m of envMats) {
        const had = Boolean(m.envMap);
        m.envMap = tex;
        m.envMapIntensity = iceMats.includes(m) ? 1.1 : (m.metalness > 0.3 ? 0.9 : 0.45);
        if (!had) m.needsUpdate = true;
      }
    });

    function setTreePortalClipped(obj, clipped) {
      const lookup = clipped ? roomMatToPortal : portalMatToRoom;
      const order = useDepthWindow ? (clipped ? 6 : 11) : 0;
      obj.traverse(o => {
        if (!o.isMesh || !o.material) return;
        o.renderOrder = order;
        const next = lookup.get(o.material);
        if (next) o.material = next;
      });
    }

    // ---- 4. Static Havok Colliders (Courtyard Deck, Backstop, Room Floor & Quest Furniture) ----
    const invisibleMat = new MeshBasicMaterial({ visible: false });
    const staticEntities = [];
    const furnitureEntities = [];
    const colliderGeos = [];

    function makeStaticBox(w, h, d, x, y, z, targetList = staticEntities) {
      const geo = new BoxGeometry(w, h, d);
      colliderGeos.push(geo);
      const mesh = new Mesh(geo, invisibleMat);
      mesh.position.set(x, y, z);
      if (physicsSys && world && freeEntity) {
        const ent = world.createTransformEntity(mesh, { parent: freeEntity })
          .addComponent(PhysicsBody, { state: PhysicsState.Static })
          .addComponent(PhysicsShape, {
            shape: PhysicsShapeType.Box,
            dimensions: [w, h, d],
            friction: 0.78,
            restitution: 0.16,
          });
        targetList.push({ ent, geo });
        return ent;
      }
      if (directHavok) {
        free.add(mesh);
        const ent = directHavok.addBody({
          mesh,
          isStatic: true,
          shapeDesc: { type: 'Box', dimensions: [w, h, d], friction: 0.78, restitution: 0.16 },
        });
        targetList.push({ ent, geo });
        return ent;
      }
      return null;
    }

    // Trimmed fortress dais collider (exact carved stone bridge footprint: x in [-0.75, +0.75], z in [-2.00, -1.30])
    // Backstop wall at z = -3.72 m and long side parapets removed so overshot shots & blasted blocks plunge off
    // the cliff edge into the deep valley gorge!
    const DAIS_COLLIDER = Object.freeze({ w: 1.50, h: 0.24, d: 0.70, x: 0, y: diorama.deckY - 0.12, z: diorama.fortressZ });
    makeStaticBox(DAIS_COLLIDER.w, DAIS_COLLIDER.h, DAIS_COLLIDER.d, DAIS_COLLIDER.x, DAIS_COLLIDER.y, DAIS_COLLIDER.z);
    // Lightweight static Havok colliders for the 3D framing bridge piers so stray shots & blasted planks ricochet!
    for (const pc of diorama.pierColliders) {
      makeStaticBox(pc.w, pc.h, pc.d, pc.x, pc.y, pc.z);
    }
    const roomFloorEntity = makeStaticBox(5.5, 0.20, 4.2, 0, roomFloorY - 0.10, 2.0);
    // No ground behind the glass: the fortress floats. Below VOID_Y a fallen block or shot is gone.
    const VOID_Y = diorama.voidY;

    function clearFurnitureColliders() {
      for (const f of furnitureEntities) {
        try { f.ent.dispose({ disposeResources: false }); } catch { /* gone */ }
        f.geo.dispose();
      }
      furnitureEntities.length = 0;
    }

    function refreshRoomScene() {
      const su = world?.getSystem?.(SceneUnderstandingSystem);
      if (!su) return;
      let bestFloor = detectedPlaneFloorY;
      const planes = su.queries?.planeEntities?.entities;
      if (planes) {
        let low = Infinity;
        for (const e of planes) {
          try {
            const p = e.getValue(XRPlane, '_plane');
            if (String(p?.semanticLabel ?? '').toLowerCase() === 'floor' && e.object3D) {
              e.object3D.getWorldPosition(_v0);
              if (_v0.y < low) low = _v0.y;
            }
          } catch { /* disposed */ }
        }
        if (Number.isFinite(low)) bestFloor = low;
      }
      if (bestFloor !== detectedPlaneFloorY) {
        detectedPlaneFloorY = bestFloor;
        recomputeFloor();
        if (roomFloorEntity?.setPosition) {
          roomFloorEntity.setPosition(0, roomFloorY - 0.10, 2.0);
        } else if (roomFloorEntity?.object3D) {
          roomFloorEntity.object3D.position.y = roomFloorY - 0.10;
        }
      }

      const meshes = su.queries?.meshEntities?.entities;
      if (!meshes) return;
      clearFurnitureColliders();
      let count = 0;
      for (const e of meshes) {
        if (count >= 6) break;
        try {
          if (!e.getValue(XRMesh, 'isBounded3D') || !e.object3D) continue;
          const label = String(e.getValue(XRMesh, 'semanticLabel') ?? '').toLowerCase();
          if (!FURNITURE_LABELS.some(k => label.includes(k))) continue;
          const mn = e.getValue(XRMesh, 'min');
          const mx = e.getValue(XRMesh, 'max');
          e.object3D.updateWorldMatrix(true, false);
          _box.min.set(mn[0], mn[1], mn[2]);
          _box.max.set(mx[0], mx[1], mx[2]);
          _box.applyMatrix4(e.object3D.matrixWorld);
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
          for (let ci = 0; ci < 8; ci++) {
            _corner.set(
              (ci & 1) ? _box.max.x : _box.min.x,
              (ci & 2) ? _box.max.y : _box.min.y,
              (ci & 4) ? _box.max.z : _box.min.z,
            ).applyMatrix4(toWall);
            if (_corner.x < minX) minX = _corner.x; if (_corner.x > maxX) maxX = _corner.x;
            if (_corner.y < minY) minY = _corner.y; if (_corner.y > maxY) maxY = _corner.y;
            if (_corner.z < minZ) minZ = _corner.z; if (_corner.z > maxZ) maxZ = _corner.z;
          }
          const fw = maxX - minX, fh = maxY - minY, fd = maxZ - minZ;
          if (fw > 0.15 && fh > 0.15 && fd > 0.15 && maxZ > 0.20 && minZ < 3.4) {
            makeStaticBox(fw, fh, fd, (minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5, furnitureEntities);
            count++;
          }
        } catch { /* stale mesh */ }
      }
      state.furnitureColliders = count;
    }

    // ---- 5. Campaign Progress, Dynamic Fortress Blocks, Projectiles & 3D Celebration Stars ----
    let campaignProgress = loadCampaignProgress();
    const blocks = [];
    const projectiles = [];
    const celebrationStars = [];
    const targetBoxCache = [];
    let shotQueue = [];

    let stageIndex = Math.max(0, Math.min(TOTAL_LEVELS - 1, campaignProgress.currentLevel - 1));
    let phase = 'playing'; // 'playing' | 'celebrating' | 'out_of_shots'
    let settleTimer = 0;
    let celebrateTimer = 0;
    let outOfShotsWait = 0;
    let outOfShotsSettle = 0;
    let outOfShotsHold = 0;
    let reloadTimer = 0;
    let hitstopTimer = 0;
    let anchorSparkCd = 0;
    let buttonCd = 0;
    let scanTimer = 0;
    let disposed = false;
    let elapsed = 0;
    let currentHands = [];
    let prevPullDist = 0;
    let cursedBroken = 0;
    let fortAwake = false;

    const state = {
      stage: 1,
      totalLevels: TOTAL_LEVELS,
      stageName: LEVELS[0].name,
      worldId: diorama.activeWorldId,
      worldName: 'Sky Meadow',
      worldIndex: 0,
      levelInWorld: 1,
      isBoss: false,
      phase: 'playing',
      ammo: 'iron',
      shotsRemaining: 4,
      shotsTotal: 4,
      shotsFiredStage: 0,
      parShots: 2,
      starsEarned: 0,
      bestStars: 0,
      totalStars: getTotalStars(campaignProgress),
      cursedBroken: 0,
      railY: rig.railY,
      crystalsTotal: 0,
      crystalsRemaining: 0,
      blocksTotal: 0,
      blocksIntact: 0,
      blocksBroken: 0,
      shotsFired: 0,
      explosions: 0,
      roomBreakouts: 0,
      furnitureColliders: 0,
      physicsActive: Boolean(physicsSys || directHavok),
      portalStencilRef: SLINGSHOT_PORTAL_REF,
    };

    // ---- 5b. Compact Corner Campaign HUD Badge (Zero backdrop-filter, Discrete Updates Only) ----
    let hudEl = null;
    let hudWorldEl = null;
    let hudStageEl = null;
    let hudStarsEl = null;
    let hudShotsEl = null;
    let hudTotalEl = null;
    let hudBannerEl = null;

    function mountHudBadge() {
      if (typeof document === 'undefined') return;
      // Avoid duplicate mounts if recreated rapidly
      const existing = document.getElementById('slingshot-campaign-hud');
      if (existing) existing.remove();

      const rootEl = document.createElement('div');
      rootEl.id = 'slingshot-campaign-hud';
      rootEl.setAttribute('data-testid', 'slingshot-hud');
      Object.assign(rootEl.style, {
        position: 'fixed',
        top: '62px',
        right: '14px',
        zIndex: '40',
        display: 'flex',
        flexDirection: 'column',
        gap: '5px',
        minWidth: '216px',
        padding: '10px 12px',
        borderRadius: '10px',
        background: 'rgba(26, 22, 18, 0.88)',
        border: '1px solid rgba(212, 164, 74, 0.48)',
        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.38)',
        color: '#f7efe1',
        fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
        fontVariantNumeric: 'tabular-nums',
        pointerEvents: 'none',
        userSelect: 'none',
      });

      const topRow = document.createElement('div');
      Object.assign(topRow.style, {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
      });

      hudWorldEl = document.createElement('span');
      Object.assign(hudWorldEl.style, {
        fontSize: '11px',
        fontWeight: '700',
        letterSpacing: '0.07em',
        textTransform: 'uppercase',
        color: '#f4c85c',
      });

      hudTotalEl = document.createElement('span');
      Object.assign(hudTotalEl.style, {
        fontSize: '11px',
        fontWeight: '600',
        color: '#f6d88b',
      });
      topRow.append(hudWorldEl, hudTotalEl);

      hudStageEl = document.createElement('div');
      Object.assign(hudStageEl.style, {
        fontSize: '14px',
        fontWeight: '700',
        lineHeight: '1.2',
        color: '#fff8ec',
      });

      const midRow = document.createElement('div');
      Object.assign(midRow.style, {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        marginTop: '2px',
      });

      hudStarsEl = document.createElement('span');
      Object.assign(hudStarsEl.style, {
        fontSize: '15px',
        letterSpacing: '2px',
        color: '#ffd84d',
      });

      hudShotsEl = document.createElement('span');
      Object.assign(hudShotsEl.style, {
        fontSize: '12px',
        fontWeight: '600',
        color: '#d9d0c1',
      });
      midRow.append(hudStarsEl, hudShotsEl);

      hudBannerEl = document.createElement('div');
      Object.assign(hudBannerEl.style, {
        display: 'none',
        fontSize: '11px',
        fontWeight: '700',
        letterSpacing: '0.05em',
        textTransform: 'uppercase',
        padding: '3px 7px',
        borderRadius: '5px',
        textAlign: 'center',
        marginTop: '2px',
      });

      const ctrlRow = document.createElement('div');
      Object.assign(ctrlRow.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        marginTop: '4px',
        pointerEvents: 'auto',
      });

      const mkBtn = (label, aria, action) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.tabIndex = -1;
        btn.textContent = label;
        btn.setAttribute('aria-label', aria);
        Object.assign(btn.style, {
          flex: '1',
          padding: '4px 8px',
          borderRadius: '6px',
          border: '1px solid rgba(212, 164, 74, 0.36)',
          background: 'rgba(54, 44, 34, 0.92)',
          color: '#f6ead6',
          fontSize: '12px',
          fontWeight: '600',
          cursor: 'pointer',
        });
        btn.addEventListener('pointerdown', ev => ev.stopPropagation());
        btn.addEventListener('click', ev => {
          ev.stopPropagation();
          btn.blur();
          handleStageAction(action);
        });
        return btn;
      };

      ctrlRow.append(
        mkBtn('‹ Prev', 'Previous Stage', 'prev'),
        mkBtn('Reset', 'Reset Stage', 'reset'),
        mkBtn('Next ›', 'Next Stage', 'next'),
      );

      rootEl.append(topRow, hudStageEl, midRow, hudBannerEl, ctrlRow);
      document.body.appendChild(rootEl);
      hudEl = rootEl;
    }

    function syncHud() {
      if (typeof document !== 'undefined' && document.body) {
        document.body.dataset.slingshotState = state.phase;
        document.body.dataset.slingshotStage = String(state.stage);
        document.body.dataset.slingshotWorld = state.worldId;
        document.body.dataset.slingshotShots = String(state.shotsRemaining);
        document.body.dataset.slingshotStars = String(state.totalStars);
      }
      if (!hudEl) return;
      const wNum = state.worldIndex + 1;
      const stagePad = String(state.stage).padStart(2, '0');
      hudWorldEl.textContent = `Fort ${wNum}${state.levelInWorld > 1 ? ' II' : ''} · ${stagePad}/${TOTAL_LEVELS}`;
      hudTotalEl.textContent = `★ ${state.totalStars}/${TOTAL_LEVELS * 3}`;
      hudStageEl.textContent = `${state.stageName}`;

      const shownStars = state.phase === 'celebrating' ? state.starsEarned : state.bestStars;
      let starStr = '';
      for (let i = 0; i < 3; i++) starStr += i < shownStars ? '★' : '☆';
      hudStarsEl.textContent = starStr;

      const ammoLabel = AMMO_TYPES[state.ammo]?.name?.split(' ')[0] ?? 'Iron';
      hudShotsEl.textContent = state.shotsRemaining > 0
        ? `${state.shotsRemaining} shots · ${ammoLabel}`
        : '0 shots left';

      if (state.phase === 'celebrating') {
        hudBannerEl.style.display = 'block';
        hudBannerEl.style.background = 'rgba(214, 152, 26, 0.26)';
        hudBannerEl.style.color = '#ffe27a';
        hudBannerEl.textContent = `Cleared! ${state.starsEarned} Gold Star${state.starsEarned > 1 ? 's' : ''}`;
      } else if (state.phase === 'out_of_shots') {
        hudBannerEl.style.display = 'block';
        hudBannerEl.style.background = 'rgba(218, 96, 36, 0.28)';
        hudBannerEl.style.color = '#ffbe7d';
        hudBannerEl.textContent = 'Out of Shots — Retrying';
      } else {
        hudBannerEl.style.display = 'none';
      }
    }

    mountHudBadge();

    function buildTargetBoxes() {
      targetBoxCache.length = 0;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.broken) continue;
        const p = b.mesh.position;
        targetBoxCache.push({
          x: p.x,
          y: p.y,
          z: p.z,
          hw: b.def.w * 0.54,
          hh: b.def.h * 0.54,
          hd: b.def.d * 0.54,
          material: b.material,
        });
      }
      return targetBoxCache;
    }

    function buzzHands(intensity, ms) {
      for (let i = 0; i < currentHands.length; i++) {
        currentHands[i]?.buzz?.(intensity, ms);
      }
    }

    function readBodyLinVel(entity) {
      if (!entity) return null;
      if (entity.isDirectHavok) return entity.getLinearVelocity();
      if (typeof entity.getVectorView === 'function') {
        return entity.getVectorView(PhysicsBody, '_linearVelocity');
      }
      return null;
    }

    function readBodyAngVel(entity) {
      if (!entity) return null;
      if (entity.isDirectHavok) return entity.getAngularVelocity();
      if (typeof entity.getVectorView === 'function') {
        return entity.getVectorView(PhysicsBody, '_angularVelocity');
      }
      return null;
    }

    function applyVelocityImpulse(entity, velWall, angWall = null) {
      if (!entity) return;
      if (entity.isDirectHavok) {
        entity.addVelocity(
          [velWall.x, velWall.y, velWall.z],
          angWall ? [angWall.x, angWall.y, angWall.z] : null,
        );
        return;
      }
      _v0.set(velWall.x, velWall.y, velWall.z).applyQuaternion(wallQ);
      const ax = angWall ? angWall.x : 0;
      const ay = angWall ? angWall.y : 0;
      const az = angWall ? angWall.z : 0;
      if (entity.hasComponent(PhysicsManipulation)) {
        const lv = entity.getVectorView(PhysicsManipulation, 'linearVelocity');
        lv[0] += _v0.x; lv[1] += _v0.y; lv[2] += _v0.z;
        if (angWall) {
          const av = entity.getVectorView(PhysicsManipulation, 'angularVelocity');
          av[0] += ax; av[1] += ay; av[2] += az;
        }
      } else {
        entity.addComponent(PhysicsManipulation, {
          linearVelocity: [_v0.x, _v0.y, _v0.z],
          angularVelocity: [ax, ay, az],
        });
      }
    }

    function clearCelebrationStars() {
      for (const s of celebrationStars) {
        s.mesh.removeFromParent();
      }
      celebrationStars.length = 0;
    }

    function spawnCelebrationStars(count) {
      clearCelebrationStars();
      const origins = rig.getActiveQueuePositions();
      const targetCenterZ = -0.34;
      const targetBaseY = 0.20;
      const spacing = 0.23;

      for (let i = 0; i < count; i++) {
        const mesh = lib.buildGoldStarMesh(1.45);
        mesh.renderOrder = 16;
        const src = origins[i] ?? new Vector3(rig.anchorPos.x, rig.anchorPos.y, rig.anchorPos.z);
        const tx = (i - (count - 1) * 0.5) * spacing;
        const ty = targetBaseY + (count === 3 && i === 1 ? 0.08 : 0);
        mesh.position.copy(src);
        mesh.scale.setScalar(0.01);
        free.add(mesh);

        celebrationStars.push({
          mesh,
          startPos: src.clone(),
          targetPos: new Vector3(tx, ty, targetCenterZ),
          delay: i * 0.14,
          t: 0,
          popped: false,
          index: i,
        });
      }
    }

    function createBlockPhysicsEntity(visual, def, spec, isStatic) {
      const shapeIsSphere = def.shape === 'sphere' || def.material === 'boulder';
      const shapeIsCyl = def.shape === 'barrel' || def.shape === 'urn';

      if (physicsSys && world && freeEntity) {
        const shapeType = shapeIsSphere
          ? PhysicsShapeType.Sphere
          : (shapeIsCyl ? PhysicsShapeType.Cylinder : PhysicsShapeType.Box);
        const dims = shapeIsSphere
          ? [def.radius ?? def.w * 0.5, 0, 0]
          : (shapeIsCyl ? [def.w * 0.5, def.h, 0] : [def.w, def.h, def.d]);

        return world.createTransformEntity(visual, { parent: freeEntity })
          .addComponent(PhysicsBody, {
            state: isStatic ? PhysicsState.Static : PhysicsState.Dynamic,
            linearDamping: def.material === 'boulder' ? 0.03 : 0.08,
            angularDamping: def.material === 'boulder' ? 0.05 : 0.14,
            gravityFactor: 1.0,
          })
          .addComponent(PhysicsShape, {
            shape: shapeType,
            dimensions: dims,
            density: spec.density,
            friction: spec.friction,
            restitution: spec.restitution,
          });
      }
      if (directHavok) {
        free.add(visual);
        const shapeDesc = shapeIsSphere
          ? { type: 'Sphere', dimensions: [def.radius ?? def.w * 0.5], density: spec.density, friction: spec.friction, restitution: spec.restitution }
          : (shapeIsCyl
            ? { type: 'Cylinder', dimensions: [def.w * 0.5, def.h], density: spec.density, friction: spec.friction, restitution: spec.restitution }
            : { type: 'Box', dimensions: [def.w, def.h, def.d], density: spec.density, friction: spec.friction, restitution: spec.restitution });
        return directHavok.addBody({
          mesh: visual,
          isStatic,
          shapeDesc,
          linearDamping: def.material === 'boulder' ? 0.03 : 0.08,
          angularDamping: def.material === 'boulder' ? 0.05 : 0.14,
          gravityFactor: 1.0,
        });
      }
      free.add(visual);
      return null;
    }

    function releasePendulumWeights(linkId) {
      if (!linkId) return;
      for (let i = 0; i < blocks.length; i++) {
        const pw = blocks[i];
        if (pw.broken || pw.material !== 'pendulumWeight' || pw.def.linkId !== linkId || !pw.isLockedStatic) continue;
        pw.isLockedStatic = false;
        const spec = MATERIAL_SPECS.pendulumWeight;
        if (pw.entity?.isDirectHavok) {
          pw.entity.setMotionType(false);
          applyVelocityImpulse(pw.entity, { x: 0, y: -0.9, z: 0 });
        } else if (physicsSys && world && freeEntity && pw.entity) {
          try { pw.entity.dispose({ disposeResources: false }); } catch { /* gone */ }
          pw.entity = createBlockPhysicsEntity(pw.mesh, pw.def, spec, false);
          applyVelocityImpulse(pw.entity, { x: 0, y: -0.9, z: 0 });
        }
        audio.playWobbleCreak(pw.mesh.position);
      }
    }

    // ---- Fort kit pieces: visuals live in shared batches / instance layers that follow the proxy ----
    function setPieceRoom(b, inRoom) {
      const v = b.vis;
      if (!v) { setTreePortalClipped(b.mesh, !inRoom); return; }
      if (v.kind === 'batch' && v.handle) v.layer.setRoom(v.handle, inRoom);
      else if (v.kind === 'prop' && v.handle) v.layer.setRoom(v.handle, inRoom);
      else if (v.kind === 'jelly' && b.jelly) jellies.setRoom(b.jelly, inRoom);
    }

    function setPieceShade(b, k) {
      const v = b.vis;
      if (!v?.handle) return;
      v.layer.setShade(v.handle, k);
    }

    function setPieceCracked(b) {
      const v = b.vis;
      if (!v) { lib.setCrackedVisual(b.mesh, b.material); if (!b.inRoom) setTreePortalClipped(b.mesh, true); return; }
      if (v.kind === 'batch' && v.handle) v.layer.setCrack(v.handle, 1);
      else if (v.kind === 'prop' && v.handle) {
        // ice frosts over, everything else darkens a little
        if (b.material === 'ice') v.handle.tint.setRGB(1.18, 1.24, 1.3); else v.handle.tint.setRGB(0.8, 0.76, 0.72);
      }
    }

    function removePieceVisual(b) {
      const v = b.vis;
      if (!v) return;
      if (v.kind === 'batch' && v.handle) v.layer.remove(v.handle);
      else if (v.kind === 'prop' && v.handle) v.layer.remove(v.handle);
      if (b.imp) imps.remove(b.imp);
      if (b.jelly && !b.jelly.popped) jellies.remove(b.jelly);
    }

    /** The first shot that comes near wakes the whole fort: every frozen piece becomes dynamic. */
    function wakeFort() {
      if (fortAwake) return;
      fortAwake = true;
      for (const b of blocks) {
        if (b.broken || !b.frozen) continue;
        b.frozen = false;
        b.hasVelSample = false;
        const spec = MATERIAL_SPECS[b.material] ?? MATERIAL_SPECS.wood;
        if (b.entity?.isDirectHavok) {
          b.entity.setMotionType(false);
        } else if (physicsSys && world && freeEntity && b.entity) {
          try { b.entity.dispose({ disposeResources: false }); } catch { /* gone */ }
          b.entity = createBlockPhysicsEntity(b.mesh, b.def, spec, false);
        }
      }
    }

    /** Wall-local eye (for fireworks' personal-space bubble). */
    function readEyeLocal(out) {
      if (head && typeof head.getWorldPosition === 'function') {
        head.getWorldPosition(out).applyMatrix4(toWall);
        if (Number.isFinite(out.y)) return out;
      }
      return out.set(0, diorama.framing?.eye?.y ?? 0.2, diorama.framing?.eye?.z ?? 1.0);
    }

    /** Jelly swell: push neighbours outward and a little up (never scale the collider). */
    function jellyPush(j, center, radius, speed) {
      for (let i = 0; i < blocks.length; i++) {
        const o = blocks[i];
        if (o.broken || o === j.block || o.isLockedStatic || o.frozen || !o.entity) continue;
        const p = o.mesh.position;
        const dx = p.x - center.x; const dy = p.y - center.y; const dz = p.z - center.z;
        const d = Math.hypot(dx, dy, dz);
        const reach = radius + Math.max(o.def.w, o.def.h, o.def.d) * 0.5;
        if (d > reach) continue;
        const inv = d > 1e-4 ? 1 / d : 0;
        const fall = 1 - Math.min(1, d / reach) * 0.5;
        _v2.set(dx * inv, dy * inv + JELLY.lift, dz * inv).normalize().multiplyScalar(speed * fall);
        const cur = readBodyLinVel(o.entity);
        if (cur) {
          if (o.entity.isDirectHavok) _v1.set(cur[0], cur[1], cur[2]);
          else _v1.set(cur[0], cur[1], cur[2]).applyQuaternion(wallInvQ);
        } else _v1.set(0, 0, 0);
        applyVelocityImpulse(o.entity, { x: _v1.x + _v2.x, y: _v1.y + _v2.y, z: _v1.z + _v2.z });
        if (o.imp) imps.scare(o.imp, 0.8);
      }
    }

    function jellyPop(j) {
      const b = j.block;
      const p = b.mesh.position;
      fortFx.jellyPop(p.x, p.y, p.z, JELLY.size * JELLY.maxScale * 0.5);
      audio.playJellyPop(p);
      lanterns.kick(p.x, p.y, p.z, 1);
      diorama.addShake(0.25);
      buzzHands(0.4, 30);
      if (!b.broken) {
        b.broken = true;
        state.blocksBroken++;
        state.blocksIntact = Math.max(0, state.blocksTotal - state.blocksBroken);
        destroyBlockEntity(b);
      }
    }

    function triggerJelly(b) {
      if (!b.jelly || b.broken) return;
      if (jellies.trigger(b.jelly)) {
        wakeFort();
        audio.playJellySwell(b.mesh.position);
      }
    }

    function scareImp(b, t) {
      const fresh = b.imp.panic <= 0.05;
      imps.scare(b.imp, t);
      if (fresh && b.eepCd <= 0) { b.eepCd = 1.2; audio.playImpEep(b.mesh.position); }
    }

    function lanternShattered(l, at) {
      fortFx.lanternShatter(at.x, at.y, at.z);
      audio.playLanternShatter(at);
    }

    // ---- Grounding: soft contact shadows under blocks resting on the deck (1 InstancedMesh) and cheap
    // stack occlusion (a block with another resting on it gets 15% darker vertex colours). ----
    const SHADOW_POOL = 48;
    const contactShadowTex = createSoftShadowTexture();
    const contactShadowGeo = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const contactShadowMat = applyPortalStencil(new MeshBasicMaterial({
      map: contactShadowTex, transparent: true, opacity: 0.75, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2,
    }), hasStencil);
    const contactShadows = new InstancedMesh(contactShadowGeo, contactShadowMat, SHADOW_POOL);
    contactShadows.count = 0;
    contactShadows.frustumCulled = false;
    contactShadows.renderOrder = useDepthWindow ? 5 : -7;
    free.add(contactShadows);
    let occlusionTimer = 0;

    function baseColorsOf(visual) {
      const g = visual.userData.mainMesh?.geometry;
      const c = g?.attributes?.color;
      return c && visual.userData.ownedGeos?.includes(g) ? new Float32Array(c.array) : null;
    }

    function setOccluded(b, on) {
      if (b.vis) {
        if (b.occluded !== on) { b.occluded = on; setPieceShade(b, on ? 0.85 : 1); }
        return;
      }
      if (b.occluded === on || !b.baseCol) return;
      b.occluded = on;
      const c = b.mesh.userData.mainMesh?.geometry?.attributes?.color;
      if (!c || c.array.length !== b.baseCol.length) return;
      const k = on ? 0.85 : 1;
      for (let i = 0; i < c.array.length; i++) c.array[i] = b.baseCol[i] * k;
      c.needsUpdate = true;
    }

    function updateGrounding(dt) {
      const deckY = diorama.deckY;
      const fz = diorama.fortressZ;
      let n = 0;
      for (let i = 0; i < blocks.length && n < SHADOW_POOL; i++) {
        const b = blocks[i];
        if (b.broken || b.inRoom) continue;
        const p = b.mesh.position;
        const bottom = p.y - b.def.h * 0.5;
        if (Math.abs(bottom - deckY) > 0.03 || Math.abs(p.x) > 0.78 || Math.abs(p.z - fz) > 0.38) continue;
        _shadowPos.set(p.x, deckY + 0.002, p.z);
        _shadowScale.set(b.def.w * 1.35 + 0.04, 1, b.def.d * 1.35 + 0.04);
        _shadowMat4.compose(_shadowPos, _shadowQ, _shadowScale);
        contactShadows.setMatrixAt(n++, _shadowMat4);
      }
      contactShadows.count = n;
      contactShadows.instanceMatrix.needsUpdate = true;

      occlusionTimer -= dt;
      if (occlusionTimer > 0) return;
      occlusionTimer = 0.2;
      for (let i = 0; i < blocks.length; i++) {
        const lo = blocks[i];
        if (lo.broken || (!lo.baseCol && !lo.vis)) continue;
        const lp = lo.mesh.position;
        const top = lp.y + lo.def.h * 0.5;
        let covered = false;
        for (let j = 0; j < blocks.length && !covered; j++) {
          if (j === i) continue;
          const hi = blocks[j];
          if (hi.broken) continue;
          const hp = hi.mesh.position;
          covered = Math.abs(hp.y - hi.def.h * 0.5 - top) < 0.025
            && Math.abs(hp.x - lp.x) < (hi.def.w + lo.def.w) * 0.5 - 0.01
            && Math.abs(hp.z - lp.z) < (hi.def.d + lo.def.d) * 0.5 - 0.01;
        }
        setOccluded(lo, covered);
      }
    }

    function destroyBlockEntity(b) {
      if (b.entity) {
        try { b.entity.dispose({ disposeResources: false }); } catch { /* gone */ }
        b.entity = null;
      }
      b.mesh.removeFromParent();
      removePieceVisual(b);
      if (b.mesh.userData.ownedGeos) {
        for (const g of b.mesh.userData.ownedGeos) g.dispose();
        b.mesh.userData.ownedGeos = null;
      }
    }

    function clearStage() {
      clearCelebrationStars();
      vfx.clearTrails();
      diorama.clearProjectileLight();
      for (const b of blocks) destroyBlockEntity(b);
      blocks.length = 0;
      fortKit.woodLayer.clear();
      fortKit.stoneLayer.clear();
      for (const k of Object.keys(fortKit.props)) fortKit.props[k].clear();
      imps.clear();
      lanterns.clear();
      jellies.clear();
      fortFx.clear();
      for (const p of projectiles) {
        if (p.entity) {
          try { p.entity.dispose({ disposeResources: false }); } catch { /* gone */ }
          p.entity = null;
        }
        p.mesh.removeFromParent();
      }
      projectiles.length = 0;
    }

    function loadStage(idx) {
      clearStage();
      const clampedIdx = ((Math.floor(idx) % TOTAL_LEVELS) + TOTAL_LEVELS) % TOTAL_LEVELS;
      stageIndex = clampedIdx;
      const lvl = getLevel(stageIndex);
      const mood = getMood(lvl.mood);

      if (lvl.worldId && diorama.activeWorldId !== lvl.worldId) {
        diorama.setWorld(lvl.worldId);
      }
      diorama.applyMood(mood);
      diorama.setPlatform(stageIndex); // level n -> PLATFORMS[n % 3]: levels 1, 2, 3 show all three
      vfx.setFogColor(diorama.activeTheme?.fogColor);
      audio.setWorldAmbience(diorama.worldDiorama.activeWorldDef);
      audio.resetStageCombo();

      phase = 'playing';
      settleTimer = SETTLE_GRACE;
      celebrateTimer = 0;
      outOfShotsWait = 0;
      outOfShotsSettle = 0;
      outOfShotsHold = 0;
      reloadTimer = 0;
      cursedBroken = 0;

      // Initialize Curated Finite Shot Queue for this stage
      const levelShots = Array.isArray(lvl.shots) && lvl.shots.length > 0 ? [...lvl.shots] : ['iron', 'iron', 'iron'];
      const firstShot = levelShots.shift();
      shotQueue = levelShots;
      rig.setEmptyWarning(false);
      rig.cancelPull();
      rig.setAmmoType(firstShot);
      rig.setLoaded(true, true);
      rig.setShotQueue(shotQueue, false);

      // The fort spawns ASLEEP (static bodies): tall stacks stay rock-solid until a shot comes near,
      // then wakeFort() makes every piece dynamic at once.
      fortAwake = false;
      let crystals = 0;
      const batchEntries = { wood: [], stone: [] };
      const lanternDefs = [];
      for (let i = 0; i < lvl.pieces.length; i++) {
        const def = lvl.pieces[i];
        if (def.visualOnly) { lanternDefs.push(def); continue; }
        const spec = MATERIAL_SPECS[def.material] ?? MATERIAL_SPECS.wood;
        const startX = def.x;
        const startY = diorama.deckY + def.y;
        const startZ = diorama.fortressZ + def.z;
        let visual;
        let vis = null;
        if (def.shape === 'block' && (def.material === 'wood' || def.material === 'stone')) {
          visual = new Group();
          vis = { kind: 'batch', layer: def.material === 'wood' ? fortKit.woodLayer : fortKit.stoneLayer, handle: null };
          batchEntries[def.material].push({
            geometry: fortKit.blockGeometry(def.material, def.w, def.h, def.d),
            proxy: visual,
            tint: fortKit.blockTint(i * 7.31 + stageIndex * 1.7 + def.x * 3.1),
            rec: null,
          });
        } else if (def.shape === 'kit' && fortKit.props[def.kit]) {
          visual = new Group();
          const layer = fortKit.props[def.kit];
          vis = { kind: 'prop', layer, handle: layer.add(visual, kitOffset(def.h * 0.5), def.s) };
        } else if (def.shape === 'jelly') {
          visual = new Group();
          vis = { kind: 'jelly' };
        } else {
          visual = lib.buildPieceVisual(def);
        }
        visual.position.set(startX, startY, startZ);
        if (def.ry) visual.rotation.y = def.ry;
        if (def.rz) visual.rotation.z = def.rz;

        if (!vis) setTreePortalClipped(visual, true);

        const isInitiallyStatic = Boolean(
          def.isStatic
          || spec.isStatic
          || spec.isKinematic
          || def.material === 'glassLink'
          || def.material === 'pendulumWeight',
        );
        const ent = createBlockPhysicsEntity(visual, def, spec, true);

        if (def.material === 'crystal' || def.material === 'imp') crystals++;
        const rec = {
          def,
          material: def.material,
          mesh: visual,
          vis,
          entity: ent,
          hp: spec.hp,
          maxHp: spec.hp,
          cracked: false,
          broken: false,
          inRoom: false,
          isLockedStatic: isInitiallyStatic,
          frozen: !isInitiallyStatic,
          baseX: startX,
          prevX: startX,
          hasVelSample: false,
          prevVx: 0, prevVy: 0, prevVz: 0,
          prevWx: 0, prevWy: 0, prevWz: 0,
          spd: 0, wspd: 0,
          startY,
          tiltWarned: false,
          ricochetCd: 0,
          gorgePlayed: false,
          meadowT: 0,
          baseCol: vis ? null : baseColorsOf(visual),
          occluded: false,
          imp: null,
          jelly: null,
          eepCd: 0,
        };
        if (vis?.kind === 'batch') batchEntries[def.material][batchEntries[def.material].length - 1].rec = rec;
        if (def.material === 'imp' && vis?.handle) rec.imp = imps.add(vis.handle, (i * 0.618) % 1);
        if (vis?.kind === 'jelly') rec.jelly = jellies.add(rec);
        blocks.push(rec);
      }
      // wood and stone: one batched draw call each for the whole fort
      for (const mat of ['wood', 'stone']) {
        const list = batchEntries[mat];
        const layer = mat === 'wood' ? fortKit.woodLayer : fortKit.stoneLayer;
        const handles = layer.build(list);
        for (let k = 0; k < list.length; k++) list[k].rec.vis.handle = handles[k];
      }
      // lanterns hang from the underside of the piece above their ring
      for (const def of lanternDefs) {
        _lanternPt.set(def.x, diorama.deckY + def.hangY, diorama.fortressZ + def.z);
        let support = null;
        for (const b of blocks) {
          const d = b.def;
          if (Math.abs(diorama.deckY + d.y - d.h * 0.5 - _lanternPt.y) > 0.004) continue;
          if (Math.abs(d.x - def.x) <= d.w * 0.5 && Math.abs(d.z - def.z) <= d.d * 0.5) { support = b; break; }
        }
        lanterns.add(def, _lanternPt, support);
      }

      const levelNum = stageIndex + 1;
      state.stage = levelNum;
      state.stageName = lvl.name;
      state.worldId = diorama.activeWorldId;
      state.worldName = diorama.worldDiorama.activeWorldDef?.name ?? mood.name ?? 'Sky Meadow';
      state.worldIndex = getWorldIndexForLevel(levelNum);
      state.levelInWorld = getLevelInWorld(levelNum);
      state.isBoss = Boolean(lvl.isBoss);
      state.phase = 'playing';
      state.ammo = rig.currentAmmo;
      state.shotsTotal = shotQueue.length + 1;
      state.shotsRemaining = shotQueue.length + 1;
      state.shotsFiredStage = 0;
      state.parShots = lvl.parShots ?? 2;
      state.starsEarned = 0;
      state.bestStars = campaignProgress.starsByLevel[String(levelNum)] ?? 0;
      state.totalStars = getTotalStars(campaignProgress);
      state.cursedBroken = 0;
      state.crystalsTotal = crystals;
      state.crystalsRemaining = crystals;
      state.blocksTotal = blocks.length;
      state.blocksIntact = blocks.length;
      state.blocksBroken = 0;

      // Save current stage position in localStorage
      campaignProgress = saveCampaignProgress({
        ...campaignProgress,
        currentLevel: levelNum,
      });
      syncHud();
    }

    function triggerExplosion(ox, oy, oz, radius, maxImpulse) {
      wakeFort();
      state.explosions++;
      lanterns.kick(ox, oy, oz, 2.2);
      vfx.burstExplosion(ox, oy, oz, radius);
      audio.playExplosion({ x: ox, y: oy, z: oz });
      audio.pulseWindGust(1.0);
      diorama.addShake(0.92);
      diorama.triggerImpactGust(1.0);
      diorama.triggerBounceFlash(ox, oy, oz, 0xff922e, 2.8);
      hitstopTimer = Math.max(hitstopTimer, 0.044);
      buzzHands(0.88, 68);

      const originPt = { x: ox, y: oy, z: oz };
      const chainKegs = [];

      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.broken) continue;
        const spec = MATERIAL_SPECS[b.material];
        if (spec?.indestructible) continue;

        const pos = b.mesh.position;
        const blast = computeBlastImpulse(originPt, pos, radius, maxImpulse, 0.24);
        if (!blast.affected) continue;
        if (b.jelly) { triggerJelly(b); continue; }
        if (b.imp) imps.scare(b.imp, 1.2);

        if (b.entity && !b.isLockedStatic) {
          const cur = readBodyLinVel(b.entity);
          if (cur) {
            if (b.entity.isDirectHavok) _v1.set(cur[0], cur[1], cur[2]);
            else _v1.set(cur[0], cur[1], cur[2]).applyQuaternion(wallInvQ);
          } else {
            _v1.set(0, 0, 0);
          }
          applyVelocityImpulse(b.entity, {
            x: _v1.x + blast.impulse.x,
            y: _v1.y + blast.impulse.y,
            z: _v1.z + blast.impulse.z,
          }, {
            x: (Math.random() - 0.5) * 9,
            y: (Math.random() - 0.5) * 9,
            z: (Math.random() - 0.5) * 9,
          });
        }

        b.hp -= blast.damage;
        if (b.hp <= 0) {
          if (b.material === 'tnt' || b.material === 'firework') chainKegs.push(b);
          else shatterBlock(b, 1.0, false);
        } else if (!b.cracked && b.hp < b.maxHp * 0.68) {
          markCracked(b);
        }
      }

      for (const k of chainKegs) {
        if (!k.broken) shatterBlock(k, 1.0, false);
      }
    }

    function markCracked(b) {
      b.cracked = true;
      setPieceCracked(b);
    }

    function triggerStageClear() {
      if (phase !== 'playing') return;
      phase = 'celebrating';
      state.phase = 'celebrating';
      celebrateTimer = 0;

      const unusedShots = shotQueue.length + (rig.loaded ? 1 : 0);
      const stars = computeStageStars({
        unusedShots,
        shotsFired: Math.max(1, state.shotsFiredStage),
        parShots: state.parShots,
        cursedBroken,
      });

      state.starsEarned = stars;
      campaignProgress = saveCampaignProgress(recordLevelClear(campaignProgress, state.stage, stars));
      state.bestStars = campaignProgress.starsByLevel[String(state.stage)] ?? stars;
      state.totalStars = getTotalStars(campaignProgress);

      audio.playStageClear();
      vfx.burstCelebration(0, diorama.deckY + 0.55, diorama.fortressZ + 0.25);
      spawnCelebrationStars(stars);
      buzzHands(0.75, 70);
      syncHud();
    }

    // kit props break into the closest debris look and sound
    const KIT_BURST = { roof: 'stone', battlement: 'stone', spire: 'stone', firework: 'wood', imp: 'crystal' };

    function shatterBlock(b, strength = 0.85, allowHitstop = true) {
      if (b.broken) return;
      // a jelly never just breaks: it swells, heaves the fort apart, then pops (jellyPop removes it)
      if (b.jelly) { triggerJelly(b); return; }
      const spec = MATERIAL_SPECS[b.material];
      if (spec?.indestructible) return;

      b.broken = true;
      state.blocksBroken++;
      state.blocksIntact = Math.max(0, state.blocksTotal - state.blocksBroken);

      const p = b.mesh.position;
      const x = p.x, y = p.y, z = p.z;
      const posObj = { x, y, z };
      destroyBlockEntity(b);

      if (b.material === 'tnt') {
        triggerExplosion(x, y, z, spec.blastRadius, spec.blastImpulse);
      } else if (b.material === 'glassLink') {
        vfx.burstMaterial('glassLink', x, y, z, 0.9, true);
        audio.playMaterialHit('glassLink', 0.9, true, posObj);
        releasePendulumWeights(b.def.linkId);
        buzzHands(0.35, 28);
      } else if (b.material === 'cursedUrn') {
        cursedBroken++;
        state.cursedBroken = cursedBroken;
        vfx.burstMaterial('cursedUrn', x, y, z, 0.95, true);
        audio.playHazardPenalty(posObj);
        diorama.addShake(0.30);
        buzzHands(0.50, 42);
      } else if (b.material === 'imp') {
        // non-violent pop: the spirit bursts into glowing star-candy and sparkles
        fortFx.konpeito(x, y, z);
        audio.playImpPop(posObj);
        diorama.addShake(0.3);
        diorama.triggerBounceFlash(x, y, z, 0xffb84a, 2.0);
        if (allowHitstop) hitstopTimer = Math.max(hitstopTimer, 0.036);
        buzzHands(0.58, 40);
      } else if (b.material === 'firework') {
        vfx.burstMaterial('wood', x, y, z, 1.0, true);
        triggerExplosion(x, y, z, FIREWORK.blastRadius, FIREWORK.blastImpulse);
        fortFx.launchFireworks(posObj, readEyeLocal(_eye), PW, PH);
      } else if (b.material === 'crystal') {
        vfx.burstMaterial('crystal', x, y, z, 1.0, true);
        audio.playCrystalShatter(posObj);
        diorama.addShake(0.38);
        diorama.triggerBounceFlash(x, y, z, 0x3ef0ff, 2.2);
        if (allowHitstop) hitstopTimer = Math.max(hitstopTimer, 0.036);
        buzzHands(0.58, 40);
      } else {
        const look = KIT_BURST[b.material] ?? b.material;
        vfx.burstMaterial(look, x, y, z, strength, true);
        audio.playMaterialHit(look, strength, true, posObj);
        if ((b.material === 'stone' || b.material === 'boulder') && allowHitstop) {
          diorama.addShake(0.32);
          diorama.triggerImpactGust(0.65);
          audio.pulseWindGust(0.55);
          hitstopTimer = Math.max(hitstopTimer, 0.038);
        }
        buzzHands(b.material === 'glass' || b.material === 'ice' ? 0.25 : 0.44, 26);
      }

      lanterns.kick(x, y, z, 0.8 * strength);
      const rem = countRemainingCrystals(blocks);
      state.crystalsRemaining = rem;

      if (rem === 0 && phase === 'playing') {
        triggerStageClear();
      }
    }

    function spawnProjectile(ammoType, startPos, velWall, customRadius = null, canSplit = true) {
      const spec = AMMO_TYPES[ammoType] ?? AMMO_TYPES.iron;
      const radius = customRadius ?? spec.radius;
      const mesh = lib.buildAmmoOrbMesh(ammoType, radius);
      mesh.position.copy(startPos);
      if (useDepthWindow) {
        mesh.traverse(o => { if (o.isMesh) o.renderOrder = 8; });
      }

      let ent = null;
      if (physicsSys && world && freeEntity) {
        ent = world.createTransformEntity(mesh, { parent: freeEntity })
          .addComponent(PhysicsBody, {
            state: PhysicsState.Dynamic,
            linearDamping: 0.02,
            angularDamping: 0.06,
            gravityFactor: 1.0,
          })
          .addComponent(PhysicsShape, {
            shape: PhysicsShapeType.Sphere,
            dimensions: [radius, 0, 0],
            density: spec.density,
            friction: spec.friction,
            restitution: spec.restitution,
          });
        applyVelocityImpulse(ent, velWall, {
          x: (Math.random() - 0.5) * 6,
          y: (Math.random() - 0.5) * 6,
          z: (Math.random() - 0.5) * 6,
        });
      } else if (directHavok) {
        free.add(mesh);
        ent = directHavok.addBody({
          mesh,
          isStatic: false,
          shapeDesc: {
            type: 'Sphere',
            dimensions: [radius],
            density: spec.density,
            friction: spec.friction,
            restitution: spec.restitution,
          },
          linearDamping: 0.02,
          angularDamping: 0.06,
          gravityFactor: 1.0,
        });
        applyVelocityImpulse(ent, velWall, {
          x: (Math.random() - 0.5) * 6,
          y: (Math.random() - 0.5) * 6,
          z: (Math.random() - 0.5) * 6,
        });
      } else {
        free.add(mesh);
      }

      const trailColor = ammoType === 'split' ? 0x32c8ff : (ammoType === 'blast' ? 0xff7a22 : 0xf2b84b);
      const trailId = vfx.acquireTrail(trailColor, startPos.x, startPos.y, startPos.z, radius * 0.85);

      const proj = {
        type: ammoType,
        spec,
        radius,
        mesh,
        entity: ent,
        trailId,
        trailColor,
        age: 0,
        canSplit: canSplit && ammoType === 'split',
        detonated: false,
        gorgePlayed: false,
        velWall: new Vector3(velWall.x, velWall.y, velWall.z),
        prevVx: velWall.x,
        prevVy: velWall.y,
        prevVz: velWall.z,
        prevSpeed: Math.hypot(velWall.x, velWall.y, velWall.z),
      };
      projectiles.push(proj);

      while (projectiles.length > PROJ_MAX_COUNT) {
        const old = projectiles.shift();
        vfx.releaseTrail(old.trailId);
        if (old.entity) {
          try { old.entity.dispose({ disposeResources: false }); } catch { /* gone */ }
        }
        old.mesh.removeFromParent();
      }
      return proj;
    }

    function triggerTriSplit(proj) {
      if (!proj || !proj.canSplit) return false;
      proj.canSplit = false;
      const pos = proj.mesh.position.clone();
      let vel = proj.velWall;
      if (proj.entity) {
        const cur = readBodyLinVel(proj.entity);
        if (cur) {
          if (proj.entity.isDirectHavok) _v2.set(cur[0], cur[1], cur[2]);
          else _v2.set(cur[0], cur[1], cur[2]).applyQuaternion(wallInvQ);
          if (_v2.lengthSq() > 1.0) vel = _v2;
        }
      }
      const splitVels = computeTriSplitVelocities(vel, 0.15);
      if (proj.entity) applyVelocityImpulse(proj.entity, splitVels[0]);
      spawnProjectile('split', pos.clone().add(new Vector3(-0.05, 0, 0)), splitVels[1], proj.radius * 0.78, false);
      spawnProjectile('split', pos.clone().add(new Vector3( 0.05, 0, 0)), splitVels[2], proj.radius * 0.78, false);
      vfx.burstMaterial('crystal', pos.x, pos.y, pos.z, 0.65, false);
      audio.playTriSplit(pos);
      buzzHands(0.35, 24);
      return true;
    }

    function applyPullPose(rawPull, dt = 0.016, h = null) {
      const spec = AMMO_TYPES[rig.currentAmmo] ?? AMMO_TYPES.iron;
      const pseudo = computePseudoHapticPull(rawPull, { maxHandPull: MAX_PULL });
      const launch = computeSlingshotLaunch(rawPull, { maxPull: MAX_PULL, speedMul: spec.speedMul });

      rig.setPullPose(
        pseudo.visualPull,
        pseudo.handPull,
        launch,
        pseudo,
        buildTargetBoxes(),
        diorama.deckY,
      );

      const pullDist = launch.pullDistance;
      const pullSpeed = dt > 0 ? Math.abs(pullDist - prevPullDist) / Math.max(0.008, dt) : 0;
      prevPullDist = pullDist;

      audio.updateStretchAudio(launch.tension, pullSpeed, rig.pouchPos, true);

      const step5cm = Math.floor(pullDist / 0.05);
      if (step5cm !== grabState.lastTensionStep) {
        const rising = step5cm > grabState.lastTensionStep;
        grabState.lastTensionStep = step5cm;
        if (rising) {
          h?.buzz?.(0.08 + launch.tension * 0.24, 14);
          if (launch.tension >= 0.94) {
            h?.buzz?.(0.55, 28);
          }
        }
      }

      if (launch.tension > 0.72 && anchorSparkCd <= 0) {
        anchorSparkCd = 0.085 - (launch.tension - 0.72) * 0.14;
        vfx.emitAnchorSparks(rig.leftTip.x, rig.leftTip.y, rig.leftTip.z, launch.tension);
        vfx.emitAnchorSparks(rig.rightTip.x, rig.rightTip.y, rig.rightTip.z, launch.tension);
      }

      return { launch, pseudo };
    }

    function fireFromPull(pullVec) {
      audio.updateStretchAudio(0, 0, rig.pouchPos, false);
      prevPullDist = 0;

      if (phase !== 'playing' || !rig.loaded) {
        rig.cancelPull();
        return false;
      }

      const spec = AMMO_TYPES[rig.currentAmmo] ?? AMMO_TYPES.iron;
      const pseudo = computePseudoHapticPull(pullVec, { maxHandPull: MAX_PULL });
      const launch = computeSlingshotLaunch(pullVec, {
        maxPull: MAX_PULL,
        speedMul: spec.speedMul,
      });
      if (!launch.canFire) {
        rig.cancelPull();
        return false;
      }

      const startPos = new Vector3(
        rig.anchorPos.x + pseudo.visualPull.x,
        rig.anchorPos.y + pseudo.visualPull.y,
        rig.anchorPos.z + pseudo.visualPull.z,
      );
      spawnProjectile(rig.currentAmmo, startPos, launch.velocity);
      state.shotsFired++;
      state.shotsFiredStage++;
      rig.setLoaded(false);
      rig.releaseSnap(launch.velocity);
      audio.playTwang(launch.tension, startPos);
      buzzHands(0.45 + launch.tension * 0.40, 34);

      state.shotsRemaining = shotQueue.length;
      if (shotQueue.length > 0) {
        reloadTimer = RELOAD_DELAY;
      } else {
        reloadTimer = 0;
        outOfShotsWait = 0;
        outOfShotsSettle = 0;
      }
      syncHud();
      return true;
    }

    // ---- 6. Forgiving Bare-Hand (Pinch OR Fist) & Controller Grab/Pull State ----
    const grabState = {
      activeSide: null,
      lastTensionStep: 0,
      prevGrip: { left: false, right: false },
    };

    function isHandGripping(h, side) {
      if (h.active) return true;
      const shape = h.shape;
      if (!shape) return false;
      if (typeof shape === 'string') {
        return shape === 'fist' || shape === 'pinch' || shape === 'grab';
      }
      const isHolding = grabState.activeSide === side;
      const pinchThresh = isHolding ? 0.36 : 0.56;
      const curlThresh = isHolding ? 0.48 : 0.64;
      return Boolean(
        (shape.pinch ?? 0) > pinchThresh
        || (shape.curl ?? 0) > curlThresh
        || shape.fist === true,
      );
    }

    function handleStageAction(which) {
      if (buttonCd > 0) return;
      buttonCd = 0.28;
      audio.playButtonClick(rig.anchorPos);
      buzzHands(0.28, 20);
      if (which === 'reset') loadStage(stageIndex);
      else if (which === 'prev') loadStage(stageIndex - 1);
      else if (which === 'next') loadStage(stageIndex + 1);
    }

    function selectAmmo(type) {
      if (!AMMO_TYPES[type]) return;
      rig.setAmmoType(type);
      state.ammo = type;
      audio.playAmmoSelect(type, rig.anchorPos);
      syncHud();
    }

    // ---- 7. Desktop Mouse / Pointer & Keyboard Controls ----
    const domEl = world?.renderer?.domElement ?? (typeof document !== 'undefined' ? document.querySelector('#scene canvas') : null);
    const mouseDrag = { active: false, startX: 0, startY: 0, pull: { x: 0, y: 0, z: 0 } };

    function onPointerDown(ev) {
      if (ev.button !== 0 || disposed) return;
      if (phase !== 'playing') return;
      if (!rig.loaded) {
        const splitTarget = projectiles.find(p => p.canSplit);
        if (splitTarget) triggerTriSplit(splitTarget);
        return;
      }
      mouseDrag.active = true;
      mouseDrag.startX = ev.clientX;
      mouseDrag.startY = ev.clientY;
      mouseDrag.pull.x = 0;
      mouseDrag.pull.y = 0;
      mouseDrag.pull.z = 0.08;
      grabState.lastTensionStep = 0;
      prevPullDist = 0.08;
    }

    function onPointerMove(ev) {
      if (!mouseDrag.active || disposed) return;
      const rect = domEl?.getBoundingClientRect();
      const scale = rect ? Math.max(240, Math.min(rect.width, rect.height) * 0.55) : 400;
      const dx = (ev.clientX - mouseDrag.startX) / scale;
      const dy = (ev.clientY - mouseDrag.startY) / scale;
      mouseDrag.pull.x = Math.max(-0.46, Math.min(0.46, dx * 0.68));
      mouseDrag.pull.y = Math.max(-0.36, Math.min(0.28, -dy * 0.54));
      mouseDrag.pull.z = Math.max(0.08, Math.min(MAX_PULL, 0.16 + Math.hypot(dx, Math.max(0, dy)) * 0.92));

      applyPullPose(mouseDrag.pull, 0.016, null);
    }

    function onPointerUp() {
      if (!mouseDrag.active) return;
      mouseDrag.active = false;
      fireFromPull(mouseDrag.pull);
    }

    function onKeyDown(ev) {
      if (disposed) return;
      if (ev.key === 'r' || ev.key === 'R') handleStageAction('reset');
      else if (ev.key === '[') handleStageAction('prev');
      else if (ev.key === ']') handleStageAction('next');
      else if (ev.code === 'Space') {
        const splitTarget = projectiles.find(p => p.canSplit);
        if (splitTarget) triggerTriSplit(splitTarget);
      }
    }

    if (domEl) {
      domEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      window.addEventListener('keydown', onKeyDown);
    }

    // ---- 8. Boot Campaign Stage + Portal Spill-In ----
    loadStage(stageIndex);
    refreshRoomScene();
    if (origin) {
      animateSpillIn([rig.root], origin, {
        dur: 0.44, stagger: 0.05, arc: 0.10,
      });
    }

    function syncFrame() {
      group.updateWorldMatrix(true, false);
      const a = group.matrixWorld.elements;
      const b = toWorld.elements;
      let moved = false;
      for (let i = 0; i < 16; i++) {
        if (Math.abs(a[i] - b[i]) > 1e-4) { moved = true; break; }
      }
      if (!moved) return;
      toWorld.copy(group.matrixWorld);
      readFrame();
      if (freeEntity) {
        free.position.copy(wallPos);
        free.quaternion.copy(wallQ);
      }
      if (roomFloorEntity?.object3D) {
        roomFloorEntity.object3D.position.y = roomFloorY - 0.10;
      }
    }

    // ---- 9. Main Per-Frame Simulation Loop ----
    function update(dt, _t = 0, _touches = [], hands = []) {
      if (disposed) return;
      const rawDt = Math.min(0.05, Math.max(0, dt));
      elapsed += rawDt;
      currentHands = hands || [];

      syncFrame();
      audio.tick(rawDt);
      if (anchorSparkCd > 0) anchorSparkCd = Math.max(0, anchorSparkCd - rawDt);

      // Auto-height rails track player eye height when idle & lock rock-solid during draw!
      if (head && typeof head.getWorldPosition === 'function') {
        head.getWorldPosition(_headWorld);
        _headLocal.copy(_headWorld).applyMatrix4(toWall);
        rig.setHeadHeight(_headLocal.y);
      }
      state.railY = rig.railY;

      if (hitstopTimer > 0) {
        hitstopTimer = Math.max(0, hitstopTimer - rawDt);
      }
      const safeDt = hitstopTimer > 0 ? rawDt * 0.16 : rawDt;

      if (buttonCd > 0) buttonCd = Math.max(0, buttonCd - rawDt);
      if (settleTimer > 0) settleTimer = Math.max(0, settleTimer - safeDt);

      scanTimer += rawDt;
      if (scanTimer >= 1.4) {
        scanTimer = 0;
        refreshRoomScene();
      }

      // Auto-load next curated shot from the right-frame Shot Queue Rack (only while shots remain!)
      if (phase === 'playing' && !rig.loaded && reloadTimer > 0) {
        reloadTimer -= rawDt;
        if (reloadTimer <= 0 && shotQueue.length > 0) {
          const nextAmmo = shotQueue.shift();
          rig.setAmmoType(nextAmmo);
          rig.setLoaded(true, true);
          rig.setShotQueue(shotQueue, true);
          state.ammo = nextAmmo;
          state.shotsRemaining = shotQueue.length + 1;
          audio.playReloadClunk(rig.anchorPos);
          syncHud();
        }
      }

      // Forgiving Bare-Hand (Pinch OR Fist) & Controller Grab-Pull-Release!
      const seenSides = { left: false, right: false };
      for (let i = 0; i < currentHands.length; i++) {
        const h = currentHands[i];
        const side = h.id === 'left' ? 'left' : 'right';
        seenSides[side] = true;
        const shape = h.shape && typeof h.shape === 'object' ? h.shape : null;
        const hx = shape?.tip ? (shape.tip.x * 0.55 + (shape.palm?.x ?? shape.tip.x) * 0.45) : (h.x ?? 0);
        const hy = shape?.tip ? (shape.tip.y * 0.55 + (shape.palm?.y ?? shape.tip.y) * 0.45) : (h.y ?? 0);
        const hz = shape?.tip ? (shape.tip.z * 0.55 + (shape.palm?.z ?? shape.tip.z) * 0.45) : (h.z ?? 0);

        const isGripping = isHandGripping(h, side);
        const justGripped = isGripping && !grabState.prevGrip[side];
        grabState.prevGrip[side] = isGripping;

        if (grabState.activeSide === side) {
          if (!isGripping || h.end) {
            const pull = {
              x: hx - rig.anchorPos.x,
              y: hy - rig.anchorPos.y,
              z: hz - rig.anchorPos.z,
            };
            grabState.activeSide = null;
            fireFromPull(pull);
          } else {
            const pull = {
              x: hx - rig.anchorPos.x,
              y: hy - rig.anchorPos.y,
              z: hz - rig.anchorPos.z,
            };
            applyPullPose(pull, rawDt, h);
          }
        } else if (!grabState.activeSide && justGripped && phase === 'playing') {
          const distPouch = Math.hypot(hx - rig.pouchPos.x, hy - rig.pouchPos.y, hz - rig.pouchPos.z);
          if (rig.loaded && distPouch < 0.19) {
            grabState.activeSide = side;
            grabState.lastTensionStep = 0;
            prevPullDist = 0;
            h.buzz?.(0.26, 20);
          } else {
            const splitTarget = projectiles.find(p => p.canSplit);
            if (splitTarget) triggerTriSplit(splitTarget);
          }
        }
      }
      if (grabState.activeSide && !seenSides[grabState.activeSide]) {
        grabState.activeSide = null;
        audio.updateStretchAudio(0, 0, rig.pouchPos, false);
        rig.cancelPull();
      }
      if (!rig.pulling && !mouseDrag.active) {
        audio.updateStretchAudio(0, 0, rig.pouchPos, false);
      }

      // ---- 10. Kinematic Swaying Bridge Platforms & Direct Havok Step ----
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.broken || b.material !== 'swayPlatform') continue;
        const prevX = b.mesh.position.x;
        const amp = b.def.swayAmp ?? 0.18;
        const spd = b.def.swaySpeed ?? 1.1;
        const ph = b.def.swayPhase ?? 0;
        const nx = b.baseX + Math.sin(elapsed * spd + ph) * amp;
        const dx = nx - prevX;
        b.prevX = prevX;
        if (b.entity?.setPosition) {
          b.entity.setPosition(nx, b.mesh.position.y, b.mesh.position.z);
        } else {
          b.mesh.position.x = nx;
        }
        // Gently carry resting dynamic blocks horizontally along the swaying bridge
        if (Math.abs(dx) > 1e-6) {
          const platTopY = b.mesh.position.y + b.def.h * 0.5;
          for (let j = 0; j < blocks.length; j++) {
            const rider = blocks[j];
            if (rider.broken || rider === b || rider.isLockedStatic) continue;
            const ryBot = rider.mesh.position.y - rider.def.h * 0.5;
            if (
              Math.abs(ryBot - platTopY) <= 0.055
              && Math.abs(rider.mesh.position.x - prevX) <= b.def.w * 0.56
              && Math.abs(rider.mesh.position.z - b.mesh.position.z) <= b.def.d * 0.85
            ) {
              if (rider.entity?.setPosition) {
                rider.entity.setPosition(rider.mesh.position.x + dx, rider.mesh.position.y, rider.mesh.position.z);
              } else {
                rider.mesh.position.x += dx;
              }
            }
          }
        }
      }

      if (directHavok) directHavok.step(safeDt);

      // ---- 11. Advance Projectiles, Velocity Trails, Normal-Map Glow & Deep-Valley Drop ----
      const activeGorgeAudio = diorama.activeTheme?.gorgeAudio ?? 'splash';
      let maxProjSpeed = 0;
      let leadLightProj = null;
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.age += safeDt;

        if (p.mesh.userData.clusterOrbit) {
          p.mesh.userData.clusterOrbit.rotation.z = elapsed * 4.5 + i;
        }
        if (p.mesh.userData.spark) {
          p.mesh.userData.spark.scale.setScalar(0.85 + Math.sin(elapsed * 28 + i) * 0.38);
        }

        const cur = readBodyLinVel(p.entity);
        let curSpeed = p.prevSpeed;
        if (!cur) {
          p.velWall.y -= 9.81 * safeDt;
          p.mesh.position.addScaledVector(p.velWall, safeDt);
          curSpeed = p.velWall.length();
        } else {
          const cvx = cur[0], cvy = cur[1], cvz = cur[2];
          curSpeed = Math.hypot(cvx, cvy, cvz);
          const drop = p.prevSpeed - curSpeed;

          // Check Brass Ricochet Plate deflection ping!
          for (let bi = 0; bi < blocks.length; bi++) {
            const b = blocks[bi];
            if (b.broken || b.material !== 'ricochet' || b.ricochetCd > 0) continue;
            const d = p.mesh.position.distanceTo(b.mesh.position);
            if (d < p.radius + Math.max(b.def.w, b.def.h, b.def.d) * 0.56) {
              const dot = (cvx * p.prevVx + cvy * p.prevVy + cvz * p.prevVz)
                / Math.max(0.01, curSpeed * p.prevSpeed);
              if (dot < 0.80) {
                b.ricochetCd = 0.22;
                audio.playRicochet(p.mesh.position);
                vfx.burstMaterial('ricochet', p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, 0.9, false);
                buzzHands(0.28, 18);
              }
            }
          }

          // Fuse Bomb detonates surgically on first solid impact!
          if (p.type === 'blast' && !p.detonated && p.age > 0.08 && drop > 2.4) {
            p.detonated = true;
            vfx.releaseTrail(p.trailId);
            triggerExplosion(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, p.spec.blastRadius, p.spec.blastImpulse);
            try { p.entity.dispose({ disposeResources: false }); } catch { /* gone */ }
            p.mesh.removeFromParent();
            projectiles.splice(i, 1);
            continue;
          }
          p.prevVx = cvx; p.prevVy = cvy; p.prevVz = cvz;
          p.prevSpeed = curSpeed;
        }
        if (curSpeed > maxProjSpeed) maxProjSpeed = curSpeed;
        if (!leadLightProj && curSpeed > 0.6) leadLightProj = p;

        // Horizon haze fade when overshooting past z < -3.0 m or plunging off the bridge cliff!
        const px = p.mesh.position.x;
        const py = p.mesh.position.y;
        const pz = p.mesh.position.z;

        // the sleeping fort wakes just before a shot arrives (static bodies until then)
        if (!fortAwake && pz < diorama.fortressZ + 0.75 && Math.abs(px) < 1.0
          && py > diorama.deckY - 0.3 && py < diorama.deckY + 1.2) wakeFort();
        // a shot through a lantern shatters it into golden sparks
        if (lanterns.lanterns.length) {
          lanterns.hitBy(px, py, pz, p.radius, lanternHits);
          for (const l of lanternHits) {
            const at = lanterns.shatter(l);
            if (at) lanternShattered(l, at);
          }
        }
        // imps flinch when a shot whizzes close
        if (pz < diorama.fortressZ + 0.6) {
          for (let bi = 0; bi < blocks.length; bi++) {
            const b = blocks[bi];
            if (!b.imp || b.broken) continue;
            const bp = b.mesh.position;
            if (Math.hypot(bp.x - px, bp.y - py, bp.z - pz) < 0.32) scareImp(b, 0.7);
          }
        }
        const depthHaze = pz < -3.0 ? Math.min(1, (-3.0 - pz) / 11.5) : 0;
        const dropHaze = pz < -0.5 && py < diorama.deckY - 0.4 ? Math.min(1, (diorama.deckY - 0.4 - py) / (diorama.deckY - 0.4 - VOID_Y)) : 0; // fades into the mist as it falls
        const hazeMix = Math.max(depthHaze, dropHaze);
        if (hazeMix > 0.01) {
          p.mesh.scale.setScalar(Math.max(0.18, 1.0 - hazeMix * 0.72));
        }

        // Update zero-GC velocity ribbon trail in-place
        const speedWidth = p.radius * (0.42 + Math.min(0.45, curSpeed * 0.045)) * (1.0 - hazeMix * 0.55);
        vfx.pushTrailPoint(p.trailId, px, py, pz, speedWidth, hazeMix);

        // Distant muffled gorge landing audio cue once projectile drops deep below the dais
        if (!p.gorgePlayed && pz < -0.5 && py < VOID_Y + 0.6) {
          p.gorgePlayed = true;
          audio.playGorgeLanding(activeGorgeAudio, p.mesh.position);
        }

        // Direct projectile proximity shatter for Static Glass-Link chains (drops Pendulum Weights!)
        for (let bi = 0; bi < blocks.length; bi++) {
          const b = blocks[bi];
          if (b.broken || b.material !== 'glassLink') continue;
          const dist = p.mesh.position.distanceTo(b.mesh.position);
          if (dist < p.radius + Math.max(b.def.w, b.def.h) * 0.72) {
            shatterBlock(b, 1.0, false);
          }
        }

        if (p.age > PROJ_MAX_LIFE || pz < -15.5 || py < diorama.deckY - 3.6 || py < roomFloorY - 2.4) {
          vfx.releaseTrail(p.trailId);
          if (p.entity) {
            try { p.entity.dispose({ disposeResources: false }); } catch { /* gone */ }
          }
          p.mesh.removeFromParent();
          projectiles.splice(i, 1);
        }
      }

      if (leadLightProj) {
        const lp = leadLightProj.mesh.position;
        const glowInt = leadLightProj.type === 'blast' ? 0.95 : (leadLightProj.type === 'split' ? 0.80 : 0.45);
        diorama.setProjectileLight(lp.x, lp.y, lp.z, leadLightProj.trailColor, glowInt);
      } else {
        diorama.clearProjectileLight();
      }

      // ---- 12. Monitor Fortress Rigid-Body Impacts, Wobble Creaks, Shattering & Room Breakouts ----
      let maxBlockSpeed = 0;
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.broken) continue;
        if (b.ricochetCd > 0) b.ricochetCd = Math.max(0, b.ricochetCd - rawDt);

        if (b.mesh.userData.animCrystal) {
          const ac = b.mesh.userData.animCrystal;
          ac.prism.rotation.y = elapsed * 2.1 + i;
          ac.heart.rotation.y = -elapsed * 2.8 + i;
          ac.ring.rotation.z = elapsed * 1.6 + i;
          const pulse = phase === 'out_of_shots' ? (1.16 + Math.sin(elapsed * 12 + i) * 0.18) : 1.0;
          ac.prism.scale.set(0.95 * pulse, 1.38 * pulse, 0.95 * pulse);
          ac.prism.position.y = 0.012 + Math.sin(elapsed * 3.1 + i) * 0.004;
          ac.heart.position.y = ac.prism.position.y;
          ac.ring.position.y = ac.prism.position.y;
        }
        if (b.mesh.userData.animFuse) {
          b.mesh.userData.animFuse.scale.setScalar(0.82 + Math.sin(elapsed * 24 + i * 2) * 0.35);
        }
        if (b.mesh.userData.animHazard) {
          b.mesh.userData.animHazard.runeRing.rotation.z = elapsed * 1.8 + i;
          b.mesh.userData.animHazard.halo.rotation.z = -elapsed * 2.4 + i;
        }
        if (b.mesh.userData.animLink) {
          b.mesh.userData.animLink.scale.x = 1.0 + Math.sin(elapsed * 5 + i) * 0.05;
        }

        if (!b.inRoom && b.mesh.position.z > -0.02) {
          b.inRoom = true;
          state.roomBreakouts++;
          setPieceRoom(b, true);
          if (hasDepthSensing && b.entity && typeof b.entity.addComponent === 'function') {
            try { b.entity.addComponent(DepthOccludable, { mode: 'HardOcclusion' }); } catch { /* optional */ }
          }
        }

        if (b.isLockedStatic || b.frozen) continue;

        const lv = readBodyLinVel(b.entity);
        const av = readBodyAngVel(b.entity);
        if (!lv || !av) continue;
        const vx = lv[0], vy = lv[1], vz = lv[2];
        const wx = av[0], wy = av[1], wz = av[2];
        const spd = Math.hypot(vx, vy, vz);
        if (spd > maxBlockSpeed) maxBlockSpeed = spd;
        b.spd = spd;
        b.wspd = Math.hypot(wx, wy, wz);
        if (b.eepCd > 0) b.eepCd -= rawDt;

        if (!b.hasVelSample) {
          b.hasVelSample = true;
          b.prevVx = vx; b.prevVy = vy; b.prevVz = vz;
          b.prevWx = wx; b.prevWy = wy; b.prevWz = wz;
          continue;
        }

        if (settleTimer <= 0) {
          const dSpeed = Math.hypot(vx - b.prevVx, vy - b.prevVy, vz - b.prevVz);
          const dAng = Math.hypot(wx - b.prevWx, wy - b.prevWy, wz - b.prevWz);

          let dmgMul = 1.0;
          const bx = b.mesh.position.x, by = b.mesh.position.y, bz = b.mesh.position.z;
          for (let pi = 0; pi < projectiles.length; pi++) {
            const pr = projectiles[pi];
            const dist = Math.hypot(pr.mesh.position.x - bx, pr.mesh.position.y - by, pr.mesh.position.z - bz);
            if (dist < pr.radius + Math.max(b.def.w, b.def.h, b.def.d) * 0.72) {
              dmgMul = Math.max(dmgMul, pr.spec.damageMul);
              if (pr.type === 'blast' && !pr.detonated) {
                pr.detonated = true;
                vfx.releaseTrail(pr.trailId);
                triggerExplosion(pr.mesh.position.x, pr.mesh.position.y, pr.mesh.position.z, pr.spec.blastRadius, pr.spec.blastImpulse);
                try { pr.entity?.dispose({ disposeResources: false }); } catch { /* gone */ }
                pr.mesh.removeFromParent();
                projectiles.splice(pi, 1);
                break;
              }
            }
          }

          if (!b.broken) {
            if (b.inRoom && dSpeed > 1.25 && (vy - b.prevVy) > 0.75) {
              audio.playRoomBounce(b.mesh.position, dSpeed, b.material);
              vfx.burstRoomBounce(bx, by - b.def.h * 0.4, bz, b.material);
            }

            const hit = evaluateImpactDamage(b.material, b.hp, dSpeed, dAng, dmgMul);
            if (hit.damaged && b.jelly) {
              triggerJelly(b);
            } else if (hit.damaged) {
              b.hp = hit.nextHp;
              if (hit.broken) {
                shatterBlock(b, hit.impactStrength, true);
                continue;
              }
              if (hit.cracked && !b.cracked) {
                markCracked(b);
              }
              vfx.burstMaterial(b.material, bx, by, bz, hit.impactStrength * 0.7, false);
              audio.playMaterialHit(b.material, hit.impactStrength, false, b.mesh.position);
            }

            if (!b.tiltWarned && (b.material === 'wood' || b.material === 'stone') && b.def.h >= 0.22) {
              const tilt = Math.abs(b.mesh.rotation.x) + Math.abs(b.mesh.rotation.z);
              if (tilt > 0.14 && tilt < 0.65 && Math.hypot(wx, wy, wz) > 0.35) {
                b.tiltWarned = true;
                audio.playWobbleCreak(b.mesh.position);
              }
            }

            if (b.material === 'crystal' || b.material === 'cursedUrn' || b.material === 'imp') {
              const fellFar = (b.startY - by) > 0.22 && spd > 0.85;
              const tippedOver = (Math.abs(b.mesh.rotation.x) + Math.abs(b.mesh.rotation.z)) > 1.15;
              if (fellFar || tippedOver || by < diorama.deckY - 0.35) {
                shatterBlock(b, 0.9, true);
                continue;
              }
            }
          }
        }

        b.prevVx = vx; b.prevVy = vy; b.prevVz = vz;
        b.prevWx = wx; b.prevWy = wy; b.prevWz = wz;

        // Knocked-off fortress blocks tumbling into the open valley gorge fade smoothly into mist & splash/echo!
        const blockY = b.mesh.position.y;
        const blockZ = b.mesh.position.z;
        if (!b.inRoom && blockZ < -0.5 && blockY < diorama.deckY - 0.45) {
          // Off the floating platform: it tumbles down into the mist, shrinking away, with a distant echo.
          const fall = Math.min(1, (diorama.deckY - 0.45 - blockY) / (diorama.deckY - 0.45 - VOID_Y));
          if (fall > 0.45) b.mesh.scale.setScalar(Math.max(0.02, 1 - (fall - 0.45) / 0.55));
          if (!b.gorgePlayed && fall > 0.6) {
            b.gorgePlayed = true;
            audio.playGorgeLanding(activeGorgeAudio, b.mesh.position);
          }
          if (fall >= 1) {
            destroyBlockEntity(b);
            b.broken = true;
            state.blocksBroken++;
            state.blocksIntact = Math.max(0, state.blocksTotal - state.blocksBroken);
          }
        } else if (blockY < roomFloorY - 2.2) {
          shatterBlock(b, 0.5, false);
        }
      }

      // ---- 12b. Soot-Imp panic: a moving or tilting block near (or above) an imp makes it eep ----
      if (fortAwake) {
        for (let i = 0; i < blocks.length; i++) {
          const imp = blocks[i];
          if (!imp.imp || imp.broken) continue;
          const ip = imp.mesh.position;
          for (let j = 0; j < blocks.length; j++) {
            const o = blocks[j];
            if (o === imp || o.broken || o.frozen || (o.spd < 0.45 && o.wspd < 1.6)) continue;
            const op = o.mesh.position;
            const dx = op.x - ip.x; const dz = op.z - ip.z; const dy = op.y - ip.y;
            const near = Math.hypot(dx, dz) < 0.26 + o.def.w * 0.5 && dy > -0.12 && dy < 0.6;
            if (near) { scareImp(imp, 0.9); break; }
          }
        }
      }

      // ---- Fort kit: imps, lanterns, jelly, room fireworks, then batched visuals follow the bodies ----
      const aimAt = (rig.pulling || mouseDrag.active) && rig.loaded ? rig.pouchPos : null;
      imps.update(rawDt, elapsed, aimAt);
      deckBounds.y = diorama.deckY;
      deckBounds.z0 = diorama.fortressZ - 0.36;
      deckBounds.z1 = diorama.fortressZ + 0.36;
      lanterns.update(rawDt, elapsed, deckBounds, VOID_Y, free.matrixWorld, lanternShattered);
      jellies.update(rawDt, elapsed, jellyPush, jellyPop);
      fortFx.update(rawDt, diorama.deckY, roomFloorY, VOID_Y);
      _v0.copy(SUN_DIR_WALL).applyQuaternion(wallQ);
      fortUniforms.uSunDir.value.copy(_v0);
      clipUniforms.uWallInv.value.copy(toWall);
      fortKit.sync();
      imps.sync();

      // ---- 13. Out-of-Shots Detection & Gentle Auto-Retry ----
      if (phase === 'playing' && !rig.loaded && shotQueue.length === 0 && reloadTimer <= 0) {
        outOfShotsWait += rawDt;
        const settled = (projectiles.length === 0 || maxProjSpeed < 0.42) && maxBlockSpeed < 0.38;
        if (settled) outOfShotsSettle += rawDt;
        else outOfShotsSettle = Math.max(0, outOfShotsSettle - rawDt * 0.5);

        if ((outOfShotsSettle >= 1.1 || outOfShotsWait >= 3.4) && state.crystalsRemaining > 0) {
          phase = 'out_of_shots';
          state.phase = 'out_of_shots';
          outOfShotsHold = 0;
          rig.setEmptyWarning(true);
          audio.playOutOfShots();
          syncHud();
        }
      } else if (phase === 'out_of_shots') {
        outOfShotsHold += rawDt;
        if (outOfShotsHold >= OUT_OF_SHOTS_HOLD) {
          loadStage(stageIndex);
        }
      }

      // ---- 14. 3D Gold Star Victory Celebration & Seamless Auto-Advance ----
      if (phase === 'celebrating') {
        celebrateTimer += rawDt;
        for (let i = 0; i < celebrationStars.length; i++) {
          const st = celebrationStars[i];
          const localT = celebrateTimer - st.delay;
          if (localT < 0) continue;
          if (!st.popped) {
            st.popped = true;
            audio.playStarPop(st.index);
            vfx.burstMaterial('ricochet', st.targetPos.x, st.targetPos.y, st.targetPos.z, 0.85, false);
          }
          const u = Math.min(1, localT / 0.52);
          const ease = 1 - Math.pow(1 - u, 3);
          st.mesh.position.lerpVectors(st.startPos, st.targetPos, ease);
          st.mesh.position.y += Math.sin(u * Math.PI) * 0.24;
          const sc = u < 0.72
            ? 0.1 + (u / 0.72) * 1.25
            : 1.35 - ((u - 0.72) / 0.28) * 0.20 + Math.sin(elapsed * 5 + i) * 0.05;
          st.mesh.scale.setScalar(sc);
          st.mesh.rotation.y = elapsed * 2.6 + i * 0.8;
        }
        if (celebrateTimer >= CELEBRATE_DUR) {
          loadStage(stageIndex + 1);
        }
      }

      updateGrounding(rawDt);
      diorama.update(rawDt, elapsed);
      rig.update(rawDt, elapsed);
      vfx.update(rawDt, diorama.deckY, roomFloorY, diorama.voidY - 30); // debris falls through the void
    }

    function dispose() {
      disposed = true;
      if (hudEl) {
        hudEl.remove();
        hudEl = null;
      }
      if (domEl) {
        domEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
      }
      if (import.meta.env?.DEV && globalThis.window?.__slingshot === api) {
        delete globalThis.window.__slingshot;
      }

      audio.dispose();
      clearStage();
      clearFurnitureColliders();
      for (const s of staticEntities) {
        try { s.ent.dispose({ disposeResources: false }); } catch { /* gone */ }
      }
      if (directHavok) directHavok.dispose();
      for (const g of colliderGeos) g.dispose();
      invisibleMat.dispose();

      for (const m of Object.values(portalMats)) m.dispose();
      imps.dispose();
      lanterns.dispose();
      jellies.dispose();
      fortFx.dispose();
      fortKit.dispose();
      vfx.dispose();
      rig.dispose();
      contactShadows.removeFromParent();
      contactShadows.dispose();
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      contactShadowTex?.dispose();
      diorama.dispose();
      lib.dispose();

      if (vfxEntity) { try { vfxEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }
      free.removeFromParent();
      if (freeEntity) { try { freeEntity.dispose({ disposeResources: false }); } catch { /* gone */ } }

      // Havok lives only while Slingshot Smash is open: release its WASM world on the way home.
      if (ownsPhysicsSys && typeof world?.unregisterSystem === 'function') {
        try { world.unregisterSystem(PhysicsSystem); } catch (err) { console.warn('Slingshot Smash: PhysicsSystem unregister failed', err); }
        physicsSys = null;
      }
    }

    function normalizePullArg(dx, dy, dz) {
      if (dx && typeof dx === 'object') {
        return { x: dx.x ?? 0, y: dx.y ?? 0, z: dx.z ?? 0 };
      }
      return { x: dx ?? 0, y: dy ?? 0, z: dz ?? 0 };
    }

    const api = {
      update,
      dispose,
      // PlayWall waits for this (a few seconds at most) before showing the
      // game, so the arch and the painted world are warmed with the rest.
      get ready() { return diorama.platformLoaded && diorama.worldDiorama.artReady && fortKit.ready; },
      // and the block, ammo and star materials it only puts in the window later
      get warmMaterials() {
        return [
          ...Object.values(lib.materials), ...Object.values(portalMats), ...fortKit.materials,
          ...imps.materials, ...lanterns.materials, ...jellies.materials, ...fortFx.materials,
        ];
      },
      state,
      loadStage,
      loadLevel: loadStage,
      reset: () => loadStage(stageIndex),
      // Dev: show floating platform i (0 basalt, 1 timber fort, 2 mossy islet) without changing level.
      setPlatform(i) { return diorama.setPlatform(i); },
      setWorld(worldId) {
        const ok = diorama.setWorld(worldId);
        if (ok) {
          state.worldId = diorama.activeWorldId;
          state.worldName = diorama.worldDiorama.activeWorldDef?.name ?? state.worldName;
          vfx.setFogColor(diorama.activeTheme?.fogColor);
          audio.setWorldAmbience(diorama.worldDiorama.activeWorldDef);
          syncHud();
        }
        return ok;
      },
      worldIds: diorama.worldIds,
      triggerImpactGust(strength = 0.9) {
        diorama.triggerImpactGust(strength);
        audio.pulseWindGust(strength);
      },
      triggerBounceFlash(x = 0, y = 0, z = -1.65, colorHex = 0xff922e, intensity = 2.6) {
        diorama.triggerBounceFlash(x, y, z, colorHex, intensity);
      },
      selectAmmo,
      setHeadHeight: (y) => rig.setHeadHeight(y),
      aimPreview(dx, dy, dz) {
        const pull = normalizePullArg(dx, dy, dz);
        return applyPullPose(pull, 0.016, null).launch;
      },
      aimAndFire(dx, dy, dz) {
        return fireFromPull(normalizePullArg(dx, dy, dz));
      },
      splitActive() {
        const target = projectiles.find(p => p.canSplit);
        return target ? triggerTriSplit(target) : false;
      },
      forceClear() {
        for (const b of blocks) {
          if ((b.material === 'crystal' || b.material === 'imp') && !b.broken) shatterBlock(b, 1.0, false);
        }
      },
      drainShots() {
        shotQueue = [];
        rig.setShotQueue([], false);
        rig.setLoaded(false);
        reloadTimer = 0;
        outOfShotsWait = 3.5;
        state.shotsRemaining = 0;
        syncHud();
      },
      getStats() {
        let visibleMeshes = 0;
        let sceneTriangles = 0;
        const breakdown = {};
        free.traverse(obj => {
          if (!obj.visible || !obj.isMesh || !obj.geometry) return;
          // Walk ancestors to verify full visibility
          let p = obj.parent;
          while (p) { if (!p.visible) return; p = p.parent; }
          if (obj.material && obj.material.visible === false) return;
          if (obj.isInstancedMesh && obj.count === 0) return;
          visibleMeshes++;
          const g = obj.geometry;
          const idx = g.index;
          const tris = idx ? (idx.count / 3) : ((g.attributes.position?.count ?? 0) / 3);
          const count = obj.isInstancedMesh ? obj.count : 1;
          sceneTriangles += Math.round(tris * count);
          if (obj.name) breakdown[obj.name] = (breakdown[obj.name] ?? 0) + Math.round(tris * count);
        });
        const rInfo = world?.renderer?.info?.render ?? null;
        return {
          rendererCalls: rInfo?.calls ?? null,
          rendererTriangles: rInfo?.triangles ?? null,
          visibleMeshes,
          sceneTriangles,
          breakdown,
          framingTriCount: diorama.framingTriCount,
          fortDrawCalls: fortKit.drawCalls,
          blockTriangles: fortKit.woodLayer.triangles + fortKit.stoneLayer.triangles,
          fortAwake,
          imps: blocks.filter(b => b.imp && !b.broken).map(b => ({ panic: +b.imp.panic.toFixed(2) })),
          lanterns: lanterns.lanterns.map(l => l.state),
          pieces: blocks.length,
          rockets: fortFx.rocketsInFlight,
          jellies: jellies.jellies.map(j => j.state),
          activeWorldId: diorama.activeWorldId,
          activeTheme: diorama.activeTheme,
          daisBounds: {
            xMin: DAIS_COLLIDER.x - DAIS_COLLIDER.w * 0.5,
            xMax: DAIS_COLLIDER.x + DAIS_COLLIDER.w * 0.5,
            zMin: DAIS_COLLIDER.z - DAIS_COLLIDER.d * 0.5,
            zMax: DAIS_COLLIDER.z + DAIS_COLLIDER.d * 0.5,
          },
          pierColliders: diorama.pierColliders,
          activeProjectiles: projectiles.map(p => ({
            type: p.type,
            x: +p.mesh.position.x.toFixed(3),
            y: +p.mesh.position.y.toFixed(3),
            z: +p.mesh.position.z.toFixed(3),
            gorgePlayed: p.gorgePlayed,
          })),
        };
      },
      getProgress: () => ({ ...campaignProgress, totalStars: getTotalStars(campaignProgress) }),
      get disposed() { return disposed; },
    };

    if (import.meta.env?.DEV) {
      globalThis.window.__slingshot = api;
    }

    return api;
  },
};
