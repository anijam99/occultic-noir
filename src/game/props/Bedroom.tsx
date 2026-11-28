/**
 * The bedroom, lived in: a patchwork quilt kicked down over the foot of the bed, a book left face-down, reading
 * glasses and a glass of water on the nightstand, books stacked on the floor, shoes kicked off by the bed, a jacket
 * slung over the armchair, a laundry basket with a shirt spilling out, a suitcase on the wardrobe, pictures on the walls.
 * Chair, ottoman, suitcase, spectacles, basket and frames are CC0 Poly Haven models; cloth, books and shoes are built here.
 */
import { Suspense, useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { StaticMerge } from './StaticMerge';
import { Model } from './Model';
import { surfaceMaterial } from '../surfaces';

type V3 = [number, number, number];
const PH = (n: string) => `/models/ph/${n}/${n}.gltf`;
const noise = (x: number, z: number) => Math.sin(x * 9.1 + z * 3.7) * .5 + Math.sin(x * 4.3 - z * 11.2) * .3 + Math.sin((x + z) * 17.3) * .2;

function canvas(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Patchwork quilt draped across the bed: flat on the mattress, hanging down both sides, rumpled. */
function Quilt({ position, width, depth, mattressHalf, drop }: { position: V3; width: number; depth: number; mattressHalf: number; drop: number }) {
  const { geometry, map } = useMemo(() => {
    const g = new THREE.PlaneGeometry(width, depth, 48, 24); g.rotateX(-Math.PI / 2);
    const p = g.attributes['position']!;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), over = Math.max(0, Math.abs(x) - mattressHalf);
      const hang = Math.min(drop, over * 2.2);
      p.setX(i, Math.sign(x) * (Math.min(Math.abs(x), mattressHalf) + Math.max(0, over - hang / 2.2) * .25 + .015 * Math.min(1, over * 20)));
      p.setY(i, -hang + noise(x, z) * .018 + (over > 0 ? 0 : Math.max(0, .03 - Math.abs(z) * .02) * (1 + noise(z, x))));
    }
    g.computeVertexNormals();
    const colors = ['#5a2a2c', '#2f4a3c', '#8a6a3a', '#3b3a52', '#6f4a2a', '#4a2a3a'];
    const map = canvas(512, 256, ctx => { for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { ctx.fillStyle = colors[(x * 3 + y * 5) % colors.length]!; ctx.fillRect(x * 64, y * 64, 64, 64);
      ctx.strokeStyle = 'rgba(230,210,170,.35)'; ctx.setLineDash([4, 4]); ctx.strokeRect(x * 64 + 5, y * 64 + 5, 54, 54); ctx.setLineDash([]); if ((x + y) % 3 === 0) { ctx.fillStyle = 'rgba(230,210,170,.25)'; ctx.beginPath(); ctx.arc(x * 64 + 32, y * 64 + 32, 14, 0, 7); ctx.fill(); } } });
    return { geometry: g, map };
  }, [width, depth, mattressHalf, drop]);
  useEffect(() => () => { geometry.dispose(); map.dispose(); }, [geometry, map]);
  return <mesh geometry={geometry} position={position} castShadow receiveShadow><meshStandardMaterial map={map} color="#8f867a" roughness={1} side={THREE.DoubleSide}/></mesh>;
}

