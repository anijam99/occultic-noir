import { useLayoutEffect, useMemo, type MutableRefObject } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
/** Simplified from @/assets/models/crane-lean.glb with meshoptimizer (gltf-transform), textures stripped. */
const LEAN_LITE_URL = '/models/crane-lean-lite.glb';
import fallenModel from '@/assets/models/crane-fallen.glb.asset.json';
import { BODY_POSITION, LEAN_POSITION, LEAN_YAW, bloodSpread, newApparitionState, stepApparition } from '../apparition';

type Colors = { ink: string; wood: string; amber: string; velvet: string; paper: string };
export type DetectiveHandle = { step: (dt: number, active: boolean, studyOpen: boolean) => void; read: () => { position: number[]; moving: boolean; time: number; clips: string[]; pose: string } };

/** Ghost look for the standing apparition: a faint see-through body with a glowing pale-green rim, slow upward shimmer bands,
 * feet that dissolve toward the floor, and a flicker driven from the stepper. One additive shader, no extra lights. */
const GHOST_VERTEX = `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vV; varying float vY;
void main() {
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <begin_vertex>
 #include <skinning_vertex>
 vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
 vN = normalize(normalMatrix * objectNormal); vV = normalize(-mv.xyz); vY = (modelMatrix * vec4(transformed, 1.0)).y;
 gl_Position = projectionMatrix * mv;
}`;
const GHOST_FRAGMENT = `
uniform vec3 uColor; uniform float uTime; uniform float uOpacity;
varying vec3 vN; varying vec3 vV; varying float vY;
void main() {
 float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);
 float bands = 0.82 + 0.18 * sin(vY * 34.0 - uTime * 2.6);
 float feet = smoothstep(0.02, 0.75, vY);
 float alpha = (0.06 + rim * 0.72) * bands * feet * uOpacity;
 gl_FragColor = vec4(uColor * (0.55 + rim * 1.6), alpha);
}`;
export function ghostMaterial(color = '#a8ffe0') {
 return new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uOpacity: { value: 1 } }, vertexShader: GHOST_VERTEX, fragmentShader: GHOST_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
}
/** Slow breathing flicker with an occasional dip, like a bad signal from the other side. */
export function ghostOpacity(t: number) { return Math.max(.35, .82 + .12 * Math.sin(t * 2.3) * Math.sin(t * .7) - (Math.sin(t * .37) > .985 ? .4 : 0)); }

