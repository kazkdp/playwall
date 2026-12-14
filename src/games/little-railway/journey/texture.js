import * as T from 'three';

export async function skyTexture(url){
 const texture=await new T.TextureLoader().loadAsync(url);
 texture.colorSpace=T.SRGBColorSpace;
 texture.wrapS=T.ClampToEdgeWrapping;
 return texture;
}
