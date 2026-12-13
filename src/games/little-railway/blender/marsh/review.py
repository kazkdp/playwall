"""Three matched views of the exported pigments, with no second lighting pass."""
import bpy
from pathlib import Path
from mathutils import Vector
base=Path(__file__).resolve().parent
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=3
s.cycles.use_denoising=False
s.render.resolution_x=1280
s.render.resolution_y=720
s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.view_settings.view_transform='Standard'
s.world=bpy.data.worlds.new('Dusk')
s.world.color=(.052,.104,.18)
for obj in bpy.data.collections['LR_EXPORT'].all_objects:
    tree=obj.data.materials[0].node_tree
    out=next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL')
    bs=out.inputs['Surface'].links[0].from_node
    if bs.type=='BSDF_PRINCIPLED':
        e=tree.nodes.new('ShaderNodeEmission')
        tree.links.new(bs.inputs['Base Color'].links[0].from_socket,e.inputs['Color'])
        tree.links.new(e.outputs[0],out.inputs['Surface'])
cam=bpy.data.objects.new('Review',bpy.data.cameras.new('Lens'))
s.collection.objects.link(cam);s.camera=cam
cam.data.lens=53
for name,point in [('Front',(0,-.18,.54)),('Left',(-1.38,.14,.52)),('Right',(1.28,.12,.72))]:
    cam.location=point
    cam.rotation_euler=(Vector((-.19,2.48,.36))-cam.location).to_track_quat('-Z','Y').to_euler()
    s.render.filepath=str(base/(name+'.png'))
    bpy.ops.render.render(write_still=True)
