"""Use Blender's bundled WebP codec, replacing only the atlas buffer view."""
import bpy, json, struct, sys
from pathlib import Path

base=Path(sys.argv[-1])
scene=bpy.context.scene
scene.view_settings.view_transform='Standard'
settings=scene.render.image_settings
settings.file_format='WEBP'
settings.color_mode='RGB'
settings.quality=90
image=bpy.data.images.load(str(base/'TrackKit.png'))
image.save_render(str(base/'TrackKit.webp'),scene=scene)
webp=(base/'TrackKit.webp').read_bytes()
if webp[8:12]!=b'WEBP':raise ValueError('WebP encoder failed')
raw=(base/'TrackKit.glb').read_bytes()
n=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+n])
binary=raw[28+n:]
image,=doc['images']
texture,=doc['textures']
if texture.pop('source')!=0:raise ValueError('Unexpected atlas')
ext='EXT_texture_webp'
texture.setdefault('extensions',{})[ext]={'source':0}
for key in ('extensionsUsed','extensionsRequired'):
    doc.setdefault(key,[]).append(ext)
image['mimeType']='image/webp'
data=bytearray()
for i,view in enumerate(doc['bufferViews']):
    start=view.get('byteOffset',0)
    chunk=webp if i==image['bufferView'] else binary[start:start+view['byteLength']]
    view.update(byteOffset=len(data),byteLength=len(chunk))
    data.extend(chunk)
    data.extend(bytes(-len(data)%4))
doc['buffers'][0]['byteLength']=len(data)
header=json.dumps(doc,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
blob=struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(data),len(header),0x4e4f534a)
blob+=header+struct.pack('<I4s',len(data),b'BIN\x00')+data
(base/'TrackKit-Q90.glb').write_bytes(blob)
print('WebP Q90',len(blob),'bytes')
