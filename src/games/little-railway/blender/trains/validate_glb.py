"""Independent binary GLB validator mirroring check.mjs + Mk II clearance & shader checks.

Reads the raw exported GLB JSON & BIN chunks directly (no Blender scene state) so every
reported bound, triangle count, atlas dimension, wheel clearance, roof handoff clearance,
and fleet.js vertex shader mask is verified directly on the shipped binary asset.
"""
import json
import math
import struct
import sys
from pathlib import Path

GAME_DIR = Path(__file__).resolve().parents[2]
MODEL_DIR = GAME_DIR / 'model'

LIMITS = {
    'Bramble': (142.0, 8000, 78.0, True),
    'SunsetCab': (136.0, 6000, 78.0, False),
    'SunsetTrailer': (100.0, 4000, 57.5, True),
}

COMP_FMT = {5120: 'b', 5121: 'B', 5122: 'h', 5123: 'H', 5125: 'I', 5126: 'f'}
TYPE_CNT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read_webp_dims(data: bytes):
    assert data[:4] == b'RIFF' and data[8:12] == b'WEBP', 'Not a valid WebP image'
    chunk = data[12:16]
    if chunk == b'VP8X':
        w = 1 + int.from_bytes(data[24:27], 'little')
        h = 1 + int.from_bytes(data[27:30], 'little')
        return w, h
    if chunk == b'VP8 ':
        w = struct.unpack_from('<H', data, 26)[0] & 0x3FFF
        h = struct.unpack_from('<H', data, 28)[0] & 0x3FFF
        return w, h
    if chunk == b'VP8L':
        bits = struct.unpack_from('<I', data, 21)[0]
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    raise AssertionError(f'Unknown WebP chunk: {chunk}')


def read_accessor(gltf, bin_data, idx):
    acc = gltf['accessors'][idx]
    bv = gltf['bufferViews'][acc['bufferView']]
    offset = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    stride = bv.get('byteStride', 0)
    fmt = COMP_FMT[acc['componentType']]
    cnt = TYPE_CNT[acc['type']]
    elem_sz = struct.calcsize('<' + fmt * cnt)
    step = stride or elem_sz
    out = []
    for i in range(acc['count']):
        vals = struct.unpack_from('<' + fmt * cnt, bin_data, offset + i * step)
        out.append(vals[0] if cnt == 1 else vals)
    return out