/** Two baked poses of the same adult-proportioned suited character; no locomotion. */
export function Detective({ corpse = false, colors, handle }: { corpse?: boolean; colors: Colors; handle?: MutableRefObject<DetectiveHandle | null> }) {
 // The standing ghost uses a simplified copy (46k → ~25k triangles, no textures: the ghost shader never samples them).
 const { scene } = useGLTF(corpse ? fallenModel.url : LEAN_LITE_URL);
 const actor = useMemo(() => {
  const object = scene.clone(true), state = newApparitionState();
  const ownedMaterials: THREE.Material[] = [], ownedGeometry: THREE.BufferGeometry[] = [], ghosts: THREE.ShaderMaterial[] = [];
  object.traverse(o => {
   o.userData['decorative'] = true;
   if (!(o instanceof THREE.Mesh)) return;
   o.castShadow = corpse; o.receiveShadow = corpse;
   const materials = Array.isArray(o.material) ? o.material : [o.material];
   const copies = materials.map(material => {
    if (!corpse) { const m = ghostMaterial(); ownedMaterials.push(m); ghosts.push(m); return m; }
    const m = (material as THREE.MeshStandardMaterial).clone(); m.roughness = .95; m.color.lerp(new THREE.Color(colors.ink), .45);
    if (m.map) { m.map = m.map.clone(); m.map.magFilter = THREE.NearestFilter; m.map.needsUpdate = true; }
    ownedMaterials.push(m); return m;
   });
   const first = copies[0]; o.material = copies.length === 1 && first ? first : copies;
  });
  // The baked cigar floated ~5 cm in front of the face. Seat one end just inside the corner of the mouth, tilted slightly down,
  // and put the ember on the far end (model space: the face is at z ≈ -0.047, the mouth at y ≈ 1.585).
  const cigar = !corpse ? object.getObjectByName('Cigar') : undefined, cigarTip = !corpse ? object.getObjectByName('CigarTip') : undefined;
  if (cigar) {
   cigar.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2 + .14, .12, 0));
   const out = new THREE.Vector3(0, 1, 0).applyQuaternion(cigar.quaternion); // the cigar's length runs along its local y (±0.065)
   const mouth = new THREE.Vector3(.04, 1.585, -.047);
   cigar.position.copy(mouth).addScaledVector(out, .065 - .015); // back end 1.5 cm inside the lips
   if (cigarTip) cigarTip.position.copy(cigar.position).addScaledVector(out, .065);
  }
  const smoke: THREE.Mesh[] = [];
  const emberMaterial = new THREE.MeshBasicMaterial({ color: colors.amber, toneMapped: false }); ownedMaterials.push(emberMaterial);
  const tip = object.getObjectByName('CigarTip');
  if (tip && !corpse) {
   const emberGeometry = new THREE.SphereGeometry(.014, 6, 4); ownedGeometry.push(emberGeometry);
   const ember = new THREE.Mesh(emberGeometry, emberMaterial); ember.userData['decorative'] = true; tip.add(ember);
   const smokeGeometry = new THREE.SphereGeometry(.04, 6, 4); ownedGeometry.push(smokeGeometry);
   for (let i = 0; i < 5; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: colors.paper, transparent: true, opacity: 0, depthWrite: false }); ownedMaterials.push(mat);
    const puff = new THREE.Mesh(smokeGeometry, mat); puff.userData['decorative'] = true; tip.add(puff); smoke.push(puff);
   }
  }
  return { object, state, smoke, emberMaterial, ownedMaterials, ownedGeometry, ghosts };
 }, [scene, corpse, colors]);
 useLayoutEffect(() => {
  const step = (dt: number, active: boolean) => {
   if (corpse || !active) return;
   stepApparition(actor.state, dt, true);
   const t = actor.state.time, fade = ghostOpacity(t);
   actor.ghosts.forEach(m => { m.uniforms['uTime']!.value = t; m.uniforms['uOpacity']!.value = fade; });
   actor.emberMaterial.color.set(colors.amber).multiplyScalar(1.2 + .8 * Math.sin(actor.state.time * 1.3) ** 2);
   actor.smoke.forEach((puff, i) => {
    const age = (actor.state.time * .32 + i / 5) % 1;
    puff.position.set(Math.sin(age * 5 + i) * .06, .03 + age * .7, age * .1); puff.scale.setScalar(.4 + age * 1.3);
    (puff.material as THREE.MeshBasicMaterial).opacity = .23 * Math.sin(age * Math.PI);
   });
  };
  if (handle) handle.current = { step, read: () => ({ position: [...actor.state.position], moving: false, time: actor.state.time, clips: [], pose: 'record-player-lean' }) };
  return () => {
   if (handle) handle.current = null;
   actor.ownedMaterials.forEach(m => { if (m instanceof THREE.MeshStandardMaterial) m.map?.dispose(); m.dispose(); });
   actor.ownedGeometry.forEach(g => g.dispose());
  };
 }, [actor, handle, corpse, colors]);
 return <group name={corpse ? 'crane-body' : 'crane-apparition'} position={corpse ? [BODY_POSITION[0], .018, BODY_POSITION[1]] : [LEAN_POSITION[0], 0, LEAN_POSITION[1]]} rotation-y={corpse ? 0 : LEAN_YAW} userData={{ decorative: true }}>
  <primitive object={actor.object} scale={1.08} dispose={null} />
  {corpse && <group name="crane-blood" position={[0, .008, .32]} scale={bloodSpread(50)}>
   {[0, 1, 2, 3, 4].map(i => <mesh key={i} position={[Math.sin(i * 2.1) * .28, i * .001, Math.cos(i * 1.7) * .32]} rotation={[-Math.PI / 2, 0, i]} scale={[.5 + i * .05, .32 + i * .04, 1]} userData={{ decorative: true }}><circleGeometry args={[1, 24]} /><meshStandardMaterial color={colors.velvet} roughness={.24} metalness={.05} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} /></mesh>)}
  </group>}
 </group>;
}
