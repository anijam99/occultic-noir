/**
 * Photographic surfaces for the apartment (CC0 Poly Haven textures in public/tex, 1K).
 * Boxes and rounded boxes have no meaningful UVs, so these materials sample their textures by world position
 * (triplanar): grain, parquet and wallpaper keep the same real-world scale on any piece, at any size.
 */
import * as THREE from 'three';

export type Surface = 'floor' | 'wall' | 'wood' | 'ceiling' | 'rug' | 'coat';
type Spec = { tex: string; metresPerTile: number; tint: string; roughness: number; normal?: number; /** use only the texture's light and shade, dyed by `tint` */ mono?: boolean; doubleSided?: boolean };
const SPECS: Record<Surface, Spec> = {
  floor: { tex: 'herringbone_parquet', metresPerTile: 2.2, tint: '#8a7464', roughness: .9, normal: .8 },
  wall: { tex: 'floral_jacquard', metresPerTile: .75, tint: '#7fa595', roughness: 1, normal: .9 },
  wood: { tex: 'dark_wood', metresPerTile: 1.4, tint: '#c9a98d', roughness: .85, normal: .7 },
  ceiling: { tex: 'beige_wall_001', metresPerTile: 2.5, tint: '#2a2a26', roughness: 1, normal: .5 },
  coat: { tex: 'caban', metresPerTile: .35, tint: '#3d3b39', roughness: 1, normal: 1.1, mono: true, doubleSided: true },
  rug: { tex: 'fabric_pattern_05', metresPerTile: 1.1, tint: '#9a5a5a', roughness: 1, normal: .7 },
};

const loader = typeof window !== 'undefined' ? new THREE.TextureLoader() : null;
function texture(file: string, colour: boolean, anisotropy: number) {
  const t = loader!.load(`/tex/${file}`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy;
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
}

const cache = new Map<Surface, THREE.MeshStandardMaterial>();
/** One shared material per surface (so every wall, floor and wooden piece batches the same textures). */
export function surfaceMaterial(kind: Surface, anisotropy = 8): THREE.MeshStandardMaterial {
  const hit = cache.get(kind); if (hit) return hit;
  const spec = SPECS[kind];
  const map = texture(`${spec.tex}_diff.jpg`, true, anisotropy), rough = texture(`${spec.tex}_rough.jpg`, false, anisotropy), normal = texture(`${spec.tex}_nor.jpg`, false, anisotropy);
  const m = new THREE.MeshStandardMaterial({ color: spec.tint, roughness: spec.roughness, metalness: 0, side: spec.doubleSided ? THREE.DoubleSide : THREE.FrontSide });
  m.name = `surface-${kind}`;
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { tMap: { value: map }, tRough: { value: rough }, tNormal: { value: normal }, uScale: { value: 1 / spec.metresPerTile }, uNormalStrength: { value: spec.normal ?? .7 } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTriPos; varying vec3 vTriNormal;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vTriNormal = normalize(mat3(modelMatrix) * objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tMap; uniform sampler2D tRough; uniform sampler2D tNormal; uniform float uScale; uniform float uNormalStrength;\nvarying vec3 vTriPos; varying vec3 vTriNormal;\nvec3 triW; vec2 triX; vec2 triY; vec2 triZ;')
      .replace('#include <map_fragment>', `
        triW = pow(abs(vTriNormal), vec3(6.0)); triW /= (triW.x + triW.y + triW.z);
        triX = vTriPos.zy * uScale; triY = vTriPos.xz * uScale; triZ = vTriPos.xy * uScale;
        vec3 triTex = (texture2D(tMap, triX) * triW.x + texture2D(tMap, triY) * triW.y + texture2D(tMap, triZ) * triW.z).rgb;
        ${spec.mono ? 'triTex = vec3(dot(triTex, vec3(.299, .587, .114)) * 1.6);' : ''}
        diffuseColor.rgb *= triTex;`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = roughness * (texture2D(tRough, triX).g * triW.x + texture2D(tRough, triY).g * triW.y + texture2D(tRough, triZ).g * triW.z);`)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        {
          // Triplanar normal detail ("whiteout" blend), applied in world space then brought back to view space.
          vec3 nx = texture2D(tNormal, triX).xyz * 2.0 - 1.0, ny = texture2D(tNormal, triY).xyz * 2.0 - 1.0, nz = texture2D(tNormal, triZ).xyz * 2.0 - 1.0;
          vec3 wn = normalize(vTriNormal);
          vec3 bx = vec3(0.0, nx.y, nx.x) * sign(wn.x), by = vec3(ny.x, 0.0, ny.y) * sign(wn.y), bz = vec3(nz.x, nz.y, 0.0) * sign(wn.z);
          vec3 detail = normalize(wn + uNormalStrength * (bx * triW.x + by * triW.y + bz * triW.z));
          normal = normalize((viewMatrix * vec4(detail, 0.0)).xyz);
        }`);
  };
  m.customProgramCacheKey = () => `surface-${kind}`;
  cache.set(kind, m);
  return m;
}
export function disposeSurfaces() { cache.forEach(m => m.dispose()); cache.clear(); }
