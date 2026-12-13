"""Run from journey with Python, NumPy, SciPy, Pillow and Node. Units in metres."""
import json
import subprocess
import numpy as np
from scipy.ndimage import zoom
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw

# Sample the exact running line, leaving a water channel beneath the arches.
source = """
import {valleyRoute as r} from './valley-route.js';
import {start,span,arches} from "./valley-route.js";
const line=[];
for(let d=0;d<r.length;d+=.004){
 if(d>start && d<start+span*arches)continue;
 line.push(r.at(d).toArray());
}
console.log(JSON.stringify(line));
"""
line=np.array(json.loads(subprocess.check_output(['node','--input-type=module','-e',source])))
rng=np.random.default_rng(172)
n=120
z,x=np.mgrid[0:4:complex(0,n+1),-2:2:complex(0,n+1)]
d,i=cKDTree(line[:,[0,2]]).query(np.stack((x,-z),axis=-1))
level=line[i,1]
def smooth(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)
def hill(a,b,w,h):
    return np.exp(-((x-a)/w)**2-((z-b)/h)**2)

# Leave two coves at Rosebank, with a grassy saddle below the upper line.
ground=-.205+.32*smooth((abs(x)-.5)/.6)+.42*smooth((z-2.1)/1.7)
ground+=.19*hill(1.58,1.48,.4,.55)+.17*hill(-1.35,1.63,.4,.53)
ground+=.12*np.sin(5*x+z)*smooth((z-2.6)/1.3)+.13*hill(.63,2.68,.32,.35)
ground+=.24*hill(.18,1.28,.29,.21)+.15*hill(.76,.49,.27,.4)
ground+=zoom(rng.normal(0,.027,(15,15)),(n+1)/15)
ground*=smooth(z/.55)
ground-=.19*(1-smooth(z/.55))
ground-=.14*hill(.05,1.96,.54,.3)
# Shape a shelf under the mill and ease into the distant ridge.
ground=np.minimum(ground,.083+.35*smooth((np.hypot(x+1.043,z-1.46)-.09)/.25))
ground=np.maximum(ground,.083-.32*smooth((np.hypot(x+1.043,z-1.46)-.095)/.29))
ground=np.maximum(ground,level-.027-(level+.155)*smooth((d-.105)/(.215+.39*smooth((z-2.23)/.48))))
y=level-.027+smooth((d-.123)/.18)*(ground-level+.027)
y+=smooth((d-.13)/.12)*rng.normal(0,.003,x.shape)
# The banks narrow into the stone abutments at the open front of the frame.
y-=.135*(1-smooth(z/.24))*smooth((d-.104)/.045)
# Village terraces outside the swept rail envelope.
homes=[[.82,1.31,.063],[1.13,1.55,.158],[-.59,3.53,.37],[.32,3.58,.345],[-1.26,2.17,.19]]
for a,b,h in homes:
    pad=np.maximum(abs(x-a),abs(z-b))
    y+=(h-y)*(1-smooth((pad-.138)/.13))*smooth((d-.123)/.07)
willows=[[26,82],[37,25],[78,85]]
trees=[]
for j,k in rng.integers(4,n-4,(1700,2)):
    a,b,h=x[j,k],z[j,k],y[j,k]
    if any(np.hypot(a-u,b-v)<.24 for u,v,_ in homes): continue
    if d[j,k]<.23 or h<-.065 or (abs(a)<.94 and b<2.55): continue
    if b<1.9 and abs(a)<1.32 or (abs(a)<1.42 and b<3.13): continue
    if any((a-u)**2+(b-v)**2<.011 for u,v,*_ in trees): continue
    size=rng.uniform(.13,.34)*(.76 if b<3 else 1)
    trees.append([round(t,4) for t in (a,b,h-.025,size)])
    if len(trees)>=92: break
with open('meadow.json','w') as f:
    json.dump(dict(n=n,heights=np.rint(y*1000).astype(int).flatten().tolist(),trees=trees,homes=homes,willows=willows),f,separators=(',',':'))

# Paint in world space. Bake diffuse sunlight, canopy shadows and contact shade.
size=1536
def large(a):
    return zoom(a,size/len(a),order=1).astype('f')
def noise(m):
    return large(rng.standard_normal((m,m)))
