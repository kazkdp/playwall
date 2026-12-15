"""Run in a fresh Blender file or import guides(name) into a build script.
All dimensions here are railway millimetres (+Y up, +Z forward).
The guides are non-rendering empties. Export only the selected body meshes.
"""
import bpy
from math import pi

# Half length, axle offset, buffer offset. These are authoring limits, not scaling factors.
SHELLS = {
    'Bramble': (142,43,155),
    'SunsetCab': (136,43,155),
    'SunsetTrailer': (100,57.5,107.5),
}

def xyz(x,y,z):
    return x/1000, -z/1000, y/1000

def guides(name):
    end, axle, buffer = SHELLS[name]
    col = bpy.data.collections.new('GUIDES_'+name)
    bpy.context.scene.collection.children.link(col)
    def marker(label,center,size,style='CUBE'):
        obj = bpy.data.objects.new('GUIDE_'+label,None)
        col.objects.link(obj)
        obj.empty_display_type=style
        obj.empty_display_size=1
        obj.location=xyz(*center)
        w,h,d=size
        obj.scale=(w/2000,d/2000,h/2000)
        obj.hide_select=True
        obj.hide_render=True
        return obj
    marker('Body limit',(0,110,0),(120,120,2*end))
    marker('Deck',(0,45,0),(108,10,2*end-10))
    for sign in [-1,1]:
        marker('Hitch',(0,46,sign*buffer),(4,4,4),'SPHERE')
        marker('Rail',(sign*40,0,0),(5,1,2*buffer))
        for side in [-1,1]:
            wheel=marker('Wheel',(side*40,21,sign*axle),(42,42,42),'CIRCLE')
            wheel.rotation_euler[1]=pi/2
    return col

if __name__=='__main__':
    import sys
    name=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'Bramble'
    guides(name)
