"""Blender 4.3: blender -b -t 4 --python-exit-code 1 -P blender/waystops/build.py"""
from math import pi, cos, sin
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Color

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.max_bounces = 0
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new('Sky')
scene.world.color = (.6, .67, .8)
base = Path(__file__).resolve().parents[2]
cream, ink, gold, copper = 'ffedbc','302039','ffc451','aa5123'
red, rose, jade, pine = 'd93629','ff7855','18958b','13434b'
oak, cedar, honey, fur = '64312b','b75e33','e29346','b66b44'
paints, parts = {}, []

def paint(key):
    if key not in paints:
        mat = bpy.data.materials.new(key)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = (*Color(tuple(v/255 for v in bytes.fromhex(key))).from_srgb_to_scene_linear(), 1)
        paints[key] = mat
    return paints[key]

# Dimensions in millimetres, Y up, facing the child (+Z).
def part(name, pivot=(0,0,0)):
    global verts, faces, colors, smooth
    verts, faces, colors, smooth = [], [], [], []
    parts.append((name, Vector(pivot), verts, faces, colors, smooth))

def face(ids, color, soft=False):
    faces.append(ids)
    colors.append(color)
    smooth.append(soft)

def rings(rows, color, soft=True, cap=True):
    n, start = len(rows[0]), len(verts)
    for row in rows:
        verts.extend(row)
    for j in range(len(rows)-1):
        for i in range(n):
            a = start+j*n+i
            b = start+j*n+(i+1)%n
            face([a,a+n,b+n,b],color(i,j) if callable(color) else color,soft)
    if cap:
        for j in [0,len(rows)-1]:
            face([start+j*n+i for i in range(n)],color(0,max(0,j-1)) if callable(color) else color)

def lathe(c,x,y,z,profile,n=16,depth=1,lobe=0,cap=True):
    rows=[]
    for h,r in profile:
        row=[]
        for i in range(n):
            a=i*2*pi/n
            rr=r*(1-lobe*(1+cos(a*12))/2)
            row.append((x+rr*sin(a),y+h,z+rr*cos(a)*depth))
        rows.append(row)
    rings(rows,c,cap=cap)

