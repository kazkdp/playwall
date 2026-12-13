"""Blender 4.3+  |  blender -b -t 4 --python-exit-code 1 -P build.py"""
import bpy, math, random, json
from mathutils import Vector
from math import sin,cos,pi
from pathlib import Path
base=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def collection(name):
    c=bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c
art=collection('LR_EXPORT')
guide=collection('KEEP')
rng=random.Random(831)
rand=rng.uniform
tau=pi*2
verts=[]; faces=[]; colors=[]
def face(v,c):
    k=len(verts)
    verts.extend(v)
    faces.append(tuple(range(k,k+len(v))))
    colors.append(c)
def rod(a,b,r,c,t=None,n=7):
    a,b=Vector(a),Vector(b)
    w=(b-a).normalized()
    u=w.orthogonal().normalized()
    v=w.cross(u)
    rim=[u*cos(tau*i/n)+v*sin(tau*i/n) for i in range(n)]
    A=[a+r*d for d in rim]; B=[b+(r if t is None else t)*d for d in rim]
    for i in range(n):face([A[i-1],A[i],B[i],B[i-1]],c)
    face(A[::-1],c);face(B,c)
def box(x,y,z,w,d,h,c,angle=0):
    p=[(x+i*w/2,y+(j*d*cos(angle)-k*h*sin(angle))/2,z+(j*d*sin(angle)+k*h*cos(angle))/2)
       for i in (-1,1) for j in (-1,1) for k in (-1,1)]
    for q in [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]:
        face([p[i] for i in q],c)
