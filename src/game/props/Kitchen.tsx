/**
 * A 1930s New York kitchenette, modelled in code: panelled base cupboards with a tiled splashback, a porcelain farmhouse
 * sink with a gooseneck tap, a cream-enamel gas range on legs with a whistling kettle, glass-fronted wall cupboards with
 * crockery, a monitor-top refrigerator, a pendant enamel lamp, teacups and bar stools.
 *
 * Coordinates are world positions matching the old kitchen, so interactions (kettle, icebox) and collisions still line up.
 */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { StaticMerge } from './StaticMerge';
import { surfaceMaterial } from '../surfaces';

type V3 = [number, number, number];
const ENAMEL = '#e4dccb', ENAMEL_TRIM = '#1b1c1c', CHROME = '#c9ccd0', BRASS = '#a38b56', PORCELAIN = '#eeeae0', COUNTER = '#d8d2c2';

const lathe = (pts: [number, number][], seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
function tileTexture(cols: number, rows: number, base: string, grout: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const ctx = c.getContext('2d')!;
  ctx.fillStyle = grout; ctx.fillRect(0, 0, 512, 256);
  const w = 512 / cols, h = 256 / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const g = ctx.createLinearGradient(x * w, y * h, x * w + w, y * h + h); g.addColorStop(0, base); g.addColorStop(1, '#cfc6b0');
    ctx.fillStyle = g; ctx.fillRect(x * w + 2, y * h + 2, w - 4, h - 4);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x * w + 4, y * h + 4, w * .5, 3);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const enamel = (color = ENAMEL) => <meshStandardMaterial color={color} roughness={.28} metalness={.05}/>;
const chrome = <meshStandardMaterial color={CHROME} roughness={.22} metalness={.65}/>;
const black = <meshStandardMaterial color={ENAMEL_TRIM} roughness={.5} metalness={.3}/>;

/** Panelled cupboard door: frame plus a recessed panel and a small knob. */
function CupboardDoor({ position, size, knobX }: { position: V3; size: [number, number]; knobX: number }) {
  const wood = surfaceMaterial('wood'); const [w, h] = size;
  return <group position={position}>
    {[[0, h / 2 - .03, w, .06], [0, -h / 2 + .03, w, .06]].map(([x, y, ww, hh], i) => <mesh key={`r${i}`} position={[x!, y!, 0]} material={wood} castShadow><boxGeometry args={[ww!, hh!, .025]}/></mesh>)}
    {[-1, 1].map(s => <mesh key={`s${s}`} position={[s * (w / 2 - .03), 0, 0]} material={wood}><boxGeometry args={[.06, h, .025]}/></mesh>)}
    <mesh position={[0, 0, -.006]} material={wood}><boxGeometry args={[w - .1, h - .1, .012]}/></mesh>
    <mesh position={[knobX, h * .25, .022]}><sphereGeometry args={[.016, 12, 8]}/><meshStandardMaterial color={BRASS} metalness={.85} roughness={.3}/></mesh>
  </group>;
}

function Sink({ position }: { position: V3 }) {
  return <group position={position}>
    {/* apron-front porcelain basin set into the counter: open top, rim flush with the worktop */}
    {[[0, -.11, .265, .62, .22, .03], [0, -.11, -.225, .62, .22, .03], [-.295, -.11, .02, .03, .22, .5], [.295, -.11, .02, .03, .22, .5], [0, -.215, .02, .62, .03, .5]].map(([x, y, z, w, h, d], k) =>
      <mesh key={k} position={[x!, y!, z!]} castShadow receiveShadow><boxGeometry args={[w!, h!, d!]}/>{enamel(PORCELAIN)}</mesh>)}
    <mesh position={[0, -.198, .06]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[.025, 16]}/>{chrome}</mesh>
    {/* gooseneck tap with two cross handles */}
    <group position={[0, .02, -.23]}>
      <mesh position={[0, .12, 0]}><cylinderGeometry args={[.016, .02, .24, 12]}/>{chrome}</mesh>
      <mesh position={[0, .24, .06]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[.06, .013, 8, 16, Math.PI]}/>{chrome}</mesh>
      <mesh position={[0, .2, .12]}><cylinderGeometry args={[.012, .015, .07, 10]}/>{chrome}</mesh>
      {[-.11, .11].map(x => <group key={x} position={[x, .06, 0]}><mesh><cylinderGeometry args={[.014, .018, .08, 10]}/>{chrome}</mesh>
        {[0, Math.PI / 2].map(r => <mesh key={r} position={[0, .045, 0]} rotation={[0, r, 0]}><boxGeometry args={[.07, .012, .012]}/>{enamel(PORCELAIN)}</mesh>)}</group>)}
    </group>
  </group>;
}

/** Freestanding gas range: cream enamel on cabriole-ish legs, four burner grates, oven door, knobs, a backguard shelf. */
function GasRange({ position }: { position: V3 }) {
  return <group position={position}>
    {[[-.31, -.24], [.31, -.24], [-.31, .24], [.31, .24]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x!, .09, z!]}><cylinderGeometry args={[.025, .018, .18, 10]}/>{black}</mesh>)}
    <mesh position={[0, .5, 0]} castShadow receiveShadow><boxGeometry args={[.72, .64, .58]}/>{enamel()}</mesh>
    <mesh position={[0, .2, 0]}><boxGeometry args={[.74, .04, .6]}/>{black}</mesh>
    {/* oven door with chrome handle and a little window */}
    <mesh position={[.08, .5, .295]}><boxGeometry args={[.48, .46, .02]}/>{enamel('#efe8d8')}</mesh>
    <mesh position={[.08, .54, .307]}><boxGeometry args={[.2, .12, .01]}/><meshStandardMaterial color="#141616" roughness={.1} metalness={.2}/></mesh>
    <mesh position={[.08, .7, .325]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.012, .012, .36, 10]}/>{chrome}</mesh>
    <mesh position={[-.27, .5, .296]}><boxGeometry args={[.14, .46, .02]}/>{enamel('#efe8d8')}</mesh>
    {/* control rail and knobs */}
    <mesh position={[0, .79, .29]}><boxGeometry args={[.72, .07, .02]}/>{black}</mesh>
    {[-.24, -.08, .08, .24].map(x => <mesh key={x} position={[x, .79, .31]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.022, .026, .03, 14]}/>{enamel('#f4efe4')}</mesh>)}
    {/* cooktop and burner grates */}
    <mesh position={[0, .835, 0]}><boxGeometry args={[.74, .03, .6]}/>{black}</mesh>
    {[[-.17, -.12], [.17, -.12], [-.17, .14], [.17, .14]].map(([x, z]) => <group key={`${x}${z}`} position={[x!, .86, z!]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[.09, .008, 6, 20]}/>{black}</mesh>
      {[0, Math.PI / 3, -Math.PI / 3].map(r => <mesh key={r} rotation={[0, r, 0]}><boxGeometry args={[.2, .012, .012]}/>{black}</mesh>)}
      <mesh position={[0, -.005, 0]}><cylinderGeometry args={[.035, .04, .015, 14]}/><meshStandardMaterial color="#2c2a28" roughness={.6} metalness={.5}/></mesh>
    </group>)}
    {/* backguard with a salt-and-pepper shelf */}
    <mesh position={[0, 1.0, -.25]}><boxGeometry args={[.74, .3, .03]}/>{enamel()}</mesh>
    <mesh position={[0, 1.15, -.2]}><boxGeometry args={[.74, .025, .09]}/>{enamel()}</mesh>
    {[-.05, .05].map((x, i) => <mesh key={x} position={[x, 1.2, -.2]}><cylinderGeometry args={[.018, .02, .07, 10]}/>{enamel(i ? '#2a2a2a' : '#f2f0ea')}</mesh>)}
  </group>;
}

