# Usage: python3 tools/crystal-split.py in.glb out.glb   (numpy; not part of the build)
# Kas's Energy Crystal collector is one mesh. Split it in two nodes sharing the
# vertex data and the material: "crystal" (the connected piece that holds the
# highest vertex) and "base" (everything else, first, so kiln-glow-mask.py
# works on it). Prints the crystal's radius at each height for the liquid surface.
import json,struct,sys
import numpy as np
src,dst=sys.argv[1],sys.argv[2]
b=open(src,'rb').read()
jl=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+jl])
bo=20+jl; bl=struct.unpack('<I',b[bo:bo+4])[0]; bin_=bytearray(b[bo+8:bo+8+bl])
def acc(i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; o=bv.get('byteOffset',0)+a.get('byteOffset',0)
    n={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]; dt={5126:np.float32,5123:np.uint16,5125:np.uint32}[a['componentType']]
    return np.frombuffer(bytes(bin_[o:o+a['count']*n*np.dtype(dt).itemsize]),dtype=dt).reshape(a['count'],n)
prim=j['meshes'][0]['primitives'][0]
P=acc(prim['attributes']['POSITION']); I=acc(prim['indices']).reshape(-1,3).astype(np.uint32)
key=np.round(P*1e4).astype(np.int64); _,wid=np.unique(key,axis=0,return_inverse=True); wid=wid.ravel()
parent=np.arange(wid.max()+1)
def f(x):
    while parent[x]!=x: parent[x]=parent[parent[x]]; x=parent[x]
    return x
for t in wid[I]:
    r0=f(t[0])
    for v in t[1:]: parent[f(v)]=r0
comp=np.array([f(t[0]) for t in wid[I]])
top=f(wid[np.argmax(P[:,1])]); cm=comp==top
print('crystal tris',cm.sum(),'base tris',(~cm).sum())
# crystal profile: max radius in height bands
Cv=P[np.unique(I[cm])]; r=np.hypot(Cv[:,0],Cv[:,2])
ys=np.linspace(Cv[:,1].min(),Cv[:,1].max(),15)
prof=[]
for y in ys:
    m=np.abs(Cv[:,1]-y)<.02
    prof.append([round(float(y),4),round(float(r[m].max()) if m.any() else 0,4)])
print('profile',json.dumps(prof))
# new index buffers
def add_idx(tris):
    data=tris.astype(np.uint32).tobytes()
    while len(bin_)%4: bin_.append(0)
    j['bufferViews'].append({'buffer':0,'byteOffset':len(bin_),'byteLength':len(data),'target':34963}); bin_.extend(data)
    j['accessors'].append({'bufferView':len(j['bufferViews'])-1,'componentType':5125,'count':int(tris.size),'type':'SCALAR'})
    return len(j['accessors'])-1
base=dict(prim); base['indices']=add_idx(I[~cm])
crys=dict(prim); crys['indices']=add_idx(I[cm])
j['meshes']=[{'name':'base','primitives':[base]},{'name':'crystal','primitives':[crys]}]
j['nodes']=[{'name':'base','mesh':0},{'name':'crystal','mesh':1}]
j['scenes']=[{'nodes':[0,1]}]
j['buffers']=[{'byteLength':len(bin_)}]
js=json.dumps(j,separators=(',',':')).encode()
while len(js)%4: js+=b' '
while len(bin_)%4: bin_.append(0)
glb=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bin_))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bin_),0x004E4942)+bytes(bin_)
open(dst,'wb').write(glb); print(dst,len(glb))
