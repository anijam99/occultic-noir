/**
 * Street furniture for the view from the window, modelled in code: 1930s sedans (parked and passing, with headlights),
 * "bishop's crook" cast-iron street lamps with glowing lanterns and light pools on the wet road, and a rooftop water tower.
 * Everything is outdoors and far from the room's lights, so materials ignore fog and lean on emissive glows.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { StaticMerge } from './StaticMerge';

type V3 = [number, number, number];

/* ------------------------------------------------------------------ shared geometry (built once) */
let shared: ReturnType<typeof buildShared> | null = null;
function buildShared() {
  const body = new THREE.Shape();
  body.moveTo(-2.3, .42); body.lineTo(-2.36, .7); body.quadraticCurveTo(-2.36, 1.0, -2.0, 1.03); body.lineTo(-1.55, 1.06);
  body.quadraticCurveTo(-1.36, 1.56, -1.0, 1.63); body.lineTo(.25, 1.63); body.quadraticCurveTo(.45, 1.6, .7, 1.12);
  body.lineTo(2.0, 1.03); body.quadraticCurveTo(2.32, 1.0, 2.33, .75); body.lineTo(2.3, .42); body.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(body, { depth: 1.46, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2, curveSegments: 6 });
  bodyGeo.translate(0, 0, -.73);
  const glass = new THREE.Shape();
  glass.moveTo(-1.28, 1.12); glass.quadraticCurveTo(-1.18, 1.5, -.96, 1.55); glass.lineTo(.2, 1.55); glass.quadraticCurveTo(.36, 1.52, .56, 1.12); glass.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(glass, { depth: 1.6, bevelEnabled: false, curveSegments: 8 }); glassGeo.translate(0, 0, -.8);
  const fender = new THREE.SphereGeometry(.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const tyre = new THREE.CylinderGeometry(.34, .34, .2, 24); tyre.rotateX(Math.PI / 2);
  const whitewall = new THREE.CylinderGeometry(.25, .25, .21, 24); whitewall.rotateX(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(.11, .13, .22, 16); hub.rotateX(Math.PI / 2);
  const lampBucket = new THREE.SphereGeometry(.12, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); lampBucket.rotateZ(-Math.PI / 2);
  const lens = new THREE.CircleGeometry(.1, 16); lens.rotateY(Math.PI / 2);
  // street lamp: moulded cast-iron base, tapering pole, crook arm and a bell lantern
  const lampBase = new THREE.LatheGeometry([[0, 0], [.2, 0], [.2, .08], [.15, .12], [.15, .4], [.11, .48], [.13, .55], [.08, .65], [.07, 1.1], [0, 1.1]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
  const pole = new THREE.CylinderGeometry(.045, .065, 3.2, 12); pole.translate(0, 1.1 + 1.6, 0);
  const arm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 4.25, 0), new THREE.Vector3(0, 4.5, 0), new THREE.Vector3(.25, 4.7, 0), new THREE.Vector3(.6, 4.68, 0), new THREE.Vector3(.85, 4.5, 0)]), 20, .035, 8);
  const lantern = new THREE.LatheGeometry([[.03, .2], [.09, .17], [.2, .05], [.22, .02], [.2, .0], [.07, -.03], [0, -.03]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const bulb = new THREE.SphereGeometry(.11, 14, 10);
  return { bodyGeo, glassGeo, fender, tyre, whitewall, hub, lampBucket, lens, lampBase, pole, arm, lantern, bulb };
}
const geo = () => (shared ??= buildShared());

const CHROME = new THREE.MeshStandardMaterial({ color: '#c8ccd2', metalness: .9, roughness: .25, fog: false });
const RUBBER = new THREE.MeshStandardMaterial({ color: '#0c0c0c', roughness: .8, fog: false });
const WHITEWALL = new THREE.MeshStandardMaterial({ color: '#d9d4c8', roughness: .6, fog: false });
const GLASS = new THREE.MeshStandardMaterial({ color: '#0b1114', metalness: .6, roughness: .12, fog: false });
const IRON = new THREE.MeshStandardMaterial({ color: '#16191a', metalness: .6, roughness: .45, fog: false });
const TAIL = new THREE.MeshBasicMaterial({ color: '#ff2a1c', fog: false, toneMapped: false });
const paints = new Map<string, THREE.MeshStandardMaterial>();
const paint = (c: string) => { let m = paints.get(c); if (!m) { m = new THREE.MeshStandardMaterial({ color: c, metalness: .45, roughness: .3, envMapIntensity: 2.6, fog: false }); paints.set(c, m); } return m; };
const lensOn = new THREE.MeshBasicMaterial({ color: '#fff4d6', fog: false, toneMapped: false });
const lensOff = new THREE.MeshStandardMaterial({ color: '#8f8a7c', metalness: .5, roughness: .2, fog: false });

/** A 1930s four-door sedan; local +x is forward, origin on the ground at its centre. */
export function Sedan({ position, rotationY = 0, color, lights = false, glow }: { position: V3; rotationY?: number; color: string; lights?: boolean; glow?: THREE.Texture }) {
  const g = geo(), body = paint(color);
  return <StaticMerge><group position={position} rotation={[0, rotationY, 0]} userData={{ decorative: true }}>
    <mesh geometry={g.bodyGeo} material={body}/>
    <mesh geometry={g.glassGeo} material={GLASS}/>
    <mesh position={[-.36, 1.34, 0]} material={body}><boxGeometry args={[.07, .44, 1.58]}/></mesh>
    {/* windscreen and rear window */}
    <mesh position={[.485, 1.375, 0]} rotation={[0, 0, -.84]} material={GLASS}><boxGeometry args={[.64, .02, 1.3]}/></mesh>
    <mesh position={[-1.2, 1.36, 0]} rotation={[0, 0, 1.1]} material={GLASS}><boxGeometry args={[.4, .02, 1.0]}/></mesh>
    {/* sweeping fenders, running boards, bumpers, grille */}
    {[1.45, -1.45].map(x => [-.7, .7].map(z => <mesh key={`${x}${z}`} geometry={g.fender} material={body} position={[x, .5, z]} scale={[1.25, .78, .42]}/>))}
    {[-.8, .8].map(z => <mesh key={z} position={[0, .47, z]} material={RUBBER}><boxGeometry args={[1.9, .05, .2]}/></mesh>)}
    {[2.44, -2.44].map(x => <mesh key={x} position={[x, .5, 0]} material={CHROME}><boxGeometry args={[.07, .1, 1.72]}/></mesh>)}
    <mesh position={[2.33, .74, 0]} material={CHROME}><boxGeometry args={[.06, .46, .52]}/></mesh>
    {[-.18, -.09, 0, .09, .18].map(z => <mesh key={z} position={[2.37, .74, z]} material={RUBBER}><boxGeometry args={[.01, .4, .03]}/></mesh>)}
    {/* wheels with whitewalls and chrome hubs, plus the spare on the back */}
    {[1.45, -1.45].map(x => [-.74, .74].map(z => <group key={`w${x}${z}`} position={[x, .34, z]}>
      <mesh geometry={g.tyre} material={RUBBER}/><mesh geometry={g.whitewall} material={WHITEWALL}/><mesh geometry={g.hub} material={CHROME}/>
    </group>))}
    <group position={[-2.47, .82, 0]} rotation={[0, Math.PI / 2, 0]}><mesh geometry={g.tyre} material={RUBBER}/><mesh geometry={g.hub} material={CHROME}/></group>
    {/* headlamps on the fenders and red tail lamps */}
    {[-.55, .55].map(z => <group key={`h${z}`} position={[2.14, .92, z]}>
      <mesh geometry={g.lampBucket} material={CHROME}/><mesh geometry={g.lens} position={[.005, 0, 0]} material={lights ? lensOn : lensOff}/>
      {lights && glow && <sprite position={[.25, 0, 0]} scale={[1.4, 1.4, 1]}><spriteMaterial map={glow} color="#fff0c8" transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false}/></sprite>}
    </group>)}
    {[-.55, .55].map(z => <mesh key={`t${z}`} position={[-2.37, .78, z]} material={TAIL}><sphereGeometry args={[.045, 10, 8]}/></mesh>)}
    {lights && glow && <>
      {/* headlight beams pooling on the wet road ahead */}
      <mesh position={[4.2, .03, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[5.5, 2.6]}/><meshBasicMaterial map={glow} color="#ffe8b0" transparent opacity={.7} blending={THREE.AdditiveBlending} depthWrite={false} fog={false}/></mesh>
      {[-.55, .55].map(z => <sprite key={z} position={[-2.45, .78, z]} scale={[.5, .5, 1]}><spriteMaterial map={glow} color="#ff3a20" transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false}/></sprite>)}
    </>}
  </group></StaticMerge>;
}

/** Cars crossing the junction at the end of the street, one each way, looping. */
export function PassingTraffic({ z, street, glow }: { z: number; street: number; glow: THREE.Texture }) {
  const a = useRef<THREE.Group>(null), b = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, span = 70, speed = 6.5;
    if (a.current) a.current.position.x = -35 + ((t * speed) % span);
    if (b.current) b.current.position.x = 35 - ((t * speed * .8 + 31) % span);
  });
  return <>
    <group ref={a} position={[0, street, z + 1.1]}><Sedan position={[0, 0, 0]} color="#151617" lights glow={glow}/></group>
    <group ref={b} position={[0, street, z - 1.1]}><Sedan position={[0, 0, 0]} rotationY={Math.PI} color="#3b1517" lights glow={glow}/></group>
  </>;
}

