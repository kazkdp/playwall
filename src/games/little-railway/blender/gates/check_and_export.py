"""Run in Blender with the artist scene open. Only LR_EXPORT is shipped."""
import bpy, json, struct
from pathlib import Path
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
base=Path(__file__).resolve().parent
out=base/'Gates.glb'
import sys
sys.path.insert(0,str(base))
from dimensions import centres,bounds,keep as boxes
collection=bpy.data.collections['LR_EXPORT']
objects=list(collection.all_objects)
def require(ok,message):
    if not ok:
        raise ValueError(message)
require(objects,'LR_EXPORT is empty. Put the finished meshes in this collection.')
require(all(o.type=='MESH' for o in objects),'Apply and remove all empties, cameras, lights, curves and instances from LR_EXPORT.')
require({o.name for o in objects}==set(centres),'Use LR_Home and LR_Post')
quads=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
vertices=[tuple(p) for box in boxes for p in box]
faces=[tuple(i+j for j in q) for i in range(0,len(vertices),8) for q in quads]
keep=BVHTree.FromPolygons(vertices,faces,epsilon=.0002)
# Index the boxes so even a tiny detail entirely inside one is rejected.
from collections import defaultdict
from itertools import product
from math import floor
cells=defaultdict(list)
for box in boxes:
    p=Vector(box[0])
    axes=Matrix([Vector(box[i])-p for i in (1,2,4)]).transposed().inverted()
    for cell in product(*(range(floor(min(v)*10),floor(max(v)*10)+1) for v in zip(*box))):
        cells[cell].append((p,axes))
def inside(point):
    return any(all(0<=x<=1 for x in inv@(point-p))
               for p,inv in cells[tuple(floor(x*10) for x in point)])
triangles=0
points=[]
for o in objects:
    require(o.name.startswith('LR_'),o.name+' needs LR_ prefix')
    require(o.visible_get() and not o.hide_render and not o.parent and not o.modifiers,o.name+' must be visible, unparented with modifiers applied')
    require(all(abs(o.matrix_world[i][j]-float(i==j))<1e-5 for i in range(4) for j in range(4)),o.name+' apply all transforms')
    m=o.data
    require(len(m.uv_layers)==1 and len(m.polygons)>0 and len(m.materials)==1 and m.materials[0],o.name+' needs one UV set, faces and one material')
    require(all(-.0001<=f<=1.0001 for loop in m.uv_layers[0].data for f in loop.uv),o.name+' UV outside unit square')
    dx,y0,y1,z0,z1=bounds
    require(all(abs(v.co.x-centres[o.name])<=dx+1e-6 and y0<=v.co.y<=y1 and z0<=v.co.z<=z1 for v in m.vertices),o.name+' beyond gate bounds')
    points.extend(tuple(v.co) for v in m.vertices)
    m.calc_loop_triangles()
    triangles+=len(m.loop_triangles)
    bvh=BVHTree.FromPolygons([v.co for v in m.vertices],[tuple(t.vertices) for t in m.loop_triangles],all_triangles=True)
    hits=bvh.overlap(keep)
    require(not hits,f'{o.name} intersects train or lamp overlay volume, (mesh triangle, guide face) {hits[:3]}')
    for v in m.vertices:
        require(not inside(v.co),f'{o.name} inside a protected volume at {v.co}')
lo,hi=[list(map(f,zip(*points))) for f in (min,max)]
require(triangles<=20000 and len(objects)<=4,f'Budget exceeded: {triangles} triangles, {len(objects)} meshes')
bpy.ops.object.select_all(action='DESELECT')
for o in objects:
    o.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
require(set(bpy.context.selected_objects)==set(objects),'Some export objects are not selectable')
tmp=out.with_name('Gates.pending.glb')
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
