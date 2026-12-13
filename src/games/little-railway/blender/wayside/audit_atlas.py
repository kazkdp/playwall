"""Measure unique UV pixel use on Wayside's final single 2048 atlas. Python 3."""
import json
import math
import struct
import sys
from pathlib import Path

def require(ok, message):
    if not ok:
        raise ValueError(message)

def measure(path):
    raw = path.read_bytes()
    magic, version, size, n, kind = struct.unpack_from('<4sIII4s', raw)
    require((magic, version, size, kind) == (b'glTF', 2, len(raw), b'JSON'), 'Expected GLB 2.0')
    doc = json.loads(raw[20:20+n])
    data = memoryview(raw)[28+n:]

    def view(i):
        v = doc['bufferViews'][i]
        start = v.get('byteOffset', 0)
        return data[start:start+v['byteLength']]

    def read(i, shape):
        a = doc['accessors'][i]
        require(a['type'] == shape and 'sparse' not in a, 'Use standard Blender export')
        fmt = struct.Struct('<ff' if shape == 'VEC2' else {5121:'<B',5123:'<H',5125:'<I'}[a['componentType']])
        if shape == 'VEC2':
            require(a['componentType'] == 5126, 'Use float UVs')
        v = view(a['bufferView'])
        stride = doc['bufferViews'][a['bufferView']].get('byteStride', fmt.size)
        return [fmt.unpack_from(v, a.get('byteOffset',0)+stride*j) for j in range(a['count'])]

    require(len(doc['images']) == 1, 'Use one shared PNG')
    png = view(doc['images'][0]['bufferView'])
    side = 2048
    require(png[:8] == b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>II',png,16) == (side,side), 'Expected 2048 square PNG')
    # Scan at pixel centres with half-open edges. Gutter dilation earns no credit.
    pixels = bytearray(side*side)
    counts = {}
    hits = 0
    for node in doc['nodes']:
        mesh = doc['meshes'][node['mesh']]
        mask = bytearray(side*side)
        for p in mesh['primitives']:
            mat = doc['materials'][p['material']]
            tex = mat['pbrMetallicRoughness']['baseColorTexture']
            require('KHR_materials_unlit' in mat.get('extensions',{}) and tex.get('texCoord',0)==0 and doc['textures'][tex['index']]['source']==0, 'Use unlit materials with atlas UV0')
            require(p.get('mode',4)==4, 'Use triangles')
            uv = [(x*side,y*side) for x,y in read(p['attributes']['TEXCOORD_0'],'VEC2')]
            require(all(0<=min(pt) and max(pt)<=side for pt in uv), 'UV outside atlas')
            ids = [v for v, in read(p['indices'],'SCALAR')]
            for k in range(0,len(ids),3):
                a,b,c = sorted((uv[i] for i in ids[k:k+3]), key=lambda pt:pt[1])
                for row in range(math.ceil(a[1]-.5),math.ceil(c[1]-.5)):
                    y = row+.5
                    d,e = (a,b) if y<b[1] else (b,c)
                    x1 = a[0]+(y-a[1])*(c[0]-a[0])/(c[1]-a[1])
                    x2 = d[0]+(y-d[1])*(e[0]-d[0])/(e[1]-d[1])
                    l,r = sorted((math.ceil(x1-.5),math.ceil(x2-.5)))
                    start,end = row*side+l,row*side+r
                    pixels[start:end] = mask[start:end] = b'\x01'*(r-l)
                    hits += r-l
        counts[node['name']] = round(100*sum(mask)/len(mask),3)
    used = sum(pixels)
    return dict(meshPercent=counts, uniquePercent=round(100*used/len(pixels),3),
                repeatedPixelHits=hits-used, totalPixels=len(pixels))

if __name__ == '__main__':
    path = Path(sys.argv[1] if len(sys.argv)>1 else 'Wayside.glb')
    result = measure(path)
    report = json.dumps(result,indent=2)
    print(report)
    path.with_name('atlas-report.json').write_text(report+'\n')
    if '--baseline' not in sys.argv:
        require(result['uniquePercent']>=36,'Repack UVs before final bake')
        for name,minimum in [('LR_Mill',6),('LR_Sails',4),('LR_Banner',4),('LR_PostLamp',4)]:
            require(result['meshPercent'].get(name,0)>=minimum, name+' has too little painted area')
        require(result['repeatedPixelHits']<=100,'Check overlapping UVs')
