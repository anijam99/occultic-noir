import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

type V3 = [number, number, number];
/** CC0 model, cloned per instance, centred on XZ with its feet on the floor.
 * `size` fits each axis (model space, before rotation); `scale` applies a uniform factor instead. */
/** `tint` recolours materials by name (e.g. Kenney's 'carpet', 'wood', 'metal') to fit the apartment's palette. */
export function Model({ url, position, rotationY = 0, size, scale = 1, tint }: { url: string; position: V3; rotationY?: number; size?: V3; scale?: number; tint?: Record<string, string> }) {
 const { scene } = useGLTF(url);
 const { object, s, offset } = useMemo(() => {
  const object = scene.clone(true);
  object.traverse(o => {
   const m = o as THREE.Mesh;
   if (!m.isMesh) return;
   m.castShadow = m.receiveShadow = true;
   const mats = Array.isArray(m.material) ? m.material : [m.material];
   const cloned = mats.map(mat => { const c = (mat as THREE.MeshStandardMaterial).clone(); const t = tint?.[c.name]; if (t) { c.color.set(t); c.roughness = c.name.startsWith('metal') ? .35 : .8; c.metalness = c.name.startsWith('metal') ? .7 : 0; } for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap'] as const) { const t = c[k]; if (t) { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; } } return c; });
   m.material = cloned.length === 1 && cloned[0] ? cloned[0] : cloned;
  });
  const box = new THREE.Box3().setFromObject(object), dim = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const s: V3 = size ? [size[0] / dim.x, size[1] / dim.y, size[2] / dim.z] : [scale, scale, scale];
  return { object, s, offset: [-c.x * s[0], -box.min.y * s[1], -c.z * s[2]] as V3 };
 }, [scene, size, scale, tint]);
 return <group position={position} rotation={[0, rotationY, 0]}><group position={offset} scale={s}><primitive object={object} /></group></group>;
}