/** Cast-iron "bishop's crook" street lamp with a lit bell lantern; `facing` turns the arm out over the road. */
export function StreetLamp({ position, facing = 0, glow }: { position: V3; facing?: number; glow: THREE.Texture }) {
  const g = geo();
  return <StaticMerge><group position={position} rotation={[0, facing, 0]} userData={{ decorative: true }}>
    <mesh geometry={g.lampBase} material={IRON}/>
    <mesh geometry={g.pole} material={IRON}/>
    <mesh geometry={g.arm} material={IRON}/>
    <group position={[.85, 4.28, 0]}>
      <mesh geometry={g.lantern} material={IRON}/>
      <mesh geometry={g.bulb} position={[0, .0, 0]}><meshBasicMaterial color="#ffe2a8" fog={false} toneMapped={false}/></mesh>
      <sprite scale={[2.6, 2.6, 1]}><spriteMaterial map={glow} color="#ffd7a0" transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false}/></sprite>
    </group>
    {/* pool of light under the lantern and its long reflection on the wet road */}
    <mesh position={[.85, .03, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.4, 32]}/><meshBasicMaterial map={glow} color="#ffc27a" transparent opacity={.85} blending={THREE.AdditiveBlending} depthWrite={false} fog={false}/></mesh>
  </group></StaticMerge>;
}

