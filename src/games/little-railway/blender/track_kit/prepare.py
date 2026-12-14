"""Neutral daylight studio, kept separate from the modular export."""
import bpy, sys
from pathlib import Path
from mathutils import Vector

base=Path(sys.argv[-1]).resolve()
base.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
scene.cycles.samples=128
scene.cycles.diffuse_bounces=3
scene.cycles.device='CPU'
scene.view_settings.view_transform='Standard'
scene.render.resolution_x,scene.render.resolution_y=1600,1000
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Skylight')
scene.world.color=(.48,.54,.63)
for name in ('LR_EXPORT','PAINT_SOURCE'):
    scene.collection.children.link(bpy.data.collections.new(name))
for name,loc,power,tint in [
    ('Softbox',(-1,-1.6,3),145,(1,.96,.88)),
    ('Bounce',(1,1,1.2),30,(.75,.89,1))]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=bpy.context.object
    o.name=name
    o.data.energy=power
    o.data.color=tint
    o.data.size=3
    o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
scene.camera=bpy.context.object
bpy.ops.wm.save_as_mainfile(filepath=str(base/'TrackKit-Starter.blend'))
