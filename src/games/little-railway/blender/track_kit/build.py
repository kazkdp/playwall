"""Build local modular fittings in mm. Bake the shared sheet in linear light."""
import bpy, bmesh, sys, random, os
import numpy as np
from pathlib import Path
from math import sin,cos,tau
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from sockets import parts
base=Path(bpy.data.filepath).parent
scene=bpy.context.scene
rng=random.Random(73)
materials={}
def linear(hexcode):
    return tuple(((int(hexcode[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))
def paint(name,hexcode,satin=False,core=False):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    shader=nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.39 if satin else .84
    body=linear(hexcode)
    if core:
        shader.inputs['Emission Color'].default_value=(*body,1)
        shader.inputs['Emission Strength'].default_value=.67
    coord=nodes.new('ShaderNodeTexCoord')
    grain=nodes.new('ShaderNodeVectorMath')
    grain.operation='MULTIPLY'
    grain.inputs[1].default_value=(.18,1,1) if name=='cedar' else (1,1,.58)
    link(coord.outputs['Object'],grain.inputs[0])
    noise=nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=173 if name=='cedar' else 97
    noise.inputs['Detail'].default_value=3
    link(grain.outputs[0],noise.inputs[0])
    shades=nodes.new('ShaderNodeValToRGB')
    ramp=shades.color_ramp
    ramp.interpolation='EASE'
    for i,(pos,k) in enumerate([(.24,.61),(.47,.89),(.51,1),(.74,1.24)]):
        e=ramp.elements[0] if i==0 else ramp.elements[-1] if i==3 else ramp.elements.new(pos)
        e.position=pos
        e.color=(*(min(1,c*k) for c in body),1)
    link(noise.outputs['Fac'],shades.inputs[0])
    ao=nodes.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value=.033
    ao.samples=4
    mix=nodes.new('ShaderNodeMixRGB')
    mix.inputs[1].default_value=(*linear('213644'),1)
    link(ao.outputs['AO'],mix.inputs[0])
    link(shades.outputs[0],mix.inputs[2])
    link(mix.outputs[0],shader.inputs['Base Color'])
    materials[name]=mat

for name,hexcode in dict(cedar='944f32',root='613c2e',slate='596875',edge='84908d',
 moss='687e41',leaf='97a853',jade='348b7c',aqua='7df5c9',amber='ffb440',
 honey='d36b23',brass='bd813e',gold='ecba64',copper='387976',deep='254b52',
 red='b74132',cream='f2da9c',leather='803529').items():
    paint(name,hexcode,name in ('brass','gold','copper'),name in ('aqua','amber'))

# Lofts share edges, with flat facets and hand-broken outlines on stone.
def loft(color,rings,closed=False):
    n=len(rings[0])
    first=len(verts)
    for row in rings:
        verts.extend([tuple(Vector(v)*.001) for v in row])
    def face(indices):
        faces.append(indices)
        colors.append(color)
    for i in range(len(rings) if closed else len(rings)-1):
        a=first+i*n
        b=first+((i+1)%len(rings))*n
        for j in range(n):
            k=(j+1)%n
            face((a+j,a+k,b+k,b+j))
    if not closed:
        face(tuple(reversed(range(first,first+n))))
        face(tuple(range(len(verts)-n,len(verts))))

def pot(color,x,y,levels,n=8,jitter=0,spin=0):
    rings=[]
    for z,w,d in levels:
        ring=[]
        for i in range(n):
            a=tau*i/n+spin
            f=1+rng.uniform(-jitter,jitter)
            ring.append((x+f*w*cos(a),y+f*d*sin(a),z+rng.uniform(-1,1)*jitter*22))
        rings.append(ring)
    loft(color,rings)

def beam(color,a,b,r,end=None,n=6):
    axis=(Vector(b)-Vector(a)).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    loft(color,[[Vector(p)+size*(u*cos(tau*i/n)+v*sin(tau*i/n)) for i in range(n)]
                for p,size in [(a,r),(b,r if end is None else end)]])

def line(color,pts,r,end=None,n=6):
    dr=((end or r)-r)/(len(pts)-1)
    for i,(a,b) in enumerate(zip(pts,pts[1:])):
        beam(color,a,b,r+i*dr,r+(i+1)*dr,n)

def block(color,x,y,z,w,d,h):
    # Cut corners keep specular edges narrow even at arm's length.
    a,b=w/2,d/2
    c=min(3,a*.36,b*.36)
    profile=[(-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)]
    loft(color,[[(x+u,y+v,t) for u,v in profile] for t in (z-h/2,z+h/2)])

def rivet(x,y,z,r=4):
    beam('gold',(x,y+2,z),(x,y-3,z),r,r*.7,7)

def clamp():
    block('cedar',0,0,-12,270,61,24)
    for x in (-95,95):
        block('brass',x,0,-15,22,66,30)
        rivet(x,-33,-13,5)
        for s in (-1,1):
            beam('brass',(x,s*24,-21),(x*.8,s*38,-65),8,6)
    for x in (-124,124):
        rivet(x,-31,-12)
    block('deep',0,0,-25,159,52,7)

def roots():
    for j,x in enumerate([-72,-51,56,78]):
        z=-123-(j*19)%43
        line('root',[(x,-29,-38),(x-9,-46,-65),(x+6,-41,-91),
                     (x-7,-33,z+15),(x+2,-37,z)],5,1,5)
        line('root',[(x+6,-41,-91),(x+13,-43,-102),(x+12,-39,-116)],2.7,.7,4)
    for i in range(11):
        x=-84+i*16
        z=-44+5*sin(i*2)
        pot('leaf' if i%3==0 else 'moss',x,-35+7*cos(i),[(z-16,12,10),(z,21,17),(z+10,8,8)],6,.12)

def stone(rune):
    pot('slate',0,0,[(-132,38,26),(-106,72,40),(-64,94,55),(-28,75,38)],9,.09,.23)
    if rune:
        # Layered inset socket with an open jade diamond.
        block('edge',0,-48,-80,90,17,82)
        block('deep',0,-58,-80,69,6,65)
        for s in (-1,1):
            line('brass',[(0,-63,-111),(s*31,-63,-80),(0,-63,-49)],3)
            line('slate',[(s*39,-58,-105),(s*39,-58,-78),(s*31,-58,-65)],2)
        beam('jade',(0,-61,-80),(0,-69,-80),22,17,5)
        beam('aqua',(0,-69,-80),(0,-76,-80),16,7,5)
    else:
        for x,z in [(-48,-95),(46,-83),(-24,-115)]:
            pot('edge',x,-24,[(z-21,13,9),(z,32,25),(z+16,23,17)],6,.16)
        pot('jade',0,-47,[(-147,3,3),(-102,27,23),(-58,21,15)],6,.09)
        pot('aqua',0,-64,[(-132,2,2),(-100,14,14),(-77,8,6)],5,.07)
    roots()

def sunstone():
    for j,x in enumerate([-62,54,-29,22,0]):
        y=4 if j<2 else -19 if j<4 else -42
        z=-112-10*j
        pot('honey',x,y,[(z,3,3),(-88,28,21),(-38,25,20),(-22,11,9)],6,.08)
        pot('amber',x,y-14,[(z+9,2,2),(-86,17,12),(-45,10,8)],5,.05)
    for z,r in [(-60,9),(-71,3)]:
        loft('brass' if r==9 else 'gold',[[( (92+r*cos(b))*cos(a),(69+r*cos(b))*sin(a),z+r*sin(b))
               for b in [tau*i/6 for i in range(6)]] for a in [tau*j/20 for j in range(20)]],True)
    for x in range(-72,73,24):
        rivet(x,-77*(1-(x/92)**2)**.5,-60)

def cap():
    for side in (-1,1):
        line('copper',[(0,0,8),(side*32,0,1),(side*59,0,-3),(side*75,0,5)],7,5,8)
        for x in (24,56):
            beam('brass',(side*x,-8,1),(side*x,8,1),3)
    pot('gold',0,0,[(4,9,9),(15,8,8),(24,2,2)])

def semaphore():
    block('red',23,0,0,104,10,26)
    block('cream',53,0,0,14,12,27)
    beam('brass',(0,12,0),(0,-12,0),17,14,12)
    rivet(0,-12,0,7)

def hook():
    beam('deep',(0,9,0),(0,-9,0),15)
    line('brass',[(0,0,0),(29,0,26),(61,0,25),(74,0,8),(75,0,-32),
                  (68,0,-41),(59,0,-36),(58,0,-28)],6,3,8)
    rivet(0,-8,0)

def bag():
    line('root',[(-24,0,-29),(-17,0,-9),(0,0,0),(19,0,-11),(25,0,-28)],4)
    block('leather',0,0,-57,91,34,60)
    block('red',0,-14,-43,93,11,34)
    block('root',0,-19,-55,15,9,46)
    rivet(0,-23,-57,6)
    for x in range(-36,37,9):
        if abs(x)>8:block('cream',x,-20,-55,4,2,1)

def bell():
    beam('root',(0,0,0),(0,0,-58),2)
    pot('brass',0,0,[(-46,20,20),(-40,16,16),(-23,13,13),(-14,7,7)],10,.025)
    pot('gold',0,0,[(-48,21,21),(-44,21,21)],10)
    block('red',0,0,-81,21,3,47)
    block('cream',0,-2,-79,14,2,31)
    rivet(0,-3,-76,4)

source=bpy.data.collections['PAINT_SOURCE']
objects=[]
for name,make in zip(parts,[lambda:stone(False),lambda:stone(True),sunstone,cap,semaphore,hook,bag,bell,clamp]):
    verts,faces,colors=[],[],[]
    make()
    if name=='LR_Yoke':
        # Thin the cedar. Raise the outer straps 2 mm clear of its top.
        verts=[(.90*x,y,.85*z+(.002 if z==0 and abs(x)<.11 else 0)) for x,y,z in verts]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    palette=list(dict.fromkeys(colors))
    for key in palette:mesh.materials.append(materials[key])
    for face,key in zip(mesh.polygons,colors):face.material_index=palette.index(key)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    bmesh.ops.triangulate(bm,faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(name,mesh)
    bpy.data.collections['LR_EXPORT'].objects.link(obj)
    obj.location=Vector(parts[name][0])*.001
    objects.append(obj)
    print(name,len(mesh.polygons),flush=True)

bpy.ops.object.select_all(action='DESELECT')
for obj in objects: obj.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=.98,island_margin=0)
bpy.ops.uv.pack_islands(rotate=True,margin_method='ADD',margin=.00175,shape_method='CONVEX')
bpy.ops.object.mode_set(mode='OBJECT')
for obj in objects:
    copy=obj.copy()
    copy.data=obj.data.copy()
    copy.name='Paint_'+obj.name
    source.objects.link(copy)
source.hide_render=True
source.hide_viewport=True

# Bake separated parts. Preserve the exact assembly transforms for export.
for i,obj in enumerate(objects):
    obj.location.y=i*.56
scene.cycles.use_denoising=False
scene.cycles.samples=int(os.getenv('LR_BAKE_SAMPLES','128'))
scene.render.bake.margin=3
scene.render.bake.margin_type='EXTEND'
scene.render.bake.use_clear=True
side=2048
atlas=bpy.data.images.new('Daylight',side,side,float_buffer=True,alpha=False)
atlas.colorspace_settings.name='Linear Rec.709'
for mat in materials.values():
    nodes=mat.node_tree.nodes
    tex=nodes.new('ShaderNodeTexImage')
    tex.image=atlas
    nodes.active=tex
pixels=np.zeros(side*side*4,dtype=np.float32)
# Diffuse shading, AO and a little broad satin reflection. No world tint
# or emission outside the three crystal-core paints.
bpy.ops.object.bake(type='COMBINED',pass_filter={'DIRECT','INDIRECT','COLOR','DIFFUSE','GLOSSY'})
atlas.pixels.foreach_get(pixels)
if np.count_nonzero(pixels[0::4]>.002)<side*side*.20:
    raise ValueError('Missing daylight coverage. Check Cycles before adding crystal emission.')
bpy.ops.object.bake(type='EMIT')
emit=np.empty_like(pixels)
atlas.pixels.foreach_get(emit)
pixels+=emit
pixels[3::4]=1
np.clip(pixels,0,1,out=pixels)
if emit[1::4].max()<.1:raise ValueError("Missing crystal emission")
atlas.pixels.foreach_set(pixels)
atlas.update()
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
atlas.save_render(str(base/'TrackKit.png'),scene=scene)
image=bpy.data.images.load(str(base/'TrackKit.png'))
image.pack()
material=bpy.data.materials.new('Daylight • unlit')
material.use_nodes=True
nodes=material.node_tree.nodes
nodes.clear()
tex=nodes.new('ShaderNodeTexImage')
tex.image=image
material.node_tree.links.new(tex.outputs['Color'],nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
for obj in objects:
    obj.location=Vector(parts[obj.name][0])*.001
    obj.data.materials.clear()
    obj.data.materials.append(material)
    for f in obj.data.polygons:f.material_index=0
bpy.data.images.remove(atlas)
bpy.ops.wm.save_as_mainfile(filepath=str(base/'TrackKit-Source.blend'))