/** Whistling kettle: domed enamel body, spout, bail handle with a wooden grip. */
function Kettle({ position }: { position: V3 }) {
  const body = useMemo(() => lathe([[0, 0], [.1, 0], [.115, .02], [.118, .07], [.105, .12], [.07, .155], [.035, .165], [.03, .18], [0, .185]]), []);
  const spout = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, .04, 0), new THREE.Vector3(.06, .08, 0), new THREE.Vector3(.1, .15, 0)]), 12, .016, 8), []);
  useEffect(() => () => { body.dispose(); spout.dispose(); }, [body, spout]);
  return <group position={position}>
    <mesh geometry={body} castShadow><meshStandardMaterial color="#7a1f1d" roughness={.25} metalness={.15}/></mesh>
    <mesh geometry={spout} position={[.09, 0, 0]}><meshStandardMaterial color="#7a1f1d" roughness={.25} metalness={.15}/></mesh>
    <mesh position={[0, .2, 0]} rotation={[0, 0, 0]}><torusGeometry args={[.075, .006, 6, 20, Math.PI]}/>{chrome}</mesh>
    <mesh position={[0, .275, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.016, .016, .09, 10]}/><meshStandardMaterial color="#1a1110" roughness={.6}/></mesh>
    <mesh position={[0, .19, 0]}><sphereGeometry args={[.018, 10, 8]}/><meshStandardMaterial color="#1a1110"/></mesh>
  </group>;
}