slope_z,slope_x=np.gradient(y,4/n)
sun=large((1+.65*slope_x-.36*slope_z)/np.sqrt(1+slope_x**2+slope_z**2))
tone=noise(17)*.12+noise(55)*.07+noise(180)*.055+noise(660)*.042
grass=smooth(.31+tone+.35*sun)
def blend(a,b,t):
    return np.array(a,dtype='f')+(np.array(b,dtype='f')-a)*t[:,:,None]
rgb=blend([36,85,57],[207,202,102],grass)
rock=smooth(large(np.hypot(slope_x,slope_z))-.81+tone)
rgb=blend(rgb,[137,117,87],rock)
rgb=blend(rgb,[231,195,131],1-smooth((large(y)+.12)/.055+tone))
dist=large(d)
rgb=blend(rgb,[140,106,78],1-smooth((dist-.067+tone*.024)/.036))
shade=np.ones_like(y)
for a,b,h,r in trees+[[.17,1.27,0,.37],[-1.04,1.46,0,.33]]:
    shade-=.45*hill(a+r*.23,b-r*.09,r*.41,r*.24)
for a,b,h in homes:
    shade-=.63*hill(a+.052,b-.011,.176,.113)
for row,col in willows:
    shade-=.54*hill(x[row,col]+.045,z[row,col]-.023,.125,.081)
shade-=.33*hill(0,1.94,.68,.105)
rgb*=((.75+.24*sun+tone*.22)*large(np.clip(shade,.38,1)))[:,:,None]
im=Image.fromarray(np.clip(rgb,0,255).astype('uint8'))
pen=ImageDraw.Draw(im,'RGBA')
for u,v in rng.integers(8,size-8,(80000,2)):
    if dist[v,u]<.083 or rock[v,u]>.55: continue
    pen.line((u-2,v+1,u+3,v-1),fill=(255,245,147,55) if u%2 else (14,84,68,52),width=2)
    if u%47==0:
        col=[(255,231,115,235),(255,253,219,239),(255,134,80,245)][v%3]
        for dx,dz in rng.integers(-6,7,(5,2)):
            pen.ellipse((u+dx-1,v+dz-1,u+dx+1,v+dz+1),fill=col)
# Underwater pixels of the same UV sheet carry the river painting.
from scipy.ndimage import distance_transform_edt
wet=large(y)<-.119
for u in [-.645,-.387,-.129,.129,.387,.645]:
    wet&=large(hill(u,1.93,.035,.067))<.47
shore=distance_transform_edt(wet)*4/size
shallow=1-smooth(shore/.145)
stream=blend([26,98,108],[95,174,154],shallow)
stream+=tone[:,:,None]*62
stream*=large(np.clip(shade,.37,1))[:,:,None]
foam=1-smooth(abs(shore-.013+tone*.013)/.011)
stream=blend(stream,[213,237,211],foam*.69)
# Continue the paint under the edge to avoid filtering land colours into the foam.
waterline=large(y)<-.106
pixels=np.array(im)
pixels[waterline]=np.clip(stream[waterline],0,255)
Image.fromarray(pixels).save('meadow.webp',quality=94)

# Two padded, repeating washes above a neutral swatch. Keep mip levels
# clean by giving each triangle half a tile of room around its centre.
from scipy.ndimage import gaussian_filter
size=512
leaf=Image.new('RGB',(size,size),(129,159,113))
brush=ImageDraw.Draw(leaf)
for _ in range(5100):
    u,v=rng.integers(0,size,2)
    r=rng.integers(4,17)
    a=rng.uniform(-1,1)
    t=int(rng.integers(95,251))
    brush.polygon([(u-r,v-a*r),(u,v-r*.56),(u+r,v+a*r),(u+2,v+r*.61)],
                  fill=(t,min(255,t+12),int(t*.82)))
patch=noise(13)*.16+noise(43)*.075
leaves=np.asarray(leaf)*np.clip(1+patch,.52,1.36)[:,:,None]
grain=noise(16)*.07+noise(52)*.055+noise(190)*.052+noise(512)*.026
moss=smooth((noise(9)+grain*5-1.04)*1.55)
stone=blend([196,200,210],[113,164,84],moss)*(1+grain[:,:,None])
# Dry-brushed mineral inclusions.
stone+=smooth((noise(140)-1.32)*2)[:,:,None]*36
atlas=np.full((1024,1024,3),255,dtype=np.uint8)
atlas[:512,:512]=np.clip(leaves,0,255)
atlas[:512,512:]=np.clip(stone,0,255)
Image.fromarray(atlas).save('washes.webp',quality=94)
