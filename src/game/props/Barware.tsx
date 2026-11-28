/**
 * Elias's bourbon cart and his desk ashtray, modelled in code (no CC0 models of either exist that we could use).
 * Bar cart: an art-deco brass trolley with smoked-mirror shelves, gallery rails, a push handle and two spoked wheels,
 * carrying the half-empty bottle of rye, a cut-crystal decanter, an ice bucket with tongs and two tumblers.
 * Ashtray: a heavy cut-glass ashtray with cigar rests, a drift of ash and six crushed butts.
 */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { StaticMerge } from './StaticMerge';

type V3 = [number, number, number];
const v2 = (pts: [number, number][]) => pts.map(([x, y]) => new THREE.Vector2(x, y));

const BRASS = new THREE.MeshStandardMaterial({ color: '#b39558', metalness: .9, roughness: .28 });
const MIRROR = new THREE.MeshStandardMaterial({ color: '#2b2c2a', metalness: .95, roughness: .08 });
const CRYSTAL = new THREE.MeshStandardMaterial({ color: '#dfe8e6', metalness: .1, roughness: .04, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide });
const AMBER_GLASS = new THREE.MeshStandardMaterial({ color: '#6b3a12', metalness: .1, roughness: .06, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide });
const WHISKEY = new THREE.MeshStandardMaterial({ color: '#b4621c', emissive: '#5a2606', emissiveIntensity: .35, roughness: .05, transparent: true, opacity: .85 });
const BUTT = new THREE.MeshStandardMaterial({ color: '#e6dfcd', roughness: .9 });
const ASH = new THREE.MeshStandardMaterial({ color: '#5d5a55', roughness: 1 });
const CHAR = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 1 });

let shared: ReturnType<typeof build> | null = null;
function build() {
  const bottle = new THREE.LatheGeometry(v2([[0, 0], [.042, 0], [.045, .01], [.045, .17], [.04, .2], [.018, .235], [.015, .29], [.018, .3], [0, .3]]), 24);
  const rye = new THREE.LatheGeometry(v2([[0, .004], [.04, .004], [.041, .1], [0, .1]]), 20);
  const decanter = new THREE.LatheGeometry(v2([[0, 0], [.05, 0], [.07, .03], [.075, .09], [.06, .14], [.024, .17], [.022, .21], [.03, .215], [0, .215]]), 8); // eight facets: cut crystal
  const decLiquid = new THREE.LatheGeometry(v2([[0, .006], [.048, .006], [.066, .03], [.07, .07], [0, .07]]), 8);
  const stopper = new THREE.SphereGeometry(.032, 8, 6);
  const tumbler = new THREE.LatheGeometry(v2([[0, 0], [.036, 0], [.038, .012], [.04, .09], [.037, .09], [.034, .014], [0, .014]]), 10);
  const tumblerLiquid = new THREE.CylinderGeometry(.033, .032, .03, 16);
  const bucket = new THREE.LatheGeometry(v2([[0, 0], [.06, 0], [.075, .12], [.08, .13], [.075, .13], [.07, .12], [.055, .006], [0, .006]]), 24);
  const wheel = new THREE.TorusGeometry(.12, .012, 8, 28);
  const spoke = new THREE.CylinderGeometry(.005, .005, .24, 6);
  const handle = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, -.27), new THREE.Vector3(0, .12, -.2), new THREE.Vector3(0, .16, 0), new THREE.Vector3(0, .12, .2), new THREE.Vector3(0, 0, .27)]), 24, .012, 8);
  const ashtray = new THREE.LatheGeometry(v2([[0, 0], [.1, 0], [.12, .01], [.125, .045], [.1, .05], [.085, .02], [0, .02]]), 12);
  const butt = new THREE.CylinderGeometry(.0045, .0045, .03, 8); butt.rotateZ(Math.PI / 2);
  return { bottle, rye, decanter, decLiquid, stopper, tumbler, tumblerLiquid, bucket, wheel, spoke, handle, ashtray, butt };
}
const geo = () => (shared ??= build());

