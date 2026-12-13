"""Run in Blender with the artist scene open. Only LR_EXPORT is shipped."""
import bpy, json, struct
from pathlib import Path
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
base=Path(__file__).resolve().parent
out=base/'Wayside.glb'
import sys
sys.path.insert(0,str(base))
from sockets import parts
objects=list(bpy.data.collections['LR_EXPORT'].all_objects)
def require(ok,message):
    if not ok: raise ValueError(message)
require({o.name for o in objects}==set(parts),'Check export names')
points=[]
triangles=0
for o in objects:
    p,b,cap=parts[o.name]
    expected=Matrix.Translation(Vector(p)*.001)
    require(o.type=='MESH' and not o.parent and not o.modifiers and o.visible_get() and not o.hide_render,o.name+' needs a visible applied mesh')
    require(all(abs(o.matrix_world[i][j]-expected[i][j])<1e-6 for i in range(4) for j in range(4)),o.name+' check pivot and orientation')
    m=o.data
    require(len(m.uv_layers)==1 and len(m.materials)==1 and m.materials[0],o.name+' UV or material')
    m.calc_loop_triangles()
    require(0<len(m.loop_triangles)<=cap,o.name+' triangle budget')
    triangles+=len(m.loop_triangles)
    for v in m.vertices:
        x,y,z=v.co*1000
        require(abs(x)<=b[0]+.001 and abs(y)<=b[1]+.001 and b[2]-.001<=z<=b[3]+.001,o.name+' outside bounds')
        if o.name=='LR_Sails': require(x*x+z*z<=83.001**2,o.name+' swept radius')
        if o.name=='LR_Mill': require(x*x+y*y<=47.001**2,o.name+' base radius')
        points.append(tuple(o.matrix_world@v.co))
lo,hi=[list(map(f,zip(*points))) for f in (min,max)]
bpy.ops.object.select_all(action='DESELECT')
for o in objects:
    o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
require(set(bpy.context.selected_objects)==set(objects),'Some export objects are not selectable')
tmp=out.with_name('Wayside.pending.glb')
result=bpy.ops.export_scene.gltf(filepath=str(tmp),export_format='GLB',use_selection=True,
    export_yup=True,export_texcoords=True,export_normals=True,export_tangents=False,
    export_animations=False,export_cameras=False,export_lights=False,export_materials='EXPORT',
    export_draco_mesh_compression_enable=False)
require('FINISHED' in result,'GLB export failed')
blob=tmp.read_bytes()
doc=json.loads(blob[20:20+struct.unpack_from('<I',blob,12)[0]])
require(len(doc.get('meshes',[]))>0 and len(doc.get('nodes',[]))==len(objects),'Unexpected export hierarchy')
require(not set(doc.get('extensionsRequired',[]))-{'KHR_materials_unlit'},'Unexpected GLB extensions')
require(all('bufferView' in im and im['mimeType'] in ('image/png','image/jpeg') for im in doc.get('images',[])),'Embed PNG or JPEG only')
require(len(blob)<=9*1024**2,'GLB over 9 MiB')
tmp.replace(out)
report=dict(triangles=triangles,meshes=[o.name for o in objects],boundsBlender=[lo,hi],bytes=len(blob),
            images=len(doc.get('images',[])),materials=len(doc.get('materials',[])))
(base/'fit-report.json').write_text(json.dumps(report,indent=2))
print('FIT PASS',report)
