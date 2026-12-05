# Usage: python3 tools/kiln-glow-mask.py in.glb out.glb   (needs numpy + Pillow; not part of the build)
# Bake the glow mask: white crack/crystal pixels -> emissiveTexture; darken them in the albedo.
import json,struct,sys,io
import numpy as np
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]
b=open(src,'rb').read()
jl=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+jl])
bo=20+jl; bl=struct.unpack('<I',b[bo:bo+4])[0]; bin_=b[bo+8:bo+8+bl]
def view(i):
    bv=j['bufferViews'][i]; o=bv.get('byteOffset',0); return bin_[o:o+bv['byteLength']]
mat=j['materials'][0]
albedo_tex=mat['pbrMetallicRoughness']['baseColorTexture']['index']
img_i=j['textures'][albedo_tex]['extensions']['EXT_texture_webp']['source']
im=np.asarray(Image.open(io.BytesIO(view(j['images'][img_i]['bufferView']))).convert('RGB')).astype(np.float32)
mn=im.min(axis=2); mx=im.max(axis=2)
t=np.clip((mn-120)/(200-120),0,1); m=t*t*(3-2*t)
m*=np.clip(1-(mx-mn)/90,0,1)  # only near-neutral (white) pixels
dark=np.array([22,16,14],np.float32)
alb=im*(1-m[...,None])+dark*m[...,None]
# a soft halo round each crack (glow bleeding onto the stone), so a higher
# emissiveIntensity reads as thick, bright cracks instead of thin lines
from PIL import ImageFilter
halo=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(im.shape[0]/170)),np.float32)/255
glow=np.maximum(m,np.clip(halo*1.6,0,1)*.55)
mask=(glow*255).astype(np.uint8)
print('mask coverage %.2f%%'%(100*(m>.5).mean()))
def webp(a,q):
    o=io.BytesIO(); Image.fromarray(a).save(o,'WEBP',quality=q,method=6); return o.getvalue()
new_alb=webp(alb.clip(0,255).astype(np.uint8),88)
new_mask=webp(np.stack([mask]*3,-1),80)
# rebuild binary: replace albedo image view, append mask image
chunks=[];views=[]
for i,bv in enumerate(j['bufferViews']):
    data=view(i)
    if i==j['images'][img_i]['bufferView']: data=new_alb
    views.append(data)
views.append(new_mask)
j['images'].append({'mimeType':'image/webp','bufferView':len(views)-1})
j['textures'].append({'sampler':0,'extensions':{'EXT_texture_webp':{'source':len(j['images'])-1}}})
mat['emissiveTexture']={'index':len(j['textures'])-1}
mat['emissiveFactor']=[1,1,1]
mat['doubleSided']=False
out=bytearray(); newbv=[]
for i,data in enumerate(views):
    while len(out)%4: out.append(0)
    bv=dict(j['bufferViews'][i]) if i<len(j['bufferViews']) else {'buffer':0}
    bv['byteOffset']=len(out); bv['byteLength']=len(data); out+=data; newbv.append(bv)
while len(out)%4: out.append(0)
j['bufferViews']=newbv; j['buffers']=[{'byteLength':len(out)}]
js=json.dumps(j,separators=(',',':')).encode()
while len(js)%4: js+=b' '
glb=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(out))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(out),0x004E4942)+bytes(out)
open(dst,'wb').write(glb); print(dst,len(glb))
Image.fromarray(mask).resize((512,512)).save(dst+'.mask.png')
