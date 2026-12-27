import { scannedWalls } from './flight.js';
import {
  Group,
  Mesh,
  BoxGeometry,
  MeshBasicMaterial,
  Box3,
  Vector3,
  Matrix4,
  SceneUnderstandingSystem,
  XRMesh,
  XRPlane,
} from '@iwsdk/core';

const SCAN_INTERVAL = 1.0; // seconds between room scan refreshes
const MAX_FURNITURE_BOXES = 16;

export function createSpatialRoom({ parent, world }) {
  const occluderGroup = new Group();
  occluderGroup.name = 'balloon-mania-furniture-occluders';
  parent.add(occluderGroup);

  // Invisible depth-only material so balloons naturally hide behind real sofas/tables
  // without Depth API flicker (zero color write, full depth write).
  const occluderMat = new MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
  });
  const unitBoxGeo = new BoxGeometry(1, 1, 1);

  // Pre-allocated pool of depth-only furniture occluder meshes (zero per-frame allocs)
  const occluders = [];
  for (let i = 0; i < MAX_FURNITURE_BOXES; i++) {
    const m = new Mesh(unitBoxGeo, occluderMat);
    m.visible = false;
    m.renderOrder = -8;
    m.frustumCulled = false;
    occluderGroup.add(m);
    occluders.push(m);
  }

  // Scratch math
  const _box = new Box3();
  const _min = new Vector3();
  const _max = new Vector3();
  const _size = new Vector3();
  const _center = new Vector3();
  const _toLocal = new Matrix4();

  let furniture = [],
    walls = [];
  let scanTimer = 0;

  function scan(toWall) {
    const sys = world?.getSystem?.(SceneUnderstandingSystem);
    // space() provides the safe extent. Read individual vertical surfaces
    // from the same SDK scan to resolve angled walls inside that extent.
    const planes = [];
    for (const e of sys?.queries?.planeEntities?.entities ?? []) {
      try {
        const plane = e.getValue(XRPlane, '_plane');
        if (plane?.orientation !== 'vertical' || !plane.polygon?.length || !e.object3D) continue;
        e.object3D.updateWorldMatrix(true, false);
        _toLocal.multiplyMatrices(toWall, e.object3D.matrixWorld);
        planes.push({
          vertical: true,
          label: plane.semanticLabel,
          n: new Vector3(0, 1, 0).transformDirection(_toLocal),
          pts: Array.from(plane.polygon, (p) => new Vector3(p.x, p.y ?? 0, p.z).applyMatrix4(_toLocal)),
        });
      } catch {
        // A detected plane can disappear between the query and the pose read.
      }
    }
    walls = scannedWalls(planes);
    const nextFurn = [];

    if (sys) {
      // Read detected XRMesh furniture volumes (sofas, tables, beds, desks)
      for (const e of sys.queries?.meshEntities?.entities ?? []) {
        if (nextFurn.length >= MAX_FURNITURE_BOXES) break;
        try {
          if (!e.getValue(XRMesh, 'isBounded3D') || !e.object3D) continue;
          const label = String(e.getValue(XRMesh, 'semanticLabel') || '').toLowerCase();
          // Skip full room shell labels (floor/wall/ceiling handled by planes)
          if (label === 'floor' || label === 'ceiling' || label === 'wall' || label === 'wall_face') continue;
          const bMin = e.getValue(XRMesh, 'min');
          const bMax = e.getValue(XRMesh, 'max');
          if (!bMin || !bMax) continue;
          e.object3D.updateWorldMatrix(true, false);
          _toLocal.multiplyMatrices(toWall, e.object3D.matrixWorld);
          _min.set(bMin[0], bMin[1], bMin[2]);
          _max.set(bMax[0], bMax[1], bMax[2]);
          _box.set(_min, _max).applyMatrix4(_toLocal);
          _box.getSize(_size);
          // Ignore tiny noise slivers or giant room-sized boxes
          if (_size.x < 0.14 || _size.y < 0.14 || _size.z < 0.14) continue;
          if (_size.x > 4.2 && _size.z > 4.2) continue;
          nextFurn.push({
            label,
            min: [_box.min.x, _box.min.y, _box.min.z],
            max: [_box.max.x, _box.max.y, _box.max.z],
          });
        } catch {
          // Mesh entity removed mid-frame
        }
      }
    }

    furniture = nextFurn;

    // Update invisible depth-only furniture occluders
    for (let i = 0; i < MAX_FURNITURE_BOXES; i++) {
      const m = occluders[i];
      if (i < furniture.length) {
        const f = furniture[i];
        _min.set(f.min[0], f.min[1], f.min[2]);
        _max.set(f.max[0], f.max[1], f.max[2]);
        _center.addVectors(_min, _max).multiplyScalar(0.5);
        _size.subVectors(_max, _min);
        // Slightly inset occluder by 1.5 cm so balloon contact looks crisp, never Z-fights
        m.position.copy(_center);
        m.scale.set(
          Math.max(0.05, _size.x - 0.03),
          Math.max(0.05, _size.y - 0.03),
          Math.max(0.05, _size.z - 0.03),
        );
        m.visible = true;
      } else {
        m.visible = false;
      }
    }
  }

  return {
    warmMaterials: [occluderMat],
    get walls() {
      return walls;
    },
    get furniture() {
      return furniture;
    },
    update(dt, toWall) {
      scanTimer -= dt;
      if (scanTimer <= 0) {
        scanTimer = SCAN_INTERVAL;
        scan(toWall);
      }
    },
    dispose() {
      occluderGroup.removeFromParent();
      unitBoxGeo.dispose();
      occluderMat.dispose();
    },
  };
}
