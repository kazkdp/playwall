"""Run in Blender from the little-railway folder. +Z forward imports as -Y."""
import math
import os

import bpy
from mathutils.bvhtree import BVHTree


def tree(obj):
    vertices = [obj.matrix_world @ v.co for v in obj.data.vertices]
    return BVHTree.FromPolygons(vertices, [p.vertices[:] for p in obj.data.polygons])


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath('model/emerald-express.glb'))
objects = bpy.data.objects
body = tree(objects['Body'])
for degree in range(0, 360, 5):
    angle = math.radians(degree)
    for name in ['FrontAxle', 'RearAxle']:
        axle = objects[name]
        axle.rotation_mode = 'XYZ'
        axle.rotation_euler.x = angle
    for side in 'RL':
        phase = angle + (math.pi/2 if side == 'L' else 0)
        y = .012 * math.cos(phase)
        z = .043 + .012 * math.sin(phase)
        for name in ['MainRod', 'Coupling']:
            obj = objects[name + side]
            obj.location.y = -z
            obj.location.z = .034 + y
            if name == 'MainRod':
                obj.rotation_mode = 'XYZ'
                obj.rotation_euler.x = math.asin(y/.051)
        objects['Slider' + side].location.y = -(z + math.sqrt(.051**2-y**2))
    bpy.context.view_layer.update()
    for name in ('MainRodR', 'CouplingR', 'SliderR', 'FrontAxle', 'RearAxle',
                 'MainRodL', 'CouplingL', 'SliderL'):
        if body.overlap(tree(objects[name])):
            raise RuntimeError(f'{name} intersects Body at {degree} degrees')
print('PASS: 72 poses, two wheelsets and six rod/slider meshes against Body')