/** Crumpled shirt: a lumpy white mass. */
function Crumple({ position, scale, color = '#e8e2d4', material }: { position: V3; scale: V3; color?: string; material?: THREE.Material }) {
  const geometry = useMemo(() => { const g = new THREE.IcosahedronGeometry(1, 4); const p = g.attributes['position']!; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); v.multiplyScalar(1 + noise(v.x * .7, v.y + v.z) * .22); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return material ? <mesh geometry={geometry} position={position} scale={scale} material={material} castShadow/> : <mesh geometry={geometry} position={position} scale={scale} castShadow><meshStandardMaterial color={color} roughness={1}/></mesh>;
}

const BOOK_COLOURS = ['#5a1e1a', '#1f3a2e', '#2a2a3a', '#6a5030', '#3a2418', '#4a4a3a'];
function Book({ position, rotation = [0, 0, 0], size = [.15, .03, .22], color, open = false }: { position: V3; rotation?: V3; size?: V3; color: string; open?: boolean }) {
  const [w, h, d] = size;
  if (open) // face down, spine up, splayed
    return <group position={position} rotation={rotation}>
      {[-1, 1].map(s => <group key={s} rotation={[0, 0, s * -.18]}>
        <mesh position={[s * w / 2, .012, 0]} castShadow><boxGeometry args={[w, .006, d]}/><meshStandardMaterial color={color} roughness={.7}/></mesh>
        <mesh position={[s * w / 2, .004, 0]}><boxGeometry args={[w - .01, .008, d - .01]}/><meshStandardMaterial color="#e8dfc8" roughness={1}/></mesh>
      </group>)}
    </group>;
  return <group position={position} rotation={rotation}>
    <mesh castShadow><boxGeometry args={[w, h, d]}/><meshStandardMaterial color={color} roughness={.75}/></mesh>
    <mesh position={[.004, 0, 0]}><boxGeometry args={[w - .004, h - .006, d - .01]}/><meshStandardMaterial color="#e3d9c0" roughness={1}/></mesh>
  </group>;
}

/** Leather oxford: an extruded, bevelled side profile (heel to toe), a stacked heel, and the dark opening. */
let shoeGeo: THREE.ExtrudeGeometry | null = null;
function shoeGeometry() {
  if (shoeGeo) return shoeGeo;
  const p = new THREE.Shape(); p.moveTo(-.13, .012); p.lineTo(.13, .012); p.quadraticCurveTo(.16, .014, .155, .04); p.quadraticCurveTo(.14, .065, .07, .072);
  p.quadraticCurveTo(.0, .08, -.04, .095); p.lineTo(-.125, .1); p.quadraticCurveTo(-.15, .08, -.14, .03); p.closePath();
  const g = new THREE.ExtrudeGeometry(p, { depth: .07, bevelEnabled: true, bevelSize: .014, bevelThickness: .016, bevelSegments: 4, curveSegments: 12 });
  g.translate(0, 0, -.035); g.rotateY(-Math.PI / 2);
  // taper: a rounded, narrower toe and a slightly pinched heel; the upper rounds off toward the toe
  const pos = g.attributes['position']!;
  for (let i = 0; i < pos.count; i++) { const z = pos.getZ(i), toe = Math.max(0, z / .16), heel = Math.max(0, -z / .15);
    pos.setX(i, pos.getX(i) * (1 - .45 * toe * toe - .15 * heel * heel)); pos.setY(i, pos.getY(i) * (1 - .25 * toe * toe)); }
  g.computeVertexNormals(); return (shoeGeo = g);
}
function Shoe({ position, rotationY, tipped = 0 }: { position: V3; rotationY: number; tipped?: number }) {
  return <group position={position} rotation={[0, rotationY, tipped]}>
    <mesh geometry={shoeGeometry()} castShadow><meshStandardMaterial color="#4a2618" roughness={.25} metalness={.15}/></mesh>
    <mesh position={[0, .006, 0]}><boxGeometry args={[.1, .012, .3]}/><meshStandardMaterial color="#120c09" roughness={.7}/></mesh>
    <mesh position={[0, .02, -.115]}><boxGeometry args={[.085, .03, .06]}/><meshStandardMaterial color="#1a100b" roughness={.6}/></mesh>
    <mesh position={[0, .118, -.07]} rotation={[-Math.PI / 2 + .12, 0, 0]} scale={[1, 1.7, 1]}><circleGeometry args={[.032, 18]}/><meshStandardMaterial color="#0b0806" roughness={1}/></mesh>
    {[-.01, .015, .04].map(z => <mesh key={z} position={[0, .102 - z * .3, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.002, .002, .05, 4]}/><meshStandardMaterial color="#d8cfb8"/></mesh>)}
  </group>;
}

/** A jacket tossed onto a chair seat: a rumpled mass with one sleeve hanging over the front edge. */
function TossedJacket({ position, rotationY }: { position: V3; rotationY: number }) {
  const sleeve = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.05, .02, .05), new THREE.Vector3(-.2, .03, .08), new THREE.Vector3(-.27, -.05, .1), new THREE.Vector3(-.29, -.25, .12), new THREE.Vector3(-.28, -.36, .1)]), 24, .032, 10), []);
  useEffect(() => () => sleeve.dispose(), [sleeve]);
  const coat = surfaceMaterial('coat');
  return <group position={position} rotation={[0, rotationY, 0]}>
    <Crumple position={[0, .02, 0]} scale={[.22, .065, .21]} material={coat}/>
    <Crumple position={[-.06, .07, -.05]} scale={[.13, .05, .12]} material={coat}/>
    <mesh geometry={sleeve} material={coat} castShadow/>
    <mesh position={[-.06, .1, .09]} rotation={[-.5, .3, .2]}><boxGeometry args={[.07, .004, .1]}/><meshStandardMaterial color="#7a1e1a" roughness={.6}/></mesh>
  </group>;
}

