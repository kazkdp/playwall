"""Blender 4.3+ --background --factory-startup --python-exit-code 1 --python prepare.py"""
import bpy, json
from pathlib import Path
from mathutils import Vector
from math import radians
base=Path(__file__).resolve().parent
import sys
sys.path.insert(0,str(base))
from dimensions import centres, lights, keep, box
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
scene.render.engine='CYCLES'
scene.cycles.samples=64
scene.cycles.use_denoising=True
scene.render.resolution_x,scene.render.resolution_y=1600,1000
scene.render.resolution_percentage=100
scene.view_settings.view_transform='Standard'
scene.world=bpy.data.worlds.new('Blue lavender fill')
scene.world.color=(.22,.245,.42)

def collection(name):
    c=bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c
export=collection('LR_EXPORT')
guides=collection('GUIDES_NEVER_EXPORT')
light=collection('LIGHTS_AND_CAMERAS')
guides.hide_render=True

def link(name,dat,c):
    o=bpy.data.objects.new(name,dat)
    c.objects.link(o)
    return o

def mesh(name,points,faces,color):
    m=bpy.data.meshes.new(name)
    m.from_pydata(points,[],faces)
    m.update()
    obj=link(name,m,guides)
    obj.color=(*color,1)
    obj.hide_render=True
    obj.hide_select=True
    return obj
quads=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
def boxes(name,items):
    points=[v for box in items for v in box]
    faces=[tuple(i+j for j in q) for i in range(0,len(points),8) for q in quads]
    obj=mesh(name,points,faces,(1,.05,.03))
    obj.display_type='WIRE'
    return obj
boxes('KEEP_Train_and_light_windows',keep)
for i,p in enumerate(lights):
    marker=link('Socket_'+str(i),None,guides)
    marker.location=p
    marker.empty_display_type='SPHERE'
    marker.empty_display_size=.006
for name,c in centres.items():
    rails=[box((x-.0027,x+.0027),(-.19,.14),(-.009,0)) for x in (c-.04,c+.04)]
    ties=[box((c-.064,c+.064),(y-.0085,y+.0085),(-.022,-.008)) for y in [i*.033 for i in range(-5,5)]]
    boxes('Guide_'+name,rails+ties).display_type='SOLID'
def point(o,target):
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
for name,coord,energy,col in [('Key_Amber',(-3,4,2.4),2.6,(1,.584,.3)),('Fill_Sky',(2,-3,4),1.15,(.58,.68,1))]:
    l=bpy.data.lights.new(name,'SUN')
    l.angle=radians(9)
    l.energy=energy
    l.color=col
    o=link(name,l,light)
    o.location=coord
    point(o,(0,0,0))
for name,x in [('Left',-.38),('Right',.38),('Centre',0)]:
    cam=bpy.data.cameras.new(name)
    cam.lens=39
    cam.clip_start=.01
    o=link(name,cam,light)
    o.location=(x,-1.45,.23)
    point(o,(0,0,.06))
    scene.camera=o
bpy.context.view_layer.active_layer_collection=bpy.context.view_layer.layer_collection.children[export.name]
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Gates-Starter.blend'),compress=True)
