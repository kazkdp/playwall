"""Re-import the shipped GLB into a clean copy of the starter and render five views."""
import bpy
from pathlib import Path
from mathutils import Vector

base = Path(__file__).resolve().parent
scene = bpy.context.scene
assert not bpy.data.collections['LR_EXPORT'].all_objects, 'Open Windroot-Starter.blend for review'
result = bpy.ops.import_scene.gltf(filepath=str(base / 'Windroot.glb'))
assert 'FINISHED' in result, 'Cannot re-import Windroot.glb'
folder = base / 'review'
folder.mkdir(exist_ok=True)
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.film_transparent = True
scene.cycles.samples = 4
scene.cycles.use_denoising = False
cam = bpy.data.objects['Centre']
for name, eye, target, lens in [
    ('Centre', (0, -2.77, .21), (0, 0, 0), 48),
    ('Left', (-.38, -2.77, .21), (0, 0, 0), 48),
    ('Right', (.38, -2.77, .21), (0, 0, 0), 48),
    ('Ticket', (.24, -.43, .17), (.171, .32, .123), 67),
    ('Roots', (-.4, -1.21, -.78), (-.028, .05, -.28), 48),
]:
    # Changes are temporary. The starter and artist scene stay untouched.
    scene.camera = cam
    cam.location = eye
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    scene.render.filepath = str(folder / (name + '.png'))
    bpy.ops.render.render(write_still=True)
