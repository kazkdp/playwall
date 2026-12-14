"""Reimport shipping GLB. Render the front and reverse with no scene tint."""
import bpy, sys
from pathlib import Path
from mathutils import Vector
base=Path(sys.argv[-1])
sys.path.insert(0,str(Path(__file__).resolve().parent))
from sockets import parts
scene=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(base/'TrackKit-Q90.glb'))
if set(parts)!={o.name for o in scene.objects if o.type=='MESH'}:
    raise ValueError('Incomplete reimport')
if not any(tuple(im.size)==(2048,2048) for im in bpy.data.images):
    raise ValueError('WebP did not decode')
scene.cycles.samples=4
scene.cycles.use_denoising=False
scene.render.image_settings.file_format='PNG'
for label,eye in [('Front',(0,-1.27,-.24)),('Back',(.12,1.34,.14))]:
    cam=scene.camera
    cam.location=eye
    cam.rotation_euler=(Vector((0,0,-.09))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=43
    scene.render.filepath=str(base/(label+'.png'))
    bpy.ops.render.render(write_still=True)
