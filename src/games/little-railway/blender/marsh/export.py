import bpy
from mathutils.bvhtree import BVHTree
from pathlib import Path
base=Path(__file__).resolve().parent
exec((base/"guides.py").read_text())
keep=BVHTree.FromPolygons(*protected(),epsilon=.0002)
art=list(bpy.data.collections['LR_EXPORT'].all_objects)
assert {o.name for o in art}=={'LR_Ferry','LR_Willow','LR_Reeds'}
bpy.ops.object.select_all(action='DESELECT')
total=0
for o in art:
    assert o.type=='MESH' and not o.modifiers and not o.parent and o.matrix_world.is_identity
    m=o.data;m.calc_loop_triangles()
    total+=len(m.loop_triangles)
    assert len(m.loop_triangles)>0 and all(f.material_index==0 for f in m.polygons)
    assert not BVHTree.FromPolygons([v.co for v in m.vertices],[tuple(t.vertices) for t in m.loop_triangles],all_triangles=True).overlap(keep),o.name+" hits the train, crew or lantern rope"
    assert all(-2.2<v.co.x<2.2 and .75<v.co.y<3.85 and -.15<v.co.z<1.16 for v in m.vertices),o.name+" outside the stage"
    if m.uv_layers:
        assert len(m.uv_layers)==1 and all(-.0001<=n<=1.0001 for l in m.uv_layers[0].data for n in l.uv)
    assert len(m.materials)==1 and (m.color_attributes or m.uv_layers)
    o.select_set(True)
assert total<=48000,total
print('Marsh triangles',total)
bpy.context.view_layer.objects.active=art[0]
bpy.ops.export_scene.gltf(filepath=str(base/'LanternMarsh.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_tangents=False,export_cameras=False,export_lights=False)
