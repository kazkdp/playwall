"""Blender 4.3. Bake the Emerald Express lantern coach shell with vertex colours.
Design in railway millimetres, +Y up and +Z forward. The running gear stays in JS.
"""
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Color, Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parents[2] / 'model' / 'LanternCoach.glb'
parts = {'LanternCoach': ([], [], []), 'CoachLights': ([], [], [])}
pine, jade, ink = '063d35', '08604b', '1b2330'
cream, gold, ochre = 'ffdfa2', 'ffc55c', 'bd6b31'
walnut, cherry, teal = '502222', '92262a', '134353'
amber, pearl = 'ffaf38', 'fff2a4'

# Extrude a 2D outline in the xy, zy or xz plane. Separate solids share a
# material and a vertex-colour stream, including all the inset brasswork.
def prism(c, center, profile, depth, axis=2, light=False):
    verts, faces, colours = parts['CoachLights' if light else 'LanternCoach']
    start, n = len(verts), len(profile)
    for side in [-1, 1]:
        for u, v in profile:
            w = side*depth/2
            x, y, z = [(w, v, u), (u, w, v), (u, v, w)][axis]
            verts.append(((center[0]+x)*.001, -(center[2]+z)*.001, (center[1]+y)*.001))
    # Recessed illuminated panes have one exposed face.
    if light:
        outside = start + (n if center[axis]>0 else 0)
        face = list(range(outside,outside+n))
        # Profile windings differ by axis. Orient from the centre of the car.
        a,b,c1 = [Vector(verts[i]) for i in face[:3]]
        if (b-a).cross(c1-a).dot(a)<0:
            face.reverse()
        faces.append(face)
        colours.append(c)
        return
    faces.append(list(range(start, start+n)))
    faces.append(list(range(start+n, start+2*n)))
    for i in range(n):
        a, b = start+i, start+(i+1)%n
        faces.append([a, b, b+n, a+n])
    colours.extend([c]*(n+2))

def box(c, x,y,z, w,h,d, light=False):
    a,b = w/2,h/2
    prism(c,(x,y,z),[(-a,-b),(a,-b),(a,b),(-a,b)],d,light=light)

def disc(c, center, r,d, axis, light=False, n=10):
    prism(c,center,[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n))
                    for i in range(n)],d,axis,light)

def window(c,x,y,z,w,h,light=False):
    a = w/2
    top = [(a*math.cos(math.pi*i/4),h-4+4*math.sin(math.pi*i/4)) for i in range(5)]
    prism(c,(x,y,z),[(-a,0),(a,0)]+top,1.1,0,light)

def roof(c,y,width,rise,length,thick):
    edge = [(width*i/8, rise*(1-(i/8)**2)) for i in range(-8,9)]
    prism(c,(0,y,0),edge+[(x,h-thick) for x,h in reversed(edge)],length)

# Coach floor seats on the same 50 mm deck used by the other bodies.
box(pine,0,94,0,105,88,188)
box(jade,0,70,0,107,34,189)
box(cream,0,110,0,107,46,189)
for y,h,c in [(53,3,ochre),(56,1.5,gold),(84,2,gold),(87,3,walnut),(135,4,pine),(138,2,gold)]:
    box(c,0,y,0,110,h,191)

