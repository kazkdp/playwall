"""Blender 4.3+ (verified on 5.3.1): build and bake Bramble, SunsetCab, and SunsetTrailer.

Usage (from src/games/little-railway/):
    blender -b --python-exit-code 1 -P blender/trains/alternates.py
    blender -b --python-exit-code 1 -P blender/trains/alternates.py -- --only Bramble --renders /tmp/renders

All authoring dimensions are railway millimetres (+X across, +Y up, +Z forward).
Railhead Y=0, shell floor Y=50 mm, max height Y=170 mm, max half-width X=+-60 mm.
Each exported GLB contains at most two opaque meshes (Main + MainLights) at origin
sharing one embedded 1024x1024 WebP hand-painted & Cycles-AO-baked atlas.
"""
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

# Authoring budgets & exact socket telemetry reported after export.
BUDGETS = {
    'Bramble': (142.0, 8000),
    'SunsetCab': (136.0, 6000),
    'SunsetTrailer': (100.0, 4000),
}

SOCKETS = {
    'Bramble': {
        'headlamp_lens_mm': (0.0, 79.5, 140.4),
        'chimney_top_mm': (0.0, 169.0, 90.0),
        'handoff_recess_center_mm': (0.0, 154.0, 0.0),
        'handoff_clear_mm': (50.0, 50.0),
        'handoff_floor_y_mm': 154.0,
    },
    'SunsetCab': {
        'headlamp_lens_mm': (0.0, 158.0, 131.5),
    },
    'SunsetTrailer': {
        'side_door_center_z_mm': 0.0,
        'handoff_recess_center_mm': (0.0, 154.0, 0.0),
        'handoff_clear_mm': (50.0, 50.0),
        'handoff_floor_y_mm': 154.0,
    },
}