def ball(c,x,y,z,r,h=None,d=None,n=10,m=6):
    lathe(c,x,y,z,[((h or r)*sin(t*pi/m),max(.02,r*cos(t*pi/m))) for t in range(-m//2,m//2+1)],n,(d or r)/r)

def box(c,x,y,z,w,h,d,b=0):
    a,f=w/2,d/2
    outline=[(-a,f),(a,f),(a,-f),(-a,-f)]
    if b:
        outline=[(-a+b,f),(a-b,f),(a,f-b),(a,-f+b),(a-b,-f),(-a+b,-f),(-a,-f+b),(-a,f-b)]
    rings([[(x+u,y+j*h/2,z+v) for u,v in outline] for j in [-1,1]],c,False)

def cord(c,a,b,r,n=6):
    axis=(Vector(b)-Vector(a)).normalized()
    u=axis.orthogonal().normalized()*r
    v=axis.cross(u)
    rings([[Vector(p)+u*cos(i*2*pi/n)+v*sin(i*2*pi/n) for i in range(n)] for p in [a,b]],c)

part('Coat')
for s in [-1,1]:
    ball(ink,s*10,6,3,8,6,11)
    ball(copper,s*10,7,10,6,3,5)
lathe(jade,0,0,0,[(9,15),(13,22),(25,21),(39,16),(43,10)],20,.85)
lathe(pine,0,0,0,[(10,18),(13,22.4),(15,22)],20,.85)
for h in [20,28,36]:
    ball(gold,0,h,21-h*.16,2.15,n=8,m=4)
ball(red,0,41,0,21,6,18,16)
ball(rose,-11,40,15,6)
cord(red,(-11,40,16),(-19,23,15),4)

part('Face',(0,43,0))
ball(fur,0,61,0,26,22,22,20,12)
for s in [-1,1]:
    ball(fur,23*s,74,0,13,14,7,14,8)
    ball('ff9983',23*s,74,4,9,10,4)
    ball(cream,9*s,55,16,13,10,9)
    ball(ink,11*s,65,20,3.1,4.6,2.5)
    ball('fffef4',11*s-.8,66.6,22.1,1,n=6,m=4)
    ball(rose,17*s,56,21,4,2,1.3)
    for j in [-1,1]:
        cord(oak,(14*s,54,23),(29*s,54+4*j,23),.48,4)
ball(cream,0,55,21,11,9,8)
ball(ink,0,59,28,5,3.8,4)
ball('fff8e1',-1,60.5,31,1,n=6,m=4)
ball(oak,0,50,27,2,1.7,1)

part('Cap',(0,78,0))
lathe('ee8524',0,0,0,[(76,20),(80,22),(86,19),(90,10),(91,1)],20,.93)
lathe(pine,0,0,0,[(75,21),(79,21.5)],20,.95)
ball(gold,0,76,17,21,1.7,10,16)
ball(red,0,92,0,4,3,4)
ball(gold,0,81,20,4,4,1.8)

for s,name in [(-1,'Port'),(1,'Wave')]:
    part(name,(17*s,36,0))
    cord(jade,(16*s,36,0),(25*s,23,4),6,10)
    cord(gold,(24*s,25,3),(26*s,22,4),6.3,10)
    ball(cream,27*s,20,5,5.4)
    ball(cream,24*s,20,9,2.8)

part('Valise',(-27,20,5))
box(oak,-31,9,5,15,16,28,3)
box(cedar,-31,10,5,16,11,29,3)
for z in [-3,13]:
    box(gold,-31,9,z,16.6,17,2.2)
    cord(oak,(-30,16,z),(-30,20,z),1.4)
cord(oak,(-30,20,-3),(-30,20,13),1.5)
box(cream,-31,10,20,7,5,1)

part('Watch',(0,0,0))
ball(gold,0,0,0,12,12,4,16)
ball(cream,0,0,2,10,10,3,16)
ball(copper,0,13,0,3)
cord(ink,(0,0,5),(0,8,5),1)
cord(ink,(0,0,5),(6,-2,5),1)

part('Halt')
for j in range(-4,5):
    box([cedar,honey,'cc7541'][j%3],16*j,-5,0,15.6,10,118-4*max(0,abs(j)-2)**2,2)
    for s in [-1,1]:
        ball(oak,j*16,0,s*41,1.6,1,1.6,6,4)
for s in [-1,1]:
    box(pine,0,-14,36*s,140,9,12,4)
    box(gold,0,-12,36*s,141,2,13,4)
    for x in [-60,60]:
        lathe(gold,x,0,36*s,[(0,4),(3,5),(6,3)],8)
lathe(pine,0,0,0,[(-27,26),(-17,43),(-9,39)],12)
lathe(gold,0,0,0,[(-30,27),(-26,31),(-23,30)],12)
lathe('6df5da',0,0,0,[(-59,2),(-38,23),(-30,21)],6)

part('Balloon')
# Woven basket, brass rim, four flour sacks and a crown of scalloped gores.
lathe(cedar,0,0,0,[(0,43),(6,43)],16)
lathe(oak,0,0,0,[(0,42),(58,53)],16,cap=False)
for j in range(9):
    lathe([honey,cedar,'efab60'][j%3],0,j*6,0,[(0,42+j),(3,45+j),(6,44+j)],16,cap=False)
lathe(pine,0,0,0,[(53,54),(57,56),(62,54)],16,cap=False)
lathe(gold,0,0,0,[(60,55),(63,55)],16,cap=False)
for i in range(12):
    a=pi*i/6
    p=lambda r,y:(r*sin(a),y,r*cos(a))
    cord(oak,p(44,1),p(55,55),2)
    if i%3==0:
        ball(cream,*p(57,32),11,16,11)
        cord(copper,p(58,44),p(54,60),3)
    if i%2:
        cord(copper,p(52,58),p(87,174),2)
        ball(gold,*p(58,78),4,n=6,m=4)
lathe(gold,0,0,0,[(118,48),(126,54),(134,52)],24)
profile=[(130,51),(146,69),(159,77),(169,85),(206,116),(259,152),
         (303,164),(345,161),(380,145),(407,119),(427,82),(438,43),(442,1)]
def stripe(i,j):
    if j in (1,9): return gold
    if j in (0,2,10,11): return pine if i//4%2 else jade
    return (red if i//4%4==1 else 'e94a29') if i//4%2 else cream
lathe(stripe,0,0,0,profile,48,lobe=.039)
for i in range(12):
    a=pi*i/6
    p=lambda r,y:(r*sin(a),y,r*cos(a))
    for (y,r),(h,t) in zip(profile,profile[1:]):
        cord('98452d',p(r*.961,y),p(t*.961,h),1.25,4)
    a+=pi/12
    for j in [-1,1]:
        for k in [-1,1]:
            v=a+k*.073
            cord(gold if i%2 else jade,p(162,302+j*19),(164*sin(v),302,164*cos(v)),2.4)
ball(gold,0,442,0,13,6,13)

part('Chute')
lathe(lambda i,j:cream if i//3%2 else red,0,0,0,
      [(139,87),(161,82),(181,65),(194,42),(200,1)],36,lobe=.05,cap=False)
for j in range(8):
    a=j*pi/4
    cord(gold,(13*sin(a),40,13*cos(a)),(85*sin(a),140,85*cos(a)),1.1,4)
ball(gold,0,200,0,5)

import runpy
runpy.run_path(str(Path(__file__).with_name('deck.py')))['build'](
    part, ball, box, cord, lathe, rings,
    (cream, ink, gold, copper, red, rose, jade, pine, oak, cedar, honey))

# One atlas, one primitive per pivot. Separate islands in space for neutral
# diffuse sky and contact occlusion without baking an animation pose.
objects=[]
for i,(name,pivot,points,faces,colors,soft) in enumerate(parts):
    mesh=bpy.data.meshes.new(name)
    def xyz(v):
        return Vector((v.x,-v.z,v.y))*.001
    mesh.from_pydata([xyz(Vector(p)-pivot) for p in points],[],faces)
    palette=list(dict.fromkeys(colors))
    for key in palette:
        mesh.materials.append(paint(key))
    for f,key,s in zip(mesh.polygons,colors,soft):
        f.material_index=palette.index(key)
        f.use_smooth=s
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.location=(i,0,0)
    obj.select_set(True)
    objects.append(obj)
bpy.context.view_layer.objects.active=objects[0]
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.12,island_margin=0)
bpy.ops.uv.pack_islands(rotate=True,margin_method='ADD',margin=.00145,shape_method='CONVEX')
bpy.ops.object.mode_set(mode='OBJECT')
sun=bpy.data.lights.new('Window','SUN')
sun.energy=1.55
sun.angle=1.2
light=bpy.data.objects.new('Window',sun)
scene.collection.objects.link(light)
light.rotation_euler=(.55,-.42,-.15)
atlas=bpy.data.images.new('Daylight',2048,2048,alpha=False)
for mat in paints.values():
    nodes=mat.node_tree.nodes
    texture=nodes.new('ShaderNodeTexImage')
    texture.image=atlas
    nodes.active=texture
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','COLOR'},margin=3,margin_type='EXTEND')
atlas.pack()
mat=bpy.data.materials.new('Apricot sky')
mat.use_nodes=True
nodes=mat.node_tree.nodes
nodes.clear()
tex=nodes.new('ShaderNodeTexImage')
tex.image=atlas
mat.node_tree.links.new(tex.outputs['Color'],nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
for obj,(_,pivot,*_) in zip(objects,parts):
    obj.location=xyz(pivot)
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for f in obj.data.polygons:
        f.material_index=0
bpy.ops.export_scene.gltf(filepath=str(base/'model/Waystops.glb'),export_format='GLB',
    use_selection=True,export_image_format='WEBP',export_image_quality=93,export_animations=False)
