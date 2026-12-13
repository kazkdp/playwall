"""Re-import the shipped GLB into a clean copy of the starter and render five views."""
import bpy
from pathlib import Path
from mathutils import Vector

base = Path(__file__).resolve().parent
scene = bpy.context.scene
assert not bpy.data.collections['LR_EXPORT'].all_objects, 'Open Wayside-Starter.blend for review'
result = bpy.ops.import_scene.gltf(filepath=str(base / 'Wayside.glb'))
assert 'FINISHED' in result, 'Cannot re-import Wayside.glb'
folder = base / 'review'
folder.mkdir(exist_ok=True)
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.film_transparent = True
scene.cycles.samples = 4
scene.cycles.use_denoising = False
cam = bpy.data.objects['Centre']
for name, eye, target, lens in [
    ('Centre',(0,-.94,.18),(0,0,.075),41),
    ('Reverse',(0,.94,.18),(0,0,.075),41),
    ('Mill',(-.35,-.42,.14),(-.24,0,.09),41),
    ('Post',(-.12,-.41,.135),(-.045,0,.085),40),
    ('Lights',(.28,-.42,.02),(.21,0,.08),40),
]:
    # Changes are temporary. The starter and artist scene stay untouched.
    scene.camera = cam
    cam.location = eye
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    scene.render.filepath = str(folder / (name + '.png'))
    bpy.ops.render.render(write_still=True)