# Shared mechanical & artistic bands for SunsetCab and SunsetTrailer.
SUNSET = {
    'y_floor': 50.0,
    'y_rub': 53.5,
    'y_skirt': 90.0,
    'y_cream': 133.5,
    'y_brow': 144.0,
    'y_crown': 158.0,
    'x_body': 53.5,
    'x_eave': 54.8,
    'x_rail': 56.2,
    'corner_r': 12.0,
    'win_y0': 95.5,
    'win_y1': 128.0,
    'door_y0': 53.5,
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
                          ao_dist=0.022, ao_tint='2b212a', ao_strength=0.68,
                          noise_scale=34.0, brush_detail=4.5,
                          zenith_lift=0.14, nadir_dim=0.30,
                          edge_lift=0.12, special=None, is_light=False):
    """Build a Cycles shader that bakes rich hand-painted shading + raytraced AO via EMIT."""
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
    n1.inputs['Roughness'].default_value = 0.62
    links.new(tc.outputs['Object'], n1.inputs['Vector'])

    n2 = nodes.new('ShaderNodeTexNoise')
    n2.inputs['Scale'].default_value = noise_scale * 3.1
    n2.inputs['Detail'].default_value = 3.0
    n2.inputs['Roughness'].default_value = 0.55
    links.new(tc.outputs['Object'], n2.inputs['Vector'])

    pigment = _ramp(nodes, links, n1.outputs['Fac'], [
        (0.24, dark),
        (0.50, base),
        (0.78, light),
    ], 'EASE')
    pigment = _mix_rgba(nodes, links, n2.outputs['Fac'], pigment,
                        tuple(min(1.0, v * 1.08) for v in base), 'MIX')

    # Special procedural storytelling finishes
    if special == 'copper_patina':
        # Mottled oxidised copper with weathered verdigris pools in crevices & seams
        n_pat = nodes.new('ShaderNodeTexNoise')
        n_pat.inputs['Scale'].default_value = 22.0
        n_pat.inputs['Detail'].default_value = 5.5
        n_pat.inputs['Roughness'].default_value = 0.68
        links.new(tc.outputs['Object'], n_pat.inputs['Vector'])
        pat_mask = _ramp(nodes, links, n_pat.outputs['Fac'], [
            (0.46, (0.0, 0.0, 0.0)),
            (0.66, (0.85, 0.85, 0.85)),
        ], 'EASE')
        verdigris = srgb_hex('59998a')
        pigment = _mix_rgba(nodes, links, pat_mask, pigment, verdigris, 'MIX')

    elif special == 'wood_planks':
        # Crisp vertical cream timber wainscoting grooves along Z (Blender Y) and X
        wave = nodes.new('ShaderNodeTexWave')
        wave.wave_type = 'BANDS'
        wave.bands_direction = 'Y'
        wave.inputs['Scale'].default_value = 26.0
        wave.inputs['Distortion'].default_value = 0.6
        wave.inputs['Detail'].default_value = 2.0
        links.new(tc.outputs['Object'], wave.inputs['Vector'])
        groove = _ramp(nodes, links, wave.outputs['Fac'], [
            (0.0, srgb_hex('a57f4e')),
            (0.10, base),
            (0.92, light),
        ], 'LINEAR')
        pigment = _mix_rgba(nodes, links, 0.55, pigment, groove, 'MIX')

    elif special == 'wicker':
        w1 = nodes.new('ShaderNodeTexWave')
        w1.wave_type = 'BANDS'
        w1.bands_direction = 'X'
        w1.inputs['Scale'].default_value = 65.0
        links.new(tc.outputs['Object'], w1.inputs['Vector'])
        w2 = nodes.new('ShaderNodeTexWave')
        w2.wave_type = 'BANDS'
        w2.bands_direction = 'Z'
        w2.inputs['Scale'].default_value = 65.0
        links.new(tc.outputs['Object'], w2.inputs['Vector'])
        weave = _mix_rgba(nodes, links, w1.outputs['Fac'], dark, light, 'MIX')
        pigment = _mix_rgba(nodes, links, w2.outputs['Fac'], weave, base, 'MIX')

    elif special == 'glass_reflect':
        # Opaque hand-painted glass with crisp diagonal pale-sky reflection stripe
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
        m_sc.inputs[1].default_value = 0.85
        links.new(sep_pos.outputs['Z'], m_sc.inputs[0])
        links.new(m_sc.outputs[0], m_diag.inputs[1])
        links.new(m_diag.outputs[0], comb.inputs['X'])
        w = nodes.new('ShaderNodeTexWave')
        w.wave_type = 'BANDS'
        w.bands_direction = 'X'
        w.inputs['Scale'].default_value = 11.5
        w.inputs['Distortion'].default_value = 0.35
        links.new(comb.outputs['Vector'], w.inputs['Vector'])
        stripe = _ramp(nodes, links, w.outputs['Fac'], [
            (0.0, dark),
            (0.42, base),
            (0.68, base),
            (0.76, light),
            (0.86, light),
            (0.92, base),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, 0.72, pigment, stripe, 'MIX')

    elif special == 'sunset_roof':
        # Broad sunlit painted silver crown ribbon along |X| < 26 mm, weathered warm-grey eaves
        abs_x = nodes.new('ShaderNodeMath')
        abs_x.operation = 'ABSOLUTE'
        links.new(sep_pos.outputs['X'], abs_x.inputs[0])
        crown = _ramp(nodes, links, abs_x.outputs[0], [
            (0.0, light),
            (0.024, light),
            (0.044, base),
            (0.056, dark),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, 0.75, pigment, crown, 'MIX')

    elif special == 'persimmon_wear':
        # Gentle sun-faded upper highlight and dusty warm lower skirt wear near Y=50 mm
        mr = nodes.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.050
        mr.inputs['From Max'].default_value = 0.145
        links.new(sep_pos.outputs['Z'], mr.inputs['Value'])
        grad = _ramp(nodes, links, mr.outputs['Result'], [
            (0.0, dark),
            (0.18, base),
            (0.75, base),
            (1.0, light),
        ], 'EASE')
        pigment = _mix_rgba(nodes, links, 0.55, pigment, grad, 'MIX')

    elif special == 'window_glow':
        # Deep warm lantern-lit interior gradient: brighter honey near ceiling, amber below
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
        # Warm glowing meshes keep bright luminous tones with only gentle softness
        ao = nodes.new('ShaderNodeAmbientOcclusion')
        ao.samples = 12
        ao.only_local = True
        ao.inputs['Distance'].default_value = 0.010
        ao_fac = _ramp(nodes, links, ao.outputs['AO'], [
            (0.0, (0.68, 0.68, 0.68)),
            (1.0, (1.0, 1.0, 1.0)),
        ], 'EASE')
        final_col = _mix_rgba(nodes, links, 1.0, pigment, ao_fac, 'MULTIPLY')
        links.new(final_col, emit.inputs['Color'])
        return mat

    # Soft zenith/underside studio shading (omnidirectional — looks gorgeous on 360 deg loops)
    nz_map = nodes.new('ShaderNodeMapRange')
    nz_map.inputs['From Min'].default_value = -1.0
    nz_map.inputs['From Max'].default_value = 1.0
    links.new(sep_n.outputs['Z'], nz_map.inputs['Value'])

    shade_tint = _ramp(nodes, links, nz_map.outputs['Result'], [
        (0.0, (1.0 - nadir_dim, 1.0 - nadir_dim * 0.92, 1.0 - nadir_dim * 0.72)),
        (0.46, (0.94, 0.94, 0.96)),
        (0.54, (1.0, 1.0, 0.99)),
        (1.0, (1.0 + zenith_lift, 1.0 + zenith_lift * 0.92, 1.0 + zenith_lift * 0.68)),
    ], 'EASE')
    col = _mix_rgba(nodes, links, 1.0, pigment, shade_tint, 'MULTIPLY')

    # Subtle bevel/convex edge sunlit catch via Pointiness
    if edge_lift > 0.0:
        pt = _ramp(nodes, links, geom.outputs['Pointiness'], [
            (0.512, (0.0, 0.0, 0.0)),
            (0.565, (edge_lift, edge_lift, edge_lift)),
        ], 'EASE')
        col = _mix_rgba(nodes, links, pt, col, light, 'MIX')

    # Real Cycles raytraced Ambient Occlusion with warm-plum painted shadow tone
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
        # Compute centroid of this solid in Blender coords to guarantee outward normals
        cx = sum(p[0] for p in pts_bl) / len(pts_bl)
        cy = sum(p[1] for p in pts_bl) / len(pts_bl)
        cz = sum(p[2] for p in pts_bl) / len(pts_bl)
        cent = Vector((cx, cy, cz))
        for f in face_lists:
            vs = [Vector(pts_bl[i]) for i in f]
            fc = sum(vs, Vector()) / len(vs)
            # Newell normal for polygon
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
            faces.append(list(range(n - 1, -1, -1)))
        if cap_end:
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
              sx=1.0, sy=1.0, sz=1.0, smooth=True, lights=False):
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
        self.loft(mat, rings, smooth=smooth, lights=lights)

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

    def rounded_rect_2d(self, hw, hd, r, n_arc=3, end_bow=0.0):
        """2D (x, z) closed plan-view outline with soft corners and optional end bow."""
        r = min(r, hw * 0.95, hd * 0.95)
        pts = []
        # Four quadrants starting front-right (+x, +z) going CCW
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
                    # Smooth convex bow on nose and stern, preserving corner tuck
                    nx = min(1.0, abs(x) / max(1.0, hw))
                    bow = end_bow * math.cos(nx * math.pi * 0.5) ** 1.35
                    z += math.copysign(bow, z)
                pts.append((x, z))
        return pts

    def plan_band(self, mat, outline_xz, y0, y1, scale_bot=1.0, scale_top=1.0,
                  smooth=True, lights=False):
        r0 = [(x * scale_bot, y0, z * scale_bot) for x, z in outline_xz]
        r1 = [(x * scale_top, y1, z * scale_top) for x, z in outline_xz]
        self.loft(mat, [r0, r1], smooth=smooth, lights=lights)

    def domed_roof(self, mat, outline_xz, y_eave, rise, thick=4.0, steps=5,
                   smooth=True):
        """Build a clean domed/barrelled roof matching any rounded/bowed plan outline."""
        rings = []
        # Underside sits flush at y_eave (no dark hairline gap), curving cleanly to crown
        rings.append([(x * 0.88, y_eave + 0.1, z * 0.92) for x, z in outline_xz])
        rings.append([(x, y_eave + 0.1, z) for x, z in outline_xz])
        rings.append([(x, y_eave + thick * 0.55, z) for x, z in outline_xz])
        for s in range(1, steps + 1):
            t = s / steps  # 0 at rim, 1 at centre
            sx = max(0.06, 1.0 - t * 0.94)
            sz = max(0.76, 1.0 - (t ** 2) * 0.16)
            h = rise * math.sin(t * math.pi * 0.5) ** 0.85
            rings.append([(x * sx, y_eave + thick * 0.55 + h, z * sz) for x, z in outline_xz])
        self.loft(mat, rings, smooth=smooth)

    def arch_window_frame(self, frame_mat, cx, y0, cz, w, h, depth, axis='x',
                          arch_r=4.0, bar=2.2, lights=False):
        """Four-sided window surround (does not cover the recessed glass opening)."""
        hw = w / 2.0
        if axis == 'x':
            self.box(frame_mat, cx, y0 + bar / 2, cz, depth, bar, w + 1.2)
            self.box(frame_mat, cx, y0 + h / 2, cz - hw + bar / 2, depth, h - bar * 1.5, bar)
            self.box(frame_mat, cx, y0 + h / 2, cz + hw - bar / 2, depth, h - bar * 1.5, bar)
            self.box(frame_mat, cx, y0 + h - bar / 2, cz, depth, bar, w + 1.2)
        else:
            self.box(frame_mat, cx, y0 + bar / 2, cz, w + 1.2, bar, depth)
            self.box(frame_mat, cx - hw + bar / 2, y0 + h / 2, cz, bar, h - bar * 1.5, depth)
            self.box(frame_mat, cx + hw - bar / 2, y0 + h / 2, cz, bar, h - bar * 1.5, depth)
            self.box(frame_mat, cx, y0 + h - bar / 2, cz, w + 1.2, bar, depth)


# =============================================================================
# 1. BRAMBLE — THE ONE-CAR GARDEN TRAM
# =============================================================================

def make_bramble_materials():
    return {
        'b_copper': make_painter_material(
            'b_copper', 'c46a3c', '7e3c24', 'e5a264',
            special='copper_patina', ao_dist=0.026, ao_strength=0.65,
            zenith_lift=0.18, edge_lift=0.18),
        'b_green': make_painter_material(
            'b_green', '3f7c58', '234a36', '66a373',
            ao_dist=0.022, ao_strength=0.68, edge_lift=0.14),
        'b_cream_plank': make_painter_material(
            'b_cream_plank', 'efdba4', 'c49f66', 'fbf0cb',
            special='wood_planks', ao_dist=0.020, ao_strength=0.64),
        'b_cream': make_painter_material(
            'b_cream', 'f4e2b3', 'c8a770', 'fff4d6',
            ao_dist=0.018, ao_strength=0.60, edge_lift=0.10),
        'b_brass': make_painter_material(
            'b_brass', 'dfa23c', '955f1d', 'fbe087',
            ao_dist=0.016, ao_strength=0.55, zenith_lift=0.22, edge_lift=0.24),
        'b_bronze': make_painter_material(
            'b_bronze', '6f452d', '3e2318', '9c6844',
            ao_dist=0.020, ao_strength=0.70, edge_lift=0.16),
        'b_cedar': make_painter_material(
            'b_cedar', '9e5b33', '60321b', 'c98250',
            ao_dist=0.020, ao_strength=0.68, edge_lift=0.12),
        'b_walnut': make_painter_material(
            'b_walnut', '533022', '2a1711', '7a4b35',
            ao_dist=0.022, ao_strength=0.72),
        'b_curtain': make_painter_material(
            'b_curtain', 'f3e2bb', 'c59f6a', 'fff5dc',
            ao_dist=0.016, ao_strength=0.62),
        'b_glass': make_painter_material(
            'b_glass', '557882', '324a54', 'b7d5d8',
            special='glass_reflect', ao_dist=0.016, ao_strength=0.50,
            zenith_lift=0.08, edge_lift=0.06),
        'b_interior': make_painter_material(
            'b_interior', '483024', '261712', '6d4b37',
            ao_dist=0.025, ao_strength=0.75),
        'b_wicker': make_painter_material(
            'b_wicker', 'cc8e46', '835020', 'ebb86c',
            special='wicker', ao_dist=0.018, ao_strength=0.66),
        'b_leather': make_painter_material(
            'b_leather', '8d4729', '512516', 'b86a42',
            ao_dist=0.018, ao_strength=0.68, edge_lift=0.14),
        'b_canvas': make_painter_material(
            'b_canvas', 'e2d0a8', 'ad966e', 'f7ebd0',
            ao_dist=0.018, ao_strength=0.60),
        'b_foliage': make_painter_material(
            'b_foliage', '447537', '264622', '83ad49',
            ao_dist=0.015, ao_strength=0.65, noise_scale=80.0),
        'b_marigold_gold': make_painter_material(
            'b_marigold_gold', 'f8be2c', 'c97d14', 'ffe878',
            ao_dist=0.010, ao_strength=0.45, zenith_lift=0.18),
        'b_marigold_orange': make_painter_material(
            'b_marigold_orange', 'e86b24', 'a63d12', 'ff9f4d',
            ao_dist=0.010, ao_strength=0.45, zenith_lift=0.16),
        'b_marigold_cream': make_painter_material(
            'b_marigold_cream', 'fff1b8', 'd8ba74', 'fffce6',
            ao_dist=0.010, ao_strength=0.40),
        'b_terracotta': make_painter_material(
            'b_terracotta', 'c55c36', '82341c', 'e58458',
            ao_dist=0.016, ao_strength=0.62),
        # Warm glowing materials (placed on BrambleLights)
        'b_lamp_warm': make_painter_material(
            'b_lamp_warm', 'ffd96e', 'f5a934', 'fff9d6', is_light=True),
        'b_sconce_glow': make_painter_material(
            'b_sconce_glow', 'ffca5c', 'e08c28', 'fff4c2',
            special='window_glow', is_light=True),
        'b_glass_amber': make_painter_material(
            'b_glass_amber', 'f7b944', 'cf8222', 'ffe28a', is_light=True),
        'b_glass_rose': make_painter_material(
            'b_glass_rose', 'e87a75', 'b54846', 'ffb2a8', is_light=True),
        'b_glass_teal': make_painter_material(
            'b_glass_teal', '58c2ae', '2e867c', '98e8d8', is_light=True),
        'b_glass_sky': make_painter_material(
            'b_glass_sky', '7dc6e0', '498ead', 'bce8f7', is_light=True),
    }


def build_bramble():
    b = ShellBuilder('Bramble')

    # --- 1. Base copper-bronze perimeter skirt (exact bottom Y=50.0 mm) ---
    # Bowed nose & stern tuck sharply within 20 mm of Z=+-139 mm for tight bends.
    base_out = b.rounded_rect_2d(53.8, 126.0, 22.0, n_arc=3, end_bow=13.0)
    b.plan_band('b_bronze', base_out, 50.0, 56.5, scale_bot=0.985, scale_top=1.0)
    # Beaded lower brass rub-strip
    b.plan_band('b_brass', base_out, 55.8, 57.6, scale_bot=1.005, scale_top=1.005)

    # Full interior floor slab across the entire car (including open doorway foyer!)
    floor_out = b.rounded_rect_2d(50.0, 122.0, 20.0, n_arc=2, end_bow=11.0)
    b.plan_band('b_walnut', floor_out, 50.0, 55.2)

    # --- 2. Bowed front cab apron (Z = +84..+138.5 mm, Y = 56.5..91.5 mm) ---
    # Build curved front lower nose via bowed arc points
    front_arc = []
    for i in range(7):
        a = -math.pi * 0.5 + math.pi * i / 6.0  # -90 to +90 deg
        x = 52.8 * math.sin(a)
        # Smooth bow reaching Z=138.5 at centre, Z=106 at X=+-52.8
        z = 106.0 + 32.5 * (math.cos(a) ** 0.78)
        front_arc.append((x, z))
    front_poly = [(-52.8, 84.0)] + front_arc + [(52.8, 84.0)]
    b.plan_band('b_green', front_poly, 56.5, 91.5, scale_bot=1.0, scale_top=0.995)
    # Brass sill belt wrapping the bowed front nose
    b.plan_band('b_brass', front_poly, 89.8, 92.2, scale_bot=1.01, scale_top=1.01)

    # Front nose brass radiator grille (recessed bronze backing + slim arched brass bars)
    b.box('b_bronze', 0.0, 63.0, 136.0, 36.0, 10.2, 5.2, chamfer=2.2)
    b.box('b_brass', 0.0, 68.1, 137.4, 38.0, 1.6, 4.4, chamfer=1.8)
    b.box('b_brass', 0.0, 57.9, 137.4, 38.0, 1.6, 4.4, chamfer=1.8)
    for gx in (-15.0, -10.0, -5.0, 0.0, 5.0, 10.0, 15.0):
        z_curve = 138.6 - (gx / 24.0) ** 2 * 2.4
        b.box('b_brass', gx, 63.0, z_curve, 1.5, 9.6, 2.0)

    # Centred honey-coloured round headlamp recessed cleanly above the grille
    # Socket headlamp_lens_mm = (0.0, 79.5, 140.4)
    b.lathe('b_bronze', 0.0, 79.5, 136.6,
            [(0.0, 10.4), (3.2, 9.8)], axis='z', n=14)
    b.lathe('b_brass', 0.0, 79.5, 137.9,
            [(0.0, 9.8), (2.4, 8.6)], axis='z', n=14)
    b.lathe('b_lamp_warm', 0.0, 79.5, 138.8,
            [(0.0, 7.6), (1.0, 6.0), (1.6, 2.4)], axis='z', n=14, lights=True)

    # Two small warm marker lamps flanking the bowed front cheeks
    for s in (-1, 1):
        mx, my, mz = s * 30.5, 68.5, 132.0
        b.lathe('b_brass', mx, my, mz - 1.0,
                [(0.0, 5.6), (3.0, 4.9)], axis='z', n=10)
        b.lathe('b_lamp_warm', mx, my, mz + 1.4,
                [(0.0, 3.6), (1.2, 1.8)], axis='z', n=10, lights=True)

    # --- 3. Rear bowed green apron (Z = -138.5..-94 mm, Y = 56.5..91.5 mm) ---
    rear_arc = [(x, -z) for x, z in reversed(front_arc)]
    rear_poly = [(52.8, -94.0)] + rear_arc + [(-52.8, -94.0)]
    b.plan_band('b_green', rear_poly, 56.5, 91.5, scale_bot=1.0, scale_top=0.995)
    b.plan_band('b_brass', rear_poly, 89.8, 92.2, scale_bot=1.01, scale_top=1.01)
    # Rear warm amber/rose tail jewels
    for s in (-1, 1):
        b.lathe('b_brass', s * 25.0, 72.0, -133.2,
                [(0.0, 5.0), (-2.2, 4.4)], axis='z', n=8)
        b.lathe('b_glass_rose', s * 25.0, 72.0, -134.8,
                [(0.0, 3.4), (-1.0, 1.8)], axis='z', n=8, lights=True)

    # --- 4. Main cabin lower cream plank wainscoting (Z = -94..+54 mm) ---
    # Recessed cream tongue-and-groove panels framed by botanical green corner pilasters
    b.box('b_cream_plank', 0.0, 74.0, -20.0, 103.6, 34.5, 148.0)
    # Green lower & upper wainscoting trim rails + corner stile frames
    for s in (-1, 1):
        b.box('b_green', s * 52.3, 59.0, -20.0, 2.2, 5.2, 149.0)
        b.box('b_green', s * 52.3, 89.2, -20.0, 2.2, 4.6, 149.0)
        b.box('b_brass', s * 53.0, 91.2, -20.0, 1.8, 2.0, 149.5)
        for pz in (51.5, -92.0):
            b.box('b_green', s * 52.5, 74.0, pz, 2.6, 35.5, 6.2)
            b.box('b_brass', s * 53.3, 74.0, pz, 1.2, 34.0, 1.6)

    # --- 5. Open-gap Entry Doorways (Z = +54..+84 mm, BOTH sides X = +-53 mm) ---
    # Real open recessed vestibule with slatted cedar bench & interior glowing sconces!
    # Front and rear foyer bulkheads (recessed interior cabin walls)
    b.box('b_cedar', 0.0, 93.0, 53.0, 94.0, 77.0, 3.5)
    b.box('b_cedar', 0.0, 93.0, 85.0, 94.0, 77.0, 3.5)
    # Central slatted timber bench inside the open entryway
    b.box('b_walnut', 0.0, 64.0, 69.0, 44.0, 18.0, 24.0)
    b.box('b_cedar', 0.0, 73.5, 69.0, 48.0, 3.2, 26.0, chamfer=1.2)
    b.box('b_cedar', 0.0, 86.0, 69.0, 8.0, 24.0, 24.0, chamfer=1.0)
    # Slatted backrest ribs
    for ry in (78.0, 84.0, 90.0, 95.0):
        b.box('b_walnut', 0.0, ry, 69.0, 9.6, 1.5, 22.0)
    # Warm brass wall sconces glowing inside the entryway
    for s in (-1, 1):
        b.box('b_brass', s * 28.0, 112.0, 56.0, 5.0, 5.0, 3.0)
        b.dome_ball('b_lamp_warm', s * 28.0, 114.5, 59.0, 4.2, 5.5, 4.2, n=6, m=3, lights=True)
        # Cream doorway jambs & arched doorway header on both sides
        b.box('b_cream', s * 52.0, 93.5, 53.5, 4.0, 79.0, 5.0)
        b.box('b_cream', s * 52.0, 93.5, 84.5, 4.0, 79.0, 5.0)
        b.box('b_cream', s * 52.0, 131.5, 69.0, 4.2, 5.5, 36.0)
        # Curved brass grab rails flanking the open doorway
        for gz in (51.5, 86.5):
            b.tube('b_brass', [
                (s * 52.5, 64.0, gz),
                (s * 56.2, 66.0, gz),
                (s * 56.2, 102.0, gz),
                (s * 52.5, 104.0, gz),
            ], 1.45, n=5)
        # Tiny charming hanging brass doorway bell/lantern just inside the arch
        b.cyl('b_brass', s * 46.0, 125.0, 77.5, 1.0, 8.0, 1.0, axis='y', n=5)
        b.lathe('b_brass', s * 46.0, 118.0, 77.5,
                [(0.0, 4.2), (4.5, 1.6)], axis='y', n=6)
        b.dome_ball('b_lamp_warm', s * 46.0, 117.0, 77.5, 2.4, 2.4, 2.4, n=5, m=2, lights=True)

    # --- 6. Main Cabin Recessed Windows, Curtains & Interior (Z = -94..+54 mm) ---
    # Deep recessed warm interior core (narrower than outer pilasters so windows have real 3D depth)
    b.box('b_interior', 0.0, 112.5, -20.0, 88.0, 41.0, 144.0)
    # Warm amber upper glow strips recessed inside the cabin behind curtains
    for s in (-1, 1):
        for wz in (34.0, 1.0, -32.0, -65.0):
            # Recessed opaque blue-sage glass pane with reflection stripe
            b.box('b_glass', s * 46.8, 109.5, wz, 1.6, 33.0, 25.0)
            # Warm hanging interior lantern glow visible in upper recess
            b.box('b_sconce_glow', s * 47.6, 121.0, wz, 1.6, 7.5, 11.0, lights=True)
            # Sculpted draped cream curtains flanking each window + golden tie-backs
            for side in (-1, 1):
                c_prof = [
                    (side * 12.8, 93.0),
                    (side * 8.2, 93.0),
                    (side * 10.6, 106.0),
                    (side * 6.8, 124.0),
                    (side * 12.8, 126.0),
                ]
                b.prism('b_curtain', (s * 49.4, 0.0, wz), c_prof, 2.2, axis='x')
                b.box('b_brass', s * 50.2, 106.0, wz + side * 9.8, 1.8, 2.2, 5.2)
            # Draped upper valance pelmet
            b.box('b_curtain', s * 49.8, 126.8, wz, 2.6, 5.0, 26.5)
            # Outer cream arched window mullion & sill
            b.arch_window_frame('b_cream', s * 51.8, 91.8, wz, 29.0, 39.0, 3.6, axis='x', bar=2.6)
            # Small decorative cream wooden sill ledge
            b.box('b_cream', s * 52.8, 92.0, wz, 3.6, 2.4, 30.0)

        # Solid cream vertical pilasters between side windows
        for pz in (50.5, 17.5, -15.5, -48.5, -81.5, -92.5):
            b.box('b_cream', s * 51.8, 112.0, pz, 3.8, 41.5, 6.5)
            b.box('b_green', s * 52.8, 112.0, pz, 1.6, 39.5, 2.4)

    # --- 7. Two Bright Marigold Flower Boxes per Side (total width <= 118 mm) ---
    for s in (-1, 1):
        for fz in (17.5, -48.5):
            # Tapered cedar planter box nestled below the side windows (X = +-52..+-58.4 mm)
            box_rings = [
                [(s * 52.2, 81.5, fz - 16.5), (s * 57.0, 81.5, fz - 16.5),
                 (s * 57.0, 81.5, fz + 16.5), (s * 52.2, 81.5, fz + 16.5)],
                [(s * 52.2, 90.5, fz - 18.5), (s * 58.6, 90.5, fz - 18.5),
                 (s * 58.6, 90.5, fz + 18.5), (s * 52.2, 90.5, fz + 18.5)],
            ]
            b.loft('b_cedar', box_rings, smooth=False)
            # Rim & dark iron mounting brackets
            b.box('b_walnut', s * 55.6, 90.8, fz, 6.8, 1.6, 38.0)
            for bz in (-12.0, 12.0):
                b.box('b_bronze', s * 54.4, 80.5, fz + bz, 4.4, 3.5, 2.2)
            # Sculpted mossy foliage cushion mounds (organic clusters!)
            for dz, dy, dx, rz in ((-12.0, 92.0, 55.4, 6.8), (0.0, 92.8, 56.0, 7.8), (12.0, 92.0, 55.4, 6.8)):
                b.dome_ball('b_foliage', s * dx, dy, fz + dz, 3.6, 3.6, rz, n=6, m=3)
            # Organic staggered storybook marigold blossom clusters!
            blooms = [
                (-12.2, 95.0, 56.6, 2.6, 'b_marigold_gold'),
                (-7.2, 97.2, 55.4, 3.1, 'b_marigold_orange'),
                (-2.2, 94.6, 57.2, 2.5, 'b_marigold_cream'),
                (2.8, 97.6, 56.0, 3.2, 'b_marigold_gold'),
                (8.0, 95.2, 57.0, 2.7, 'b_marigold_orange'),
                (12.6, 96.4, 55.2, 2.6, 'b_marigold_cream'),
            ]
            for dz, by, bx, br, bmat in blooms:
                b.dome_ball(bmat, s * bx, by, fz + dz, br * 0.85, br, br, n=5, m=2)
            # Two delicate trailing ivy sprigs dipping over the front edge
            for tz in (-13.5, 14.0):
                b.tube('b_foliage', [
                    (s * 56.5, 91.0, fz + tz),
                    (s * 58.4, 85.0, fz + tz + 1.2),
                    (s * 57.5, 79.0, fz + tz + 0.4),
                ], 1.15, n=4, end_r=0.5)

    # --- 8. Front Bowed Windscreen Cab + Interior Controls (Z = +84..+138 mm) ---
    # Interior warm wooden cab core & compact dashboard tucked cleanly behind curved glass
    b.box('b_interior', 0.0, 112.0, 100.0, 72.0, 40.0, 30.0)
    b.box('b_walnut', 0.0, 95.5, 111.0, 54.0, 8.5, 16.0, chamfer=4.0)
    # Recessed painted reflective windscreen panes (centre + 2 curved corner + 2 side cab panes)
    b.box('b_glass', 0.0, 112.0, 129.0, 38.0, 35.0, 2.2)
    for s in (-1, 1):
        # Angled corner windscreen pane following the curved nose
        ang_prof = [(s * 20.0, 128.5), (s * 46.0, 114.5), (s * 44.5, 112.5), (s * 18.8, 126.5)]
        b.plan_band('b_glass', ang_prof, 94.5, 129.5, smooth=False)
        # Side cab glass closing cleanly from corner mullion (Z=114) to doorway jamb (Z=85)
        side_cab = [(s * 46.0, 114.5), (s * 50.8, 86.0), (s * 48.8, 86.0), (s * 44.2, 113.5)]
        b.plan_band('b_glass', side_cab, 94.5, 129.5, smooth=False)
        # Curved cream mullions between centre and corner panes
        b.cyl('b_cream', s * 20.5, 112.5, 132.5, 2.6, 40.5, 2.6, axis='y', n=6)
        b.cyl('b_cream', s * 46.8, 112.5, 115.0, 2.8, 40.5, 2.8, axis='y', n=6)
        b.cyl('b_cream', s * 51.2, 112.5, 93.0, 2.6, 40.5, 2.6, axis='y', n=6)
        # Warm glowing interior cab lamp visible behind the windscreen!
        b.dome_ball('b_lamp_warm', s * 24.0, 122.0, 114.0, 4.0, 5.2, 4.0, n=6, m=3, lights=True)

    # Cute miniature driver's wooden steering wheel & twin brass control levers inside cab
    b.tube('b_cedar', [(-10.0, 96.0, 115.0), (-10.0, 105.0, 118.0)], 1.3, n=5)
    wheel_pts = [(-10.0 + 7.5 * math.cos(2 * math.pi * i / 8),
                  105.5 + 5.5 * math.sin(2 * math.pi * i / 8),
                  119.0 - 2.0 * math.sin(2 * math.pi * i / 8)) for i in range(9)]
    b.tube('b_cedar', wheel_pts, 1.2, n=4)
    for lx in (6.0, 13.5):
        b.tube('b_brass', [(lx, 96.0, 115.0), (lx + 1.5, 108.5, 120.0)], 1.0, n=4)
        b.dome_ball('b_brass', lx + 1.5, 109.5, 120.2, 1.9, 1.9, 1.9, n=5, m=2)
    # Fine windscreen wiper on left front pane
    b.tube('b_bronze', [(-13.0, 96.0, 131.5), (-4.0, 114.0, 131.5)], 0.75, n=4)

    # --- 9. Rear Bowed Observation Bay (Z = -138..-94 mm, Y = 91.5..133.5 mm) ---
    b.box('b_interior', 0.0, 112.0, -108.0, 72.0, 40.0, 28.0)
    b.box('b_glass', 0.0, 112.0, -129.0, 38.0, 35.0, 2.2)
    b.box('b_sconce_glow', 0.0, 122.0, -127.0, 14.0, 7.0, 1.6, lights=True)
    for s in (-1, 1):
        ang_r = [(s * 20.0, -128.5), (s * 46.0, -114.5), (s * 44.5, -112.5), (s * 18.8, -126.5)]
        b.plan_band('b_glass', ang_r, 94.5, 129.5, smooth=False)
        side_rear = [(s * 46.0, -114.5), (s * 50.8, -94.0), (s * 48.8, -94.0), (s * 44.2, -113.5)]
        b.plan_band('b_glass', side_rear, 94.5, 129.5, smooth=False)
        b.cyl('b_cream', s * 20.5, 112.5, -132.5, 2.6, 40.5, 2.6, axis='y', n=6)
        b.cyl('b_cream', s * 46.8, 112.5, -115.0, 2.8, 40.5, 2.8, axis='y', n=6)
        b.cyl('b_cream', s * 51.2, 112.5, -96.0, 2.6, 40.5, 2.6, axis='y', n=6)

    # --- 10. Upper Green Frieze, Front Cartouche & Curved Oxidised Copper Roof ---
    frieze_out = b.rounded_rect_2d(53.4, 124.5, 21.5, n_arc=3, end_bow=12.5)
    b.plan_band('b_green', frieze_out, 132.0, 140.2)
    b.plan_band('b_brass', frieze_out, 132.0, 133.6, scale_bot=1.01, scale_top=1.01)
    b.plan_band('b_brass', frieze_out, 138.8, 140.4, scale_bot=1.015, scale_top=1.015)
    # Blank front cream cartouche plaque (no text!)
    b.box('b_brass', 0.0, 136.0, 136.5, 34.0, 7.2, 3.0, chamfer=2.2)
    b.box('b_cream', 0.0, 136.0, 137.4, 29.0, 4.8, 2.0, chamfer=1.6)

    # Domed oxidised copper roof overhanging to X=+-58.2 mm, Z=+-140.2 mm
    roof_out = b.rounded_rect_2d(58.0, 127.0, 23.0, n_arc=3, end_bow=13.2)
    b.domed_roof('b_copper', roof_out, y_eave=139.6, rise=9.2, thick=3.2, steps=4)
    # Beaded bronze gutter edge around the roof eave
    b.plan_band('b_bronze', roof_out, 139.4, 141.6, scale_bot=1.005, scale_top=1.005)
    # Transverse standing copper seams along the curved roof
    for rz in (-96.0, -48.0, 48.0, 96.0):
        seam_pts = []
        for i in range(7):
            t = -1.0 + 2.0 * i / 6.0
            sx = t * 55.5
            sy = 141.4 + 9.4 * (1.0 - t * t) ** 0.72
            seam_pts.append((sx, sy, rz))
        b.tube('b_bronze', seam_pts, 1.05, n=4)

    # --- 11. Four Hanging Brass Corner Lanterns (strictly within X=+-59.5, Z=+-141) ---
    for sx in (-1, 1):
        for sz in (-1, 1):
            lx = sx * 55.0
            lz = sz * 121.0
            # Scrolled bronze mounting bracket from eave
            b.tube('b_bronze', [
                (sx * 51.0, 136.5, sz * 119.0),
                (sx * 56.5, 137.5, sz * 121.0),
                (lx, 134.0, lz),
            ], 1.0, n=4)
            # Hexagonal lantern cap, glowing honey glass body, finial base
            b.lathe('b_bronze', lx, 129.0, lz,
                    [(0.0, 4.2), (4.6, 0.8)], axis='y', n=6, smooth=False)
            b.lathe('b_lamp_warm', lx, 122.0, lz,
                    [(0.0, 2.5), (7.0, 3.6)], axis='y', n=6, smooth=False, lights=True)
            b.lathe('b_bronze', lx, 119.5, lz,
                    [(0.0, 0.7), (2.5, 2.9)], axis='y', n=6, smooth=False)

    # --- 12. Roof Storytelling Ornaments & Centred 50x50 mm Open Handoff Recess ---
    # (a) Little wooden birdhouse on front-left roof brow (Y <= 164.0 mm)
    bx, by, bz = -20.0, 148.0, 112.0
    b.box('b_cedar', bx, by + 5.5, bz, 13.0, 11.0, 11.5)
    # Pitched terracotta gable roof
    gable = [(-8.5, 0.0), (0.0, 6.2), (8.5, 0.0), (6.5, -1.2), (0.0, 3.8), (-6.5, -1.2)]
    b.prism('b_terracotta', (bx, by + 10.6, bz), gable, 14.0, axis='z')
    # Dark round entrance hole & tiny perch peg facing +Z
    b.cyl('b_walnut', bx, by + 6.5, bz + 5.9, 2.2, 1.2, 2.2, axis='z', n=6)
    b.cyl('b_brass', bx, by + 3.0, bz + 7.2, 0.8, 3.4, 0.7, axis='z', n=5)

    # (b) Short flared copper-and-brass chimney: exact top at (0.0, 169.0, 90.0) mm!
    b.lathe('b_copper', 0.0, 149.0, 90.0, [
        (0.0, 10.5),
        (2.8, 7.6),
        (13.0, 5.8),
        (17.5, 8.6),
        (19.6, 8.4),
        (20.0, 6.5),
    ], axis='y', n=10)
    # Brass decorative neck collar & dark soot throat inside chimney rim
    b.cyl('b_brass', 0.0, 163.5, 90.0, 6.8, 2.2, 6.8, axis='y', n=10)
    b.cyl('b_walnut', 0.0, 168.4, 90.0, 5.6, 1.0, 5.6, axis='y', n=8)

    # (c) Small gleaming brass bell in curved bronze arch bracket (Z = +58 mm, Y <= 167.2)
    b.tube('b_bronze', [
        (-10.5, 149.5, 58.0),
        (-9.0, 162.0, 58.0),
        (0.0, 167.2, 58.0),
        (9.0, 162.0, 58.0),
        (10.5, 149.5, 58.0),
    ], 1.25, n=5)
    b.lathe('b_brass', 0.0, 155.5, 58.0, [
        (0.0, 6.8),
        (2.0, 5.1),
        (7.5, 3.8),
        (10.2, 1.3),
    ], axis='y', n=10)
    b.dome_ball('b_bronze', 0.0, 155.0, 58.0, 1.6, 1.6, 1.6, n=5, m=2)

    # (d) Jewel-like Clerestory + Centred 50x50 mm Open Handoff Luggage Recess at Z=0!
    # Floor of open recess: exact Y = 154.0 mm, clear opening X in [-25.5, +25.5], Z in [-26.5, +26.5]
    b.box('b_cedar', 0.0, 152.0, 0.0, 52.0, 4.0, 54.0)  # top surface at Y = 154.0 mm!
    # Cleanly butt-joined clerestory coaming walls (ZERO coplanar overlap at corners!)
    for s in (-1, 1):
        # Side walls span Z = -26.5..+26.5 (length 53.0), end walls span full X = -30.5..+30.5 (width 61.0)
        b.box('b_copper', s * 28.0, 154.2, 0.0, 5.0, 11.6, 53.0)
        b.box('b_brass', s * 28.0, 160.8, 0.0, 5.8, 1.6, 53.0)
        b.box('b_copper', 0.0, 154.2, s * 29.5, 61.0, 11.6, 6.0)
        b.box('b_brass', 0.0, 160.8, s * 29.5, 62.0, 1.6, 6.8)
        # Jewel-like stained-glass clerestory panes glowing on BOTH flanks!
        jewels = ['b_glass_amber', 'b_glass_rose', 'b_glass_teal', 'b_glass_sky']
        for j, jz in enumerate((-21.0, -7.0, 7.0, 21.0)):
            b.box('b_brass', s * 30.8, 155.2, jz, 1.0, 6.4, 12.0)
            b.box(jewels[j], s * 31.3, 155.2, jz, 0.7, 4.4, 9.8, lights=True)
        # Front & rear stained-glass clerestory accent panes
        for j, jx in enumerate((-13.0, 13.0)):
            b.box('b_brass', jx, 155.2, s * 32.8, 18.0, 6.4, 1.0)
            b.box(jewels[(j + 1) % 4], jx, 155.2, s * 33.3, 15.2, 4.4, 0.7, lights=True)

    # (e) Rear Brass Luggage Rack & Tied Wicker Luggage (Z = -44..-112 mm, Y <= 167.0 mm)
    # Slender brass perimeter luggage rail
    rack_pts = [
        (-28.0, 158.0, -45.0),
        (28.0, 158.0, -45.0),
        (28.0, 158.0, -108.0),
        (-28.0, 158.0, -108.0),
        (-28.0, 158.0, -45.0),
    ]
    b.tube('b_brass', rack_pts, 1.1, n=4)
    for rx in (-28.0, 28.0):
        for rz in (-45.0, -76.0, -108.0):
            b.cyl('b_brass', rx, 153.0, rz, 1.0, 10.5, 1.0, axis='y', n=4)
    # Woven wicker gardener's hamper basket
    b.box('b_wicker', -10.5, 156.5, -72.0, 25.0, 14.0, 34.0, chamfer=3.0)
    b.box('b_walnut', -10.5, 159.5, -72.0, 25.8, 1.4, 34.8)
    for sz in (-81.0, -63.0):
        b.box('b_leather', -10.5, 157.0, sz, 26.2, 14.8, 2.2)
    # Vintage leather suitcase with brass corner caps
    b.box('b_leather', 13.5, 157.5, -62.0, 18.0, 16.5, 25.0, chamfer=2.5)
    b.box('b_brass', 13.5, 166.2, -62.0, 2.4, 2.0, 8.5)
    for sz in (-69.0, -55.0):
        b.box('b_walnut', 13.5, 157.8, sz, 18.8, 17.0, 1.8)
    # Tied canvas gardener's bedroll lying crosswise at the back of the rack
    b.cyl('b_canvas', 6.0, 157.5, -94.0, 7.6, 36.0, 7.6, axis='x', n=8)
    for sx in (-4.0, 16.0):
        b.cyl('b_leather', sx, 157.5, -94.0, 8.1, 2.2, 8.1, axis='x', n=8)

    return b


# =============================================================================
# 2 & 3. SUNSET LOCAL — POWERED CAB & PASSENGER TRAILER (MATCHED PALETTE & DATUMS)
# =============================================================================

def make_sunset_materials():
    return {
        's_persimmon': make_painter_material(
            's_persimmon', 'da532b', '9f331a', 'ef7e4f',
            special='persimmon_wear', ao_dist=0.022, ao_strength=0.66,
            zenith_lift=0.14, edge_lift=0.14),
        's_rub': make_painter_material(
            's_rub', '8a311e', '501a11', 'b04a30',
            ao_dist=0.020, ao_strength=0.72),
        's_cream': make_painter_material(
            's_cream', 'f4dfb2', 'cbb080', 'fff5d8',
            ao_dist=0.020, ao_strength=0.62, edge_lift=0.10),
        's_roof': make_painter_material(
            's_roof', '969c9e', '63686d', 'c4c6c0',
            special='sunset_roof', ao_dist=0.024, ao_strength=0.66,
            zenith_lift=0.08, edge_lift=0.12),
        's_steel': make_painter_material(
            's_steel', 'a9aea8', '6d7372', 'd2d6d0',
            ao_dist=0.018, ao_strength=0.60, zenith_lift=0.12, edge_lift=0.16),
        's_rubber': make_painter_material(
            's_rubber', '303338', '191b1f', '52565e',
            ao_dist=0.016, ao_strength=0.70, edge_lift=0.10),
        's_windscreen': make_painter_material(
            's_windscreen', '4e6876', '2b3c47', 'a6c4d1',
            special='glass_reflect', ao_dist=0.015, ao_strength=0.48,
            zenith_lift=0.08, edge_lift=0.06),
        's_seat': make_painter_material(
            's_seat', '4d7c58', '2d4d36', '72a37a',
            ao_dist=0.015, ao_strength=0.60),
        's_silhouette': make_painter_material(
            's_silhouette', '352d3a', '1f1924', '514658',
            ao_dist=0.014, ao_strength=0.65),
        's_deck_wood': make_painter_material(
            's_deck_wood', 'a87446', '6c4526', 'd19c68',
            special='wood_planks', ao_dist=0.018, ao_strength=0.62),
        # Warm glowing materials (placed on SunsetCabLights / SunsetTrailerLights)
        's_lamp_warm': make_painter_material(
            's_lamp_warm', 'ffe38a', 'f2ae3d', 'fffbe0', is_light=True),
        's_marker_amber': make_painter_material(
            's_marker_amber', 'ffa23b', 'd9661e', 'ffe08a', is_light=True),
        's_window_glow': make_painter_material(
            's_window_glow', 'ffd578', 'de9a42', 'fff6cf',
            special='window_glow', is_light=True),
    }


def _sunset_vestibule_end(b, z_end, sign):
    """Build Sunset's signature brushed-silver gangway frame + full cream vestibule door."""
    # Butt-joined brushed-silver surround rails (ZERO coplanar overlap at corners!)
    z_frame = z_end + sign * 1.6
    # Side rails span cleanly between bottom bar top (56.0) and top bar bottom (133.7)
    b.box('s_steel', -18.5, 94.85, z_frame, 5.2, 77.7, 3.4)
    b.box('s_steel', 18.5, 94.85, z_frame, 5.2, 77.7, 3.4)
    b.box('s_steel', 0.0, 136.5, z_frame, 42.2, 5.6, 3.6)
    b.box('s_steel', 0.0, 54.0, z_frame, 42.2, 4.0, 3.4)
    # Subtle silver bumper brackets / bolts on the surround
    for sx in (-18.5, 18.5):
        for ry in (64.0, 126.0):
            b.box('s_rubber', sx, ry, z_frame + sign * 1.9, 2.2, 2.2, 0.8)
    # Full warm cream door leaf sitting cleanly proud of the body bands inside the surround
    b.box('s_cream', 0.0, 94.85, z_end + sign * 0.5, 31.8, 77.7, 1.8)
    # Rounded door window frame + opaque blue-grey painted glass
    b.arch_window_frame('s_rubber', 0.0, 97.5, z_end + sign * 1.7, 18.0, 28.0, 1.8, axis='z', bar=2.0)
    b.box('s_windscreen', 0.0, 111.5, z_end + sign * 1.5, 14.2, 24.2, 1.0)
    # Small silver door handle
    b.box('s_steel', -10.5 * sign, 85.0, z_end + sign * 2.0, 5.0, 1.8, 1.6)


def _sunset_sliding_door(b, side, z_center):
    """Build Sunset's matched double sliding doors + glowing twin windows + grab rails."""
    x_wall = SUNSET['x_body']
    # Recessed door pocket backing
    b.box('s_rubber', side * (x_wall - 1.5), 93.0, z_center, 2.4, 80.5, 34.5)
    # Twin door leaves (persimmon lower, cream upper, narrow centre parting shadow)
    for leaf in (-1, 1):
        lz = z_center + leaf * 8.2
        b.box('s_persimmon', side * (x_wall - 0.8), 72.0, lz, 2.0, 36.2, 15.2)
        b.box('s_cream', side * (x_wall - 0.8), 111.5, lz, 2.0, 43.0, 15.2)
        # Tall narrow rounded door window (glowing pane cleanly proud of door leaf!)
        b.arch_window_frame('s_rubber', side * (x_wall + 0.5), 96.5, lz, 10.4, 30.5, 1.6, axis='x', bar=1.5)
        b.box('s_window_glow', side * (x_wall + 0.35), 111.8, lz, 0.9, 27.2, 7.2, lights=True)
    # Flanking vertical brushed-silver grab rails
    for gz in (z_center - 18.5, z_center + 18.5):
        b.tube('s_steel', [
            (side * (x_wall - 0.2), 62.0, gz),
            (side * SUNSET['x_rail'], 63.5, gz),
            (side * SUNSET['x_rail'], 102.0, gz),
            (side * (x_wall - 0.2), 103.5, gz),
        ], 1.25, n=5)


def _sunset_side_window(b, side, z_center, width, n_loops=2, has_passenger=False, p_shift=0.0):
    """Deep 3D warmly lit side window with hand loops, plush green seats & optional silhouette."""
    x_wall = SUNSET['x_body']
    y0, y1 = SUNSET['win_y0'], SUNSET['win_y1']
    h = y1 - y0
    ym = (y0 + y1) * 0.5
    # Glowing warm golden back-wall of the recessed interior (on *Lights mesh!)
    b.box('s_window_glow', side * (x_wall - 6.8), ym, z_center, 1.2, h - 1.2, width - 1.2, lights=True)
    # Plush mossy-green Japanese bench seat back along bottom of recess
    b.box('s_seat', side * (x_wall - 5.2), y0 + 5.2, z_center, 2.8, 8.8, width - 3.6, chamfer=1.0)
    # Subtle dark passenger silhouette (head + shoulders) inside selected windows
    if has_passenger:
        pz = z_center + p_shift
        b.dome_ball('s_silhouette', side * (x_wall - 5.4), y0 + 16.5, pz, 1.8, 4.6, 4.2, n=6, m=3)
        b.box('s_silhouette', side * (x_wall - 5.4), y0 + 8.5, pz, 2.2, 9.0, 11.5)
    # Dangling hand-loops (tsurikawa) hanging from upper reveal
    for i in range(n_loops):
        t = (i + 0.5) / n_loops - 0.5
        lz = z_center + t * (width * 0.62)
        b.box('s_steel', side * (x_wall - 3.0), y1 - 4.0, lz, 0.8, 5.2, 0.8)
        # Clean cream triangle/trapezoid hand-loop grip (readable & Quest-3 lean)
        b.box('s_cream', side * (x_wall - 3.0), y1 - 9.8, lz, 1.0, 1.1, 3.8)
        for ls in (-1, 1):
            b.box('s_cream', side * (x_wall - 3.0), y1 - 7.8, lz + ls * 1.4, 1.0, 3.4, 0.9)
    # Outer charcoal rubber gasket surround + thin horizontal mid-sash bar
    b.arch_window_frame('s_rubber', side * (x_wall + 0.2), y0, z_center, width + 1.6, h + 1.4, 2.2, axis='x', bar=2.0)
    b.box('s_steel', side * (x_wall - 0.2), y0 + h * 0.42, z_center, 1.2, 1.2, width - 2.0)


def _sunset_roof_vent(b, z_center):
    """Low inset Japanese country-train mushroom/oval silver roof ventilator."""
    # Base plinth recessed smoothly into the roof crown
    b.lathe('s_rubber', 0.0, SUNSET['y_crown'] - 0.5, z_center,
            [(0.0, 13.5), (3.6, 13.0)], axis='y', n=10, sx=1.18, sz=1.55)
    # Broad domed silver vent hood (max Y = 166.0 mm)
    b.lathe('s_steel', 0.0, SUNSET['y_crown'] + 2.6, z_center, [
        (0.0, 15.2),
        (2.4, 15.5),
        (4.8, 12.2),
        (5.6, 4.0),
    ], axis='y', n=10, sx=1.18, sz=1.55)


def _sunset_body_bands(b, half_z, window_spans, skip_z_roof=None):
    """Build the matched persimmon / cream / persimmon body shell & curved silver roof.

    window_spans: list of (z0, z1) intervals along sides where upper cream wall is recessed
    for real 3D window pockets.
    """
    xb = SUNSET['x_body']
    cr = SUNSET['corner_r']
    out = b.rounded_rect_2d(xb, half_z, cr, n_arc=3)

    # Exact floor rub-rail (bottom Y = 50.0 mm)
    b.plan_band('s_rub', out, SUNSET['y_floor'], SUNSET['y_rub'], scale_bot=0.988, scale_top=1.0)
    # Persimmon lower skirt (Y = 53.5..90.0 mm)
    b.plan_band('s_persimmon', out, SUNSET['y_rub'], SUNSET['y_skirt'])

    # Cream window band (Y = 90.0..133.5 mm):
    # Inner core solid (narrower in X so side windows have real 7 mm deep recesses)
    core_out = b.rounded_rect_2d(xb - 8.0, half_z - 1.5, max(4.0, cr - 6.0), n_arc=2)
    b.plan_band('s_cream', core_out, SUNSET['y_skirt'], SUNSET['y_cream'])

    # Full-width cream sill & lintel ribbons above/below side windows
    b.plan_band('s_cream', out, SUNSET['y_skirt'], SUNSET['win_y0'])
    b.plan_band('s_cream', out, SUNSET['win_y1'], SUNSET['y_cream'])

    # End bulkheads in cream band (rounded corners within 20 mm of both ends)
    end_z = half_z - cr - 2.0
    # Build solid cream end caps (front and rear) matching the exact rounded corners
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

    # Side cream piers between recessed window spans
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
            b.box('s_cream', s * (xb - 4.2), (SUNSET['win_y0'] + SUNSET['win_y1']) * 0.5, zc,
                  8.4, SUNSET['win_y1'] - SUNSET['win_y0'] + 0.4, zd + 0.4)

    # Persimmon upper brow/cantrail (Y = 133.5..144.0 mm)
    b.plan_band('s_persimmon', out, SUNSET['y_cream'], SUNSET['y_brow'])

    # Subtle silver rain drip rail along eaves
    eave_out = b.rounded_rect_2d(SUNSET['x_eave'], half_z + 0.4, cr + 0.6, n_arc=3)
    b.plan_band('s_steel', eave_out, SUNSET['y_brow'] - 0.8, SUNSET['y_brow'] + 1.2)

    # Low curved silver-grey roof (Y = 144.0..158.0 mm)
    if skip_z_roof is None:
        b.domed_roof('s_roof', eave_out, y_eave=SUNSET['y_brow'],
                     rise=SUNSET['y_crown'] - SUNSET['y_brow'] - 1.5, thick=2.6, steps=4)
    else:
        # Roof with an open centred luggage recess (SunsetTrailer):
        # Exact cargo recess floor at Y = 154.0 mm, clear opening 50x50 mm centred at Z=0!
        b.box('s_deck_wood', 0.0, 151.0, 0.0, 56.0, 6.0, 56.0)
        # Front & rear curved roof halves (Z = +26..+99 and -99..-26)
        for sign in (-1, 1):
            zs = [sign * t for t in (26.0, 62.0, 88.0, half_z - 1.0)]
            if sign < 0:
                zs = list(reversed(zs))
            arch_rings = []
            for z in zs:
                dz = max(0.0, abs(z) - (half_z - cr))
                hw_z = (SUNSET['x_eave'] - cr) + math.sqrt(max(0.0, cr * cr - dz * dz))
                tip_drop = 2.8 * (dz / max(1.0, cr)) ** 2
                ring = []
                for k in range(7):
                    u = -1.0 + 2.0 * k / 6.0
                    x = u * hw_z
                    y = SUNSET['y_brow'] + (SUNSET['y_crown'] - SUNSET['y_brow'] - tip_drop) * math.cos(u * math.pi * 0.5) ** 0.72
                    ring.append((x, y, z))
                ring.append((hw_z * 0.92, SUNSET['y_brow'] - 0.5, z))
                ring.append((-hw_z * 0.92, SUNSET['y_brow'] - 0.5, z))
                arch_rings.append(ring)
            b.loft('s_roof', arch_rings, smooth=True)

        # Curved side roof shoulders flanking the open centre luggage recess (Z in [-27, +27])
        for side in (-1, 1):
            sh_rings = []
            for z in (-27.0, 27.0):
                ring = []
                for k in range(4):
                    u = 0.46 + 0.54 * k / 3.0
                    x = side * u * SUNSET['x_eave']
                    y = SUNSET['y_brow'] + (SUNSET['y_crown'] - SUNSET['y_brow']) * math.cos(u * math.pi * 0.5) ** 0.72
                    ring.append((x, y, z))
                ring.append((side * SUNSET['x_eave'] * 0.92, SUNSET['y_brow'] - 0.5, z))
                ring.append((side * 25.0, SUNSET['y_brow'] - 0.5, z))
                sh_rings.append(ring)
            b.loft('s_roof', sh_rings, smooth=True)

        # Neat brushed-silver combing & luggage rail rim around the 50x50 mm open recess
        # Butt-joined corners (ZERO coplanar overlap!)
        for s in (-1, 1):
            b.box('s_steel', s * 26.8, 156.8, 0.0, 3.6, 5.6, 50.0)
            b.box('s_steel', 0.0, 156.8, s * 26.8, 57.2, 5.6, 3.6)


def build_sunset_cab():
    b = ShellBuilder('SunsetCab')
    half_z = 132.0  # Gangway surround sits cleanly at +-135.4 mm (<= 136.0 mm limit)

    # Side window openings (3 generous warmly lit windows + forward sliding door zone)
    win_centers = [35.0, -20.0, -75.0]
    win_w = 41.0
    win_spans = [(z - win_w / 2, z + win_w / 2) for z in win_centers]
    _sunset_body_bands(b, half_z, win_spans)

    # --- Front Face (+Z = +132.5 mm): gangway door, twin blue-grey windscreens, wipers, lamps ---
    _sunset_vestibule_end(b, half_z, sign=1)

    # Two recessed blue-grey driver windscreens + fine dark wipers
    for s in (-1, 1):
        wx = s * 34.5
        b.arch_window_frame('s_rubber', wx, 95.5, half_z + 0.2, 22.0, 32.0, 2.2, axis='z', bar=2.0)
        b.box('s_windscreen', wx, 111.5, half_z - 0.5, 18.4, 28.4, 1.6)
        # Subtle seat edge visible inside windscreen bottom
        b.box('s_seat', wx, 99.5, half_z - 0.1, 12.0, 3.5, 1.0)
        # Fine angled windscreen wiper sitting neatly in front of glass
        b.tube('s_rubber', [
            (wx - s * 4.0, 96.5, half_z + 1.0),
            (wx + s * 5.0, 113.5, half_z + 1.0),
        ], 0.75, n=5)
        b.box('s_rubber', wx + s * 5.0, 113.5, half_z + 1.0, 1.4, 9.5, 1.0)
        # Lower round marker light + tiny vertical silver grab handle above it
        b.lathe('s_rubber', s * 35.5, 65.5, half_z - 0.6, [(0.0, 5.6), (1.8, 5.2)], axis='z', n=10)
        b.lathe('s_steel', s * 35.5, 65.5, half_z + 0.6, [(0.0, 5.0), (1.2, 4.4)], axis='z', n=10)
        b.lathe('s_marker_amber', s * 35.5, 65.5, half_z + 1.3,
                [(0.0, 3.4), (0.8, 1.8)], axis='z', n=10, lights=True)
        b.tube('s_steel', [
            (s * 35.5, 74.0, half_z - 0.2),
            (s * 35.5, 74.5, half_z + 1.8),
            (s * 35.5, 81.5, half_z + 1.8),
            (s * 35.5, 82.0, half_z - 0.2),
        ], 0.9, n=5)

    # Centred roof-mounted warm round headlamp nestled into aerodynamic silver fairing
    # Socket headlamp_lens_mm = (0.0, 158.0, 131.5)
    b.lathe('s_roof', 0.0, 158.0, 108.3, [
        (0.0, 6.0),
        (8.0, 10.6),
        (20.5, 11.2),
        (21.8, 10.4),
    ], axis='z', n=14)
    b.lathe('s_steel', 0.0, 158.0, 129.1,
            [(0.0, 10.6), (1.8, 10.2), (2.2, 8.6)], axis='z', n=14)
    b.lathe('s_lamp_warm', 0.0, 158.0, 130.1,
            [(0.0, 8.1), (1.0, 6.4), (1.4, 2.4)], axis='z', n=14, lights=True)

    # --- Rear simple vestibule end (-Z = -132.5 mm) ---
    _sunset_vestibule_end(b, -half_z, sign=-1)

    # --- Both Sides: forward sliding door + 3 deeply lit windows + details ---
    for side in (-1, 1):
        _sunset_sliding_door(b, side, 89.0)
        for idx, wz in enumerate(win_centers):
            _sunset_side_window(b, side, wz, win_w, n_loops=3,
                                has_passenger=(idx != 1), p_shift=(4.0 if idx == 0 else -5.0) * side)
        # Small brushed-silver inspection / card plates & rear corner grab rail
        b.box('s_steel', side * (SUNSET['x_body'] + 0.5), 81.0, 62.0, 1.2, 7.0, 10.5)
        b.box('s_steel', side * (SUNSET['x_body'] + 0.5), 59.5, -108.0, 1.2, 6.5, 12.0)
        b.box('s_steel', side * (SUNSET['x_body'] + 0.5), 127.0, 65.0, 1.2, 5.0, 6.0)
        b.tube('s_steel', [
            (side * (SUNSET['x_body'] - 0.2), 62.0, -116.0),
            (side * SUNSET['x_rail'], 63.5, -116.0),
            (side * SUNSET['x_rail'], 102.0, -116.0),
            (side * (SUNSET['x_body'] - 0.2), 103.5, -116.0),
        ], 1.2, n=5)

    # --- Two inset silver roof ventilators ---
    _sunset_roof_vent(b, 35.0)
    _sunset_roof_vent(b, -58.0)

    return b


def build_sunset_trailer():
    b = ShellBuilder('SunsetTrailer')
    half_z = 95.8  # Gangway surrounds + bolts sit cleanly at +-99.7 mm (<= 100.0 mm limit)

    # Centred side doorway at Z=0 on BOTH sides, flanked by 2 warmly lit windows each side
    win_centers = [-68.0, -37.5, 37.5, 68.0]
    win_w = 24.5
    win_spans = [(z - win_w / 2, z + win_w / 2) for z in win_centers]
    _sunset_body_bands(b, half_z, win_spans, skip_z_roof=(-25.0, 25.0))

    # Simple matching vestibule ends at BOTH +Z and -Z (no extra driver cab!)
    _sunset_vestibule_end(b, half_z, sign=1)
    _sunset_vestibule_end(b, -half_z, sign=-1)

    # Both Sides: centred sliding double doors at Z=0 + 4 deep lit windows
    for side in (-1, 1):
        _sunset_sliding_door(b, side, 0.0)
        for idx, wz in enumerate(win_centers):
            _sunset_side_window(b, side, wz, win_w, n_loops=2,
                                has_passenger=((idx + (1 if side > 0 else 0)) % 2 == 0),
                                p_shift=2.5 * side)
        # Matching subtle inspection plates cleanly clear of grab rails
        for iz in (-26.5, 26.5):
            b.box('s_steel', side * (SUNSET['x_body'] + 0.5), 81.0, iz, 1.2, 6.5, 7.5)
        for iz in (-86.0, 86.0):
            b.box('s_steel', side * (SUNSET['x_body'] + 0.5), 59.5, iz, 1.2, 6.0, 9.5)

    # Two matching inset silver roof ventilators flanking the centred 50x50 mm luggage recess
    _sunset_roof_vent(b, 62.0)
    _sunset_roof_vent(b, -62.0)

    return b


# =============================================================================
# MESH BUILD, UV PACK, CYCLES BAKE (1024^2 WEBP ATLAS), EXPORT & INSPECTION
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

    # Triangulate cleanly for deterministic Quest 3 triangle count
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


def _render_views(name, objs, render_dir, with_guides=False):
    """Render 6-view inspection contact sheet (front, rear, left, right, top, 3/4 hero)."""
    render_dir.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    _configure_cycles_device(scene)
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 640
    scene.render.resolution_y = 480
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'Standard'

    world = bpy.data.worlds.new('InspectWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.93, 0.90, 0.84, 1.0)
    bg.inputs['Strength'].default_value = 0.85
    scene.world = world

    # Soft studio key + fill sun lights
    for lname, energy, rot, col in [
        ('KeySun', 2.4, (0.72, 0.25, -0.65), (1.0, 0.96, 0.88)),
        ('FillSun', 0.9, (0.95, -0.20, 2.2), (0.82, 0.90, 1.0)),
    ]:
        ld = bpy.data.lights.new(lname, 'SUN')
        ld.energy = energy
        ld.angle = 0.55
        ld.color = col
        lo = bpy.data.objects.new(lname, ld)
        lo.rotation_euler = rot
        scene.collection.objects.link(lo)

    # Optional visual deck & rails reference plane (only for renders, never exported!)
    temp_objs = []
    if with_guides:
        end, axle, buf = fit.SHELLS[name]
        # Rail plane at Y=0 and deck plate at Y=45..50 mm
        def add_ref_box(rname, loc, scale, col_hex):
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
            o = bpy.context.active_object
            o.name = rname
            o.scale = scale
            m = bpy.data.materials.new(rname + '_m')
            m.use_nodes = True
            m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*srgb_hex(col_hex), 1.0)
            o.data.materials.append(m)
            temp_objs.append(o)
        # Deck plate Y=45..50 mm
        add_ref_box('_ref_deck', xyz(0, 45, 0), (0.108, (2 * end - 10) * 0.001, 0.010), '392d2c')
        # Rails at X=+-40, Y=0
        for s in (-1, 1):
            add_ref_box(f'_ref_rail_{s}', xyz(s * 40, -3, 0), (0.006, 2 * buf * 0.001, 0.006), '7d7570')

    cam_data = bpy.data.cameras.new('InspectCam')
    cam_data.lens = 55.0
    cam_obj = bpy.data.objects.new('InspectCam', cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    target = Vector(xyz(0.0, 108.0, 0.0))
    # Views in railway mm: (label, eye_mm)
    views = [
        ('hero_front_right', (320, 235, 355)),
        ('hero_rear_left', (-320, 235, -355)),
        ('front', (0, 115, 450)),
        ('rear', (0, 115, -450)),
        ('right', (460, 115, 0)),
        ('top', (0, 580, 15)),
    ]
    for label, eye_mm in views:
        eye = Vector(xyz(*eye_mm))
        cam_obj.location = eye
        direction = (target - eye).normalized()
        cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = str(render_dir / f'{name}_{label}.png')
        bpy.ops.render.render(write_still=True)

    for o in temp_objs:
        bpy.data.objects.remove(o, do_unlink=True)


def build_and_export(name, builder_fn, mat_fn, samples=128, render_dir=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    dev = _configure_cycles_device(scene)
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 1
    scene.view_settings.view_transform = 'Standard'
    print(f'[{name}] Cycles device: {dev}, samples={samples}', flush=True)

    # Load mechanical reference guides from fit.py (non-rendering, unselected on export)
    fit.guides(name)

    mat_dict = mat_fn()
    builder = builder_fn()

    objs = []
    for part_name in (name, name + 'Lights'):
        obj = _make_mesh_object(part_name, builder.buckets[part_name], mat_dict, scene.collection)
        if obj is not None:
            objs.append(obj)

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

    # Bake painterly colour + zenith/underside + bevel edge + Cycles raytraced AO via EMIT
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

    # Sanity check: ensure atlas received rich painted pixels
    px = np.empty(side * side * 4, dtype=np.float32)
    atlas.pixels.foreach_get(px)
    assert np.count_nonzero(px[0::4] > 0.01) > side * side * 0.15, f'{name}: atlas appears blank'
    atlas.pack()

    # Final materials:
    # - Main shell: Principled BSDF (receives Three.js sun/dusk/night lighting in-game)
    # - Warm Lights mesh: Unlit Emission (KHR_materials_unlit -> MeshBasicMaterial, glows warmly at dusk/night)
    # Both share the EXACT SAME single 1024x1024 embedded atlas image!
    main_mat = bpy.data.materials.new(name + 'Mat')
    main_mat.use_nodes = True
    m_nodes, m_links = main_mat.node_tree.nodes, main_mat.node_tree.links
    bsdf = m_nodes.get('Principled BSDF')
    bsdf.inputs['Metallic'].default_value = 0.08
    bsdf.inputs['Roughness'].default_value = 0.62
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

    # Verify bounds and triangle count before export
    min_r = [1e9, 1e9, 1e9]
    max_r = [-1e9, -1e9, -1e9]
    tris = 0
    for o in objs:
        tris += len(o.data.polygons)
        for v in o.data.vertices:
            # Blender (X, Y, Z) -> Railway mm (X*1000, Z*1000, -Y*1000)
            rx, ry, rz = v.co.x * 1000.0, v.co.z * 1000.0, -v.co.y * 1000.0
            for i, val in enumerate((rx, ry, rz)):
                min_r[i] = min(min_r[i], val)
                max_r[i] = max(max_r[i], val)

    limit_len, budget = BUDGETS[name]
    print(f'[{name}] tris={tris}/{budget}  '
          f'X=[{min_r[0]:.2f}, {max_r[0]:.2f}]  '
          f'Y=[{min_r[1]:.2f}, {max_r[1]:.2f}]  '
          f'Z=[{min_r[2]:.2f}, {max_r[2]:.2f}] mm', flush=True)
    assert tris <= budget, f'{name}: {tris} exceeds budget {budget}'
    assert min_r[0] >= -60.0 and max_r[0] <= 60.0, f'{name}: X out of +-60 mm'
    assert abs(min_r[1] - 50.0) < 0.05 and max_r[1] <= 170.0, f'{name}: Y out of [50, 170] mm'
    assert min_r[2] >= -limit_len and max_r[2] <= limit_len, f'{name}: Z out of +-{limit_len} mm'

    # Export ONLY the finished shell meshes (never the fit.py guides)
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
        _render_views(name, objs, render_dir, with_guides=True)

    return {
        'name': name,
        'tris': tris,
        'budget': budget,
        'min_mm': tuple(round(v, 2) for v in min_r),
        'max_mm': tuple(round(v, 2) for v in max_r),
        'bytes': size_bytes,
        'sockets': SOCKETS[name],
    }


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    only = None
    render_dir = None
    samples = 128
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
        results.append(build_and_export(name, bfn, mfn, samples=samples, render_dir=render_dir))

    print('\n=== SUMMARY ===')
    for r in results:
        print(f"{r['name']}: {r['tris']}/{r['budget']} tris | "
              f"{r['bytes']:,} bytes | min={r['min_mm']} max={r['max_mm']} mm")


if __name__ == '__main__':
    main()