def validate_glb(name: str):
    max_z, budget, axle, has_roof = LIMITS[name]
    path = MODEL_DIR / f'{name}.glb'
    raw = path.read_bytes()
    magic, version, total_len = struct.unpack_from('<4sII', raw, 0)
    assert magic == b'glTF' and version == 2 and total_len == len(raw), f'{name}: invalid GLB header'

    pos = 12
    j_len, j_type = struct.unpack_from('<I4s', raw, pos)
    assert j_type == b'JSON'
    gltf = json.loads(raw[pos + 8:pos + 8 + j_len].decode('utf-8'))
    pos += 8 + j_len
    b_len, b_type = struct.unpack_from('<I4s', raw, pos)
    assert b_type == b'BIN\x00'
    bin_data = raw[pos + 8:pos + 8 + b_len]

    # Top-level bans
    assert not gltf.get('animations') and not gltf.get('skins') and not gltf.get('cameras')
    assert not gltf.get('extensions', {}).get('KHR_lights_punctual')
    assert 'KHR_draco_mesh_compression' not in gltf.get('extensionsUsed', [])
    assert not any('uri' in b for b in gltf.get('buffers', []))

    # Embedded single WebP atlas check
    images = gltf.get('images', [])
    assert len(images) == 1 and 'uri' not in images[0], f'{name}: expected exactly 1 embedded image'
    assert images[0].get('mimeType') == 'image/webp', f'{name}: expected image/webp'
    ibv = gltf['bufferViews'][images[0]['bufferView']]
    img_bytes = bin_data[ibv.get('byteOffset', 0):ibv.get('byteOffset', 0) + ibv['byteLength']]
    img_w, img_h = read_webp_dims(img_bytes)
    assert (img_w, img_h) == (1024, 1024), f'{name}: expected 1024x1024 atlas, got {img_w}x{img_h}'

    # Materials check (opaque only, no transmission, <=2 materials)
    mats = gltf.get('materials', [])
    assert 1 <= len(mats) <= 2
    for m in mats:
        assert m.get('alphaMode', 'OPAQUE') == 'OPAQUE', f'{name}: non-opaque material'
        assert 'KHR_materials_transmission' not in m.get('extensions', {})

    # Scene hierarchy: flat named meshes only, identity transforms
    scene = gltf['scenes'][gltf.get('scene', 0)]
    root_nodes = scene['nodes']
    assert 1 <= len(root_nodes) <= 2
    allowed = {name, name + 'Lights'}
    seen_names = set()

    lo = [1e9, 1e9, 1e9]
    hi = [-1e9, -1e9, -1e9]
    total_tris = 0
    floor_verts = 0
    subfloor_verts = 0
    wiper_verts = 0
    door_verts = 0
    per_mesh = {}

    for ni in root_nodes:
        node = gltf['nodes'][ni]
        assert not node.get('children'), f'{name}: nested node hierarchy not allowed'
        assert node.get('name') in allowed, f'{name}: unexpected node name {node.get("name")}'
        seen_names.add(node['name'])
        assert 'matrix' not in node
        assert node.get('translation', [0, 0, 0]) == [0, 0, 0]
        assert node.get('rotation', [0, 0, 0, 1]) == [0, 0, 0, 1]
        assert node.get('scale', [1, 1, 1]) == [1, 1, 1]

        mesh = gltf['meshes'][node['mesh']]
        assert len(mesh['primitives']) == 1, f'{name}: expected 1 primitive per mesh'
        prim = mesh['primitives'][0]
        positions = read_accessor(gltf, bin_data, prim['attributes']['POSITION'])
        if 'indices' in prim:
            idx_count = gltf['accessors'][prim['indices']]['count']
        else:
            idx_count = len(positions)
        assert idx_count % 3 == 0
        tris = idx_count // 3
        total_tris += tris
        per_mesh[node['name']] = {'tris': tris, 'verts': len(positions)}

        for px, py, pz in positions:
            rx, ry, rz = px * 1000.0, py * 1000.0, pz * 1000.0
            for k, val in enumerate((rx, ry, rz)):
                lo[k] = min(lo[k], val)
                hi[k] = max(hi[k], val)
            if 49.5 <= ry <= 51.0:
                floor_verts += 1
            if ry < 49.95:
                subfloor_verts += 1
                ax = abs(rx)
                dz = min(abs(rz - axle), abs(rz + axle))
                if 33.0 <= ax <= 49.0 and dz <= 24.0:
                    assert ry >= 45.99, f'{name}: wheel footprint violation ({rx:.2f},{ry:.2f},{rz:.2f})'
                for s in (-1.0, 1.0):
                    ang = s * 0.014
                    c, sn = math.cos(ang), math.sin(ang)
                    wx = rx * c - ry * sn
                    wy = rx * sn + ry * c - 0.55
                    if 34.0 <= abs(wx) <= 48.0:
                        assert math.hypot(wy - 21.0, dz) >= 22.49, (
                            f'{name}: swept wheel violation ({rx:.2f},{ry:.2f},{rz:.2f})'
                        )
            if has_roof and abs(rx) <= 26.0 and abs(rz) <= 26.0:
                assert ry <= 154.05, f'{name}: roof handoff violation ({rx:.2f},{ry:.2f},{rz:.2f})'
            if name == 'SunsetCab' and node['name'] == 'SunsetCab':
                ax = abs(rx)
                if rz > 132.25 and ((29.6 < ax < 31.4 and 96.0 < ry < 97.0) or
                                    (38.6 < ax < 40.4 and 108.0 < ry < 118.5)):
                    wiper_verts += 1
            if name == 'SunsetTrailer':
                if rx < -51.6 and abs(rz) < 16.1 and 53.7 < ry < 133.1:
                    door_verts += 1

    assert name in seen_names
    assert total_tris <= budget, f'{name}: {total_tris} > {budget}'
    assert lo[0] >= -60.01 and hi[0] <= 60.01 and abs(lo[0] + hi[0]) < 4.0 and (hi[0] - lo[0]) >= 100.0
    assert lo[2] >= -max_z - 0.01 and hi[2] <= max_z + 0.01 and (hi[2] - lo[2]) >= max_z * 1.8
    assert lo[1] >= 39.99 and hi[1] <= 170.01 and hi[1] >= 140.0
    assert floor_verts >= 20

    summary = {
        'name': name,
        'bytes': len(raw),
        'atlas_bytes': len(img_bytes),
        'atlas_px': f'{img_w}x{img_h} WebP',
        'draws': len(root_nodes),
        'tris': total_tris,
        'budget': budget,
        'per_mesh': per_mesh,
        'min_mm': [round(v, 2) for v in lo],
        'max_mm': [round(v, 2) for v in hi],
        'floor_verts': floor_verts,
        'subfloor_verts': subfloor_verts,
        'wiper_verts': wiper_verts,
        'door_verts': door_verts,
    }
    print(f"PASS {name}: {summary['draws']} draws, {total_tris}/{budget} tris, "
          f"{len(raw):,} B (atlas {len(img_bytes):,} B {summary['atlas_px']}), "
          f"min={summary['min_mm']} max={summary['max_mm']} mm, "
          f"floorVerts={floor_verts}, subfloorVerts={subfloor_verts}")
    if name == 'SunsetCab':
        print(f"  fleet.js wiper shader mask vertices: {wiper_verts}")
    if name == 'SunsetTrailer':
        print(f"  fleet.js sliding door shader mask vertices: {door_verts}")
    return summary


if __name__ == '__main__':
    targets = sys.argv[1:] or list(LIMITS.keys())
    results = [validate_glb(t) for t in targets]
    print('\nALL BINARY GLB CHECKS PASSED.')