/** Wet-road reflection streak of a light, stretched toward the viewer (who is towards +z). */
export function Reflection({ position, color = '#ffc27a', length = 4, glow }: { position: V3; color?: string; length?: number; glow: THREE.Texture }) {
  return <mesh position={[position[0], position[1] + .035, position[2] + length / 2]} rotation={[-Math.PI / 2, 0, 0]} userData={{ decorative: true }}>
    <planeGeometry args={[.45, length]}/><meshBasicMaterial map={glow} color={color} transparent opacity={.55} blending={THREE.AdditiveBlending} depthWrite={false} fog={false}/>
  </mesh>;
}

/** Wooden water tank on steel legs, the New York rooftop staple. */
export function WaterTower({ position }: { position: V3 }) {
  const staves = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#2a1d14'; ctx.fillRect(0, 0, 256, 64); for (let x = 0; x < 256; x += 8) { ctx.fillStyle = `rgba(${60 + (x * 7) % 30},${40 + (x * 3) % 15},${28},.9)`; ctx.fillRect(x + 1, 0, 6, 64); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t;
  }, []);
  useEffect(() => () => staves.dispose(), [staves]);
  return <group position={position} userData={{ decorative: true }}>
    {[[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x!, .9, z!]} material={IRON}><cylinderGeometry args={[.06, .08, 1.8, 8]}/></mesh>)}
    <mesh position={[0, 1.85, 0]} material={IRON}><boxGeometry args={[1.8, .08, 1.8]}/></mesh>
    <mesh position={[0, 2.9, 0]}><cylinderGeometry args={[1.05, 1.1, 2.0, 24]}/><meshStandardMaterial map={staves} roughness={.9} fog={false}/></mesh>
    {[2.2, 2.9, 3.6].map(y => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={IRON}><torusGeometry args={[1.09, .025, 6, 32]}/></mesh>)}
    <mesh position={[0, 4.25, 0]}><coneGeometry args={[1.15, .7, 24]}/><meshStandardMaterial color="#1a1714" roughness={.8} fog={false}/></mesh>
  </group>;
}