for s in [-1,1]:
    # Recessed central door faces the far platform whichever way the train bends.
    box(walnut,55*s,94,0,4,81,34)
    box(cherry,57*s,93,0,1,77,30)
    window(gold,s*58,89,0,25,41)
    window(amber,s*58.7,91,0,21,37,True)
    box(gold,s*59,70,0,1.6,22,24)
    box(pine,s*60,70,0,1,19,21)
    prism(gold,(s*61,70,0),[(0,7),(5,0),(0,-7),(-5,0)],1,0)
    box(ochre,s*58,51,0,11,2,37)
    for sign in [-1,1]:
        z = sign*17
        box(gold,s*58,94,z,2,80,2)
        box(gold,s*60,79,z,2,21,2)
        for y in [69,89]:
            box(ochre,s*58,y,z,5,2,3)
    for j,z in enumerate([-73,-37,37,73]):
        # Warm upper lights, toy curtains and silhouettes behind deep walnut frames.
        window(walnut,s*54.4,89,z,32,44)
        window(ochre,s*55.2,90,z,29,42)
        window(amber,s*56,92,z,26,38,True)
        window(pearl,s*56.7,94,z,21,34,True)
        for side in [-1,1]:
            prism(cherry,(s*57.6,0,z),[(side*13,93),(side*8,93),(side*11,106),
                  (side*7,126),(side*12,127)],1,0)
            box(gold,s*58,105,z+10*side,1.5,2,5)
        box(walnut,s*58,118,z,1.6,2,26)
        box(gold,s*56,89,z,5,2,33)
        if (j+s)%3:
            shift = z+2*s
            disc(ink,(s*58,108,shift),5,1.2,0)
            prism(ink,(s*58,0,shift),[(-8,92),(8,92),(6,101),(0,105),(-6,101)],1.2,0)
            if j%2:
                box(ink,s*58,112,shift,1.6,2,15)
                box(ink,s*58,114,shift,1.6,4,8)
            box('cc4525',s*59,103,shift,1,2,9)
        box(ochre,s*54,70,z,1.6,22,31)
        box(jade,s*55,70,z,1.6,19.5,28)
        for h in [-7,7]:
            box(pine,s*56,70+h,z,1,1,24)
    for z in [-91,91]:
        box(gold,s*54,95,z,3,77,3)
    # End vestibule, side panes and safety rails.
    box(walnut,0,95,s*95,37,80,2)
    box(jade,0,94,s*96,33,77,1.6)
    for x in [-35,0,35]:
        box(walnut,x,110,s*97,25,36,2)
        box(amber,x,110,s*98,21,32,1.5,True)
        box(pearl,x,110,s*99,17,28,1,True)
        box(walnut,x,118,s*100,20,2,1)
        box(gold,x,91,s*99,24,2,2)
    for x in [-47,47]:
        box(gold,x,74,s*97,2,35,3)
# Bow roof with rain gutters, standing seams, and a little clerestory.
roof(teal,144,61,12,202,5)
for s in [-1,1]:
    box(ochre,s*60,140,0,3,3,201)
    box(gold,s*60,142,0,2,1.5,201)
for z in [-97,-57,-20,20,57,97]:
    edge = [(x,145+12*(1-(x/61)**2)) for x in range(-60,61,15)]
    prism('397485',(0,0,z),edge+[(x,h-1.8) for x,h in reversed(edge)],1.7)
box(pine,0,157,0,41,10,135)
for s in [-1,1]:
    for z in range(-54,55,18):
        prism(amber,(s*21,159,z),[(-7,-2.5),(7,-2.5),(7,2.5),(-7,2.5)],1.5,0,True)
roof(ochre,164,24,5,142,2.8)
roof('ab5032',165,23,5,141,2)
for s in [-1,1]:
    box(gold,s*23,164,0,2,1.5,142)
disc(ink,(0,72,-98),10,5,2)
disc(gold,(0,72,-101),8,3,2)
disc('ff3116',(0,72,-103),6,2,2,True)
disc('ff9765',(0,73,-104.5),3,1,2,True)

total=0
for name,(verts,faces,colours) in parts.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    bm=bmesh.new()
    bm.from_mesh(mesh)
    if name!='CoachLights':
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    tint=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
    palette={c: Color(tuple(k/255 for k in bytes.fromhex(c))).from_srgb_to_scene_linear()
             for c in set(colours)}
    for face,c in zip(mesh.polygons,colours):
        for loop in face.loop_indices:
            x,y,h = mesh.vertices[mesh.loops[loop].vertex_index].co
            shade = 1 if name=='CoachLights' else (.81+.13*face.normal.z+.06*math.sin(h*89))
            tint.data[loop].color=(*[v*shade for v in palette[c]],1)
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    surface=mat.node_tree.nodes.get('Principled BSDF')
    surface.inputs['Metallic'].default_value=.16
    surface.inputs['Roughness'].default_value=.44
    attr=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Color'
    mat.node_tree.links.new(attr.outputs['Color'],surface.inputs['Base Color'])
    mesh.materials.append(mat)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    total+=len(mesh.loop_triangles)
assert total<4500, total
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_yup=True,
    export_animations=False,export_texcoords=False,export_vertex_color='ACTIVE')
print(out, total, 'triangles', out.stat().st_size, 'bytes')