/** General Electric-style monitor-top refrigerator: cream cabinet on legs with the round compressor housing on top. */
function MonitorTopFridge({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const coil = useMemo(() => lathe([[0, 0], [.15, 0], [.17, .025], [.18, .1], [.17, .17], [.13, .2], [.06, .215], [0, .22]], 36), []);
  useEffect(() => () => coil.dispose(), [coil]);
  return <group position={position} rotation={[0, rotationY, 0]}>
    {[[-.27, -.27], [.27, -.27], [-.27, .27], [.27, .27]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x!, .12, z!]}><cylinderGeometry args={[.03, .02, .24, 10]}/>{black}</mesh>)}
    {/* the cabinet is a hollow shell so the door can open onto a lit interior */}
    {([[0, .79, -.31, .66, 1.1, .02], [-.32, .79, 0, .02, 1.1, .64], [.32, .79, 0, .02, 1.1, .64], [0, 1.33, 0, .66, .02, .64], [0, .25, 0, .66, .02, .64]] as const).map(([x, y, z, w, h, d], k) =>
      <mesh key={k} position={[x, y, z]} castShadow receiveShadow><boxGeometry args={[w, h, d]}/>{enamel()}</mesh>)}
    <mesh position={[0, .79, -.295]}><planeGeometry args={[.6, 1.04]}/><meshStandardMaterial color="#e9e6dc" emissive="#c8d6d2" emissiveIntensity={.18} roughness={.4}/></mesh>
    {[.58, .95].map(y => <mesh key={y} position={[0, y, -.01]}><boxGeometry args={[.6, .012, .56]}/><meshStandardMaterial color="#b9bdb8" metalness={.5} roughness={.35}/></mesh>)}
    {/* inside: a milk bottle, a lemon and a jar of grave dirt */}
    <mesh position={[-.16, .7, -.08]}><cylinderGeometry args={[.04, .045, .2, 16]}/><meshStandardMaterial color="#f4f1ea" roughness={.3}/></mesh>
    <mesh position={[-.16, .815, -.08]}><cylinderGeometry args={[.022, .03, .04, 12]}/><meshStandardMaterial color="#f4f1ea" roughness={.3}/></mesh>
    <mesh position={[-.16, .84, -.08]}><cylinderGeometry args={[.024, .024, .012, 12]}/><meshStandardMaterial color="#b02a22" roughness={.5}/></mesh>
    <mesh position={[.04, .62, .02]} scale={[1, .8, .8]}><sphereGeometry args={[.042, 12, 8]}/><meshStandardMaterial color="#d8c040" roughness={.6}/></mesh>
    <mesh position={[.17, 1.02, -.05]}><cylinderGeometry args={[.05, .05, .13, 14]}/><meshStandardMaterial color="#9fb0a8" transparent opacity={.45} roughness={.1}/></mesh>
    <mesh position={[.17, 1.0, -.05]}><cylinderGeometry args={[.045, .045, .09, 14]}/><meshStandardMaterial color="#2e2118" roughness={1}/></mesh>
    <mesh position={[.17, 1.095, -.05]}><cylinderGeometry args={[.052, .052, .02, 14]}/><meshStandardMaterial color="#6b5a3a" metalness={.6} roughness={.4}/></mesh>
    <mesh position={[0, 1.355, 0]}><boxGeometry args={[.6, .03, .58]}/>{black}</mesh>
    <mesh geometry={coil} position={[0, 1.37, 0]} castShadow>{enamel('#ddd4c1')}</mesh>
    {[1.45, 1.49, 1.53].map(y => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[.177 - (y - 1.45) * .3, .006, 6, 36]}/>{enamel('#cfc5b0')}</mesh>)}
    {/* door: slightly proud, rounded, with a big lever latch and the badge */}
    {/* the door hangs on a hinge group the scene swings open after you inspect the icebox (see Scene: prop-door) */}
    <group name="prop-door" userData={{ target: 'icebox', open: -1.7 }} position={[-.3, .82, .33]}>
      <mesh position={[.3, 0, 0]} castShadow><boxGeometry args={[.6, .98, .03]}/>{enamel('#ece5d6')}</mesh>
      <mesh position={[.3, 0, -.02]}><boxGeometry args={[.52, .9, .012]}/><meshStandardMaterial color="#d9d6cc" roughness={.4}/></mesh>
      <mesh position={[.5, .16, .04]}><boxGeometry args={[.05, .2, .04]}/>{chrome}</mesh>
      <mesh position={[.5, .24, .03]}><boxGeometry args={[.11, .035, .03]}/>{chrome}</mesh>
      <mesh position={[.3, .4, .02]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.035, .035, .008, 20]}/>{chrome}</mesh>
    </group>
    {[-.24, .24].map(y => <mesh key={y} position={[-.3, .82 + y, .345]}><cylinderGeometry args={[.012, .012, .07, 10]}/>{chrome}</mesh>)}
  </group>;
}