def finish(name):
    m=bpy.data.meshes.new(name)
    m.from_pydata(verts,[],faces); m.update()
    o=bpy.data.objects.new(name,m);art.objects.link(o)
    attr=m.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='CORNER')
    sun=Vector((-.65,-.4,.7)).normalized()
    for f,h in zip(m.polygons,colors):
        col=[((h>>i&255)/255)**2.2 for i in (16,8,0)]
        light=rand(.91,1.05)*(.57+.54*max(0,f.normal.dot(sun)))
        for j in f.loop_indices:
            x,y,z=m.vertices[m.loops[j].vertex_index].co
            hot=math.exp(-8*math.dist((x,y,z),(.165,2.43,.30)))
            a=light*(.6+.4*min(1,max(0,(z+.05)*5)))
            rgb=[v*(a*l+hot*g) for v,l,g in zip(col,(.88,1,1.18),(2.4,1.2,.3))]
            attr.data[j].color=(*(col if h in (paper,honey) else rgb),1)
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    tree=mat.node_tree
    tint=tree.nodes.new('ShaderNodeVertexColor');tint.layer_name='Tint'
    tree.links.new(tint.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Base Color'])
    m.materials.append(mat)
    verts.clear();faces.clear();colors.clear()
oak=0x915849;ink=0x402e42;brass=0xe6aa5d;paper=0xffe1a0;honey=0xff9946
# Ferry office with a copper hipped roof, timber braces, lattice and tide gauge.
for x in (-.072,.105,.29):
    for y in (2.36,2.63):
        rod((x,y,-.07),(x,y,.234),.016,oak)
        rod((x,y,.193),(x,y,.206),.017,brass)
        rod((x,y,.04),(x+.068,y,.20),.008,ink)
for i in range(23):
    box(-.108+i*.019,2.49,.22,.0185,.348,.021,rng.choice([oak,0xb97a54,0x744137]))
box(.108,2.49,.195,.44,.022,.031,ink)
box(.115,2.522,.313,.313,.201,.17,0x9a4834)
for x in (-.045,.08,.28):
    box(x,2.37,.315,.015,.015,.194,oak)
    box(x,2.37,.24,.019,.019,.009,brass)
for x in (.014,.128,.214):
    box(x,2.414,.298,.079,.01,.121,ink)
    box(x,2.406,.304,.068,.008,.096,paper if x!=.014 else honey)
    for i in (-1,0,1):
        box(x+.016*i,2.4,.304,.0025,.004,.098,oak)
        box(x,2.399,.304+i*.024,.069,.004,.003,oak)
for i in range(13):
    box(.115,2.518,.399+i*.006,.305,.20-i*.015,.007,oak)
for side in (-1,1):
    for j in range(9):
        d=.021*j
        box(.115,2.5+side*d,.49-d*.52+.65*d*d,.436,.027,.012,[0x347277,0x286275,0x225267][j%3],-side*.4)
    box(.115,2.329,.417,.451,.016,.017,brass)
    rod((.115+side*.183,2.5,.49),(.115+side*.246,2.5,.513),.012,brass,.006)
box(.115,2.5,.499,.425,.023,.021,ink)
for j in range(6):
    box(-.024+.049*j,2.358,.369,.047,.005,.052+.006*sin(j),0xc84839 if j%2 else 0xeec586)
box(.315,2.33,.14,.018,.023,.412,0xb58256)
for i in range(18):box(.315,2.317,.012+i*.015,.017 if i%3 else .025,.003,.004,paper)
finish('LR_Ferry')
# Forked willow and irregular curtains of long leaves, blossom tips.
def branch(a,b,r,t):
    rod(a,b,r,oak,t,9)
a=(-.47,2.71,-.08);b=(-.49,2.71,.27);c=(-.393,2.69,.504)
branch(a,b,.104,.061);branch(b,c,.062,.046)
for j in range(9):
    q=j*2.4
    branch((-.48,2.71,.125),(-.47+.22*cos(q),2.71+.173*sin(q),-.057),.049,.015)
for j in range(17):
    q=j*2.4; r=.13+.19*(j/17)**.6
    x=-.45+r*cos(q);y=2.72+r*sin(q);z=.875-r*.67+.057*cos(j*12)
    mid=((x-.43)/2,(y+2.71)/2,z-.12)
    branch(c,mid,.024,.015);branch(mid,(x,y,z),.015,.006)
    for k in range(22):
        u=k*2.4;bx=x+.116*cos(u)*rand(.25,1);by=y+.103*sin(u)*rand(.25,1)
        top=z+rand(-.028,.05);l=rand(.1,.43) if k%3 else rand(.04,.105)
        col=rng.choice([0x296363,0x529881,0x77afa0,0x286274,0x69ad87])
        for h in range(6):
            t=h/6;w=.023*(1-t*.83)
            def strand(t):
                return Vector((bx+.027*sin(4*t+u),by+.024*cos(u+2*t),top-l*t))
            L=Vector((w*cos(u),w*sin(u),0))
            m=strand(t);n=strand(t+1/6)
            tone=0xf4b8ae if h==5 and k%7==0 else col
            face([m-L,m+L,n+L*.67,n-L*.67],tone)
            if h<2:face([m-L,m+Vector((.012,.01,.029)),m+L],0x98ba83)
finish('LR_Willow')
# Reeds, painterly lily rafts and small cup flowers.
for x,y in [(-.72,1.29),(.78,1.42),(-.67,2.65),(.83,2.55),(-1.69,3.4),(1.4,3.42),(-.06,1.13)]:
    for i in range(48):
        a=x+rand(-.14,.14);b=y+rand(-.095,.095)
        if i<27 and x!=-.06:
            h=rand(.038,.204)
            face([(a-.006,b,-.049),(a+.006,b,-.049),(a+rand(-.06,.06),b+.014,h-.046)],rng.choice([0x41646b,0x648975,0x90a25f]))
        else:
            r=rand(.012,.045);z=-.043+rand(0,.003)
            face([(a+r*cos(k*.7),b+r*sin(k*.7),z) for k in range(9)],rng.choice([0x368686,0x477476,0x235664]))
            if i%7==0:
                for k in range(6):
                    u=k*tau/6
                    face([(a,b,z),(a+.014*cos(u),b+.014*sin(u),z+.017),(a+.011*cos(u+.88),b+.011*sin(u+.88),z+.009)],0xffabae)
finish('LR_Reeds')
rail=json.loads((base/'rail.json').read_text())
m=bpy.data.meshes.new('Line');m.from_pydata(rail,[(i,i+1) for i in range(len(rail)-1)],[])
guide.objects.link(bpy.data.objects.new('KEEP_Rail',m));guide.hide_render=True
exec((base/"guides.py").read_text())
v,f=protected()
m=bpy.data.meshes.new("Swept");m.from_pydata(v,[],f)
o=bpy.data.objects.new("KEEP_Swept",m);guide.objects.link(o);o.display_type="WIRE";o.hide_set(True)
m=bpy.data.meshes.new("Water");m.from_pydata([(-4,0,-.046),(4,0,-.046),(4,10,-.046),(-4,10,-.046)],[],[(0,1,2,3)])
o=bpy.data.objects.new("KEEP_Water",m);guide.objects.link(o);o.display_type="WIRE"
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'LanternMarsh.blend'))
exec((base/'export.py').read_text())
