"""Blender 4.3+ (verified on 5.3.1): build and bake Little Railway Mk II trains.

Builds Bramble Mk II, SunsetCab Mk II, and SunsetTrailer Mk II with curved bodywork,
genuinely arched/rounded recessed windows, sculpted integral aprons/underframes,
non-exported running-gear proxies for visual review, and Cycles GPU baked 1024^2 WebP
atlases.

Usage (from src/games/little-railway/):
    blender -b --python-exit-code 1 -P blender/trains/alternates.py -- --only Bramble --samples 128
    blender -b --python-exit-code 1 -P blender/trains/alternates.py -- --only SunsetCab,SunsetTrailer --samples 128
    blender -b --python-exit-code 1 -P blender/trains/alternates.py -- --samples 16 --renders /tmp/preview --no-export

All authoring dimensions are railway millimetres (+X across, +Y up, +Z forward).
Railhead Y=0, main floor datum Y=50 mm, integral sculpted trim Y>=40 mm (wheel-clear),
max height Y<=170 mm, max half-width X<=+-60 mm.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Color, Vector

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))
import fit  # noqa: E402

GAME_DIR = HERE.parents[1]
MODEL_DIR = GAME_DIR / 'model'

# Authoring budgets (max_abs_z_mm, max_triangles)
BUDGETS = {
    'Bramble': (142.0, 8000),
    'SunsetCab': (136.0, 6000),
    'SunsetTrailer': (100.0, 4000),
}

# Measured Mk II socket & running-gear metadata (populated/verified on build)
SOCKETS = {
    'Bramble': {
        'headlamp_lens_mm': (0.0, 78.5, 141.0),
        'marker_lamps_mm': [(-31.2, 68.0, 134.0), (31.2, 68.0, 134.0)],
        'front_lanterns_mm': [(-55.2, 126.5, 132.0), (55.2, 126.5, 132.0)],
        'chimney_top_mm': (0.0, 169.0, 114.0),
        'doorway_center_z_mm': 69.0,
        'doorway_opening_z_mm': (54.0, 84.0),
        'handoff_recess_center_mm': (0.0, 154.0, 0.0),
        'handoff_clear_mm': (53.0, 53.0),
        'handoff_floor_y_mm': 154.0,
    },
    'SunsetCab': {
        'headlamp_lens_mm': (0.0, 158.0, 131.5),
        'marker_lamps_mm': [(-35.5, 65.5, 133.6), (35.5, 65.5, 133.6)],
        'wiper_pivots_mm': [(-30.5, 96.5, 133.0), (30.5, 96.5, 133.0)],
        'side_door_center_z_mm': 89.0,
    },
    'SunsetTrailer': {
        'side_door_center_z_mm': 0.0,
        'side_door_opening_z_mm': (-16.0, 16.0),
        'handoff_recess_center_mm': (0.0, 154.0, 0.0),
        'handoff_clear_mm': (53.0, 53.0),
        'handoff_floor_y_mm': 154.0,
    },
}

# Shared mechanical & artistic datums for SunsetCab and SunsetTrailer
SUNSET = {
    'y_floor': 50.0,
    'y_rub': 52.8,
    'y_skirt': 90.0,
    'y_cream': 133.2,
    'y_brow': 144.0,
    'y_crown': 158.0,
    'x_body': 53.6,
    'x_eave': 54.6,
    'x_rail': 56.2,
    'corner_r': 14.0,
    'win_y0': 95.5,
    'win_y1': 128.0,
    'door_y0': 53.8,
    'door_y1': 132.5,
}


def srgb_hex(h):
    c = Color(tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)))
    return tuple(c.from_srgb_to_scene_linear())


def xyz(x, y, z):
    return (x * 0.001, -z * 0.001, y * 0.001)


def _mix_rgba(nodes, links, fac, a, b, blend='MIX'):
    m = nodes.new('ShaderNodeMix')
    m.data_type = 'RGBA'
    m.blend_type = blend
    m.clamp_factor = True
    m.clamp_result = False
    if isinstance(fac, (int, float)):
        m.inputs[0].default_value = float(fac)
    else:
        links.new(fac, m.inputs[0])
    if isinstance(a, tuple):
        m.inputs[6].default_value = (*a, 1.0) if len(a) == 3 else a
    else:
        links.new(a, m.inputs[6])
    if isinstance(b, tuple):
        m.inputs[7].default_value = (*b, 1.0) if len(b) == 3 else b
    else:
        links.new(b, m.inputs[7])
    return m.outputs[2]


def _ramp(nodes, links, src, stops, interp='LINEAR'):
    r = nodes.new('ShaderNodeValToRGB')
    r.color_ramp.interpolation = interp
    elems = r.color_ramp.elements
    while len(elems) > 2:
        elems.remove(elems[-1])
    for i, (pos, col) in enumerate(stops):
        e = elems[0] if i == 0 else elems[-1] if i == len(stops) - 1 else elems.new(pos)
        e.position = pos
        e.color = (*col, 1.0) if len(col) == 3 else col
    links.new(src, r.inputs[0])
    return r.outputs['Color']


def make_painter_material(name, base_hex, dark_hex=None, light_hex=None, *,
                          ao_dist=0.022, ao_tint='27202b', ao_strength=0.66,
                          noise_scale=36.0, brush_detail=4.5,
                          zenith_lift=0.14, nadir_dim=0.28,
                          edge_lift=0.14, special=None, is_light=False):
    """Build a Cycles shader that bakes rich storybook painterly shading + raytraced AO via EMIT."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    nodes.clear()

    out = nodes.new('ShaderNodeOutputMaterial')
    emit = nodes.new('ShaderNodeEmission')
    emit.inputs['Strength'].default_value = 1.0
    links.new(emit.outputs['Emission'], out.inputs['Surface'])

    base = srgb_hex(base_hex)
    dark = srgb_hex(dark_hex) if dark_hex else tuple(v * 0.72 for v in base)
    light = srgb_hex(light_hex) if light_hex else tuple(min(1.0, v * 1.18 + 0.02) for v in base)

    tc = nodes.new('ShaderNodeTexCoord')
    geom = nodes.new('ShaderNodeNewGeometry')
    sep_pos = nodes.new('ShaderNodeSeparateXYZ')
    links.new(tc.outputs['Object'], sep_pos.inputs['Vector'])
    sep_n = nodes.new('ShaderNodeSeparateXYZ')
    links.new(geom.outputs['Normal'], sep_n.inputs['Vector'])

    # Painterly multi-scale brushwork pigment variation
    n1 = nodes.new('ShaderNodeTexNoise')
    n1.inputs['Scale'].default_value = noise_scale
    n1.inputs['Detail'].default_value = brush_detail
    n1.inputs['Roughness'].default_value = 0.60
    links.new(tc.outputs['Object'], n1.inputs['Vector'])

    n2 = nodes.new('ShaderNodeTexNoise')
    n2.inputs['Scale'].default_value = noise_scale * 2.9
    n2.inputs['Detail'].default_value = 3.2
    n2.inputs['Roughness'].default_value = 0.55
    links.new(tc.outputs['Object'], n2.inputs['Vector'])

    pigment = _ramp(nodes, links, n1.outputs['Fac'], [
        (0.24, dark),
        (0.50, base),
        (0.78, light),
    ], 'EASE')
    pigment = _mix_rgba(nodes, links, n2.outputs['Fac'], pigment,
                        tuple(min(1.0, v * 1.07) for v in base), 'MIX')

    # Special procedural storytelling finishes
    if special == 'copper_patina':
        # Rich weathered hammered copper with mottled dark bronze & delicate verdigris patina
        n_pat = nodes.new('ShaderNodeTexNoise')
        n_pat.inputs['Scale'].default_value = 24.0
        n_pat.inputs['Detail'].default_value = 6.0
        n_pat.inputs['Roughness'].default_value = 0.68
        links.new(tc.outputs['Object'], n_pat.inputs['Vector'])
        bronze_mask = _ramp(nodes, links, n_pat.outputs['Fac'], [
            (0.32, (0.0, 0.0, 0.0)),
            (0.55, (0.50, 0.50, 0.50)),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, bronze_mask, pigment, srgb_hex('7d472c'), 'MIX')
        n_ver = nodes.new('ShaderNodeTexNoise')
        n_ver.inputs['Scale'].default_value = 34.0
        n_ver.inputs['Detail'].default_value = 5.0
        links.new(tc.outputs['Object'], n_ver.inputs['Vector'])
        pat_mask = _ramp(nodes, links, n_ver.outputs['Fac'], [
            (0.56, (0.0, 0.0, 0.0)),
            (0.75, (0.48, 0.48, 0.48)),
        ], 'EASE')
        verdigris = srgb_hex('598578')
        pigment = _mix_rgba(nodes, links, pat_mask, pigment, verdigris, 'MIX')

    elif special == 'wood_planks':
        # Crisp vertical ivory wainscoting tongue-and-groove planks along Z (Blender Y)
        wave = nodes.new('ShaderNodeTexWave')
        wave.wave_type = 'BANDS'
        wave.bands_direction = 'Y'
        wave.inputs['Scale'].default_value = 32.0
        wave.inputs['Distortion'].default_value = 0.35
        wave.inputs['Detail'].default_value = 2.0
        links.new(tc.outputs['Object'], wave.inputs['Vector'])
        groove = _ramp(nodes, links, wave.outputs['Fac'], [
            (0.0, srgb_hex('b08c58')),
            (0.08, base),
            (0.94, light),
        ], 'LINEAR')
        pigment = _mix_rgba(nodes, links, 0.58, pigment, groove, 'MIX')

    elif special == 'teal_enamel':
        # Petrol blue-teal enamel with subtle warm vertical lustre and deeper lower belly
        mr = nodes.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.040
        mr.inputs['From Max'].default_value = 0.142
        links.new(sep_pos.outputs['Z'], mr.inputs['Value'])
        grad = _ramp(nodes, links, mr.outputs['Result'], [
            (0.0, dark),
            (0.22, base),
            (0.76, base),
            (1.0, light),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, 0.48, pigment, grad, 'MIX')

    elif special == 'glass_golden':
        # Opaque golden-hour painted glass: cool slate-blue zenith, warm sunset clouds, soft sheen
        mr_y = nodes.new('ShaderNodeMapRange')
        mr_y.inputs['From Min'].default_value = 0.094
        mr_y.inputs['From Max'].default_value = 0.128
        links.new(sep_pos.outputs['Z'], mr_y.inputs['Value'])
        sky_grad = _ramp(nodes, links, mr_y.outputs['Result'], [
            (0.0, srgb_hex('5d6d76')),
            (0.28, srgb_hex('e4b67e')),
            (0.55, srgb_hex('9db6bf')),
            (1.0, srgb_hex('4c6e80')),
        ], 'EASE')
        n_cl = nodes.new('ShaderNodeTexNoise')
        n_cl.inputs['Scale'].default_value = 52.0
        n_cl.inputs['Detail'].default_value = 4.0
        links.new(tc.outputs['Object'], n_cl.inputs['Vector'])
        cloud = _ramp(nodes, links, n_cl.outputs['Fac'], [
            (0.42, (0.0, 0.0, 0.0)),
            (0.68, (0.34, 0.34, 0.34)),
        ], 'EASE')
        sky_grad = _mix_rgba(nodes, links, cloud, sky_grad, srgb_hex('f6d7a8'), 'MIX')
        comb = nodes.new('ShaderNodeCombineXYZ')
        m_add = nodes.new('ShaderNodeMath')
        m_add.operation = 'ADD'
        links.new(sep_pos.outputs['X'], m_add.inputs[0])
        links.new(sep_pos.outputs['Y'], m_add.inputs[1])
        m_diag = nodes.new('ShaderNodeMath')
        m_diag.operation = 'ADD'
        links.new(m_add.outputs[0], m_diag.inputs[0])
        m_sc = nodes.new('ShaderNodeMath')
        m_sc.operation = 'MULTIPLY'
        m_sc.inputs[1].default_value = 0.72
        links.new(sep_pos.outputs['Z'], m_sc.inputs[0])
        links.new(m_sc.outputs[0], m_diag.inputs[1])
        links.new(m_diag.outputs[0], comb.inputs['X'])
        w = nodes.new('ShaderNodeTexWave')
        w.wave_type = 'BANDS'
        w.bands_direction = 'X'
        w.inputs['Scale'].default_value = 6.5
        w.inputs['Distortion'].default_value = 0.45
        links.new(comb.outputs['Vector'], w.inputs['Vector'])
        glint = _ramp(nodes, links, w.outputs['Fac'], [
            (0.0, (0.0, 0.0, 0.0)),
            (0.74, (0.0, 0.0, 0.0)),
            (0.84, (0.28, 0.28, 0.28)),
            (0.92, (0.0, 0.0, 0.0)),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, 0.78, pigment, sky_grad, 'MIX')
        pigment = _mix_rgba(nodes, links, glint, pigment, srgb_hex('faf0dc'), 'MIX')

    elif special == 'glass_bramble':
        # Warm garden-daylight glass with gentle blue sky upper reflection and amber interior hint
        mr_y = nodes.new('ShaderNodeMapRange')
        mr_y.inputs['From Min'].default_value = 0.094
        mr_y.inputs['From Max'].default_value = 0.128
        links.new(sep_pos.outputs['Z'], mr_y.inputs['Value'])
        sky_grad = _ramp(nodes, links, mr_y.outputs['Result'], [
            (0.0, srgb_hex('6c6452')),
            (0.32, srgb_hex('878d79')),
            (0.66, srgb_hex('90b2ba')),
            (1.0, srgb_hex('5d8492')),
        ], 'EASE')
        comb = nodes.new('ShaderNodeCombineXYZ')
        m_add = nodes.new('ShaderNodeMath')
        m_add.operation = 'ADD'
        links.new(sep_pos.outputs['X'], m_add.inputs[0])
        links.new(sep_pos.outputs['Y'], m_add.inputs[1])
        m_diag = nodes.new('ShaderNodeMath')
        m_diag.operation = 'ADD'
        links.new(m_add.outputs[0], m_diag.inputs[0])
        m_sc = nodes.new('ShaderNodeMath')
        m_sc.operation = 'MULTIPLY'
        m_sc.inputs[1].default_value = 0.78
        links.new(sep_pos.outputs['Z'], m_sc.inputs[0])
        links.new(m_sc.outputs[0], m_diag.inputs[1])
        links.new(m_diag.outputs[0], comb.inputs['X'])
        w = nodes.new('ShaderNodeTexWave')
        w.wave_type = 'BANDS'
        w.bands_direction = 'X'
        w.inputs['Scale'].default_value = 7.0
        w.inputs['Distortion'].default_value = 0.35
        links.new(comb.outputs['Vector'], w.inputs['Vector'])
        glint = _ramp(nodes, links, w.outputs['Fac'], [
            (0.0, (0.0, 0.0, 0.0)),
            (0.75, (0.0, 0.0, 0.0)),
            (0.84, (0.28, 0.28, 0.28)),
            (0.92, (0.0, 0.0, 0.0)),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, 0.75, pigment, sky_grad, 'MIX')
        pigment = _mix_rgba(nodes, links, glint, pigment, srgb_hex('eef5f0'), 'MIX')

    elif special == 'sunset_roof':
        # Softly domed weathered silver roof with restrained crown sheen & rusty rain streaks
        abs_x = nodes.new('ShaderNodeMath')
        abs_x.operation = 'ABSOLUTE'
        links.new(sep_pos.outputs['X'], abs_x.inputs[0])
        crown = _ramp(nodes, links, abs_x.outputs[0], [
            (0.0, light),
            (0.020, light),
            (0.040, base),
            (0.055, dark),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, 0.68, pigment, crown, 'MIX')
        n_rust = nodes.new('ShaderNodeTexNoise')
        n_rust.inputs['Scale'].default_value = 26.0
        n_rust.inputs['Detail'].default_value = 5.5
        links.new(tc.outputs['Object'], n_rust.inputs['Vector'])
        rust_mask = _ramp(nodes, links, n_rust.outputs['Fac'], [
            (0.50, (0.0, 0.0, 0.0)),
            (0.72, (0.50, 0.50, 0.50)),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, rust_mask, pigment, srgb_hex('8a6349'), 'MIX')

    elif special == 'persimmon_wear':
        # Sun-warmed persimmon red with subtle dusty lower wear near Y=50 mm and bright shoulder
        mr = nodes.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.048
        mr.inputs['From Max'].default_value = 0.145
        links.new(sep_pos.outputs['Z'], mr.inputs['Value'])
        grad = _ramp(nodes, links, mr.outputs['Result'], [
            (0.0, dark),
            (0.16, base),
            (0.78, base),
            (1.0, light),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, 0.52, pigment, grad, 'MIX')

    elif special == 'sunset_window_back':
        # Golden-hour recessed interior with soft sunset clouds & warm upper lamp glow
        mr = nodes.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.095
        mr.inputs['From Max'].default_value = 0.128
        links.new(sep_pos.outputs['Z'], mr.inputs['Value'])
        grad = _ramp(nodes, links, mr.outputs['Result'], [
            (0.0, srgb_hex('bd8f5e')),
            (0.32, srgb_hex('efc07d')),
            (0.64, srgb_hex('a8bdc2')),
            (0.88, srgb_hex('ffe5a0')),
            (1.0, srgb_hex('fff7d2')),
        ], 'EASE')
        n_cl = nodes.new('ShaderNodeTexNoise')
        n_cl.inputs['Scale'].default_value = 48.0
        n_cl.inputs['Detail'].default_value = 3.5
        links.new(tc.outputs['Object'], n_cl.inputs['Vector'])
        cloud = _ramp(nodes, links, n_cl.outputs['Fac'], [
            (0.45, (0.0, 0.0, 0.0)),
            (0.70, (0.30, 0.30, 0.30)),
        ], 'EASE')
        grad = _mix_rgba(nodes, links, cloud, grad, srgb_hex('fbe0b0'), 'MIX')
        pigment = _mix_rgba(nodes, links, 0.84, pigment, grad, 'MIX')

    elif special == 'window_glow':
        mr = nodes.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.095
        mr.inputs['From Max'].default_value = 0.128
        links.new(sep_pos.outputs['Z'], mr.inputs['Value'])
        grad = _ramp(nodes, links, mr.outputs['Result'], [
            (0.0, dark),
            (0.45, base),
            (0.88, light),
            (1.0, srgb_hex('fff9db')),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, 0.85, pigment, grad, 'MIX')

    if is_light:
        ao = nodes.new('ShaderNodeAmbientOcclusion')
        ao.samples = 12
        ao.only_local = True
        ao.inputs['Distance'].default_value = 0.009
        ao_fac = _ramp(nodes, links, ao.outputs['AO'], [
            (0.0, (0.72, 0.72, 0.72)),
            (1.0, (1.0, 1.0, 1.0)),
        ], 'EASE')
        final_col = _mix_rgba(nodes, links, 1.0, pigment, ao_fac, 'MULTIPLY')
        links.new(final_col, emit.inputs['Color'])
        return mat

    # Soft omnidirectional zenith/underside shading for 360-degree MR viewing
    nz_map = nodes.new('ShaderNodeMapRange')
    nz_map.inputs['From Min'].default_value = -1.0
    nz_map.inputs['From Max'].default_value = 1.0
    links.new(sep_n.outputs['Z'], nz_map.inputs['Value'])

    shade_tint = _ramp(nodes, links, nz_map.outputs['Result'], [
        (0.0, (1.0 - nadir_dim, 1.0 - nadir_dim * 0.92, 1.0 - nadir_dim * 0.72)),
        (0.46, (0.95, 0.95, 0.97)),
        (0.54, (1.0, 1.0, 0.99)),
        (1.0, (1.0 + zenith_lift, 1.0 + zenith_lift * 0.93, 1.0 + zenith_lift * 0.72)),
    ], 'EASE')
    col = _mix_rgba(nodes, links, 1.0, pigment, shade_tint, 'MULTIPLY')

    # Subtle convex worn-edge highlight via Pointiness
    if edge_lift > 0.0:
        pt = _ramp(nodes, links, geom.outputs['Pointiness'], [
            (0.512, (0.0, 0.0, 0.0)),
            (0.568, (edge_lift, edge_lift, edge_lift)),
        ], 'EASE')
        col = _mix_rgba(nodes, links, pt, col, light, 'MIX')

    # Real Cycles raytraced Ambient Occlusion with warm-cool painted crevice shadow
    ao = nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = 24
    ao.only_local = True
    ao.inputs['Distance'].default_value = ao_dist
    ao_curve = _ramp(nodes, links, ao.outputs['AO'], [
        (0.06, (1.0 - ao_strength, 1.0 - ao_strength, 1.0 - ao_strength)),
        (0.92, (1.0, 1.0, 1.0)),
    ], 'EASE')
    ao_shadow = _mix_rgba(nodes, links, ao_curve, srgb_hex(ao_tint), col, 'MIX')
    final_col = _mix_rgba(nodes, links, 0.85, col, ao_shadow, 'MIX')

    links.new(final_col, emit.inputs['Color'])
    return mat


class ShellBuilder:
    """Author closed, outward-oriented miniature geometry in railway millimetres."""

    def __init__(self, name):
        self.name = name
        self.buckets = {
            name: {'verts': [], 'faces': [], 'mats': [], 'smooth': []},
            name + 'Lights': {'verts': [], 'faces': [], 'mats': [], 'smooth': []},
        }

    def _bucket(self, lights):
        return self.buckets[self.name + 'Lights' if lights else self.name]

    def _add_solid(self, mat, pts_mm, face_lists, smooth=False, lights=False):
        b = self._bucket(lights)
        base = len(b['verts'])
        pts_bl = [xyz(*p) for p in pts_mm]
        b['verts'].extend(pts_bl)
        cx = sum(p[0] for p in pts_bl) / len(pts_bl)
        cy = sum(p[1] for p in pts_bl) / len(pts_bl)
        cz = sum(p[2] for p in pts_bl) / len(pts_bl)
        cent = Vector((cx, cy, cz))
        for f in face_lists:
            vs = [Vector(pts_bl[i]) for i in f]
            fc = sum(vs, Vector()) / len(vs)
            n = Vector()
            for i in range(len(vs)):
                v0, v1 = vs[i], vs[(i + 1) % len(vs)]
                n.x += (v0.y - v1.y) * (v0.z + v1.z)
                n.y += (v0.z - v1.z) * (v0.x + v1.x)
                n.z += (v0.x - v1.x) * (v0.y + v1.y)
            if n.dot(fc - cent) < 0:
                f = list(reversed(f))
            b['faces'].append([base + i for i in f])
            b['mats'].append(mat)
            b['smooth'].append(smooth)

    def _add_oriented(self, mat, pts_mm, face_lists, smooth=False, lights=False):
        """Add faces whose winding is already explicitly outward (e.g. hollow frames)."""
        b = self._bucket(lights)
        base = len(b['verts'])
        pts_bl = [xyz(*p) for p in pts_mm]
        b['verts'].extend(pts_bl)
        for f in face_lists:
            b['faces'].append([base + i for i in f])
            b['mats'].append(mat)
            b['smooth'].append(smooth)

    def loft(self, mat, rings, smooth=False, cap_start=True, cap_end=True, lights=False):
        n = len(rings[0])
        pts = [p for r in rings for p in r]
        faces = []
        for j in range(len(rings) - 1):
            a = j * n
            b = (j + 1) * n
            for i in range(n):
                k = (i + 1) % n
                faces.append([a + i, a + k, b + k, b + i])
        if cap_start:
            # Unshare cap vertices when smooth=True so vertical wall normals stay silky-clean!
            if smooth:
                cs = len(pts)
                pts.extend(rings[0])
                faces.append(list(range(cs + n - 1, cs - 1, -1)))
            else:
                faces.append(list(range(n - 1, -1, -1)))
        if cap_end:
            if smooth:
                ce = len(pts)
                pts.extend(rings[-1])
                faces.append(list(range(ce, ce + n)))
            else:
                s = (len(rings) - 1) * n
                faces.append(list(range(s, s + n)))
        self._add_solid(mat, pts, faces, smooth=smooth, lights=lights)

    def box(self, mat, cx, cy, cz, w, h, d, chamfer=0.0, y_chamfer=0.0,
            smooth=False, lights=False):
        a, b = w / 2.0, d / 2.0
        c = min(chamfer, a * 0.48, b * 0.48) if chamfer > 0 else 0.0
        if c > 0:
            prof = [(-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c),
                    (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c)]
        else:
            prof = [(-a, -b), (a, -b), (a, b), (-a, b)]
        y0, y1 = cy - h / 2.0, cy + h / 2.0
        yc = min(y_chamfer, h * 0.45) if y_chamfer > 0 else 0.0
        if yc > 0:
            s_in = max(0.2, 1.0 - yc / max(1.0, min(a, b)))
            rings = [
                [(cx + u * s_in, y0, cz + v * s_in) for u, v in prof],
                [(cx + u, y0 + yc, cz + v) for u, v in prof],
                [(cx + u, y1 - yc, cz + v) for u, v in prof],
                [(cx + u * s_in, y1, cz + v * s_in) for u, v in prof],
            ]
        else:
            rings = [
                [(cx + u, y0, cz + v) for u, v in prof],
                [(cx + u, y1, cz + v) for u, v in prof],
            ]
        self.loft(mat, rings, smooth=smooth, lights=lights)

    def prism(self, mat, center, profile_2d, depth, axis='z', smooth=False, lights=False):
        cx, cy, cz = center
        rings = []
        for s in (-0.5, 0.5):
            w = s * depth
            ring = []
            for u, v in profile_2d:
                if axis == 'x':
                    ring.append((cx + w, cy + v, cz + u))
                elif axis == 'y':
                    ring.append((cx + u, cy + w, cz + v))
                else:
                    ring.append((cx + u, cy + v, cz + w))
            rings.append(ring)
        self.loft(mat, rings, smooth=smooth, lights=lights)

    def lathe(self, mat, cx, cy, cz, profile_hr, axis='y', n=12,
              sx=1.0, sy=1.0, sz=1.0, smooth=True, lights=False,
              cap_start=True, cap_end=True):
        rings = []
        for h, r in profile_hr:
            rr = max(0.05, r)
            ring = []
            for i in range(n):
                a = 2.0 * math.pi * i / n
                ca, sa = math.cos(a), math.sin(a)
                if axis == 'y':
                    ring.append((cx + rr * ca * sx, cy + h * sy, cz + rr * sa * sz))
                elif axis == 'z':
                    ring.append((cx + rr * ca * sx, cy + rr * sa * sy, cz + h * sz))
                else:
                    ring.append((cx + h * sx, cy + rr * ca * sy, cz + rr * sa * sz))
            rings.append(ring)
        self.loft(mat, rings, smooth=smooth, cap_start=cap_start, cap_end=cap_end, lights=lights)

    def cyl(self, mat, cx, cy, cz, r0, length, r1=None, axis='y', n=12,
            sx=1.0, sy=1.0, sz=1.0, smooth=True, lights=False):
        if r1 is None:
            r1 = r0
        self.lathe(mat, cx, cy, cz, [(-length / 2.0, r0), (length / 2.0, r1)],
                   axis=axis, n=n, sx=sx, sy=sy, sz=sz, smooth=smooth, lights=lights)

    def dome_ball(self, mat, cx, cy, cz, rx, ry=None, rz=None, n=10, m=5,
                  smooth=True, lights=False):
        ry = ry if ry is not None else rx
        rz = rz if rz is not None else rx
        prof = []
        for j in range(m + 1):
            t = -math.pi / 2.0 + math.pi * j / m
            prof.append((ry * math.sin(t), max(0.05, math.cos(t))))
        self.lathe(mat, cx, cy, cz, prof, axis='y', n=n,
                   sx=rx, sy=1.0, sz=rz, smooth=smooth, lights=lights)

    def tube(self, mat, pts, r, n=6, end_r=None, smooth=True, lights=False):
        end_r = r if end_r is None else end_r
        vecs = [Vector(p) for p in pts]
        rings = []
        k = len(vecs)
        prev_u = None
        for idx, p in enumerate(vecs):
            if idx == 0:
                t = (vecs[1] - vecs[0]).normalized()
            elif idx == k - 1:
                t = (vecs[-1] - vecs[-2]).normalized()
            else:
                t = ((vecs[idx] - vecs[idx - 1]).normalized() +
                     (vecs[idx + 1] - vecs[idx]).normalized()).normalized()
                if t.length < 1e-4:
                    t = (vecs[idx + 1] - vecs[idx - 1]).normalized()
            if prev_u is None:
                ref = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
                u = t.cross(ref).normalized()
            else:
                u = (prev_u - t * prev_u.dot(t))
                u = u.normalized() if u.length > 1e-4 else t.orthogonal().normalized()
            prev_u = u
            v = t.cross(u).normalized()
            rad = r + (end_r - r) * (idx / max(1, k - 1))
            rings.append([
                tuple(p + rad * (u * math.cos(2 * math.pi * i / n) +
                                 v * math.sin(2 * math.pi * i / n)))
                for i in range(n)
            ])
        self.loft(mat, rings, smooth=smooth, lights=lights)

    def hollow_frame_2d(self, mat, center, outer_2d, inner_2d, depth, axis='x',
                        smooth=False, lights=False, cap_back=False):
        """Extrude a genuine hollow frame between matching outer and inner 2D loops.

        outer_2d and inner_2d must have identical length N and go CCW in (u, v) plane.
        Produces front annular cap + outer/inner reveal walls (and optional back cap).
        """
        n = len(outer_2d)
        assert len(inner_2d) == n and n >= 3
        cx, cy, cz = center

        def to_3d(u, v, w):
            if axis == 'x':
                return (cx + w, cy + v, cz + u)
            if axis == 'y':
                return (cx + u, cy + w, cz + v)
            return (cx + u, cy + v, cz + w)

        hw = depth * 0.5
        # Determine which side faces outward (+hw for positive center, -hw for negative)
        out_sign = 1.0
        if axis == 'x' and cx < 0:
            out_sign = -1.0
        elif axis == 'z' and cz < 0:
            out_sign = -1.0

        pts = (
            [to_3d(u, v, -hw) for u, v in outer_2d] +
            [to_3d(u, v, -hw) for u, v in inner_2d] +
            [to_3d(u, v, +hw) for u, v in outer_2d] +
            [to_3d(u, v, +hw) for u, v in inner_2d]
        )
        p_o0 = Vector(xyz(*pts[2 * n]))
        p_o1 = Vector(xyz(*pts[2 * n + 1]))
        p_i0 = Vector(xyz(*pts[3 * n]))
        fn = (p_o1 - p_o0).cross(p_i0 - p_o0)
        w_dir = Vector(xyz(*to_3d(0, 0, 1))) - Vector(xyz(*to_3d(0, 0, 0)))
        flip = fn.dot(w_dir) < 0

        faces = []
        for i in range(n):
            k = (i + 1) % n
            o0m, o1m = i, k
            i0m, i1m = n + i, n + k
            o0p, o1p = 2 * n + i, 2 * n + k
            i0p, i1p = 3 * n + i, 3 * n + k
            q_pos = [o0p, o1p, i1p, i0p]
            q_neg = [o1m, o0m, i0m, i1m]
            q_out = [o0m, o1m, o1p, o0p]
            q_in = [i1m, i0m, i0p, i1p]
            if flip:
                q_pos.reverse()
                q_neg.reverse()
                q_out.reverse()
                q_in.reverse()
            if out_sign >= 0 or cap_back:
                faces.append(q_pos)
            if out_sign < 0 or cap_back:
                faces.append(q_neg)
            faces.extend([q_out, q_in])
        self._add_oriented(mat, pts, faces, smooth=smooth, lights=lights)

    def rounded_loop_2d(self, w, h, r_bot, r_top, n_arc=3):
        """Return CCW 2D loop centred horizontally at u=0, vertically v in [0, h]."""
        hw = w * 0.5
        rb = min(r_bot, hw * 0.92, h * 0.46)
        rt = min(r_top, hw * 0.92, h * 0.48)
        pts = []
        # Bottom-right, top-right, top-left, bottom-left corners
        specs = [
            (hw - rb, rb, rb, -math.pi * 0.5, 0.0),
            (hw - rt, h - rt, rt, 0.0, math.pi * 0.5),
            (-(hw - rt), h - rt, rt, math.pi * 0.5, math.pi),
            (-(hw - rb), rb, rb, math.pi, 1.5 * math.pi),
        ]
        for cx, cy, rad, a0, a1 in specs:
            if rad <= 0.05:
                for _ in range(n_arc + 1):
                    pts.append((cx, cy))
            else:
                for i in range(n_arc + 1):
                    a = a0 + (a1 - a0) * i / n_arc
                    pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
        # Deduplicate adjacent identical points? Keep constant length when paired!
        return pts

    def arched_loop_2d(self, w, h, arch_rise, n_arch=7):
        """Return CCW 2D loop: flat bottom v=0, straight sides, smooth elliptical arch to v=h."""
        hw = w * 0.5
        y_spring = h - arch_rise
        pts = [(hw, 0.0)]
        for i in range(n_arch + 1):
            a = math.pi * i / n_arch
            pts.append((hw * math.cos(a), y_spring + arch_rise * math.sin(a)))
        pts.append((-hw, 0.0))
        return pts

    def arched_frame(self, mat, cx, y0, cz, w, h, depth, axis='x',
                     arch_rise=6.5, bar=2.4, n_arch=7, smooth=False, lights=False):
        """Genuine curved arched hollow frame with real recessed depth."""
        outer = self.arched_loop_2d(w, h, arch_rise, n_arch=n_arch)
        inner = self.arched_loop_2d(
            max(2.0, w - 2.0 * bar),
            max(2.0, h - 2.0 * bar),
            max(1.0, arch_rise - bar * 0.72),
            n_arch=n_arch,
        )
        inner = [(u, v + bar) for u, v in inner]
        self.hollow_frame_2d(mat, (cx, y0, cz), outer, inner, depth,
                             axis=axis, smooth=smooth, lights=lights)

    def arched_spandrel(self, mat, cx, y0, cz, w, h, depth, axis='x',
                        arch_rise=6.5, top_pad=3.2, n_arch=7, smooth=False):
        """Solid curved arch spandrel filling the wall corners above an arched window/door."""
        hw = w * 0.5
        y_spring = h - arch_rise
        y_top = h + top_pad
        # Left spandrel & right spandrel as clean convex-ish polygons along the arch
        half_n = n_arch // 2
        for side in (-1, 1):
            prof = []
            for i in range(half_n + 1):
                t = i / half_n  # 0 at side wall, 1 at crown
                a = t * (math.pi * 0.5)
                u = side * hw * math.cos(a)
                v = y_spring + arch_rise * math.sin(a)
                prof.append((u, v))
            prof.append((0.0, y_top))
            prof.append((side * hw, y_top))
            self.prism(mat, (cx, y0, cz), prof, depth, axis=axis, smooth=smooth)

    def rounded_window_frame(self, mat, cx, y0, cz, w, h, depth, axis='x',
                             r=4.2, bar=2.0, n_arc=2, smooth=False, lights=False):
        """Genuine rounded-corner hollow window frame with real recessed depth."""
        outer = self.rounded_loop_2d(w, h, r, r, n_arc=n_arc)
        inner = self.rounded_loop_2d(
            max(2.0, w - 2.0 * bar),
            max(2.0, h - 2.0 * bar),
            max(0.8, r - bar * 0.68),
            max(0.8, r - bar * 0.68),
            n_arc=n_arc,
        )
        inner = [(u, v + bar) for u, v in inner]
        self.hollow_frame_2d(mat, (cx, y0, cz), outer, inner, depth,
                             axis=axis, smooth=smooth, lights=lights)

    def rounded_rect_2d(self, hw, hd, r, n_arc=3, end_bow=0.0):
        """2D (x, z) closed plan-view outline with soft corners and optional end bow."""
        r = min(r, hw * 0.95, hd * 0.95)
        pts = []
        corners = [
            (hw - r, hd - r, 0.0, math.pi / 2.0),
            (-(hw - r), hd - r, math.pi / 2.0, math.pi),
            (-(hw - r), -(hd - r), math.pi, 1.5 * math.pi),
            (hw - r, -(hd - r), 1.5 * math.pi, 2.0 * math.pi),
        ]
        for cx, cz, a0, a1 in corners:
            for i in range(n_arc + 1):
                a = a0 + (a1 - a0) * i / n_arc
                x = cx + r * math.cos(a)
                z = cz + r * math.sin(a)
                if end_bow > 0.0 and abs(z) > hd - r * 1.15:
                    nx = min(1.0, abs(x) / max(1.0, hw))
                    bow = end_bow * math.cos(nx * math.pi * 0.5) ** 1.35
                    z += math.copysign(bow, z)
                pts.append((x, z))
        return pts

    def plan_band(self, mat, outline_xz, y0, y1, scale_bot=1.0, scale_top=1.0,
                  smooth=True, lights=False, cap_start=True, cap_end=True):
        r0 = [(x * scale_bot, y0, z * scale_bot) for x, z in outline_xz]
        r1 = [(x * scale_top, y1, z * scale_top) for x, z in outline_xz]
        self.loft(mat, [r0, r1], smooth=smooth, cap_start=cap_start, cap_end=cap_end, lights=lights)

    def plan_profile(self, mat, outline_xz, y_scales, smooth=True, lights=False):
        """Loft a plan outline through multiple (y, sx, sz) rings for curved tumblehome."""
        rings = [[(x * sx, y, z * sz) for x, z in outline_xz] for y, sx, sz in y_scales]
        self.loft(mat, rings, smooth=smooth, lights=lights)

    def domed_roof(self, mat, outline_xz, y_eave, rise, thick=3.2, steps=5,
                   smooth=True):
        """Build a clean domed/barrelled roof matching any rounded/bowed plan outline."""
        rings = [
            [(x * 0.90, y_eave + 0.1, z * 0.93) for x, z in outline_xz],
            [(x, y_eave + 0.1, z) for x, z in outline_xz],
            [(x, y_eave + thick * 0.55, z) for x, z in outline_xz],
        ]
        for s in range(1, steps + 1):
            t = s / steps
            sx = max(0.06, 1.0 - t * 0.94)
            sz = max(0.78, 1.0 - (t ** 2) * 0.15)
            h = rise * math.sin(t * math.pi * 0.5) ** 0.85
            rings.append([(x * sx, y_eave + thick * 0.55 + h, z * sz) for x, z in outline_xz])
        self.loft(mat, rings, smooth=smooth)


# =============================================================================
# 1. BRAMBLE MK II — SINGLE GARDEN TRAM (DEEP PETROL BLUE-TEAL + IVORY + BRASS)
# =============================================================================

def make_bramble_materials():
    # Note: fleet.js multiplies main shell material by 0.71x, so we keep tones luminous & rich.
    return {
        'b_teal': make_painter_material(
            'b_teal', '236c79', '103b46', '3c8f9c',
            special='teal_enamel', ao_dist=0.022, ao_strength=0.66,
            zenith_lift=0.16, edge_lift=0.16),
        'b_copper': make_painter_material(
            'b_copper', 'b4663c', '6d371e', 'da945d',
            special='copper_patina', ao_dist=0.025, ao_strength=0.68,
            zenith_lift=0.16, edge_lift=0.18),
        'b_cream_plank': make_painter_material(
            'b_cream_plank', 'f4e5be', 'caa872', 'fff7dc',
            special='wood_planks', ao_dist=0.020, ao_strength=0.60),
        'b_cream': make_painter_material(
            'b_cream', 'f6e7c2', 'cca973', 'fff8e0',
            ao_dist=0.018, ao_strength=0.58, edge_lift=0.10),
        'b_brass': make_painter_material(
            'b_brass', 'e5aa42', '96631f', 'ffe58f',
            ao_dist=0.016, ao_strength=0.52, zenith_lift=0.22, edge_lift=0.24),
        'b_bronze': make_painter_material(
            'b_bronze', '6d4930', '3c2518', '9c6c48',
            ao_dist=0.020, ao_strength=0.68, edge_lift=0.14),
        'b_underframe': make_painter_material(
            'b_underframe', '2e2b30', '18161b', '4b474f',
            ao_dist=0.024, ao_strength=0.78, zenith_lift=0.04, nadir_dim=0.35),
        'b_cedar': make_painter_material(
            'b_cedar', 'a86336', '66361b', 'd18b58',
            ao_dist=0.020, ao_strength=0.66, edge_lift=0.12),
        'b_walnut': make_painter_material(
            'b_walnut', '573422', '2c1910', '7d5038',
            ao_dist=0.022, ao_strength=0.72),
        'b_curtain': make_painter_material(
            'b_curtain', 'f6e7c4', 'cab082', 'fff8e4',
            ao_dist=0.016, ao_strength=0.60),
        'b_glass': make_painter_material(
            'b_glass', '648894', '395460', 'cde2e4',
            special='glass_bramble', ao_dist=0.016, ao_strength=0.45,
            zenith_lift=0.08, edge_lift=0.05),
        'b_interior': make_painter_material(
            'b_interior', '4b3428', '281a14', '735340',
            ao_dist=0.025, ao_strength=0.75),
        'b_navy_case': make_painter_material(
            'b_navy_case', '253e5e', '142236', '41628a',
            ao_dist=0.018, ao_strength=0.66, edge_lift=0.16),
        'b_slate_case': make_painter_material(
            'b_slate_case', '466b8c', '264059', '6d94b8',
            ao_dist=0.018, ao_strength=0.64, edge_lift=0.16),
        'b_leather': make_painter_material(
            'b_leather', '8e4d29', '522815', 'ba6f45',
            ao_dist=0.016, ao_strength=0.66, edge_lift=0.14),
        'b_foliage': make_painter_material(
            'b_foliage', '4c7d3c', '294a22', '86b34d',
            ao_dist=0.014, ao_strength=0.64, noise_scale=80.0),
        'b_marigold_gold': make_painter_material(
            'b_marigold_gold', 'f8be2c', 'c97c14', 'ffea80',
            ao_dist=0.010, ao_strength=0.42, zenith_lift=0.18),
        'b_marigold_orange': make_painter_material(
            'b_marigold_orange', 'ec7026', 'a63d12', 'ffa24d',
            ao_dist=0.010, ao_strength=0.42, zenith_lift=0.16),
        'b_flower_white': make_painter_material(
            'b_flower_white', 'fff8e6', 'd9ccb0', 'ffffff',
            ao_dist=0.010, ao_strength=0.35),
        # Unlit glowing accents (BrambleLights)
        'b_lamp_warm': make_painter_material(
            'b_lamp_warm', 'ffdc72', 'f5a934', 'fffbe0', is_light=True),
        'b_sconce_glow': make_painter_material(
            'b_sconce_glow', 'ffcc5c', 'e08c28', 'fff4c2',
            special='window_glow', is_light=True),
    }


def _bramble_skirt_y(x, z):
    """Smooth sculpted bottom profile Y(x, z) for Bramble's integral scalloped apron.

    - Main body datum is Y=50.
    - Scalloped front & rear aprons sweep gracefully down to Y=41.0 mm under the cheeks,
      dipping slightly at the central coupling pocket while staying strictly >= 47.2 mm
      over the original sculpting guides. verify_shell_geometry checks the runtime axle stations.
    """
    az = abs(z)
    ax = abs(x)
    # Keep the baked sill profile independent of the revised wheelbase.
    d_wheel = abs(az - 43.0)
    if ax > 31.5 and d_wheel < 25.0:
        return 47.5
    # End scalloped aprons (|Z| > 72): continuous curve sweeping down toward bow/stern cheeks
    if az >= 72.0:
        t = min(1.0, (az - 72.0) / 36.0)  # 0 near wheel cutaway -> 1 toward nose/stern
        s = t * t * (3.0 - 2.0 * t)
        # Gentle smile/scallop across the nose: lowest around |X|=26..40, slight arch at centre pocket
        nx = min(1.0, ax / 52.0)
        scallop = 41.2 + 2.8 * (1.0 - math.sin(nx * math.pi)) ** 1.6 if az > 108.0 else 41.8
        return 47.5 * (1.0 - s) + scallop * s
    # Mid-body between axles (|Z| < 18): shaped teal sill dipping to 44.5 mm
    if az <= 17.5:
        t = 1.0 - az / 17.5
        s = t * t * (3.0 - 2.0 * t)
        return 47.5 - 3.0 * s
    # Smooth transition across wheel cutaway edges (17.5..25 and 67..72)
    return 47.5


def build_bramble():
    b = ShellBuilder('Bramble')

    # --- 1. Passenger floor datum (Y = 50.0 mm) & shadowed recessed upper underframe ---
    floor_out = b.rounded_rect_2d(50.2, 121.0, 20.0, n_arc=2, end_bow=10.5)
    b.plan_band('b_walnut', floor_out, 50.0, 54.6)

    # Recessed shadowed dark underframe spine & mid-chassis belly (strictly inside |X|<=30.5 so 100% wheel-clear!)
    b.box('b_underframe', 0.0, 45.8, 0.0, 58.0, 8.4, 224.0, chamfer=4.0)
    b.box('b_underframe', 0.0, 45.6, 0.0, 70.0, 8.0, 30.0)

    # --- 2. Integral Scalloped Petrol-Teal Apron & Continuous Lower Skin ---
    def _bramble_bow_arc(hw, hd, cr, bow, n_seg=8, sign=1.0):
        pts = []
        for i in range(n_seg + 1):
            a = math.pi * i / n_seg
            x = hw * math.cos(a)
            s = math.sin(a)
            z = sign * ((hd - cr) + cr * s + bow * (s ** 1.35))
            pts.append((x, z))
        return pts if sign > 0 else list(reversed(pts))

    def _bramble_perimeter(hw, hd, cr, bow):
        pts = _bramble_bow_arc(hw, hd, cr, bow, n_seg=8, sign=1.0)
        side_zs = [94, 72, 67, 43, 18, 0, -18, -43, -67, -72, -94]
        for z in side_zs:
            pts.append((-hw, float(z)))
        pts.extend(_bramble_bow_arc(hw, hd, cr, bow, n_seg=8, sign=-1.0))
        for z in reversed(side_zs):
            pts.append((hw, float(z)))
        return pts

    perim = _bramble_perimeter(53.0, 125.0, 22.0, 13.0)
    r_lip_in = [(x * 0.94, _bramble_skirt_y(x, z), z * 0.97) for x, z in perim]
    r_lip_out = [(x * 0.988, _bramble_skirt_y(x, z) + 0.8, z * 0.994) for x, z in perim]
    r_skirt_top = [(x * 1.0, 56.5, z * 1.0) for x, z in perim]
    b.loft('b_bronze', [r_lip_in, r_lip_out], smooth=True, cap_end=False)
    b.loft('b_teal', [r_lip_out, r_skirt_top], smooth=True, cap_start=False, cap_end=False)

    # Narrow copper/brass beaded trim hugging the sculpted lower edge (continuous line!)
    r_trim0 = [(x * 0.996, _bramble_skirt_y(x, z) + 0.9, z * 0.998) for x, z in perim]
    r_trim1 = [(x * 1.006, _bramble_skirt_y(x, z) + 2.3, z * 1.004) for x, z in perim]
    b.loft('b_brass', [r_trim0, r_trim1], smooth=True, cap_start=False, cap_end=False)

    # Recessed central coupling pockets under front & rear scalloped aprons
    for sign in (1, -1):
        b.box('b_underframe', 0.0, 45.2, sign * 135.8, 20.0, 7.6, 5.0)
        b.box('b_brass', 0.0, 49.4, sign * 137.4, 22.0, 1.3, 3.2)
        for sx in (-10.4, 10.4):
            b.box('b_brass', sx, 45.2, sign * 137.2, 1.4, 8.2, 3.0)

    # --- 3. Front Bowed Petrol-Teal Cab Apron (EXACT same bow curve as scalloped skirt -> ZERO seam!) ---
    front_arc = list(reversed(_bramble_bow_arc(53.0, 125.0, 22.0, 13.0, n_seg=8, sign=1.0)))
    front_poly = [(-53.0, 84.0)] + front_arc + [(53.0, 84.0)]
    b.plan_band('b_teal', front_poly, 56.0, 91.5, scale_bot=1.0, scale_top=1.0, smooth=True, cap_start=False)
    b.plan_band('b_brass', front_poly, 90.0, 92.2, scale_bot=1.008, scale_top=1.008, cap_start=False, cap_end=False)

    # Gently curved brass radiator grille below the headlamp (follows nose bow + dark curved recess!)
    back_r0 = []
    back_r1 = []
    g_top_pts = []
    g_bot_pts = []
    for i in range(5):
        t = -1.0 + 2.0 * i / 4.0
        gx = t * 18.2
        gz = 138.9 - (t * t) * 2.8
        gy_top = 67.6 - (t * t) * 2.1
        gy_bot = 56.6 + (t * t) * 1.4
        g_top_pts.append((gx, gy_top, gz))
        g_bot_pts.append((gx, gy_bot, gz))
        back_r0.append((gx, gy_bot + 0.6, gz - 0.6))
        back_r1.append((gx, gy_top - 0.6, gz - 0.6))
    # Curved dark backing plate cleanly proud of nose skin behind the brass bars
    b.loft('b_underframe', [
        [(p[0], p[1], p[2] - 1.8) for p in back_r0] + [(p[0], p[1], p[2] - 1.8) for p in reversed(back_r1)],
        back_r0 + list(reversed(back_r1)),
    ], smooth=False)
    b.tube('b_brass', g_top_pts, 1.05, n=4)
    b.tube('b_brass', g_bot_pts, 1.05, n=4)
    for sx in (-1, 1):
        b.box('b_brass', sx * 18.2, 61.7, 136.1, 1.8, 7.6, 1.8)
    for gx in (-13.6, -9.0, -4.5, 0.0, 4.5, 9.0, 13.6):
        t = gx / 18.2
        gz = 138.9 - (t * t) * 2.8
        y_hi = 67.2 - (t * t) * 1.9
        y_lo = 57.0 + (t * t) * 1.3
        b.box('b_brass', gx, (y_hi + y_lo) * 0.5, gz, 1.35, y_hi - y_lo, 1.6)

    # Large honey-coloured centred headlamp above grille (crisp bronze + brass bezel + glowing lens!)
    b.lathe('b_bronze', 0.0, 78.5, 135.8,
            [(0.0, 10.8), (3.6, 10.1)], axis='z', n=14)
    b.lathe('b_brass', 0.0, 78.5, 137.8,
            [(0.0, 9.8), (2.2, 8.6)], axis='z', n=14)
    b.lathe('b_lamp_warm', 0.0, 78.5, 139.1,
            [(0.0, 7.3), (1.1, 5.8), (1.9, 2.2)], axis='z', n=14, lights=True)

    # Two small warm marker lamps flanking the bowed front cheeks
    for s in (-1, 1):
        mx, my, mz = s * 31.2, 68.0, 131.8
        b.lathe('b_bronze', mx, my, mz - 0.8,
                [(0.0, 5.2), (2.4, 4.6)], axis='z', n=10)
        b.lathe('b_lamp_warm', mx, my, mz + 1.2,
                [(0.0, 3.6), (1.1, 1.8)], axis='z', n=10, lights=True)

    # --- 4. Rear Bowed Petrol-Teal Apron (EXACT same bow curve as scalloped skirt -> ZERO seam!) ---
    rear_arc = list(reversed(_bramble_bow_arc(53.0, 125.0, 22.0, 13.0, n_seg=8, sign=-1.0)))
    rear_poly = [(53.0, -106.0)] + rear_arc + [(-53.0, -106.0)]
    b.plan_band('b_teal', rear_poly, 56.0, 91.5, scale_bot=1.0, scale_top=1.0, smooth=True, cap_start=False)
    b.plan_band('b_brass', rear_poly, 90.0, 92.2, scale_bot=1.008, scale_top=1.008, cap_start=False, cap_end=False)
    for s in (-1, 1):
        b.lathe('b_bronze', s * 28.0, 71.0, -132.5,
                [(0.0, 4.6), (-2.0, 4.0)], axis='z', n=8)
        b.lathe('b_lamp_warm', s * 28.0, 71.0, -134.1,
                [(0.0, 3.0), (-0.8, 1.5)], axis='z', n=8, lights=True)

    # --- 5. Main Cabin Lower Warm Ivory Vertical Panelling (Z = -106 .. +54 mm) ---
    # Warm ivory vertical plank panels framed by petrol-teal borders & fine worn brass edging
    b.box('b_cream_plank', 0.0, 74.0, -26.0, 103.6, 35.0, 160.0)
    for s in (-1, 1):
        # Petrol-teal lower and upper panel frame bands + fine worn brass inner edging
        b.box('b_teal', s * 52.3, 58.6, -26.0, 2.2, 4.8, 161.0)
        b.box('b_brass', s * 53.0, 61.1, -26.0, 1.5, 1.3, 156.0)
        b.box('b_teal', s * 52.3, 89.2, -26.0, 2.2, 4.4, 161.0)
        b.box('b_brass', s * 53.0, 91.2, -26.0, 1.7, 1.8, 161.5)
        b.box('b_brass', s * 53.0, 86.9, -26.0, 1.5, 1.2, 156.0)
        # End corner vertical teal stiles with brass beading
        for pz in (51.8, -104.2):
            b.box('b_teal', s * 52.4, 74.0, pz, 2.5, 35.2, 5.4)
            b.box('b_brass', s * 53.2, 74.0, pz, 1.2, 32.0, 1.4)

    # --- 6. Recessed Open Entrance (Z = +54 .. +84 mm, centre Z = +69 mm, BOTH sides) ---
    # Warm cedar/walnut bulkheads framing the open vestibule
    b.box('b_cedar', 0.0, 93.0, 52.6, 94.0, 78.0, 3.2)
    b.box('b_cedar', 0.0, 93.0, 85.4, 94.0, 78.0, 3.2)
    # Inset timber steps seated into the shaped sill (Y=47.4..52.0 -> wheel-clear above Y=46!)
    for s in (-1, 1):
        b.box('b_walnut', s * 49.5, 49.2, 69.0, 7.6, 3.6, 29.0)
        b.box('b_cedar', s * 46.5, 52.2, 69.0, 9.0, 2.8, 28.0)
        b.box('b_brass', s * 53.0, 48.0, 69.0, 1.2, 1.4, 29.4)
    # Slatted timber bench inside the open entryway (warm, uncluttered!)
    b.box('b_walnut', 0.0, 63.0, 69.0, 46.0, 17.5, 23.0)
    b.box('b_cedar', 0.0, 72.5, 69.0, 50.0, 3.0, 25.0, chamfer=1.0)
    b.box('b_cedar', 0.0, 85.0, 69.0, 7.6, 23.0, 23.0, chamfer=0.9)
    for ry in (78.0, 86.0, 94.0):
        b.box('b_walnut', 0.0, ry, 69.0, 9.2, 1.5, 21.5)
    # Warm glowing interior amber sconces on foyer bulkhead (NO hanging doorway lamps!)
    for s in (-1, 1):
        b.box('b_brass', s * 25.0, 111.0, 55.2, 4.6, 4.6, 2.4)
        b.dome_ball('b_lamp_warm', s * 25.0, 113.5, 57.6, 3.6, 4.8, 3.6, n=6, m=2, lights=True)
        # Cream jambs + genuine curved arched doorway header
        b.box('b_cream', s * 52.0, 91.5, 53.2, 3.8, 76.0, 4.4)
        b.box('b_cream', s * 52.0, 91.5, 84.8, 3.8, 76.0, 4.4)
        b.arched_spandrel('b_teal', s * 52.2, 54.0, 69.0, 31.6, 75.5, 3.4,
                          axis='x', arch_rise=8.0, top_pad=3.2, n_arch=6)
        b.arched_frame('b_brass', s * 52.8, 53.0, 69.0, 31.2, 76.5, 2.4,
                       axis='x', arch_rise=7.8, bar=1.6, n_arch=6)
        # Rounded brass grab rails flanking the open entrance
        for gz in (52.0, 86.0):
            b.tube('b_brass', [
                (s * 52.2, 62.0, gz),
                (s * 56.4, 64.0, gz),
                (s * 56.4, 102.5, gz),
                (s * 52.2, 104.5, gz),
            ], 1.4, n=4)

    # --- 7. Four Broad, Genuinely Arched Passenger Windows per Side (Z = -106 .. +52 mm) ---
    b.box('b_interior', 0.0, 112.0, -27.0, 87.0, 40.0, 154.0)
    win_centers = [31.5, -8.0, -47.5, -87.0]
    win_w = 32.5
    win_y0 = 92.2
    win_h = 36.8
    win_arch = 7.2

    for s in (-1, 1):
        # Terminate cream pilasters cleanly at Y=130.5 under the continuous teal frieze!
        for pz in (50.8, 11.75, -27.75, -67.25, -105.5):
            b.box('b_cream', s * 51.6, 111.0, pz, 4.2, 38.6, 7.4)
            b.box('b_brass', s * 53.2, 111.0, pz, 1.0, 35.0, 1.2)

        for wz in win_centers:
            b.box('b_cedar', s * 46.8, win_y0 + 3.8, wz, 2.4, 6.2, win_w - 3.0)
            b.box('b_glass', s * 46.2, win_y0 + 18.0, wz, 1.4, win_h - 4.0, win_w - 2.4)
            # Round glowing amber sconce globe mounted on tiny bronze stem inside upper arch!
            b.box('b_bronze', s * 47.4, win_y0 + 27.6, wz, 1.6, 2.2, 2.6)
            b.lathe('b_sconce_glow', s * 47.2, win_y0 + 24.4, wz,
                    [(0.0, 2.8), (1.8, 2.0)], axis='x', n=7, lights=True)

            # Tied cream curtains flanking each window with graceful hourglass drape + gold tie-backs
            for side in (-1, 1):
                c_prof = [
                    (side * 15.2, win_y0 + 0.5),
                    (side * 9.8, win_y0 + 0.5),
                    (side * 12.6, win_y0 + 13.5),
                    (side * 8.4, win_y0 + 28.5),
                    (side * 15.2, win_y0 + 31.5),
                ]
                b.prism('b_curtain', (s * 49.0, 0.0, wz), c_prof, 2.2, axis='x')
                b.box('b_brass', s * 49.8, win_y0 + 13.5, wz + side * 11.4, 1.6, 1.8, 5.4)
            # Arched scalloped curtain pelmet tucked just under the curved arch!
            pelm_pts = [
                (14.5, win_y0 + 28.8), (7.5, win_y0 + 33.4), (0.0, win_y0 + 34.8),
                (-7.5, win_y0 + 33.4), (-14.5, win_y0 + 28.8),
                (-14.0, win_y0 + 25.4), (0.0, win_y0 + 30.8), (14.0, win_y0 + 25.4),
            ]
            b.prism('b_curtain', (s * 49.4, 0.0, wz), pelm_pts, 2.0, axis='x')

            # Genuine curved teal spandrel above arch + sculpted cream arched frame!
            b.arched_spandrel('b_teal', s * 52.2, win_y0, wz, win_w + 1.4, win_h, 3.6,
                              axis='x', arch_rise=win_arch, top_pad=2.2, n_arch=4)
            b.arched_frame('b_cream', s * 52.0, win_y0, wz, win_w + 1.8, win_h + 0.6, 3.4,
                           axis='x', arch_rise=win_arch, bar=2.1, n_arch=6)
            b.box('b_cream', s * 52.6, win_y0, wz, 3.2, 2.0, win_w + 2.4)

    # --- 8. Two Lush Exterior Marigold Flower Boxes per Flank (X <= +-59.0 mm) ---
    for s in (-1, 1):
        for fz in (11.8, -67.2):
            box_rings = [
                [(s * 52.2, 80.8, fz - 17.5), (s * 56.6, 80.8, fz - 17.5),
                 (s * 56.6, 80.8, fz + 17.5), (s * 52.2, 80.8, fz + 17.5)],
                [(s * 52.2, 89.6, fz - 19.6), (s * 58.2, 89.6, fz - 19.6),
                 (s * 58.2, 89.6, fz + 19.6), (s * 52.2, 89.6, fz + 19.6)],
            ]
            b.loft('b_cedar', box_rings, smooth=False)
            b.box('b_walnut', s * 55.4, 90.0, fz, 6.4, 1.5, 40.0)
            for bz in (-13.0, 13.0):
                b.box('b_bronze', s * 54.4, 79.6, fz + bz, 4.0, 3.2, 2.0)
            # Soft rounded mossy foliage cushion (plump flat-crowned pillows, zero pointy cones!)
            for dz, dy, dx, rz in ((-9.2, 91.4, 55.5, 10.6), (9.2, 91.4, 55.5, 10.6)):
                b.lathe('b_foliage', s * dx, dy, fz + dz,
                        [(-1.2, 0.72), (0.6, 1.0), (2.4, 0.62)], axis='y', n=6, sx=3.4, sz=rz, cap_start=False)
            # Plump rounded marigold blossom clusters + small white blossom accents!
            blooms = [
                (-13.2, 94.6, 56.0, 2.8, 2.4, 'b_marigold_gold'),
                (-6.8, 96.2, 55.6, 3.2, 2.7, 'b_marigold_orange'),
                (-1.6, 94.0, 57.0, 1.9, 1.7, 'b_flower_white'),
                (3.4, 96.6, 55.8, 3.3, 2.8, 'b_marigold_gold'),
                (9.8, 95.0, 56.2, 2.9, 2.5, 'b_marigold_orange'),
                (14.0, 94.0, 56.8, 1.8, 1.6, 'b_flower_white'),
            ]
            for dz, by, bx, br, bry, bmat in blooms:
                b.lathe(bmat, s * bx, by, fz + dz,
                        [(-bry * 0.6, 0.60), (0.0, 1.0), (bry * 0.75, 0.58)],
                        axis='y', n=6, sx=br * 0.85, sz=br, cap_start=False)
            for tz, drop in ((-14.8, 13.5), (14.4, 14.5)):
                b.tube('b_foliage', [
                    (s * 56.2, 90.2, fz + tz),
                    (s * 57.8, 90.2 - drop * 0.5, fz + tz + 0.9),
                    (s * 57.0, 90.2 - drop, fz + tz + 0.3),
                ], 1.15, n=4, end_r=0.45)

    # --- 9. Bowed Front Observation Cab: 3 Arched Front Panes + 2 Side Cab Panes ---
    # Tucked interior core (width 54 mm -> NEVER pokes through angled corner windows!)
    b.box('b_interior', 0.0, 111.5, 99.0, 54.0, 37.5, 18.0)
    b.box('b_walnut', 0.0, 95.5, 111.5, 50.0, 7.2, 13.0)
    b.box('b_glass', 0.0, 111.5, 129.6, 36.0, 34.5, 2.0)
    b.arched_spandrel('b_teal', 0.0, 92.5, 134.0, 37.0, 36.5, 3.6,
                      axis='z', arch_rise=6.5, top_pad=2.5, n_arch=6)
    b.arched_frame('b_cream', 0.0, 92.5, 134.3, 37.5, 36.8, 3.2,
                   axis='z', arch_rise=6.5, bar=2.0, n_arch=6)

    for s in (-1, 1):
        # Corner angled glass reaching cleanly from waist sill (Y=91.2) up behind arched spandrel!
        ang_prof = [(s * 19.0, 130.0), (s * 46.2, 115.5), (s * 44.6, 113.4), (s * 17.8, 127.8)]
        b.plan_band('b_glass', ang_prof, 91.2, 130.5, smooth=False)
        # Solid teal spandrel strip closing the top above the angled corner arch cleanly to Y=131.5!
        arch_pts = []
        sp_top = []
        for i in range(5):
            t = i / 4.0
            a = t * math.pi
            px = s * (19.5 + 27.5 * t)
            pz = 133.5 - 17.5 * t
            py = 123.5 + 5.6 * math.sin(a)
            arch_pts.append((px, py, pz))
            sp_top.append((px, 131.6, pz))
        b.tube('b_cream', arch_pts, 1.9, n=4)
        # Seamless teal spandrel band between arch_pts and frieze bottom (Y=131.6)
        b.loft('b_teal', [
            [(p[0] * 0.96, p[1], p[2] * 0.985) for p in arch_pts] + [(p[0] * 0.96, p[1], p[2] * 0.985) for p in reversed(sp_top)],
            arch_pts + list(reversed(sp_top)),
        ], smooth=False)
        side_cab = [(s * 46.2, 115.5), (s * 50.6, 86.0), (s * 48.6, 86.0), (s * 44.2, 114.2)]
        b.plan_band('b_glass', side_cab, 94.0, 130.0, smooth=False)
        b.arched_spandrel('b_teal', s * 51.0, 92.5, 100.5, 29.0, 36.0, 3.2,
                          axis='x', arch_rise=6.0, top_pad=2.5, n_arch=4)
        b.arched_frame('b_cream', s * 51.2, 92.5, 100.5, 29.2, 36.2, 3.0,
                       axis='x', arch_rise=6.0, bar=1.9, n_arch=4)
        b.cyl('b_cream', s * 19.5, 111.5, 134.0, 2.4, 38.6, 2.4, axis='y', n=5)
        b.cyl('b_cream', s * 46.8, 111.5, 116.0, 2.7, 38.6, 2.7, axis='y', n=5)
        b.dome_ball('b_lamp_warm', s * 24.0, 121.0, 112.0, 3.4, 4.4, 3.4, n=6, m=2, lights=True)

    for lx in (-9.0, 8.0):
        b.tube('b_brass', [(lx, 96.5, 114.0), (lx + 1.0, 106.5, 118.5)], 0.95, n=4)
        b.dome_ball('b_brass', lx + 1.0, 107.6, 118.8, 1.7, 1.7, 1.7, n=5, m=2)

    # --- 10. Rear Bowed Observation End (3 Arched Panes, NO Hanging Rear Lanterns!) ---
    # Tucked interior core (width 52 mm -> ZERO poke-through on rear angled windows!)
    b.box('b_interior', 0.0, 111.5, -112.0, 52.0, 37.5, 14.0)
    b.box('b_glass', 0.0, 111.5, -129.6, 36.0, 34.5, 2.0)
    b.dome_ball('b_sconce_glow', 0.0, 121.5, -124.5, 3.8, 4.6, 3.0, n=6, m=2, lights=True)
    b.arched_spandrel('b_teal', 0.0, 92.5, -134.0, 37.0, 36.5, 3.6,
                      axis='z', arch_rise=6.5, top_pad=2.5, n_arch=6)
    b.arched_frame('b_cream', 0.0, 92.5, -134.3, 37.5, 36.8, 3.2,
                   axis='z', arch_rise=6.5, bar=2.0, n_arch=6)
    for s in (-1, 1):
        ang_r = [(s * 19.0, -130.0), (s * 46.2, -115.5), (s * 44.6, -113.4), (s * 17.8, -127.8)]
        b.plan_band('b_glass', ang_r, 91.2, 130.5, smooth=False)
        side_r = [(s * 46.2, -115.5), (s * 50.6, -104.5), (s * 48.6, -104.5), (s * 44.2, -114.2)]
        b.plan_band('b_glass', side_r, 91.2, 130.0, smooth=False)
        arch_r = []
        sp_top_r = []
        for i in range(5):
            t = i / 4.0
            a = t * math.pi
            px = s * (19.5 + 27.5 * t)
            pz = -(133.5 - 17.5 * t)
            py = 123.5 + 5.6 * math.sin(a)
            arch_r.append((px, py, pz))
            sp_top_r.append((px, 131.6, pz))
        b.tube('b_cream', arch_r, 1.9, n=4)
        b.loft('b_teal', [
            [(p[0] * 0.96, p[1], p[2] * 0.985) for p in arch_r] + [(p[0] * 0.96, p[1], p[2] * 0.985) for p in reversed(sp_top_r)],
            arch_r + list(reversed(sp_top_r)),
        ], smooth=False)
        b.cyl('b_cream', s * 19.5, 111.5, -134.0, 2.4, 38.6, 2.4, axis='y', n=5)
        b.cyl('b_cream', s * 46.8, 111.5, -116.0, 2.7, 38.6, 2.7, axis='y', n=5)

    # --- 11. Upper Petrol-Teal Frieze with Brass Edging & Low Weathered Copper Roof ---
    frieze_out = b.rounded_rect_2d(53.2, 124.5, 21.5, n_arc=3, end_bow=12.6)
    b.plan_band('b_teal', frieze_out, 130.5, 140.4, cap_end=False)
    b.plan_band('b_brass', frieze_out, 130.2, 131.8, scale_bot=1.008, scale_top=1.008, cap_start=False, cap_end=False)
    b.plan_band('b_brass', frieze_out, 138.8, 140.5, scale_bot=1.012, scale_top=1.012, cap_start=False, cap_end=False)

    roof_out = b.rounded_rect_2d(57.2, 126.5, 22.8, n_arc=3, end_bow=13.2)
    rings = [
        [(x * 0.90, 139.8, z * 0.93) for x, z in roof_out],
        [(x, 140.2, z) for x, z in roof_out],
        [(x * 0.84, 148.6, z * 0.95) for x, z in roof_out],
        [(x * 0.50, 154.0, z * 0.87) for x, z in roof_out],
        [(x * 0.22, 154.0, z * 0.78) for x, z in roof_out],
    ]
    b.loft('b_copper', rings, smooth=True)
    b.plan_band('b_bronze', roof_out, 139.6, 141.6, scale_bot=1.005, scale_top=1.005, cap_start=False, cap_end=False)

    # Thin standing copper roof seams tracing cleanly across the curved roof (middle |Z|<=28 clear!)
    for rz in (-92.0, -48.0, 42.0, 86.0):
        seam_pts = [
            (-54.5, 142.8, rz),
            (-41.5, 151.0, rz),
            (0.0, 154.3, rz),
            (41.5, 151.0, rz),
            (54.5, 142.8, rz),
        ]
        b.tube('b_bronze', seam_pts, 0.70, n=4)

    # --- 12. EXACTLY TWO Front Corner Hanging Lanterns (dark aged-bronze caps + honey glass!) ---
    for sx in (-1, 1):
        lx = sx * 54.8
        lz = 132.0
        b.tube('b_bronze', [
            (sx * 48.0, 138.2, 122.0),
            (sx * 54.5, 139.0, 128.0),
            (lx, 138.5, lz),
            (lx, 134.8, lz),
        ], 1.1, n=4)
        b.lathe('b_bronze', lx, 130.6, lz,
                [(0.0, 4.2), (3.8, 1.4), (4.6, 0.7)], axis='y', n=6, smooth=False)
        b.lathe('b_lamp_warm', lx, 123.4, lz,
                [(0.0, 2.5), (7.2, 3.6)], axis='y', n=6, smooth=False, lights=True)
        b.lathe('b_bronze', lx, 120.6, lz,
                [(0.0, 0.6), (2.8, 2.8)], axis='y', n=6, smooth=False)

    # --- 13. Short Front Chimney Over Driver (X=0, Z=+114, top Y=169.0 mm) ---
    b.lathe('b_copper', 0.0, 151.0, 114.0, [
        (0.0, 9.8),
        (2.4, 7.2),
        (12.2, 5.8),
        (15.6, 7.8),
        (17.6, 7.8),
        (18.0, 6.2),
    ], axis='y', n=10)
    b.cyl('b_brass', 0.0, 165.0, 114.0, 6.8, 2.0, 6.8, axis='y', n=10)
    b.cyl('b_brass', 0.0, 153.8, 114.0, 8.2, 1.6, 7.4, axis='y', n=10)
    b.cyl('b_underframe', 0.0, 168.5, 114.0, 5.2, 0.9, 5.2, axis='y', n=8)

    # --- 14. Rear Third Low Brass Luggage Rail & 5 Varied Blue/Navy Cases (Z = -34..-112) ---
    rack_pts = [
        (-28.0, 157.8, -36.0),
        (28.0, 157.8, -36.0),
        (28.0, 157.8, -112.0),
        (-28.0, 157.8, -112.0),
        (-28.0, 157.8, -36.0),
    ]
    b.tube('b_brass', rack_pts, 1.0, n=4)
    for rx in (-28.0, 28.0):
        for rz in (-36.0, -74.0, -112.0):
            b.cyl('b_brass', rx, 155.4, rz, 0.9, 5.8, 0.9, axis='y', n=4)

    def suitcase(mat, cx, y_base, cz, w, h, d, strap_axis='z', cham=0.0):
        b.box(mat, cx, y_base + h * 0.5, cz, w, h, d, chamfer=cham)
        if strap_axis == 'z':
            b.box('b_leather', cx, y_base + h + 0.9, cz, 2.0, 1.5, min(8.5, d * 0.4))
            for off in (-d * 0.28, d * 0.28):
                b.box('b_leather', cx, y_base + h * 0.5, cz + off, w + 0.9, h + 0.7, 1.8)
                b.box('b_brass', cx + w * 0.52, y_base + h * 0.55, cz + off, 0.8, 2.0, 2.2)
        else:
            b.box('b_leather', cx, y_base + h + 0.9, cz, min(8.5, w * 0.4), 1.5, 2.0)
            for off in (-w * 0.28, w * 0.28):
                b.box('b_leather', cx + off, y_base + h * 0.5, cz, 1.8, h + 0.7, d + 0.9)
                b.box('b_brass', cx + off, y_base + h * 0.55, cz + d * 0.52, 2.2, 2.0, 0.8)

    # Five varied blue & navy cases nestled low on rear third (max Y <= 167.2 mm!)
    suitcase('b_navy_case', -6.0, 153.2, -54.0, 32.0, 8.2, 29.0, strap_axis='z', cham=1.6)
    suitcase('b_slate_case', -5.0, 161.2, -55.0, 21.0, 5.2, 18.0, strap_axis='z')
    suitcase('b_slate_case', 15.0, 153.2, -57.0, 16.0, 7.6, 22.0, strap_axis='x')
    suitcase('b_slate_case', -8.0, 153.2, -80.0, 26.0, 7.8, 18.0, strap_axis='x')
    suitcase('b_navy_case', 4.0, 153.2, -100.0, 34.0, 11.2, 20.0, strap_axis='x', cham=1.6)

    return b


# =============================================================================
# 2 & 3. SUNSET LOCAL MK II — POWERED CAB & MATCHING TRAILER
# =============================================================================

def make_sunset_materials():
    # Note: fleet.js multiplies main shell material by 0.68x, so keep persimmon & ivory luminous!
    return {
        's_persimmon': make_painter_material(
            's_persimmon', 'e3592f', 'a6361b', 'f78654',
            special='persimmon_wear', ao_dist=0.022, ao_strength=0.64,
            zenith_lift=0.15, edge_lift=0.14),
        's_brow': make_painter_material(
            's_brow', 'dc4e28', '9c2f17', 'f27c4e',
            ao_dist=0.020, ao_strength=0.64, zenith_lift=0.14, edge_lift=0.14),
        's_cream': make_painter_material(
            's_cream', 'f7e4ba', 'cfb382', 'fff8e0',
            ao_dist=0.020, ao_strength=0.58, edge_lift=0.10),
        's_roof': make_painter_material(
            's_roof', '8c9194', '585d63', 'bab9b0',
            special='sunset_roof', ao_dist=0.024, ao_strength=0.66,
            zenith_lift=0.06, edge_lift=0.12),
        's_steel': make_painter_material(
            's_steel', '9ea49e', '636968', 'c9ccc6',
            ao_dist=0.018, ao_strength=0.60, zenith_lift=0.10, edge_lift=0.16),
        's_chin': make_painter_material(
            's_chin', '3d4e5e', '232d38', '617688',
            ao_dist=0.022, ao_strength=0.72, zenith_lift=0.08, edge_lift=0.16),
        's_underframe': make_painter_material(
            's_underframe', '2c323b', '171a20', '48515e',
            ao_dist=0.024, ao_strength=0.78, zenith_lift=0.04, nadir_dim=0.35),
        's_rubber': make_painter_material(
            's_rubber', '33373d', '1b1e23', '565b64',
            ao_dist=0.016, ao_strength=0.68, edge_lift=0.10),
        's_windscreen': make_painter_material(
            's_windscreen', '5a7a8a', '344a57', 'b8d4de',
            special='glass_golden', ao_dist=0.015, ao_strength=0.44,
            zenith_lift=0.08, edge_lift=0.05),
        's_seat': make_painter_material(
            's_seat', '56804d', '33502f', '7ba66e',
            ao_dist=0.015, ao_strength=0.60),
        's_interior_wall': make_painter_material(
            's_interior_wall', 'c4a478', '8f714c', 'e8cca0',
            special='sunset_window_back', ao_dist=0.018, ao_strength=0.55),
        's_deck_wood': make_painter_material(
            's_deck_wood', '8a8f92', '5a5f64', 'b4b3aa',
            special='sunset_roof', ao_dist=0.020, ao_strength=0.64),
        # Unlit glowing accents (SunsetCabLights / SunsetTrailerLights)
        's_lamp_warm': make_painter_material(
            's_lamp_warm', 'ffda72', 'ef9f2e', 'fff7cf', is_light=True),
        's_marker_amber': make_painter_material(
            's_marker_amber', 'ffad3b', 'd9661a', 'ffe68f', is_light=True),
        's_window_glow': make_painter_material(
            's_window_glow', 'ffe18a', 'e8a948', 'fff9d8',
            special='window_glow', is_light=True),
    }


def _sunset_vestibule_end(b, z_end, sign, is_front=False):
    """Build Sunset's narrow recessed cream end door, worn metal surround, rubber gasket & kickplate."""
    z_frame = z_end + sign * 1.4
    b.box('s_steel', -17.6, 94.5, z_frame, 4.4, 78.6, 3.2)
    b.box('s_steel', 17.6, 94.5, z_frame, 4.4, 78.6, 3.2)
    b.box('s_steel', 0.0, 136.0, z_frame, 39.6, 4.6, 3.4)
    b.box('s_steel', 0.0, 53.4, z_frame, 39.6, 3.6, 3.2)
    b.box('s_rubber', -14.8, 94.5, z_end + sign * 0.9, 1.4, 77.6, 2.2)
    b.box('s_rubber', 14.8, 94.5, z_end + sign * 0.9, 1.4, 77.6, 2.2)
    b.box('s_rubber', 0.0, 133.2, z_end + sign * 0.9, 31.0, 1.4, 2.2)
    for sx in (-17.6, 17.6):
        for ry in (62.0, 126.0):
            b.box('s_rubber', sx, ry, z_frame + sign * 1.75, 1.8, 2.0, 0.7)
    b.box('s_cream', 0.0, 94.4, z_end + sign * 0.1, 28.4, 76.8, 1.8)
    b.box('s_steel', 0.0, 57.6, z_end + sign * 1.2, 23.0, 6.2, 1.4)
    b.rounded_window_frame('s_rubber', 0.0, 97.2, z_end + sign * 1.4,
                           17.2, 28.5, 1.8, axis='z', r=3.8, bar=1.8, n_arc=2)
    b.box('s_windscreen', 0.0, 111.4, z_end + sign * 1.1, 13.6, 24.6, 1.0)
    b.box('s_steel', -9.4 * sign, 84.5, z_end + sign * 1.7, 4.6, 1.5, 1.5)


def _sunset_sliding_door(b, side, z_center):
    """Build Sunset's paired sliding doors with twin rounded-corner windows & flanking grab rails.

    CRITICAL for SunsetTrailer fleet.js vertex shader:
    - Animated leaves on -X side sit strictly inside:
      X < -51.6, |Z| < 16.1 (split cleanly at Z=0), Y in (53.7, 133.1).
    - Recessed pocket backing stays strictly inside |X| <= 51.2 (never moves!).
    - Flanking grab rails sit at |Z| = 18.4 (strictly outside |Z| < 16.1!).
    """
    x_wall = SUNSET['x_body']
    b.box('s_rubber', side * 50.0, 93.0, z_center, 2.2, 79.5, 33.6)

    for leaf in (-1, 1):
        lz = z_center + leaf * 8.1
        b.box('s_persimmon', side * 52.8, 72.0, lz, 2.0, 36.0, 14.8)
        b.box('s_cream', side * 52.8, 111.2, lz, 2.0, 42.4, 14.8)
        b.box('s_rubber', side * 53.9, 82.0, z_center + leaf * 2.2, 0.5, 3.6, 1.0)
        b.rounded_window_frame('s_rubber', side * 53.9, 96.5, lz,
                               10.4, 30.2, 1.3, axis='x', r=2.6, bar=1.4, n_arc=2)
        b.box('s_windscreen', side * 53.7, 111.6, lz, 0.9, 26.8, 7.4)
        b.box('s_window_glow', side * 53.85, 123.5, lz, 0.6, 3.0, 5.4, lights=True)

    for gz in (z_center - 18.4, z_center + 18.4):
        b.tube('s_steel', [
            (side * (x_wall - 0.3), 61.5, gz),
            (side * SUNSET['x_rail'], 63.0, gz),
            (side * SUNSET['x_rail'], 102.5, gz),
            (side * (x_wall - 0.3), 104.0, gz),
        ], 1.15, n=4)


def _sunset_side_window(b, side, z_center, width, n_loops=2):
    """Deep 3D rounded-corner window with warm overhead glow, hanging loops & moss-green bench."""
    x_wall = SUNSET['x_body']
    y0, y1 = SUNSET['win_y0'], SUNSET['win_y1']
    h = y1 - y0
    ym = (y0 + y1) * 0.5

    # Recessed golden-hour interior back-wall (depth ~6.8 mm inside side wall)
    b.box('s_interior_wall', side * (x_wall - 6.8), ym, z_center, 1.2, h - 1.2, width - 1.2)
    # Warm overhead interior light strip along ceiling of recess (on *Lights mesh!)
    b.box('s_window_glow', side * (x_wall - 5.2), y1 - 2.4, z_center, 2.4, 3.2, width - 4.4, lights=True)

    # Plush moss-green Japanese country bench seat back along bottom of recess
    b.box('s_seat', side * (x_wall - 5.2), y0 + 5.0, z_center, 2.6, 8.6, width - 3.2)

    # Crisp hanging cream tsurikawa loops suspended from upper rod (super lean 3D geometry!)
    for i in range(n_loops):
        t = (i + 0.5) / n_loops - 0.5
        lz = z_center + t * (width * 0.64)
        b.box('s_steel', side * (x_wall - 3.0), y1 - 4.2, lz, 0.7, 3.6, 0.7)
        # Lean hollow diamond/ring grip (16 tris instead of 52!)
        b.hollow_frame_2d(
            's_cream', (side * (x_wall - 3.0), y1 - 8.2, lz),
            [(0.0, 2.2), (2.2, 0.0), (0.0, -2.2), (-2.2, 0.0)],
            [(0.0, 1.2), (1.2, 0.0), (0.0, -1.2), (-1.2, 0.0)],
            0.8, axis='x',
        )

    # Genuine rounded-corner dark rubber surround + horizontal mid-sash bar!
    b.rounded_window_frame('s_rubber', side * (x_wall + 0.1), y0, z_center,
                           width + 1.4, h + 1.2, 2.2, axis='x', r=4.6, bar=1.9, n_arc=2)
    b.box('s_steel', side * (x_wall - 0.4), y0 + h * 0.46, z_center, 1.1, 1.1, width - 2.4)


def _sunset_roof_vent(b, z_center):
    """Low inset rounded-oval silver roof ventilator matching Sunset-Local-Mk-II.png."""
    b.lathe('s_rubber', 0.0, SUNSET['y_crown'] - 0.6, z_center,
            [(0.0, 12.8), (3.0, 12.2)], axis='y', n=12, sx=1.18, sz=1.52)
    b.lathe('s_roof', 0.0, SUNSET['y_crown'] + 2.0, z_center, [
        (0.0, 14.6),
        (2.2, 14.8),
        (4.2, 11.8),
        (5.0, 3.6),
    ], axis='y', n=12, sx=1.18, sz=1.52)


def _sunset_body_bands(b, half_z, window_spans, skip_z_roof=None, is_cab=False):
    """Build Sunset's gently rounded persimmon/ivory/vermilion shell, silver roof & underframe."""
    xb = SUNSET['x_body']
    cr = SUNSET['corner_r']
    out = b.rounded_rect_2d(xb, half_z, cr, n_arc=3)

    # --- Shadowed recessed blue-charcoal upper underframe (strictly wheel-clear & Y >= 41.2 mm!) ---
    b.box('s_underframe', 0.0, 46.2, 0.0, 58.0, 7.8, (half_z - 12.0) * 2.0)
    if is_cab:
        b.box('s_underframe', 0.0, 45.6, 0.0, 74.0, 8.6, 28.0)
        b.box('s_chin', 0.0, 45.6, 0.0, 76.0, 6.0, 24.0)
    else:
        b.box('s_underframe', 0.0, 45.6, 0.0, 74.0, 8.6, 48.0)
        b.box('s_chin', 0.0, 45.6, 0.0, 76.0, 6.0, 42.0)
        # Compact chamfered dark under-vestibule valance tucked neatly behind rounded corners
        for sign in (-1, 1):
            b.box('s_chin', 0.0, 46.2, sign * (half_z - 6.5), 48.0, 7.4, 9.0, chamfer=3.2)

    # --- Gently rounded persimmon lower body (floor datum Y=50.0 -> waist Y=90.0) ---
    b.plan_profile('s_persimmon', out, [
        (SUNSET['y_floor'], 0.968, 0.990),
        (SUNSET['y_rub'], 0.996, 0.998),
        (72.0, 1.004, 1.001),
        (SUNSET['y_skirt'], 1.000, 1.000),
    ], smooth=True)

    # --- Aged ivory window band (Y = 90.0 .. 133.2 mm) with real 7 mm recessed pockets ---
    core_out = b.rounded_rect_2d(xb - 7.8, half_z - 1.5, max(5.0, cr - 6.0), n_arc=2)
    b.plan_band('s_cream', core_out, SUNSET['y_skirt'], SUNSET['y_cream'])

    b.plan_band('s_cream', out, SUNSET['y_skirt'], SUNSET['win_y0'])
    b.plan_band('s_cream', out, SUNSET['win_y1'], SUNSET['y_cream'])

    end_z = half_z - cr - 1.5
    for sign in (-1, 1):
        arc_pts = []
        for i in range(7):
            a = i * math.pi / 6.0
            if sign > 0:
                x = (xb - cr) + cr * math.cos(a) if a < math.pi / 2 else -(xb - cr) + cr * math.cos(a)
                z = (half_z - cr) + cr * math.sin(a)
            else:
                x = -(xb - cr) - cr * math.cos(a) if a < math.pi / 2 else (xb - cr) - cr * math.cos(a)
                z = -(half_z - cr) - cr * math.sin(a)
            arc_pts.append((x, z))
        if sign > 0:
            poly = [(xb, end_z)] + arc_pts + [(-xb, end_z)]
        else:
            poly = [(-xb, -end_z)] + arc_pts + [(xb, -end_z)]
        b.plan_band('s_cream', poly, SUNSET['win_y0'], SUNSET['win_y1'])

    spans = sorted(window_spans)
    cur = -end_z
    piers = []
    for z0, z1 in spans:
        if z0 > cur + 0.5:
            piers.append((cur, z0))
        cur = max(cur, z1)
    if cur < end_z - 0.5:
        piers.append((cur, end_z))
    for pz0, pz1 in piers:
        zc = (pz0 + pz1) * 0.5
        zd = pz1 - pz0
        for s in (-1, 1):
            b.box('s_cream', s * (xb - 4.1), (SUNSET['win_y0'] + SUNSET['win_y1']) * 0.5, zc,
                  8.2, SUNSET['win_y1'] - SUNSET['win_y0'] + 0.4, zd + 0.4)

    # --- Vermilion-persimmon upper brow (100% sticker-free!) ---
    b.plan_profile('s_brow', out, [
        (SUNSET['y_cream'], 1.000, 1.000),
        (SUNSET['y_brow'], 0.988, 0.994),
    ], smooth=True)

    eave_out = b.rounded_rect_2d(SUNSET['x_eave'], half_z + 0.2, cr + 0.4, n_arc=3)
    b.plan_band('s_steel', eave_out, SUNSET['y_brow'] - 0.8, SUNSET['y_brow'] + 1.0)

    # --- Softly domed weathered silver roof (Y = 144.0 .. 158.0 mm) ---
    if skip_z_roof is None:
        b.domed_roof('s_roof', eave_out, y_eave=SUNSET['y_brow'],
                     rise=SUNSET['y_crown'] - SUNSET['y_brow'] - 1.4, thick=2.4, steps=4)
    else:
        b.box('s_deck_wood', 0.0, 151.0, 0.0, 56.0, 6.0, 56.0)
        for sign in (-1, 1):
            zs = [sign * t for t in (27.0, 62.0, 84.0, half_z - 0.8)]
            if sign < 0:
                zs = list(reversed(zs))
            arch_rings = []
            for z in zs:
                dz = max(0.0, abs(z) - (half_z - cr))
                hw_z = (SUNSET['x_eave'] - cr) + math.sqrt(max(0.0, cr * cr - dz * dz))
                tip_drop = 3.0 * (dz / max(1.0, cr)) ** 2
                ring = []
                for k in range(7):
                    u = -1.0 + 2.0 * k / 6.0
                    x = u * hw_z
                    y = SUNSET['y_brow'] + (SUNSET['y_crown'] - SUNSET['y_brow'] - tip_drop) * math.cos(u * math.pi * 0.5) ** 0.72
                    ring.append((x, y, z))
                ring.append((hw_z * 0.92, SUNSET['y_brow'] - 0.4, z))
                ring.append((-hw_z * 0.92, SUNSET['y_brow'] - 0.4, z))
                arch_rings.append(ring)
            b.loft('s_roof', arch_rings, smooth=True)

        for side in (-1, 1):
            sh_rings = []
            for z in (-27.4, 27.4):
                ring = []
                for k in range(4):
                    u = 0.495 + 0.505 * k / 3.0
                    x = side * u * SUNSET['x_eave']
                    y = SUNSET['y_brow'] + (SUNSET['y_crown'] - SUNSET['y_brow']) * math.cos(u * math.pi * 0.5) ** 0.72
                    ring.append((x, y, z))
                ring.append((side * SUNSET['x_eave'] * 0.92, SUNSET['y_brow'] - 0.4, z))
                ring.append((side * 27.0, SUNSET['y_brow'] - 0.4, z))
                sh_rings.append(ring)
            b.loft('s_roof', sh_rings, smooth=True)

        for s in (-1, 1):
            b.box('s_roof', s * 27.9, 154.9, 0.0, 1.8, 1.8, 53.6)
            b.box('s_roof', 0.0, 154.9, s * 27.9, 54.0, 1.8, 1.8)


def build_sunset_cab():
    b = ShellBuilder('SunsetCab')
    half_z = 132.0  # Gangway surround reaches +-135.4 mm (<= 136.0 limit)

    # 4 broad rounded-corner passenger windows + side cab window!
    win_centers = [44.5, -0.5, -45.5, -90.5]
    win_w = 36.2
    cab_win_z, cab_win_w = 113.5, 13.0
    win_spans = [(z - win_w / 2, z + win_w / 2) for z in win_centers] + [
        (cab_win_z - cab_win_w / 2, cab_win_z + cab_win_w / 2)
    ]
    _sunset_body_bands(b, half_z, win_spans, is_cab=True)

    # --- Fitted, Tapered Blue-Charcoal Front Chin (Z = +74 .. +134.8, Y = 40.8 .. 51.0 mm) ---
    # Rolls seamlessly from rounded persimmon front corners, curves up toward the front wheels,
    # with recessed central coupling pocket and short tucked air-hose details!
    chin_top_arc = []
    chin_bot_arc = []
    cr = SUNSET['corner_r']
    xb = SUNSET['x_body']
    for i in range(13):
        a = math.pi * i / 12.0  # 0 (+X) -> pi (-X)
        ca, sa = math.cos(a), math.sin(a)
        # Upper edge hugs the rounded persimmon cheeks closely
        xt = (xb - cr) * (1 if ca >= 0 else -1) + cr * ca if abs(ca) > 0.01 else 0.0
        # Smooth rounded-rect front profile at top of chin
        if i <= 3:
            ang = (i / 3.0) * (math.pi * 0.5)
            xt = (xb - cr) + cr * math.cos(ang)
            zt = (half_z - cr) + cr * math.sin(ang)
        elif i >= 9:
            ang = math.pi * 0.5 + ((i - 9) / 3.0) * (math.pi * 0.5)
            xt = -(xb - cr) + cr * math.cos(ang)
            zt = (half_z - cr) + cr * math.sin(ang)
        else:
            t = (i - 3) / 6.0  # 0..1 across front face
            xt = (xb - cr) * (1.0 - 2.0 * t)
            zt = half_z + 0.6 * math.sin(t * math.pi)
        # Lower edge tapers inward & gently curves upward at sides!
        edge_lift = (abs(xt) / xb) ** 2.2 * 4.5
        yb = 41.0 + edge_lift
        chin_top_arc.append((xt * 0.972, 50.8, zt * 0.996))
        chin_bot_arc.append((xt * 0.895, yb, zt * 0.975))

    # Close the back of the chin above the tyre at Z = +74.
    chin_ring_top = [(xb * 0.96, 50.8, 74.0)] + chin_top_arc + [(-xb * 0.96, 50.8, 74.0)]
    chin_ring_mid = [(xb * 0.93, 47.4, 74.0)] + [
        (p[0] * 0.985, (p[1] + q[1]) * 0.5, (p[2] + q[2]) * 0.5)
        for p, q in zip(chin_top_arc, chin_bot_arc)
    ] + [(-xb * 0.93, 47.4, 74.0)]
    chin_ring_bot = [(xb * 0.88, 47.2, 74.0)] + chin_bot_arc + [(-xb * 0.88, 47.2, 74.0)]
    b.loft('s_chin', [chin_ring_bot, chin_ring_mid, chin_ring_top], smooth=True)

    # Recessed central coupling pocket + short tucked hose details on front chin
    b.box('s_underframe', 0.0, 45.4, 130.6, 20.0, 8.2, 5.4, chamfer=1.4)
    b.box('s_steel', 0.0, 49.4, 132.4, 21.6, 1.3, 2.4)
    for sx in (-1, 1):
        b.box('s_steel', sx * 10.6, 45.4, 132.0, 1.4, 7.6, 2.4)
        # Short tucked curved rubber brake hose beside coupling pocket (above Y=41, within Z<=134.8)
        b.tube('s_rubber', [
            (sx * 14.5, 48.2, 131.6),
            (sx * 17.5, 44.5, 133.4),
            (sx * 14.0, 41.8, 132.6),
            (sx * 11.2, 43.2, 131.5),
        ], 1.15, n=5)
        b.cyl('s_steel', sx * 14.5, 48.2, 132.0, 1.6, 1.6, 1.6, axis='z', n=6)

    # --- Front Face (+Z = +132 mm): narrow end door, twin windscreens, wipers, markers ---
    _sunset_vestibule_end(b, half_z, sign=1, is_front=True)

    for s in (-1, 1):
        wx = s * 34.8
        # Genuine rounded-corner recessed blue-grey driver windscreen
        b.rounded_window_frame('s_rubber', wx, 95.5, half_z + 0.1,
                               21.8, 32.0, 2.0, axis='z', r=4.2, bar=2.0, n_arc=3)
        b.box('s_windscreen', wx, 111.5, half_z - 0.5, 18.0, 28.0, 1.4)
        b.box('s_seat', wx, 99.0, half_z - 0.1, 11.5, 3.0, 0.9)

        # Fine working windscreen wiper — EXACTLY aligned with fleet.js vertex shader mask!
        # Mask: mm.z > 132.25 && ((x in (29.6,31.4) && y in (96,97)) || (x in (38.6,40.4) && y in (108,118.5)))
        # Arm tube: 2-ring tube from pivot (s*30.5, 96.5, 133.0) to blade centre (s*39.5, 113.2, 133.0)
        b.tube('s_rubber', [
            (s * 30.5, 96.5, 133.0),
            (s * 39.5, 113.2, 133.0),
        ], 0.45, n=5)
        # Wiper blade box centred at (s*39.5, 113.2, 133.0), width 1.3, height 9.2 (Y in [108.6, 117.8])
        b.box('s_rubber', s * 39.5, 113.2, 133.0, 1.3, 9.2, 0.9)

        # Paired small round amber marker lights (rich warm amber domes in dark steel collars!)
        b.lathe('s_rubber', s * 35.5, 65.5, half_z - 0.5, [(0.0, 5.2), (1.7, 4.9)], axis='z', n=12)
        b.lathe('s_steel', s * 35.5, 65.5, half_z + 0.6, [(0.0, 4.6), (0.9, 4.3)], axis='z', n=12)
        b.lathe('s_marker_amber', s * 35.5, 65.5, half_z + 1.1,
                [(0.0, 3.8), (1.0, 2.6), (1.5, 1.1)], axis='z', n=12, lights=True)
        b.tube('s_steel', [
            (s * 35.5, 74.0, half_z - 0.2),
            (s * 35.5, 74.5, half_z + 1.6),
            (s * 35.5, 81.2, half_z + 1.6),
            (s * 35.5, 81.8, half_z - 0.2),
        ], 0.85, n=5)

    # Single round crown headlight in streamlined silver fairing (socket = (0, 158.0, 131.5))
    b.lathe('s_roof', 0.0, 158.0, 108.5, [
        (0.0, 5.8),
        (7.8, 10.6),
        (20.2, 11.2),
        (21.6, 10.4),
    ], axis='z', n=14)
    b.lathe('s_rubber', 0.0, 158.0, 129.0,
            [(0.0, 10.4), (1.6, 10.0)], axis='z', n=14)
    b.lathe('s_steel', 0.0, 158.0, 129.7,
            [(0.0, 9.7), (1.2, 9.0)], axis='z', n=14)
    b.lathe('s_lamp_warm', 0.0, 158.0, 130.1,
            [(0.0, 8.3), (1.0, 6.6), (1.4, 2.6)], axis='z', n=14, lights=True)

    # --- Rear simple vestibule end (-Z = -132 mm) ---
    _sunset_vestibule_end(b, -half_z, sign=-1, is_front=False)

    # --- Both Sides: side cab window, paired sliding doors (Z=+89), 4 broad passenger windows ---
    for side in (-1, 1):
        b.box('s_windscreen', side * (SUNSET['x_body'] - 3.6), 111.5, cab_win_z, 1.4, 28.6, cab_win_w - 1.2)
        b.rounded_window_frame('s_rubber', side * (SUNSET['x_body'] + 0.1), SUNSET['win_y0'], cab_win_z,
                               cab_win_w + 1.4, SUNSET['win_y1'] - SUNSET['win_y0'] + 1.0, 2.0,
                               axis='x', r=3.6, bar=1.8, n_arc=2)
        _sunset_sliding_door(b, side, 89.0)
        for wz in win_centers:
            _sunset_side_window(b, side, wz, win_w, n_loops=2)
        b.box('s_steel', side * (SUNSET['x_body'] + 0.5), 81.5, 62.5, 1.1, 6.4, 9.2)
        b.box('s_steel', side * (SUNSET['x_body'] + 0.5), 127.5, 65.0, 1.1, 4.2, 5.2)
        b.tube('s_steel', [
            (side * (SUNSET['x_body'] - 0.3), 61.5, -116.5),
            (side * SUNSET['x_rail'], 63.0, -116.5),
            (side * SUNSET['x_rail'], 102.5, -116.5),
            (side * (SUNSET['x_body'] - 0.3), 104.0, -116.5),
        ], 1.15, n=4)

    # --- Two inset low silver roof vents ---
    _sunset_roof_vent(b, 34.0)
    _sunset_roof_vent(b, -58.0)

    return b


def build_sunset_trailer():
    b = ShellBuilder('SunsetTrailer')
    half_z = 96.0  # Vestibule surrounds reach +-99.5 mm (<= 100.0 limit)

    # Centred double sliding doors at Z=0, flanked by 2 broad rounded passenger windows each side
    win_centers = [-68.5, -38.5, 38.5, 68.5]
    win_w = 24.4
    win_spans = [(z - win_w / 2, z + win_w / 2) for z in win_centers]
    _sunset_body_bands(b, half_z, win_spans, skip_z_roof=(-26.6, 26.6), is_cab=False)

    # Simple matching rounded vestibule ends at +Z and -Z (no cab, leave tail lights to game!)
    _sunset_vestibule_end(b, half_z, sign=1, is_front=False)
    _sunset_vestibule_end(b, -half_z, sign=-1, is_front=False)

    for side in (-1, 1):
        _sunset_sliding_door(b, side, 0.0)
        for wz in win_centers:
            _sunset_side_window(b, side, wz, win_w, n_loops=2)
        for iz in (-25.0, 25.0):
            b.box('s_steel', side * (SUNSET['x_body'] + 0.5), 81.5, iz, 1.1, 6.2, 6.8)

    # Two matching inset low silver roof vents flanking the hidden centre handoff seat
    _sunset_roof_vent(b, 61.5)
    _sunset_roof_vent(b, -61.5)

    return b


# =============================================================================
# TEMPORARY NON-EXPORTED RUNNING-GEAR PROXIES (FOR VISUAL INSPECTION ONLY!)
# =============================================================================

def _make_simple_pbr(name, hex_col, roughness=0.55, metallic=0.15):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*srgb_hex(hex_col), 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    return mat


def create_running_gear_proxy(name, z_offset_mm=0.0):
    """Build non-exported wheel, axlebox, leaf-spring, coupler & rail proxies for previews.

    Exact dimensions match runtime wheels (X=+-40, Y=21, R=21, W=9, hub |X|=46.5)
    and proposed Mk II Codex lower running gear so integrated appearance can be verified.
    """
    end, axle, hitch_z = fit.SHELLS[name]
    is_bramble = (name == 'Bramble')
    col = bpy.data.collections.new(f'PROXY_{name}')
    bpy.context.scene.collection.children.link(col)

    m_tyre = _make_simple_pbr(f'px_tyre_{name}', '343033', roughness=0.48, metallic=0.45)
    m_rim = _make_simple_pbr(f'px_rim_{name}', '8f6845' if is_bramble else '7d7b78', roughness=0.45, metallic=0.55)
    m_brass = _make_simple_pbr(f'px_brass_{name}', 'c8923c' if is_bramble else '5a5f66', roughness=0.42, metallic=0.60)
    m_iron = _make_simple_pbr(f'px_iron_{name}', '332e32' if is_bramble else '2d343d', roughness=0.62, metallic=0.35)
    m_rail = _make_simple_pbr(f'px_rail_{name}', '7b7773', roughness=0.40, metallic=0.65)
    m_tie = _make_simple_pbr(f'px_tie_{name}', '4a2c20', roughness=0.80, metallic=0.0)

    pb = ShellBuilder(f'_Proxy_{name}')
    mats = {
        'tyre': m_tyre, 'rim': m_rim, 'brass': m_brass,
        'iron': m_iron, 'rail': m_rail, 'tie': m_tie,
    }

    # Longitudinal tucked under-frame side bars & brake linkage connecting the two axles
    for sx in (-1, 1):
        pb.box('iron', sx * 36.5, 34.0, z_offset_mm, 5.0, 9.0, axle * 2.0 + 18.0)
        pb.cyl('iron', sx * 31.0, 29.0, z_offset_mm, 3.0, axle * 1.4, 3.0, axis='z', n=8)

    # Wheels, axles, axleboxes, hornguides & curved leaf springs at Z = +-axle
    for sz in (-axle, axle):
        z = sz + z_offset_mm
        # Axle shaft
        pb.cyl('iron', 0.0, 21.0, z, 4.0, 88.0, 4.0, axis='x', n=10)
        for sx in (-1, 1):
            # Main steel wheel tyre (R=21, W=9 at X=+-40)
            pb.cyl('tyre', sx * 40.0, 21.0, z, 21.0, 9.0, 21.0, axis='x', n=24)
            # Inner flange (R=22.6 on inside face)
            pb.cyl('tyre', sx * 35.8, 21.0, z, 22.4, 1.4, 22.4, axis='x', n=24)
            # Recessed wheel face / spokes accent + outer hub reaching |X|=46.5
            pb.cyl('rim', sx * 44.2, 21.0, z, 15.8, 1.6, 15.8, axis='x', n=16)
            pb.cyl('brass', sx * 45.4, 21.0, z, 5.2, 2.2, 4.8, axis='x', n=12)
            # Axlebox / journal housing tucked neatly outside wheel face (|X|=46.5..50.5)
            pb.box('iron', sx * 47.8, 22.0, z, 5.2, 11.5, 12.2, chamfer=1.2)
            pb.box('brass', sx * 50.0, 21.8, z, 1.8, 7.6, 8.0, chamfer=0.8)
            # Gently arched leaf spring hugging above axlebox (matching concept sheets!)
            spring_pts = [
                (sx * 47.6, 36.2, z - 19.5),
                (sx * 47.6, 31.8, z - 10.0),
                (sx * 47.6, 29.8, z),
                (sx * 47.6, 31.8, z + 10.0),
                (sx * 47.6, 36.2, z + 19.5),
            ]
            pb.tube('iron', spring_pts, 1.8, n=5)
            # Spring hanger brackets tying leaf spring into upper frame
            for hz in (-19.5, 19.5):
                pb.box('iron', sx * 47.6, 39.2, z + hz, 3.0, 6.2, 3.0)

    # Compact drawbar/coupler jaw proxies seated cleanly inside the sculpted coupling pockets
    for sign in (-1, 1):
        zc = z_offset_mm + sign * (end + 3.5)
        pb.box('iron', 0.0, 44.8, zc - sign * 5.0, 8.5, 6.2, 14.0)
        pb.box('iron', 0.0, 44.6, zc + sign * 2.0, 11.0, 7.2, 5.0, chamfer=1.2)
        if name != 'Bramble' or sign == 1:
            pb.cyl('brass', 0.0, 45.2, zc + sign * 2.0, 2.2, 9.0, 2.2, axis='y', n=8)

    # Track rails (Y = 0 railhead, X = +-40) & timber sleepers below rails
    span_z = hitch_z + 32.0
    for sx in (-1, 1):
        pb.box('rail', sx * 40.0, -4.5, z_offset_mm, 5.3, 9.0, span_z * 2.0)
    n_ties = int((span_z * 2.0) / 34.0)
    for k in range(-n_ties // 2, n_ties // 2 + 1):
        pb.box('tie', 0.0, -13.0, z_offset_mm + k * 34.0, 128.0, 12.0, 16.0)

    obj = _make_mesh_object(f'PROXY_{name}_Gear', pb.buckets[f'_Proxy_{name}'], mats, col)
    return col, obj


# =============================================================================
# MESH BUILD, VALIDATION, UV PACK, CYCLES GPU BAKE, EXPORT & REVIEW RENDERS
# =============================================================================

def _make_mesh_object(name, bucket, mat_dict, collection):
    verts, faces, mat_names, smooth_flags = (
        bucket['verts'], bucket['faces'], bucket['mats'], bucket['smooth']
    )
    if not faces:
        return None
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()

    used = list(dict.fromkeys(mat_names))
    for m in used:
        mesh.materials.append(mat_dict[m])
    mat_idx = {m: i for i, m in enumerate(used)}
    for poly, m, sm in zip(mesh.polygons, mat_names, smooth_flags):
        poly.material_index = mat_idx[m]
        poly.use_smooth = sm

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    return obj


def _configure_cycles_device(scene):
    """Enable GPU (OptiX/CUDA/HIP/ONEAPI) when available, with safe CPU fallback."""
    scene.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for backend in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
            try:
                prefs.compute_device_type = backend
                prefs.get_devices()
                gpu_devs = [d for d in prefs.devices if d.type == backend]
                if gpu_devs:
                    for d in prefs.devices:
                        d.use = (d.type == backend)
                    scene.cycles.device = 'GPU'
                    return f'GPU ({backend}: {gpu_devs[0].name})'
            except Exception:
                continue
    except Exception:
        pass
    scene.cycles.device = 'CPU'
    return 'CPU'


def verify_shell_geometry(name, objs):
    """Strict Mk II geometric, clearance, roof-handoff & shader-mask verification."""
    limit_len, budget = BUDGETS[name]
    _, axle, _ = fit.SHELLS[name]
    min_r = [1e9, 1e9, 1e9]
    max_r = [-1e9, -1e9, -1e9]
    tris = 0
    subfloor_verts = 0
    wheel_violations = []
    roof_load_violations = []
    floor_band_verts = 0

    # Suspension extreme test (body roll +-0.014 rad, heave +-0.55 mm)
    max_roll = 0.014
    max_heave = 0.55
    wheel_r = 21.0
    wheel_x_lo, wheel_x_hi = 35.5 - 1.5, 46.5 + 1.5  # tyre + hub + margin

    for o in objs:
        tris += len(o.data.polygons)
        for v in o.data.vertices:
            rx, ry, rz = v.co.x * 1000.0, v.co.z * 1000.0, -v.co.y * 1000.0
            for i, val in enumerate((rx, ry, rz)):
                min_r[i] = min(min_r[i], val)
                max_r[i] = max(max_r[i], val)
            if 49.5 <= ry <= 51.0:
                floor_band_verts += 1
            if ry < 49.95:
                subfloor_verts += 1
                # Conservative wheel footprint guide: |X| in [33, 49] and |Z - +-axle| <= 24 -> Y >= 46
                if 33.0 <= abs(rx) <= 49.0 and min(abs(rz - axle), abs(rz + axle)) <= 24.0:
                    if ry < 46.0:
                        wheel_violations.append((round(rx, 2), round(ry, 2), round(rz, 2)))
                # Exact swept rotating wheel check at worst-case roll + heave
                for roll_s in (-1.0, 1.0):
                    r_ang = roll_s * max_roll
                    ca, sa = math.cos(r_ang), math.sin(r_ang)
                    # Body rotates around origin (0,0) in XY by r_ang and heaves by -max_heave
                    wx = rx * ca - ry * sa
                    wy = rx * sa + ry * ca - max_heave
                    if wheel_x_lo <= abs(wx) <= wheel_x_hi:
                        dz = min(abs(rz - axle), abs(rz + axle))
                        if math.hypot(wy - 21.0, dz) < wheel_r + 1.5:
                            wheel_violations.append((round(rx, 2), round(ry, 2), round(rz, 2)))
            # Central roof handoff load clearance on Bramble & SunsetTrailer:
            # Test load spans X in [-26, 26], Z in [-26, 26], Y in [154, 204]
            if name in ('Bramble', 'SunsetTrailer'):
                if abs(rx) <= 26.0 and abs(rz) <= 26.0 and ry > 154.05:
                    roof_load_violations.append((round(rx, 2), round(ry, 2), round(rz, 2)))

    print(f'[{name}] tris={tris}/{budget}  '
          f'X=[{min_r[0]:.2f}, {max_r[0]:.2f}]  '
          f'Y=[{min_r[1]:.2f}, {max_r[1]:.2f}]  '
          f'Z=[{min_r[2]:.2f}, {max_r[2]:.2f}] mm  '
          f'subfloor_verts={subfloor_verts}', flush=True)

    assert tris <= budget, f'{name}: {tris} exceeds budget {budget}'
    assert min_r[0] >= -60.0 and max_r[0] <= 60.0, f'{name}: X out of +-60 mm ({min_r[0]}, {max_r[0]})'
    assert min_r[1] >= 40.0 and max_r[1] <= 170.0, f'{name}: Y out of [40, 170] mm ({min_r[1]}, {max_r[1]})'
    assert floor_band_verts > 20, f'{name}: missing main body floor datum at Y=50 mm'
    assert min_r[2] >= -limit_len and max_r[2] <= limit_len, f'{name}: Z out of +-{limit_len} mm'
    assert not wheel_violations, f'{name}: {len(wheel_violations)} wheel clearance violations, e.g. {wheel_violations[:5]}'
    assert not roof_load_violations, f'{name}: {len(roof_load_violations)} roof handoff violations, e.g. {roof_load_violations[:5]}'

    # Verify fleet.js vertex shader masks cleanly capture ONLY the intended animated parts!
    mask_stats = {}
    if name == 'SunsetCab':
        wiper_hits = 0
        for o in objs:
            if o.name != 'SunsetCab':
                continue
            for v in o.data.vertices:
                rx, ry, rz = v.co.x * 1000.0, v.co.z * 1000.0, -v.co.y * 1000.0
                ax = abs(rx)
                if rz > 132.25 and ((29.6 < ax < 31.4 and 96.0 < ry < 97.0) or
                                    (38.6 < ax < 40.4 and 108.0 < ry < 118.5)):
                    wiper_hits += 1
        mask_stats['wiper_mask_verts'] = wiper_hits
        print(f'[{name}] fleet.js wiper mask captures {wiper_hits} vertices', flush=True)
    elif name == 'SunsetTrailer':
        door_hits = 0
        for o in objs:
            for v in o.data.vertices:
                rx, ry, rz = v.co.x * 1000.0, v.co.z * 1000.0, -v.co.y * 1000.0
                if rx < -51.6 and abs(rz) < 16.1 and 53.7 < ry < 133.1:
                    door_hits += 1
        mask_stats['sliding_door_mask_verts'] = door_hits
        print(f'[{name}] fleet.js sliding door mask captures {door_hits} vertices', flush=True)

    return {
        'tris': tris,
        'budget': budget,
        'min_mm': tuple(round(v, 2) for v in min_r),
        'max_mm': tuple(round(v, 2) for v in max_r),
        'subfloor_verts': subfloor_verts,
        **mask_stats,
    }


def _setup_preview_stage(scene):
    """Studio daylight lighting matching PlayWall's warm sunlit MR look."""
    world = bpy.data.worlds.new('InspectWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.95, 0.92, 0.86, 1.0)
    bg.inputs['Strength'].default_value = 0.90
    scene.world = world

    for lname, energy, rot, col in [
        ('KeySun', 2.6, (0.72, 0.25, -0.62), (1.0, 0.95, 0.85)),
        ('FillSun', 1.0, (0.92, -0.22, 2.25), (0.82, 0.90, 1.0)),
        ('RimSun', 0.7, (1.15, 0.10, 0.95), (1.0, 0.88, 0.76)),
    ]:
        ld = bpy.data.lights.new(lname, 'SUN')
        ld.energy = energy
        ld.angle = 0.45
        ld.color = col
        lo = bpy.data.objects.new(lname, ld)
        lo.rotation_euler = rot
        scene.collection.objects.link(lo)


def _render_views(name, objs, render_dir, samples=48, res=(800, 540)):
    """Render comprehensive inspection views with non-exported running gear proxies fitted."""
    render_dir.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    _configure_cycles_device(scene)
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'Standard'

    _setup_preview_stage(scene)
    px_col, px_obj = create_running_gear_proxy(name)

    cam_data = bpy.data.cameras.new('InspectCam')
    cam_data.lens = 65.0
    cam_obj = bpy.data.objects.new('InspectCam', cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    views = [
        ('front', (0, 84, 490), (0, 82, 0)),
        ('front_low', (0, 42, 355), (0, 56, 40)),
        ('side', (540, 84, 0), (0, 84, 0)),
        ('hero_3q', (335, 155, 375), (0, 84, 5)),
        ('rear_3q', (-325, 150, -365), (0, 84, -5)),
        ('top', (0, 660, 18), (0, 100, 0)),
        ('under', (230, -140, 260), (0, 55, 0)),
    ]
    for label, eye_mm, tgt_mm in views:
        eye = Vector(xyz(*eye_mm))
        tgt = Vector(xyz(*tgt_mm))
        cam_obj.location = eye
        cam_obj.rotation_euler = (tgt - eye).normalized().to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = str(render_dir / f'{name}_{label}.png')
        bpy.ops.render.render(write_still=True)

    bpy.data.objects.remove(px_obj, do_unlink=True)
    bpy.data.collections.remove(px_col)


def build_and_export(name, builder_fn, mat_fn, samples=128, render_dir=None,
                     do_export=True, preview_samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    dev = _configure_cycles_device(scene)
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 1
    scene.view_settings.view_transform = 'Standard'
    print(f'[{name}] Cycles device: {dev}, bake_samples={samples}', flush=True)

    # Load mechanical reference guides from fit.py (non-rendering, unselected on export)
    fit.guides(name)

    mat_dict = mat_fn()
    builder = builder_fn()

    objs = []
    for part_name in (name, name + 'Lights'):
        obj = _make_mesh_object(part_name, builder.buckets[part_name], mat_dict, scene.collection)
        if obj is not None:
            objs.append(obj)

    # Verify geometry, bounds, wheel clearances & roof handoff BEFORE expensive bake!
    stats = verify_shell_geometry(name, objs)

    # Pack UVs for BOTH meshes into ONE shared 1024x1024 atlas
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.05, island_margin=0.002)
    bpy.ops.uv.pack_islands(rotate=True, margin_method='ADD', margin=0.003, shape_method='CONVEX')
    bpy.ops.object.mode_set(mode='OBJECT')

    # Bake painterly colour + zenith/underside + edge lift + Cycles raytraced AO via EMIT
    side = 1024
    atlas = bpy.data.images.new(f'{name}Atlas', side, side, alpha=False, float_buffer=False)
    atlas.colorspace_settings.name = 'sRGB'
    for mat in mat_dict.values():
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = atlas
        mat.node_tree.nodes.active = tex

    scene.render.bake.margin = 4
    scene.render.bake.margin_type = 'EXTEND'
    scene.render.bake.use_clear = True
    bpy.ops.object.bake(type='EMIT')

    px = np.empty(side * side * 4, dtype=np.float32)
    atlas.pixels.foreach_get(px)
    assert np.count_nonzero(px[0::4] > 0.01) > side * side * 0.15, f'{name}: atlas appears blank'
    atlas.pack()

    # Final materials sharing ONE embedded 1024^2 WebP atlas
    main_mat = bpy.data.materials.new(name + 'Mat')
    main_mat.use_nodes = True
    m_nodes, m_links = main_mat.node_tree.nodes, main_mat.node_tree.links
    bsdf = m_nodes.get('Principled BSDF')
    bsdf.inputs['Metallic'].default_value = 0.08
    bsdf.inputs['Roughness'].default_value = 0.64
    m_tex = m_nodes.new('ShaderNodeTexImage')
    m_tex.image = atlas
    m_links.new(m_tex.outputs['Color'], bsdf.inputs['Base Color'])

    light_mat = bpy.data.materials.new(name + 'LightsMat')
    light_mat.use_nodes = True
    l_nodes, l_links = light_mat.node_tree.nodes, light_mat.node_tree.links
    l_nodes.clear()
    l_out = l_nodes.new('ShaderNodeOutputMaterial')
    l_tex = l_nodes.new('ShaderNodeTexImage')
    l_tex.image = atlas
    l_links.new(l_tex.outputs['Color'], l_out.inputs['Surface'])

    for o in objs:
        o.data.materials.clear()
        o.data.materials.append(light_mat if o.name.endswith('Lights') else main_mat)
        for p in o.data.polygons:
            p.material_index = 0

    size_bytes = 0
    if do_export:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        out_path = MODEL_DIR / f'{name}.glb'
        bpy.ops.export_scene.gltf(
            filepath=str(out_path),
            export_format='GLB',
            use_selection=True,
            export_yup=True,
            export_animations=False,
            export_cameras=False,
            export_lights=False,
            export_image_format='WEBP',
            export_image_quality=92,
        )
        size_bytes = out_path.stat().st_size
        print(f'[{name}] exported {out_path} ({size_bytes:,} bytes)', flush=True)

    if render_dir is not None:
        _render_views(name, objs, render_dir, samples=preview_samples)

    return {
        'name': name,
        'bytes': size_bytes,
        'sockets': SOCKETS[name],
        **stats,
    }


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    only = None
    render_dir = None
    samples = 128
    preview_samples = 48
    do_export = True
    i = 0
    while i < len(argv):
        if argv[i] == '--only' and i + 1 < len(argv):
            only = argv[i + 1].split(',')
            i += 2
        elif argv[i] == '--renders' and i + 1 < len(argv):
            render_dir = Path(argv[i + 1])
            i += 2
        elif argv[i] == '--samples' and i + 1 < len(argv):
            samples = int(argv[i + 1])
            i += 2
        elif argv[i] == '--preview-samples' and i + 1 < len(argv):
            preview_samples = int(argv[i + 1])
            i += 2
        elif argv[i] == '--no-export':
            do_export = False
            i += 1
        else:
            i += 1

    jobs = [
        ('Bramble', build_bramble, make_bramble_materials),
        ('SunsetCab', build_sunset_cab, make_sunset_materials),
        ('SunsetTrailer', build_sunset_trailer, make_sunset_materials),
    ]
    results = []
    for name, bfn, mfn in jobs:
        if only and name not in only:
            continue
        results.append(build_and_export(
            name, bfn, mfn, samples=samples, render_dir=render_dir,
            do_export=do_export, preview_samples=preview_samples,
        ))

    print('\n=== SUMMARY ===')
    for r in results:
        print(f"{r['name']}: {r['tris']}/{r['budget']} tris | "
              f"{r['bytes']:,} bytes | min={r['min_mm']} max={r['max_mm']} mm")


if __name__ == '__main__':
    main()