function bottleLabel() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e7dcc0'; ctx.fillRect(0, 0, 256, 128); ctx.strokeStyle = '#7a1c18'; ctx.lineWidth = 4; ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = '#7a1c18'; ctx.textAlign = 'center'; ctx.font = 'bold 30px Georgia'; ctx.fillText('OLD CROW', 128, 52);
  ctx.fillStyle = '#2a2018'; ctx.font = 'italic 16px Georgia'; ctx.fillText('Straight Rye Whiskey', 128, 78); ctx.font = '12px Georgia'; ctx.fillText('BOTTLED IN BOND · 100 PROOF', 128, 102);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function BarCart({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const g = geo();
  const label = useMemo(bottleLabel, []);
  useEffect(() => () => label.dispose(), [label]);
  const W = .82, D = .5;
  return <StaticMerge><group position={position} rotation={[0, rotationY, 0]}>
    {/* two smoked-mirror shelves in brass trays with a low gallery rail */}
    {[.18, .72].map(y => <group key={y} position={[0, y, 0]}>
      <mesh material={MIRROR} receiveShadow><boxGeometry args={[W, .012, D]}/></mesh>
      {[-1, 1].map(s => <mesh key={`x${s}`} position={[0, .03, s * D / 2]} material={BRASS}><boxGeometry args={[W, .05, .008]}/></mesh>)}
      {[-1, 1].map(s => <mesh key={`z${s}`} position={[s * W / 2, .03, 0]} material={BRASS}><boxGeometry args={[.008, .05, D]}/></mesh>)}
    </group>)}
    {/* tube legs, small casters at one end, spoked wheels at the other, and the push handle */}
    {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz]) => <mesh key={`${sx}${sz}`} position={[sx! * (W / 2 - .01), .45, sz! * (D / 2 - .01)]} material={BRASS} castShadow><cylinderGeometry args={[.011, .011, .9, 10]}/></mesh>)}
    {[-1, 1].map(sz => <mesh key={`c${sz}`} position={[-W / 2 + .01, .025, sz * (D / 2 - .01)]} material={BRASS}><sphereGeometry args={[.025, 10, 8]}/></mesh>)}
    {[-1, 1].map(sz => <group key={`w${sz}`} position={[W / 2 - .02, .12, sz * (D / 2 + .02)]}>
      <mesh geometry={g.wheel} material={BRASS}/>{[0, 1, 2, 3].map(i => <mesh key={i} geometry={g.spoke} material={BRASS} rotation={[0, 0, i * Math.PI / 4]}/>)}
      <mesh material={BRASS} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.02, .02, .03, 12]}/></mesh>
    </group>)}
    <mesh geometry={g.handle} material={BRASS} position={[-W / 2 - .01, .88, 0]}/>
    {/* the rye: half a bottle, as Elias says */}
    <group position={[.2, .726, -.08]}>
      <mesh geometry={g.bottle} material={AMBER_GLASS} castShadow/>
      <mesh geometry={g.rye} material={WHISKEY}/>
      <mesh position={[0, .1, 0]}><cylinderGeometry args={[.0462, .0462, .085, 24, 1, true, -.9, 1.8]}/><meshStandardMaterial map={label} roughness={.8}/></mesh>
      <mesh position={[0, .31, 0]}><cylinderGeometry args={[.019, .019, .025, 12]}/><meshStandardMaterial color="#5a1a16" roughness={.5}/></mesh>
    </group>
    <group position={[-.02, .726, -.1]}>
      <mesh geometry={g.decanter} material={CRYSTAL}/>
      <mesh geometry={g.decLiquid} material={WHISKEY}/>
      <mesh geometry={g.stopper} material={CRYSTAL} position={[0, .24, 0]} scale={[1, 1.2, 1]}/>
    </group>
    {/* tumblers: one poured and abandoned */}
    {[[-.22, .1, true], [-.08, .14, false]].map(([x, z, poured]) => <group key={String(x)} position={[x as number, .726, z as number]}>
      <mesh geometry={g.tumbler} material={CRYSTAL}/>
      {poured && <mesh geometry={g.tumblerLiquid} material={WHISKEY} position={[0, .03, 0]}/>}
    </group>)}
    {/* ice bucket and tongs on the lower shelf */}
    <group position={[-.18, .186, 0]}>
      <mesh geometry={g.bucket} material={BRASS}/>
      <mesh position={[.02, .14, 0]} rotation={[0, 0, -.5]} material={BRASS}><boxGeometry args={[.008, .16, .012]}/></mesh>
    </group>
    {/* a full spare bottle waiting on the lower shelf */}
    <group position={[.18, .192, .05]} scale={.9}><mesh geometry={g.bottle} material={AMBER_GLASS}/><mesh geometry={g.rye} material={WHISKEY} scale={[1, 1.9, 1]}/></group>
  </group></StaticMerge>;
}

/** Heavy glass ashtray; `butts` crushed cigarette ends arranged around the bowl. */
export function Ashtray({ position, butts = 6 }: { position: V3; butts?: number }) {
  const g = geo();
  const ends = useMemo(() => Array.from({ length: butts }, (_, i) => { const a = i * 2.39 + .3, r = .035 + (i % 3) * .018; return { x: Math.cos(a) * r, z: Math.sin(a) * r, rot: a + 1.2, tilt: (i % 2 ? .2 : -.12), len: .7 + (i % 3) * .2 }; }), [butts]);
  return <StaticMerge><group position={position}>
    <mesh geometry={g.ashtray} castShadow><meshStandardMaterial color="#9fb3ad" metalness={.15} roughness={.08} transparent opacity={.55}/></mesh>
    {/* cigar rests notched into the rim */}
    {[0, 1, 2].map(i => <mesh key={i} position={[Math.cos(i * 2.094) * .118, .048, Math.sin(i * 2.094) * .118]} rotation={[0, -i * 2.094, 0]} material={CHAR}><boxGeometry args={[.02, .006, .018]}/></mesh>)}
    <mesh position={[0, .021, 0]} scale={[1, .18, 1]} material={ASH}><sphereGeometry args={[.07, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]}/></mesh>
    {ends.map((e, i) => <group key={i} position={[e.x, .03, e.z]} rotation={[0, e.rot, e.tilt]}>
      <mesh geometry={g.butt} material={BUTT} scale={[e.len, 1, 1]}/>
      <mesh position={[.016 * e.len, 0, 0]} material={CHAR}><sphereGeometry args={[.005, 8, 6]}/></mesh>
    </group>)}
  </group></StaticMerge>;
}
