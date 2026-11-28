/**
 * Draw-call saver for props built from many small meshes (kitchen fittings, cars, lamps, the bar cart).
 * Once mounted, meshes under this group that share an equivalent material are baked into one mesh per material and
 * the originals are hidden. Skipped: anything with a named ancestor (animated or looked up by name, e.g. the spinning
 * record, GLTF models), skinned/instanced meshes, sprites and multi-material meshes.
 * Only for things that never move relative to this group (the group itself may move).
 */
import { type ReactNode, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Two materials render the same if these match, so inline JSX materials with identical props can share one draw. */
function signature(m: THREE.Material): string {
  const s = m as THREE.MeshStandardMaterial & { color?: THREE.Color; emissive?: THREE.Color };
  return [m.type, s.color?.getHexString(), s.emissive?.getHexString(), s.emissiveIntensity, s.roughness, s.metalness, s.map?.uuid, s.normalMap?.uuid,
    m.transparent, m.opacity, m.side, m.depthWrite, m.blending, (s as { flatShading?: boolean }).flatShading, (s as { toneMapped?: boolean }).toneMapped, (s as { fog?: boolean }).fog,
    m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile ? '' : m.uuid].join('|');
}

function eligible(mesh: THREE.Mesh, root: THREE.Object3D) {
  if (!mesh.isMesh || (mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(mesh.material) || !mesh.visible) return false;
  if ((mesh.material as THREE.Material).type === 'ShaderMaterial' || (mesh.material as THREE.Material).type === 'SpriteMaterial') return false;
  for (let o: THREE.Object3D | null = mesh; o && o !== root; o = o.parent) if (o.name || o.userData['keep']) return false;
  return true;
}

export function StaticMerge({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const root = ref.current; if (!root) return;
    root.updateWorldMatrix(true, true);
    const inv = root.matrixWorld.clone().invert();
    const groups = new Map<string, THREE.Mesh[]>();
    root.traverse(o => { const m = o as THREE.Mesh; if (!eligible(m, root)) return; const k = signature(m.material as THREE.Material); (groups.get(k) ?? groups.set(k, []).get(k)!).push(m); });
    const made: THREE.Mesh[] = [];
    for (const meshes of groups.values()) {
      if (meshes.length < 2) continue;
      const parts = meshes.map(m => {
        let g = m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
        if (g.index) g = g.toNonIndexed();
        for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
        if (!g.attributes['normal']) g.computeVertexNormals();
        if (!g.attributes['uv']) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes['position']!.count * 2), 2));
        g.morphAttributes = {}; return g;
      });
      const merged = mergeGeometries(parts, false); parts.forEach(p => p.dispose());
      if (!merged) continue;
      const first = meshes[0]!, mesh = new THREE.Mesh(merged, first.material);
      mesh.castShadow = meshes.some(m => m.castShadow); mesh.receiveShadow = meshes.some(m => m.receiveShadow);
      mesh.renderOrder = first.renderOrder; mesh.userData['decorative'] = true; mesh.name = '';
      merged.computeBoundingSphere();
      root.add(mesh); made.push(mesh);
      meshes.forEach(m => { m.visible = false; });
    }
    return () => { made.forEach(m => { root.remove(m); m.geometry.dispose(); }); root.traverse(o => { if ((o as THREE.Mesh).isMesh && !made.includes(o as THREE.Mesh)) o.visible = true; }); };
  }, []);
  return <group ref={ref}>{children}</group>;
}