function Teacup({ position, honey = false }: { position: V3; honey?: boolean }) {
  const cup = useMemo(() => lathe([[0, 0], [.022, 0], [.028, .01], [.036, .04], [.042, .065], [.039, .065], [.033, .04], [.02, .012], [0, .012]], 24), []);
  const saucer = useMemo(() => lathe([[0, 0], [.03, 0], [.06, .008], [.068, .014], [.064, .016], [.03, .008], [0, .006]], 24), []);
  useEffect(() => () => { cup.dispose(); saucer.dispose(); }, [cup, saucer]);
  const china = <meshStandardMaterial color="#f1ede2" roughness={.2} side={THREE.DoubleSide}/>;
  return <group position={position}>
    <mesh geometry={saucer}>{china}</mesh>
    <mesh geometry={cup} position={[0, .01, 0]}>{china}</mesh>
    <mesh position={[.043, .045, 0]}><torusGeometry args={[.014, .004, 6, 12, Math.PI * 1.3]}/>{china}</mesh>
    <mesh position={[0, .07, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[.036, 20]}/>{honey ? <meshStandardMaterial color="#c88a2a" emissive="#ffbb65" emissiveIntensity={.5} roughness={.15}/> : <meshStandardMaterial color="#3a2414" roughness={.1}/>}</mesh>
  </group>;
}

/** Glass-fronted wall cupboard with plates and jars visible inside. */
function WallCupboard({ position, width }: { position: V3; width: number }) {
  const wood = surfaceMaterial('wood'); const doors = Math.max(2, Math.round(width / .55)), dw = width / doors;
  return <group position={position}>
    {[-1, 1].map(k => <mesh key={k} position={[k * (width / 2 - .01), 0, 0]} material={wood} castShadow><boxGeometry args={[.02, .72, .34]}/></mesh>)}
    {[.35, -.35, -.02].map(y => <mesh key={y} position={[0, y, 0]} material={wood}><boxGeometry args={[width, .02, .34]}/></mesh>)}
    <mesh position={[0, .38, .02]} material={wood}><boxGeometry args={[width + .06, .04, .4]}/></mesh>
    <mesh position={[0, 0, -.16]}><boxGeometry args={[width, .72, .02]}/><meshStandardMaterial color="#2b231c" roughness={.9}/></mesh>
    {/* crockery inside */}
    {Array.from({ length: doors * 3 }, (_, i) => <mesh key={`p${i}`} position={[-width / 2 + .12 + i * (width - .24) / (doors * 3 - 1), .1, -.1]} rotation={[Math.PI / 2 - .3, 0, 0]}><cylinderGeometry args={[.09, .09, .012, 20]}/><meshStandardMaterial color={i % 4 === 0 ? '#9fb7a8' : '#ece6d8'} roughness={.3}/></mesh>)}
    {Array.from({ length: doors * 2 }, (_, i) => <mesh key={`j${i}`} position={[-width / 2 + .14 + i * (width - .28) / (doors * 2 - 1), -.02 - (.14 + (i % 3) * .03) / 2 * -1, 0]}><cylinderGeometry args={[.035, .035, .14 + (i % 3) * .03, 12]}/><meshStandardMaterial color={['#5d7a63', '#b48a4a', '#e3ddcf', '#7c3b2a'][i % 4]!} roughness={.2} transparent opacity={.85}/></mesh>)}
    {/* doors: wooden frames with glass panes */}
    {Array.from({ length: doors }, (_, i) => { const x = -width / 2 + dw * (i + .5); return <group key={i} position={[x, 0, .18]}>
      {[[0, .32, dw - .01, .05], [0, -.32, dw - .01, .05], [0, 0, dw - .01, .025]].map(([xx, y, w, h], k) => <mesh key={k} position={[xx!, y!, 0]} material={wood}><boxGeometry args={[w!, h!, .025]}/></mesh>)}
      {[-1, 1].map(s => <mesh key={s} position={[s * (dw / 2 - .03), 0, 0]} material={wood}><boxGeometry args={[.05, .68, .025]}/></mesh>)}
      <mesh position={[0, 0, -.005]}><planeGeometry args={[dw - .1, .6]}/><meshStandardMaterial color="#cfe0dc" transparent opacity={.08} roughness={.05} depthWrite={false}/></mesh>
      <mesh position={[(i % 2 ? -1 : 1) * (dw / 2 - .07), -.2, .02]}><sphereGeometry args={[.014, 10, 8]}/><meshStandardMaterial color={BRASS} metalness={.85} roughness={.3}/></mesh>
    </group>; })}
  </group>;
}

function BarStool({ position }: { position: V3 }) {
  const wood = surfaceMaterial('wood');
  return <group position={position}>
    <mesh position={[0, .72, 0]} castShadow><cylinderGeometry args={[.17, .16, .06, 24]}/><meshStandardMaterial color="#502329" roughness={.7}/></mesh>
    <mesh position={[0, .68, 0]} material={wood}><cylinderGeometry args={[.15, .15, .03, 24]}/></mesh>
    {[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + Math.PI / 4; return <mesh key={i} position={[Math.cos(a) * .1, .34, Math.sin(a) * .1]} rotation={[Math.sin(a) * -.12, 0, Math.cos(a) * .12]} material={wood} castShadow><cylinderGeometry args={[.017, .022, .68, 10]}/></mesh>; })}
    <mesh position={[0, .25, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[.125, .01, 6, 24]}/><meshStandardMaterial color={BRASS} metalness={.85} roughness={.3}/></mesh>
  </group>;
}

function PendantLamp({ position }: { position: V3 }) {
  const shade = useMemo(() => lathe([[.02, .0], [.04, -.01], [.1, -.06], [.2, -.16], [.23, -.2], [.225, -.205], [.195, -.165], [.095, -.065], [.035, -.015], [.015, -.005]], 36), []);
  useEffect(() => () => shade.dispose(), [shade]);
  return <group position={position}>
    <mesh position={[0, .3, 0]}><cylinderGeometry args={[.004, .004, .6, 6]}/><meshStandardMaterial color="#111"/></mesh>
    <mesh geometry={shade}><meshStandardMaterial color="#1f3a33" roughness={.35} metalness={.2} side={THREE.DoubleSide}/></mesh>
    <mesh position={[0, -.1, 0]}><sphereGeometry args={[.045, 16, 10]}/><meshStandardMaterial color="#fff2d6" emissive="#ffbb65" emissiveIntensity={2.4} toneMapped={false}/></mesh>
  </group>;
}

/** Everything along the kitchen wall (x = -6, running from z 2.6 to 4.9) plus the fridge, stools and pendant. */
export function KitchenFittings() {
  const splash = useMemo(() => { const t = tileTexture(12, 4, '#e8e2d2', '#8f8a7d'); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, []);
  useEffect(() => () => splash.dispose(), [splash]);
  const wood = surfaceMaterial('wood');
  // The counter runs along z; its front faces +x. Local frame: rotate so local +x = world -z, local +z = world +x.
  return <StaticMerge><>
    <group position={[-5.7, 0, 3.75]} rotation={[0, Math.PI / 2, 0]}>
      {/* base cupboards (the range stands in the gap at local x -0.9..-0.2) */}
      <mesh position={[.135, .45, -.02]} material={wood} castShadow receiveShadow><boxGeometry args={[.61, .8, .56]}/></mesh>
      {/* lower carcass under the sink so the basin has room */}
      <mesh position={[.795, .36, -.02]} material={wood} castShadow receiveShadow><boxGeometry args={[.71, .62, .56]}/></mesh>
      <mesh position={[-1.04, .45, -.02]} material={wood} castShadow receiveShadow><boxGeometry args={[.22, .8, .56]}/></mesh>
      <mesh position={[.49, .04, .22]}><boxGeometry args={[1.32, .08, .06]}/><meshStandardMaterial color="#120d0a" roughness={.9}/></mesh>
      {[.05, .62, .97].map((x, i) => <CupboardDoor key={x} position={[x, i ? .38 : .44, .27]} size={[i ? .33 : .38, i ? .54 : .62]} knobX={i === 1 ? .11 : i ? -.11 : .13}/>)}
      {/* drawer row under the counter lip */}
      <mesh position={[.135, .81, .27]} material={wood}><boxGeometry args={[.55, .08, .02]}/></mesh>
      {/* counter top with a rounded front edge and a narrow chrome trim */}
      {[[.135, 0, .61, .62], [1.105, 0, .11, .62], [.75, -.27, .62, .08], [.75, .29, .62, .04]].map(([x, z, w, d], k) => <mesh key={k} position={[x!, .885, z!]} castShadow receiveShadow><boxGeometry args={[w!, .045, d!]}/><meshStandardMaterial color={COUNTER} roughness={.35}/></mesh>)}
      <mesh position={[.49, .885, .312]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.024, .024, 1.36, 12]}/>{chrome}</mesh>
      <mesh position={[-1.04, .885, 0]} castShadow><boxGeometry args={[.22, .045, .62]}/><meshStandardMaterial color={COUNTER} roughness={.35}/></mesh>
      {/* tiled splashback, full length */}
      <mesh position={[0, 1.27, -.215]}><planeGeometry args={[2.3, .72]}/><meshStandardMaterial map={splash} roughness={.25}/></mesh>
      <Sink position={[.75, .905, 0]}/>
      <GasRange position={[-.55, 0, .05]}/>
      <WallCupboard position={[.2, 2.05, -.13]} width={1.85}/>
      {/* dried herbs on a rail under the cupboards */}
      <mesh position={[.2, 1.64, .02]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.008, .008, 1.6, 8]}/><meshStandardMaterial color={BRASS} metalness={.85} roughness={.3}/></mesh>
      {[-.45, -.25, .55, .75].map((x, i) => <group key={x} position={[x, 1.62, .02]}>
        <mesh position={[0, -.03, 0]}><cylinderGeometry args={[.006, .006, .06, 6]}/><meshStandardMaterial color="#7a5a35"/></mesh>
        <mesh position={[0, -.15, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[.045, .2, 7]}/><meshStandardMaterial color={['#5c6a3b', '#7a6a3f', '#4d5c38', '#8a7448'][i]!} roughness={1} flatShading/></mesh>
      </group>)}
      {/* bread box and a jar of utensils on the counter */}
      <mesh position={[.1, 1.0, -.08]} castShadow><boxGeometry args={[.36, .2, .24]}/>{enamel('#b9c7bd')}</mesh>
      <mesh position={[-1.04, .98, -.05]}><cylinderGeometry args={[.05, .045, .15, 14]}/>{enamel('#e8e1cf')}</mesh>
      {[-.02, .02].map(o => <mesh key={o} position={[-1.04 + o, 1.1, -.05 + o]} rotation={[o * 4, 0, o * 6]}><cylinderGeometry args={[.006, .006, .2, 6]}/><meshStandardMaterial color="#5a3d26"/></mesh>)}
    </group>
    {/* the kettle on the front burner (interaction point: kettle) */}
    <Kettle position={[-5.56, .87, 4.13]}/>
    <Teacup position={[-5.62, .91, 3.86]}/>
    <Teacup position={[-5.62, .91, 3.68]} honey/>
    <MonitorTopFridge position={[-4.95, 0, 4.6]} rotationY={Math.PI}/>
    {/* the peninsula: panelled front, counter top, two stools on the living-room side */}
    <group position={[-4.85, 0, 2.3]}>
      <mesh position={[0, .5, 0]} material={wood} castShadow receiveShadow><boxGeometry args={[1.1, .96, .4]}/></mesh>
      {[-.28, .28].map(x => <CupboardDoor key={x} position={[x, .5, -.215]} size={[.48, .8]} knobX={0}/>)}
      <mesh position={[0, 1.005, 0]} castShadow receiveShadow><boxGeometry args={[1.22, .045, .52]}/><meshStandardMaterial color={COUNTER} roughness={.35}/></mesh>
      {[-.3, .3].map(x => <BarStool key={x} position={[x, 0, -.5]}/>)}
    </group>
    <PendantLamp position={[-4.8, 2.9, 3.5]}/>
  </></StaticMerge>;
}
