"""Re-import the shipped GLB into a clean copy of the starter and render five views."""
import bpy
from pathlib import Path
from mathutils import Vector

base = Path(__file__).resolve().parent
scene = bpy.context.scene
assert not bpy.data.collections['LR_EXPORT'].all_objects, 'Open Gates-Starter.blend for review'
result = bpy.ops.import_scene.gltf(filepath=str(base / 'Gates.glb'))
assert 'FINISHED' in result, 'Cannot re-import Gates.glb'
folder = base / 'review'
folder.mkdir(exist_ok=True)
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.film_transparent = True
scene.cycles.samples = 4
scene.cycles.use_denoising = False
cam = bpy.data.objects['Centre']
for name, eye, target, lens in [
    ('Centre',(0,-1.45,.23),(0,0,.06),39),
    ('Left',(-.38,-1.45,.23),(0,0,.06),39),
    ('Right',(.38,-1.45,.23),(0,0,.06),39),
    ('Bell',(-.57,-.65,.08),(-.36,0,.065),31),
    ('Flag',(.54,-.67,.145),(.36,0,.065),31),
]:
    # Changes are temporary. The starter and artist scene stay untouched.
    scene.camera = cam
    cam.location = eye
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    scene.render.filepath = str(folder / (name + '.png'))
    bpy.ops.render.render(write_still=True)