export function BedroomClutter() {
  return <StaticMerge><>
    {/* bed: quilt kicked down over the foot, the novel he was reading */}
    <Quilt position={[3.4, .545, 2.95]} width={2.0} depth={.95} mattressHalf={.74} drop={.3}/>
    <Book position={[3.85, .56, 3.85]} rotation={[0, .6, 0]} color="#1f3a2e" open/>
    {/* nightstand: reading glasses and a glass of water */}
    <Suspense fallback={null}><Model url={PH('round_spectacles')} position={[1.99, .705, 4.36]} rotationY={.4}/></Suspense>
    <group position={[2.18, .705, 4.44]}>
      <mesh position={[0, .05, 0]}><cylinderGeometry args={[.034, .03, .1, 16, 1, true]}/><meshStandardMaterial color="#dfe8e6" transparent opacity={.3} roughness={.04} side={THREE.DoubleSide} depthWrite={false}/></mesh>
      <mesh position={[0, .035, 0]}><cylinderGeometry args={[.031, .029, .065, 16]}/><meshStandardMaterial color="#cfe3e6" transparent opacity={.35} roughness={.02} depthWrite={false}/></mesh>
    </group>
    {/* books stacked by the nightstand, one fallen */}
    {[0, 1, 2, 3, 4].map(i => <Book key={i} position={[1.45, .016 + i * .034, 4.72]} rotation={[0, (i * 37 % 11) * .05 - .2, 0]} size={[.16 + (i % 2) * .02, .032, .23 - (i % 3) * .015]} color={BOOK_COLOURS[i]!}/>)}
    <Book position={[1.55, .016, 4.35]} rotation={[0, 1.1, 0]} color={BOOK_COLOURS[5]!}/>
    {/* shoes kicked off beside the bed */}
    <Shoe position={[2.25, 0, 3.05]} rotationY={.5}/>
    <Shoe position={[2.05, 0, 2.7]} rotationY={-.9} tipped={1.2}/>
    {/* armchair in the corner with yesterday's jacket over it, an ottoman at the foot of the bed */}
    <Suspense fallback={null}><Model url={PH('GreenChair_01')} position={[5.35, 0, 3.3]} rotationY={-Math.PI / 2 - .35}/></Suspense>
    <TossedJacket position={[5.3, .5, 3.3]} rotationY={-.35}/>
    <Suspense fallback={null}><Model url={PH('Ottoman_01')} position={[3.4, 0, 1.75]} scale={.95}/></Suspense>
    {/* laundry basket, a shirt half out of it, a sock that didn't make it */}
    <Suspense fallback={null}><Model url={PH('wicker_basket_02')} position={[4.85, 0, 4.65]} scale={2.3}/></Suspense>
    <Crumple position={[4.85, .44, 4.65]} scale={[.2, .09, .17]} color="#e8e2d4"/>
    <Crumple position={[4.62, .03, 4.32]} scale={[.07, .025, .04]} color="#3a3530"/>
    {/* pictures on the walls; a plant that needs watering */}
    <Suspense fallback={null}><Model url={PH('hanging_picture_frame_02')} position={[3.4, 1.55, 4.97]} rotationY={Math.PI}/></Suspense>
    <Suspense fallback={null}><Model url={PH('hanging_picture_frame_02')} position={[5.96, 1.35, 2.2]} rotationY={-Math.PI / 2} scale={.7}/></Suspense>
    <Suspense fallback={null}><Model url={PH('potted_plant_04')} position={[5.6, 0, 1.75]} scale={2.4}/></Suspense>
  </></StaticMerge>;
}

/**
 * The Gothic wardrobe (Poly Haven GothicCabinet_01) with working doors: each of its four door parts is re-hung on a hinge
 * group named "prop-door" (target "wardrobe"), so the scene swings them open after you inspect it and closes them when
 * you walk away, the same way as the icebox. Hinges sit on each door's outer edge.
 */
