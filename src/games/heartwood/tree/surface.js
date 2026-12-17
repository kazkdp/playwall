// Sample the fitted mesh in trunk coordinates, independent of stage pose.
// Vertex red is baked distance along the wood. Use the same interpolation
// as the bark material so the pulse reaches the attachment in either mesh.
import { Mesh, Raycaster, Vector3 } from 'three';

export function barkJoint(surface, {x,y}) {
  const local = new Mesh(surface.geometry, surface.material);
  const ray = new Raycaster(new Vector3(x,y,.7), new Vector3(0,0,-1));
  const hit = ray.intersectObject(local,false)[0];
  if (!hit) return null;
  const {a,b,c} = hit.face, w = hit.barycoord;
  const color = surface.geometry.attributes.color;
  const flow = w.x*color.getX(a) + w.y*color.getX(b) + w.z*color.getX(c);
  return { point:hit.point, normal:hit.normal.normalize(), flow };
}