let suitGeometry: THREE.ExtrudeGeometry | null = null;
function jacket() {
  if (suitGeometry) return suitGeometry;
  const s = new THREE.Shape();
  s.moveTo(-.055, -.02); s.lineTo(-.19, -.065); s.quadraticCurveTo(-.215, -.08, -.21, -.13); s.lineTo(-.185, -.42); s.lineTo(-.205, -.72);
  s.lineTo(.205, -.72); s.lineTo(.185, -.42); s.lineTo(.21, -.13); s.quadraticCurveTo(.215, -.08, .19, -.065); s.lineTo(.055, -.02); s.lineTo(0, -.3); s.closePath();
  return (suitGeometry = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 1, curveSegments: 4 }));
}
function Suit({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const geo = useMemo(jacket, []);
  const cloth = <meshStandardMaterial color="#2c2d33" roughness={.92}/>;
  return <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, .045, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[.022, .0025, 6, 12, Math.PI * 1.3]}/><meshStandardMaterial color="#9a9a9a" metalness={.8} roughness={.3}/></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * .1, -.04, 0]} rotation={[0, 0, s * .32]}><boxGeometry args={[.22, .018, .02]}/><meshStandardMaterial color="#6b5a3c" roughness={.6}/></mesh>)}
    <mesh position={[0, -.16, .012]}><planeGeometry args={[.1, .26]}/><meshStandardMaterial color="#e9e3d2" roughness={.8}/></mesh>
    <mesh position={[0, -.2, .016]}><planeGeometry args={[.026, .2]}/><meshStandardMaterial color="#5a1f24" roughness={.7}/></mesh>
    <mesh geometry={geo} position={[0, 0, -.025]} castShadow>{cloth}</mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * .2, -.36, 0]} rotation={[0, 0, s * .06]}><capsuleGeometry args={[.034, .48, 3, 8]}/>{cloth}</mesh>)}
  </group>;
}

export function Wardrobe({ position, rotationY = 0, scale = 1 }: { position: V3; rotationY?: number; scale?: number }) {
  const { scene } = useGLTF(PH('GothicCabinet_01'));
  const { object, offset, size } = useMemo(() => {
    const object = scene.clone(true);
    object.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.material = (m.material as THREE.Material).clone(); } });
    object.updateMatrixWorld(true);
    const all = new THREE.Box3().setFromObject(object), centreX = (all.min.x + all.max.x) / 2;
    const doors: THREE.Object3D[] = []; object.traverse(o => { if (/door\d/i.test(o.name)) doors.push(o); });
    for (const door of doors) {
      const box = new THREE.Box3().setFromObject(door), left = (box.min.x + box.max.x) / 2 < centreX;
      const hinge = new THREE.Group(); hinge.name = 'prop-door';
      hinge.userData = { target: 'wardrobe', open: left ? -1.35 : 1.35 };
      hinge.position.set(left ? box.min.x : box.max.x, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2);
      object.add(hinge); hinge.updateMatrixWorld(true);
      // the scene's door check looks at the hit mesh's parent, so every door mesh hangs directly off its hinge
      const meshes: THREE.Mesh[] = []; door.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
      meshes.forEach(m => hinge.attach(m)); door.name = '';
    }
    const size = [(all.max.x - all.min.x) * scale, (all.max.y - all.min.y) * scale, (all.max.z - all.min.z) * scale] as V3;
    return { object, size, offset: [-(all.min.x + all.max.x) / 2 * scale, -all.min.y * scale, -(all.min.z + all.max.z) / 2 * scale] as V3 };
  }, [scene, scale]);
  // The cabinet has a fixed shelf at about 53% of its height: the rail sits at the top of the upper compartment and the
  // real-size jackets (about 72 cm) end just above that shelf.
  const [w, h, d] = size, rail = h * .9;
  return <group position={position} rotation={[0, rotationY, 0]}>
    {/* "Three identical suits" on a rail, seen when the doors open */}
    <mesh position={[0, rail, -d * .05]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.012, .012, w * .82, 8]}/><meshStandardMaterial color="#8a7a55" metalness={.6} roughness={.4}/></mesh>
    {[-1, 0, 1].map(i => <Suit key={i} position={[i * w * .2, rail - .03, -d * .05 + i * .04]} rotationY={i * .14}/>)}
    <group position={offset} scale={scale}><primitive object={object}/></group>
  </group>;
}
