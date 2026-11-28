import { LOOK_SCALE, clampPitch, filterMouseDelta, lookBlend } from './look';
import { useEffect, useMemo, useRef, useState, Suspense, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor, RoundedBox, Sparkles, useAnimations, useGLTF } from '@react-three/drei';
import { Bloom, ChromaticAberration, EffectComposer, N8AO, Noise, Vignette, SMAA } from '@react-three/postprocessing';
import * as THREE from 'three';
import { doorways, furniture, hotspots, move, roomAt, walls, WALK_SPEED, interactionSizes, inputVector, dampVelocity, FAST_WALK, BOB_HEIGHT } from './world';
import { objectMark, type GameState, objects } from './story';
import { floorSurface, footstepStride, type NoirAudio } from './audio';
import { trailerCamera } from './trailer';
import { pitchCamera } from './pitch';
import { drawPartnersPhoto } from './photo';
import { surfaceMaterial, type Surface } from './surfaces';
import { KitchenFittings } from './props/Kitchen';
import { Ashtray, BarCart } from './props/Barware';
import { BedroomClutter, Wardrobe } from './props/Bedroom';
import { CityView, CoatStand, EvidenceBoard, Gramophone, NeonSign, NewspaperStack, StandingPhoto, WindowShafts } from './props/Decor';
import { RainWindow } from './RainWindow';
import { Model } from './props/Model';
import { Detective, type DetectiveHandle } from './props/Detective';
import { bloodSpread } from './apparition';
/** Low-poly CC0 furniture from Kenney's Furniture Kit (public/models), recoloured to the apartment's palette. ~100-300 triangles each, no textures. */
const KENNEY = { armchair: '/models/armchair.glb', bed: '/models/bed.glb', nightstand: '/models/nightstand.glb', sideTable: '/models/side-table.glb' };
/** Detailed CC0 furniture from Poly Haven (public/models/ph, 1K textures). */
const PH = (n: string) => `/models/ph/${n}/${n}.gltf`;
import floorAsset from '@/assets/floor_planks.png.asset.json';
import plasterAsset from '@/assets/plaster_wall.png.asset.json';
import woodAsset from '@/assets/furniture_wood.png.asset.json';
export const palette = { void: '#0c1010', wall: '#29403c', plaster: '#59645b', wood: '#39271e', grain: '#74523b', brass: '#a38b56', paper: '#c4b896', velvet: '#502329', ink: '#151918', green: '#7cffb2', amber: '#ffbb65', moon: '#93bac9', red: '#963b39' };
type V3 = [number, number, number];
/** `surface` swaps the flat colour for a photographic material (wallpaper, parquet, dark wood…) mapped by world position. */
function Box({ position, size, color = palette.wood, map, rotation = [0,0,0], emissive, surface: chosen }: { position: V3; size: V3; color?: string; map?: THREE.Texture; rotation?: V3; emissive?: string; surface?: Surface }) { const surface: Surface | undefined = chosen ?? (!map && !emissive && (color === palette.wood || color === palette.grain) ? 'wood' : undefined); const brass = color === palette.brass && !surface; return <RoundedBox position={position} rotation={rotation} args={size} radius={Math.min(.035,...size.map(v=>v/4))} smoothness={surface==='wood'?3:1} castShadow receiveShadow {...(surface?{material:surfaceMaterial(surface)}:{})}>{!surface&&<meshStandardMaterial color={color} map={map ?? null} roughness={brass ? .32 : .85} metalness={brass ? .85 : 0} emissive={emissive ?? palette.void} emissiveIntensity={emissive ? 2.4 : 0} />}</RoundedBox>; }
function Cylinder({ position, radius, height, color = palette.brass, rotation = [0,0,0], emissive }: { position: V3; radius: number; height: number; color?: string; rotation?: V3; emissive?: boolean }) { return <mesh position={position} rotation={rotation} castShadow><cylinderGeometry args={[radius, radius, height, 20]} /><meshStandardMaterial color={color} emissive={emissive ? color : palette.void} emissiveIntensity={emissive ? 1.5 : 0} roughness={.5} /></mesh>; }
function Line({ points, color = palette.brass }: { points: V3[]; color?: string }) { const geometry = useMemo(() => new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p))), [points]); return <lineLoop geometry={geometry}><lineBasicMaterial color={color} /></lineLoop>; }
function photoTexture(url: string, rx: number, ry: number) { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; }
function seeded(n: number) { let v = n; return () => (v = (v * 16807) % 2147483647) / 2147483647; }
function spineTexture(seed: number) {
 const w = 128, h = 32, c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d'); if (!ctx) return new THREE.Texture();
 const r = seeded(seed), cols = ['#4a1a1c', '#2c3a2c', '#5a4428', '#1d2430', '#6b5a3a', '#3a2232', '#2a2a24', '#7a6a4a', '#233a36'];
 ctx.fillStyle = '#0b0907'; ctx.fillRect(0, 0, w, h);
 for (let x = 0; x < w;) { const bw = 2 + Math.floor(r() * 4), bh = 20 + Math.floor(r() * 12); if (r() < .06) { x += bw + 2; continue; }
  const col = cols[Math.floor(r() * cols.length)] ?? '#333'; ctx.fillStyle = col; ctx.fillRect(x, h - bh, bw, bh);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x + bw - 1, h - bh, 1, bh);
  if (r() < .7) { ctx.fillStyle = r() < .5 ? 'rgba(201,165,92,.8)' : 'rgba(230,220,190,.5)'; ctx.fillRect(x, h - bh + 3, bw - 1, 1); ctx.fillRect(x, h - 5, bw - 1, 1); }
  x += bw; }
 const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t;
}
function tileTexture(a: string, b: string, n: number) {
 const c = document.createElement('canvas'); c.width = 64; c.height = 64; const ctx = c.getContext('2d'); if (!ctx) return new THREE.Texture(); const r = seeded(11), s = 64 / n;
 for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { ctx.fillStyle = (x + y) % 2 ? a : b; ctx.fillRect(x * s, y * s, s, s); ctx.fillStyle = `rgba(0,0,0,${r() * .18})`; ctx.fillRect(x * s, y * s, s, s); }
 ctx.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i <= n; i++) { ctx.fillRect(i * s, 0, 1, 64); ctx.fillRect(0, i * s, 64, 1); }
 const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t;
}
function Shelf({ width, height, seed, position, rotation }: { width: number; height: number; seed: number; position: V3; rotation: V3 }) { const map = useMemo(() => spineTexture(seed), [seed]); useEffect(() => () => map.dispose(), [map]); return <mesh position={position} rotation={rotation}><planeGeometry args={[width, height]}/><meshStandardMaterial map={map} roughness={.9}/></mesh>; }
function tubShape(w: number, d: number, r: number) { const s = new THREE.Shape(); const x = w / 2, z = d / 2; s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.absarc(x - r, 0, z, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-x + r, z); s.absarc(-x + r, 0, z, Math.PI / 2, Math.PI * 1.5, false); return s; }
function ClawfootTub({ position }: { position: V3 }) {
 const { shell, rim, basin } = useMemo(() => {
  const outer = tubShape(1.7, .78, .39), hole = tubShape(1.56, .64, .32); outer.holes.push(hole);
  const shell = new THREE.ExtrudeGeometry(outer, { depth: .42, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2, curveSegments: 16 }); shell.rotateX(-Math.PI / 2);
  const rimShape = tubShape(1.76, .84, .42); rimShape.holes.push(tubShape(1.56, .64, .32));
  const rim = new THREE.ExtrudeGeometry(rimShape, { depth: .04, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3, curveSegments: 16 }); rim.rotateX(-Math.PI / 2);
  const basin = new THREE.ShapeGeometry(tubShape(1.56, .64, .32), 16); basin.rotateX(-Math.PI / 2);
  return { shell, rim, basin };
 }, []);
 useEffect(() => () => { shell.dispose(); rim.dispose(); basin.dispose(); }, [shell, rim, basin]);
 return <group position={position}>
  <mesh geometry={shell} position={[0,.16,0]} castShadow receiveShadow><meshStandardMaterial color={palette.paper} roughness={.35} side={THREE.DoubleSide}/></mesh>
  <mesh geometry={rim} position={[0,.58,0]} castShadow><meshStandardMaterial color={palette.paper} roughness={.25}/></mesh>
  <mesh geometry={basin} position={[0,.2,0]}><meshStandardMaterial color={palette.plaster} roughness={.3}/></mesh>
  {([[-.62,-.24],[.62,-.24],[-.62,.24],[.62,.24]] as [number,number][]).map(([x,z]) => <group key={`${x}${z}`} position={[x,0,z]}><mesh position={[0,.1,0]} rotation={[z>0?-.25:.25,0,x>0?.25:-.25]}><cylinderGeometry args={[.035,.02,.2,8]}/><meshStandardMaterial color={palette.brass} metalness={.8} roughness={.3}/></mesh><mesh position={[0,.025,0]}><sphereGeometry args={[.05,10,6]}/><meshStandardMaterial color={palette.brass} metalness={.8} roughness={.3}/></mesh></group>)}
  <group position={[.78,0,0]}><Cylinder position={[0,.75,0]} radius={.022} height={.36}/><mesh position={[-.07,.92,0]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.018,.018,.16,8]}/><meshStandardMaterial color={palette.brass} metalness={.8} roughness={.3}/></mesh>{[-.07,.07].map(z=><mesh key={z} position={[0,.82,z]}><sphereGeometry args={[.03,8,6]}/><meshStandardMaterial color={palette.paper}/></mesh>)}</group>
 </group>;
}
function Kitchenette({ wood }: { wood: THREE.Texture }) {
 const tile = useMemo(() => { const t = tileTexture('#1c2420', '#b9b096', 8); t.repeat.set(2.4, 2.95); return t; }, []);
 const spiritBoard=useMemo(()=>{
  const c=document.createElement('canvas');c.width=256;c.height=128;const ctx=c.getContext('2d');
  if(ctx){ctx.fillStyle=palette.paper;ctx.fillRect(0,0,256,128);ctx.strokeStyle=palette.wood;ctx.strokeRect(5,5,246,118);ctx.fillStyle=palette.ink;ctx.textAlign='center';ctx.font='bold 12px Georgia';ctx.fillText('YES',27,22);ctx.fillText('NO',229,22);ctx.font='bold 19px Georgia';ctx.fillText('OUIJA',128,24);ctx.font='14px Georgia';ctx.fillText('A B C D E F G H I J K L M',128,53);ctx.fillText('N O P Q R S T U V W X Y Z',128,76);ctx.fillText('1 2 3 4 5 6 7 8 9 0',128,99);ctx.font='10px Georgia';ctx.fillText('GOOD BYE',128,117);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;return t;
 },[]);
 useEffect(() => () => {tile.dispose();spiritBoard.dispose();}, [tile,spiritBoard]);
 const brass = <meshStandardMaterial color={palette.brass} metalness={.8} roughness={.35}/>;
 return <>
  {/* tiled floor and a low peninsula section the kitchen nook off from the living room */}
  <mesh rotation={[-Math.PI/2,0,0]} position={[-4.8,.006,3.525]}><planeGeometry args={[2.4,2.95]}/><meshStandardMaterial map={tile} roughness={.7}/></mesh>
  <Box position={[-4.8,.02,2.05]} size={[2.4,.04,.06]} color={palette.brass}/>
  <KitchenFittings/>
  {/* spirit board moved to the low kitchen counter; the dining nook stays clear */}
  <group name="kitchen-ouija" position={[-4.85,1.05,2.3]}>
   <Box position={[0,0,0]} size={[.8,.012,.35]} color={palette.wood}/>
   <mesh position={[0,.008,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.78,.33]}/><meshStandardMaterial map={spiritBoard} roughness={.9}/></mesh>
   <mesh position={[.15,.02,.055]} rotation={[-Math.PI/2,0,.5]}><circleGeometry args={[.045,3]}/><meshStandardMaterial color={palette.wood}/></mesh>
  </group>
  <pointLight position={[-4.8,2.85,3.5]} color={palette.amber} intensity={5} distance={4.5}/>
 </>;
}
function OccultDressing() {
 const candle = (p: V3, h = .16, key = "candle") => <group key={key} position={p}><Cylinder position={[0,h/2,0]} radius={.025} height={h} color={palette.paper}/><mesh name="candle-flame" position={[0,h+.03,0]}><sphereGeometry args={[.018,6,6]}/><meshStandardMaterial color={palette.amber} emissive={palette.amber} emissiveIntensity={3}/></mesh></group>;
 return <>
  {/* salt line across the front door threshold */}
  <Box position={[-2.6,.01,7.6]} size={[1.3,.012,.06]} color={palette.paper}/>
  {/* chalk sigil on the bathroom wall */}
  <group position={[-.5,1.6,5.09]}>{[.22,.3].map(r=><Line key={r} color={palette.paper} points={Array.from({length:32},(_,i)=>[Math.cos(i/32*Math.PI*2)*r,Math.sin(i/32*Math.PI*2)*r,0] as V3)}/>)}<Line color={palette.paper} points={Array.from({length:3},(_,i)=>[Math.cos(i*2*Math.PI/3+Math.PI/2)*.22,Math.sin(i*2*Math.PI/3+Math.PI/2)*.22,0] as V3)}/></group>
  {/* tarot spread and candles on the living room side table */}
  {[-.12,0,.12].map((x,i)=><Box key={x} position={[-3.3+x,.555,2.15]} size={[.08,.006,.13]} color={i===1?palette.velvet:palette.paper} rotation={[0,(i-1)*.15,0]}/>)}
  {candle([-3.15,.55,2.25],.12)}
  {/* skull with a melted candle on the desk */}
  <group position={[-4.75,1.04,-3.2]}><mesh position={[0,.08,0]} scale={[1,.9,1.15]}><sphereGeometry args={[.09,12,10]}/><meshStandardMaterial color={palette.paper} roughness={.8}/></mesh><Box position={[0,.02,.06]} size={[.1,.05,.06]} color={palette.paper}/>{[-.03,.03].map(x=><mesh key={x} position={[x,.09,.095]}><sphereGeometry args={[.02,6,6]}/><meshStandardMaterial color={palette.void}/></mesh>)}{candle([0,.16,0],.08)}</group>
  {/* crystal ball on top of the lore shelf */}
  <group position={[-5.72,2.22,.5]}><Cylinder position={[0,.03,0]} radius={.07} height={.06}/><mesh position={[0,.14,0]}><sphereGeometry args={[.09,16,12]}/><meshStandardMaterial color={palette.moon} transparent opacity={.55} roughness={.05}/></mesh></group>
  {/* candle cluster on the bedroom dresser area and a hanging charm in the bedroom doorway */}
  {[0,1,2].map(i=>candle([5.6,0,4.2+i*.12],.2+i*.08,`c${i}`))}
  <group position={[.9,2.2,4.9]}><Cylinder position={[0,.1,0]} radius={.004} height={.2} color={palette.ink}/><mesh position={[0,-.02,0]}><torusGeometry args={[.06,.008,6,16]}/><meshStandardMaterial color={palette.brass} metalness={.8} roughness={.35}/></mesh></group>
  {/* pentacle chalked on the bathroom mirror's wall */}
  <Line color={palette.paper} points={Array.from({length:5},(_,i)=>[-.2+Math.cos(i*4*Math.PI/5+Math.PI/2)*.15,1.7+Math.sin(i*4*Math.PI/5+Math.PI/2)*.15,7.11] as V3)}/>
 </>;
}
function KitchenAndBath({ wood }: { wood: THREE.Texture }) {
 const tiles = useMemo(() => { const k = tileTexture('#1c2420', '#b9b096', 8); k.repeat.set(3.8, 2.6); const b = tileTexture('#d8d2bc', '#2a4a40', 8); b.repeat.set(3.1, 2.2); const wall = tileTexture('#c9c3aa', '#bdb69c', 8); wall.repeat.set(3, 1); return { k, b, wall }; }, []);
 useEffect(() => () => Object.values(tiles).forEach(t => t.dispose()), [tiles]);
 return <>
  <mesh rotation={[-Math.PI/2,0,0]} position={[.35,.006,6.1]}><planeGeometry args={[3.1,2.2]}/><meshStandardMaterial map={tiles.b} roughness={.4}/></mesh>
  <mesh position={[.35,.7,7.11]} rotation={[0,Math.PI,0]}><planeGeometry args={[3,1.4]}/><meshStandardMaterial map={tiles.wall} roughness={.35}/></mesh>
  <pointLight position={[.35,3,6.1]} color={palette.moon} intensity={5} distance={5}/>
  <mesh position={[.35,3.45,6.1]}><cylinderGeometry args={[.18,.18,.1,16]}/><meshStandardMaterial color={palette.paper} emissive={palette.moon} emissiveIntensity={.6}/></mesh>
  {/* bathroom: clawfoot tub, toilet, basin, medicine cabinet */}
  <ClawfootTub position={[.9,0,6.75]}/>
  <group position={[-.75,0,6.8]}><Cylinder position={[0,.2,0]} radius={.15} height={.4} color={palette.paper}/><mesh position={[0,.42,-.05]} scale={[1,.3,1.25]}><sphereGeometry args={[.21,14,8]}/><meshStandardMaterial color={palette.paper} roughness={.3}/></mesh><Box position={[0,.75,.27]} size={[.4,.5,.16]} color={palette.paper}/><Box position={[0,1.9,.4]} size={[.3,.25,.12]} color={palette.wood}/><Cylinder position={[.1,1.3,.42]} radius={.008} height={1} color={palette.brass}/></group>
  <group position={[-.9,0,5.6]} rotation={[0,Math.PI,0]}><Cylinder position={[0,.4,0]} radius={.07} height={.8} color={palette.paper}/><mesh position={[0,.85,0]} scale={[1,.35,1]}><sphereGeometry args={[.27,14,8,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color={palette.paper} side={THREE.DoubleSide} roughness={.3}/></mesh>
   {/* medicine cabinet: hollow, a shelf of bottles behind a mirror door that opens with E */}
   <Box position={[.295,1.6,0]} size={[.012,.6,.5]} surface="wood"/><Box position={[.24,1.895,0]} size={[.12,.012,.5]} surface="wood"/><Box position={[.24,1.305,0]} size={[.12,.012,.5]} surface="wood"/>
   {[-1,1].map(s=><Box key={s} position={[.24,1.6,s*.245]} size={[.12,.6,.012]} surface="wood"/>)}<Box position={[.25,1.6,0]} size={[.09,.01,.46]} color={palette.plaster}/>
   <mesh position={[.288,1.6,0]} rotation={[0,-Math.PI/2,0]}><planeGeometry args={[.46,.56]}/><meshBasicMaterial color="#cfc8b4" toneMapped={false}/></mesh>
   <Cylinder position={[.25,1.675,-.15]} radius={.032} height={.13} color="#8a5428"/><Cylinder position={[.25,1.69,0]} radius={.036} height={.17} color="#4fb0a0"/><Cylinder position={[.25,1.66,.15]} radius={.026} height={.11} color="#f2ede0"/>
   <Box position={[.25,1.325,-.08]} size={[.04,.025,.16]} color={palette.brass}/><Cylinder position={[.25,1.375,.13]} radius={.035} height={.13} color="#d9d3c3"/>
   <group name="prop-door" userData={{target:'cabinet',open:1.7}} position={[.175,1.6,.24]}><Box position={[0,0,-.24]} size={[.015,.58,.48]} surface="wood"/><Box position={[-.009,0,-.24]} size={[.004,.5,.4]} color={palette.moon} emissive={palette.void}/></group></group>
 </>;
}
function texture(kind: 'wood' | 'plaster' | 'paper') {
 const c = document.createElement('canvas'); c.width = 256; c.height = 256; const ctx = c.getContext('2d'); if (!ctx) return new THREE.Texture();
 ctx.fillStyle = kind === 'wood' ? palette.grain : kind === 'plaster' ? palette.plaster : palette.paper; ctx.fillRect(0, 0, 256, 256);
 for (let i = 0; i < 2200; i++) { const x = (i * 73.13) % 256, y = (i * 39.47) % 256; ctx.fillStyle = i % 2 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.07)'; ctx.fillRect(x, y, kind === 'wood' ? 1 : 2, kind === 'wood' ? 20 + i % 60 : 2); }
 if (kind === 'wood') { ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2; for (let x = 0; x < 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); } }
 if(kind==='plaster'){ctx.strokeStyle='rgba(190,164,100,.18)';for(let y=0;y<256;y+=64)for(let x=0;x<256;x+=64){for(let r=12;r<38;r+=8){ctx.beginPath();ctx.arc(x+32,y+52,r,Math.PI,Math.PI*2);ctx.stroke();}}}
 if (kind === 'plaster') { ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(65, 0); ctx.lineTo(82, 80); ctx.lineTo(55, 125); ctx.lineTo(62, 193); ctx.stroke(); }
 const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(kind === 'wood' ? 3 : 2, 3); return t;
}
const LAMP_BASE = (() => { const pts = [[0,0],[.13,0],[.14,.015],[.1,.035],[.05,.06],[.035,.12],[.06,.2],[.07,.27],[.045,.33],[.02,.36],[.018,.56],[0,.56]].map(([x,y]) => new THREE.Vector2(x, y)); return new THREE.LatheGeometry(pts, 28); })();
const LAMP_SHADE = (() => { const g = new THREE.CylinderGeometry(.13, .24, .28, 40, 1, true); const p = g.attributes['position']!; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .025 * Math.cos(a * 20); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; })();
function Lamp({ position }: { position: V3 }) { return <group position={position}><mesh geometry={LAMP_BASE} castShadow><meshStandardMaterial color={palette.brass} metalness={.85} roughness={.32}/></mesh><mesh geometry={LAMP_SHADE} position={[0, .64, 0]}><meshStandardMaterial side={THREE.DoubleSide} color="#e8d8b0" emissive={palette.amber} emissiveIntensity={.7} roughness={.95}/></mesh><pointLight name="lamp-flicker" position={[0, .62, 0]} color={palette.amber} intensity={8} distance={6} decay={2}/></group>; }
function Apartment({ game, detective }: { game: GameState; detective: MutableRefObject<DetectiveHandle|null> }) {
 const maps = useMemo(() => ({ floor: photoTexture(floorAsset.url, 3, 3), wood: photoTexture(woodAsset.url, 1, 1), plaster: photoTexture(plasterAsset.url, 2, 2), paper: texture('paper') }), []);
 useEffect(() => () => Object.values(maps).forEach(t => t.dispose()), [maps]);
 return <>
 <color attach="background" args={[palette.void]}/><fog attach="fog" args={[palette.wall, 2.5, 14]}/>
 <hemisphereLight args={[palette.moon, palette.wood, .16]}/><ambientLight intensity={.06}/><pointLight position={[-2.6,2.6,6.5]} color={palette.amber} intensity={6} distance={5}/>
 <spotLight position={[-2, 3.1, -5.4]} target-position={[-3, 0, .8]} color={palette.moon} intensity={28} angle={.8} penumbra={.4} castShadow shadow-mapSize={[1024,1024]} shadow-bias={-0.0006} shadow-normalBias={0.04}/>
 <pointLight position={[-3.5, 2.4, -2.8]} color={palette.amber} intensity={15} distance={9} />
 <pointLight position={[3.2, .6, -3.1]} color={palette.green} intensity={game.studyOpen ? 7 : 2} distance={6}/>
 <Environment resolution={64}><Lightformer intensity={.8} color={palette.moon} position={[0, 4, 0]} rotation-x={Math.PI/2} scale={[12,12,1]}/><Lightformer intensity={1} color={palette.amber} position={[-5, 2, -3]} rotation-y={Math.PI/2} scale={[5,3,1]}/></Environment>
 <Box position={[0,-.08,0]} size={[12,.16,10]} surface="floor"/><Box position={[-2.6,-.08,6.5]} size={[2.8,.16,3]} surface="floor"/>
 <Box position={[0,3.55,2]} size={[12.4,.14,14.4]} surface="ceiling"/><Box position={[.35,-.08,6.1]} size={[3.1,.16,2.2]} surface="floor"/><KitchenAndBath wood={maps.wood}/><Kitchenette wood={maps.wood}/><OccultDressing/>
 {walls.filter((_,i)=>i!==2).map((w,i) => <group key={i}><Box position={[w.x,1.75,w.z]} size={[w.w,w.h,w.d]} surface="wall"/><Box position={[w.x,.13,w.z]} size={[w.w+.045,.26,w.d+.045]} color={palette.wood}/><Box position={[w.x,2.8,w.z]} size={[w.w+.03,.04,w.d+.03]} color={palette.brass}/></group>)}
 <Box position={[-4.675,1.75,-5]} size={[2.65,3.5,.16]} surface="wall"/><Box position={[2.675,1.75,-5]} size={[6.65,3.5,.16]} surface="wall"/><Box position={[-2,.42,-5]} size={[2.7,.84,.16]} color={palette.wall}/><Box position={[-2,3.32,-5]} size={[2.7,.35,.16]} color={palette.wall}/>
 {/* every doorway gets a plaster header and brass casing */}
 {doorways.map((d,i) => <group key={i}><Box position={[d.x,2.94,d.z]} size={d.along==='x' ? [d.w,1.12,.15] : [.15,1.12,d.w]} surface="wall"/><Box position={[d.x,2.33,d.z]} size={d.along==='x' ? [d.w+.2,.1,.24] : [.24,.1,d.w+.2]} surface="wood"/>{[-1,1].map(s => <Box key={s} position={d.along==='x' ? [d.x+s*(d.w/2-.05),1.145,d.z] : [d.x,1.145,d.z+s*(d.w/2-.05)]} size={d.along==='x' ? [.1,2.29,.24] : [.24,2.29,.1]} surface="wood"/>)}</group>)}
 <Box position={[-2.6,1.4,7.85]} size={[1.45,2.8,.08]} color={palette.wood}/><Box position={[-2.1,1.1,7.78]} size={[.16,.3,.045]} color={palette.brass}/>
 <Box position={[-1.34,1.1,6.5]} size={[.08,.45,.7]} color={palette.brass}/>{[0,1,2].map(i => <Box key={i} position={[-1.43,1.16+i*.035,6.45]} size={[.13,.025,.35]} color={palette.paper} rotation={[0,0,.1]}/>)}
 <CoatStand position={[-3.7,0,6.5]}/>
 {/* desk */}
 <group position={[-3.65,0,-3.65]}><Box position={[0,.98,0]} size={[2.65,.12,1.25]} surface="wood"/>{[-1,1].map(s => <Box key={s} position={[s*.92,.45,0]} size={[.58,.9,1.1]} surface="wood"/>)}{[0,1,2].map(i => <group key={i} name={i===0?'desk-drawer':''}><Box position={[.92,.74-i*.26,.06]} size={[.5,.2,1]} surface="wood"/><Box position={[.92,.74-i*.26,.57]} size={[.54,.22,.04]} surface="wood"/><Box position={[.92,.74-i*.26,.6]} size={[.2,.03,.03]} color={palette.brass}/></group>)}<Box position={[-.92,.45,.56]} size={[.54,.8,.03]} surface="wood"/><Box position={[-.7,.55,.59]} size={[.03,.12,.03]} color={palette.brass}/><Box position={[0,.86,.6]} size={[1.25,.12,.03]} surface="wood"/>
 <Box position={[0,1.12,0]} size={[.65,.22,.5]} color={palette.ink}/><Cylinder position={[0,1.28,-.16]} radius={.055} height={.7} rotation={[0,0,Math.PI/2]} color={palette.ink}/><Box position={[0,1.45,-.24]} size={[.45,.42,.012]} color={palette.paper} rotation={[-.15,0,0]}/>{Array.from({length:24},(_,i) => <Cylinder key={i} position={[-.25+(i%8)*.07,1.24,.05+Math.floor(i/8)*.08]} radius={.02} height={.018} color={palette.paper}/>)}
 <Box position={[.8,1.07,.2]} size={[.4,.015,.3]} color={palette.paper} rotation={[0,.16,0]}/><Box position={[.85,1.09,.15]} size={[.16,.03,.22]} color={palette.velvet}/><Lamp position={[-1,1.05,-.2]}/></group>
 <EvidenceBoard/>
 {/* large rain window and skyline. The wall opening (x -3.35..-0.65, y 0.84..3.145) is boxed in by jambs, a head and a reveal
     board that run from the wall through to the glass, so there is no gap around the window from any angle. */}
 <WindowCasing/>
 
 
 {[-1,0,1].map(i => <Box key={i} position={[-2+i*1.23,2.05,-4.72]} size={[.07,2.2,.08]} color={palette.wood}/>)}<Box position={[-2,2.05,-4.7]} size={[2.6,.07,.08]}/>
 {Array.from({length:4},(_,i)=><Box key={`blind-${i}`} position={[-2,2.6+i*.17,-4.92]} size={[2.5,.07,.08]} color={palette.ink} rotation={[.35,0,0]}/>)}
 <RainWindow color={palette.moon} woodColor={palette.wood}/>
 {[-3.53,-.47].map(x => <Box key={x} position={[x,2,-4.63]} size={[.42,2.8,.22]} color={palette.velvet}/>)}
 {/* oxblood rug */}
 <Box position={[-3.1,.012,.2]} size={[3.8,.02,3.4]} surface="rug"/><Line points={[[-4.8,.029,-1.3],[-1.4,.029,-1.3],[-1.4,.029,1.7],[-4.8,.029,1.7]]}/>
 <Suspense fallback={null}><Model url={PH('ArmChair_01')} position={[-3.3,0,1.1]} rotationY={Math.PI/2} scale={1.05}/></Suspense>
 <Suspense fallback={null}><Model url={PH('side_table_01')} position={[-3.3,0,2.15]} size={[.5,.55,.5]}/></Suspense><Lamp position={[-3.45,.55,2.1]}/>
 <group position={[-5.72,0,.2]}><Box position={[0,1.1,0]} size={[.5,2.2,1.7]} surface="wood"/>{[.1,.6,1.1,1.6,2.1].map(y=><Box key={y} position={[.04,y,0]} size={[.48,.05,1.72]} color={palette.wood}/>)}{[.1,.6,1.1,1.6].map((y,i)=><Shelf key={y} seed={i*31+5} width={1.68} height={.44} position={[.26,y+.25,0]} rotation={[0,Math.PI/2,0]}/>)}<Box position={[.14,1.28,0]} size={[.34,.42,.16]} color={palette.green} emissive={palette.green}/></group>
 <BarCart position={[-.66,0,-.5]}/>
 <group position={[-.45,0,1.1]} rotation={[0,-Math.PI/2,0]}><Box position={[0,.43,0]} size={[1.2,.86,.65]} surface="wood"/><Box position={[0,.9,0]} size={[1.23,.08,.69]} color={palette.brass}/><Gramophone position={[-.15,.94,0]} rotationY={0}/></group>
 {/* bedroom */}
 <Box position={[3.4,.012,3.1]} size={[2.9,.02,2.5]} surface="rug"/><BedroomClutter/>
 <Suspense fallback={null}><Model url={PH('GothicBed_01')} position={[3.4,0,3.6]} rotationY={Math.PI} scale={1.18}/></Suspense>
 <Suspense fallback={null}><Model url={PH('ClassicNightstand_01')} position={[1.95,0,4.6]} rotationY={Math.PI} scale={1}/></Suspense>
  {/* on the nightstand: rosary, revolver, crossword */}
  <group position={[1.95,0,4.6]}>
   <Box position={[-.13,.635,-.07]} size={[.2,.006,.15]} rotation={[0,.3,0]} color={palette.paper}/><Box position={[-.13,.64,-.07]} size={[.09,.002,.09]} rotation={[0,.3,0]} color={palette.ink}/>
   <group position={[.12,.645,-.08]} rotation={[0,-.5,0]}><Box position={[0,0,0]} size={[.15,.025,.032]} color="#2b2b2e"/><Box position={[-.07,-.025,0]} size={[.045,.07,.03]} rotation={[0,0,.35]} color="#4a3322"/></group>
   <mesh position={[.02,.636,.08]} rotation={[-Math.PI/2,0,0]}><torusGeometry args={[.05,.006,6,24]}/><meshStandardMaterial color="#d6c9a8" roughness={.5}/></mesh>
  </group><Lamp position={[2.12,.7,4.68]}/>
 <Suspense fallback={null}><Wardrobe position={[5.3,0,.78]} rotationY={-Math.PI/2} scale={.89}/></Suspense>
 <group position={[.62,0,1.3]} rotation={[0,-Math.PI/2,0]}><Box position={[0,.42,0]} size={[1,.84,.7]} surface="wood"/>
   {/* the brass lockbox on its stand: rounded body, red velvet and the old badge inside, a lid on two rear hinges (E opens it) */}
   <BrassStrongbox position={[0,.84,0]}/></group>
 {/* locked study */}
 <group name="study-door" position={[0,0,-3.8]}><Box position={[0,1.4,.75]} size={[.1,2.8,1.45]} color={palette.wood}/><Box position={[-.07,1.55,.75]} size={[.05,.34,.26]} color={palette.brass}/>{[0,1,2,3].map(i => <Box key={i} position={[-.11,1.55,.66+i*.06]} size={[.03,.1,.035]} color={palette.ink}/>)}</group>
 <group position={[5.35,0,-3]}><Box position={[0,1.3,0]} size={[.6,2.6,2.8]}/>{[.2,.8,1.4,2,2.5].map(y => <Box key={y} position={[-.04,y,0]} size={[.64,.065,2.85]}/>)}{[.2,.8,1.4,2].map((y,i)=><Shelf key={y} seed={i*17+90} width={2.78} height={.52} position={[-.31,y+.31,0]} rotation={[0,-Math.PI/2,0]}/>)}</group>
 <group position={[3.15,.035,-3.1]}>{[1.1,1.36].map(r => <Line key={r} color={palette.green} points={Array.from({length:64},(_,i) => [Math.cos(i/64*Math.PI*2)*r,0,Math.sin(i/64*Math.PI*2)*r] as V3)}/>)}<Line color={palette.green} points={Array.from({length:5},(_,i) => [Math.cos(i*4*Math.PI/5)*1.08,.001,Math.sin(i*4*Math.PI/5)*1.08] as V3)}/>{Array.from({length:9},(_,i) => <group key={i} position={[Math.cos(i/9*Math.PI*2)*1.55,0,Math.sin(i/9*Math.PI*2)*1.55]}><Cylinder position={[0,.12,0]} radius={.04} height={.24} color={palette.paper}/><mesh name="candle-flame" position={[0,.29,0]}><sphereGeometry args={[.028,8,8]}/><meshStandardMaterial color={palette.amber} emissive={palette.amber} emissiveIntensity={3}/></mesh></group>)}</group>
 <group name="study-note" position={[2.15,.06,-2.4]}><mesh rotation={[.4,.7,.2]} castShadow><icosahedronGeometry args={[.09,0]}/><meshStandardMaterial color={palette.paper} roughness={1} flatShading/></mesh></group><Box position={[2.8,.015,-2.65]} size={[.45,.012,.7]} color={palette.velvet} rotation={[0,.7,0]}/><Box position={[4.25,.06,-4.4]} size={[.6,.08,.42]} color={palette.paper} rotation={[0,-.25,0]}/>

 {/* the joker card slid under the front door */}
 <group position={[-2.3,.012,7.45]} rotation={[0,.5,0]}><Box position={[0,0,0]} size={[.09,.004,.13]} color={palette.paper}/><Box position={[0,.003,0]} size={[.06,.002,.05]} color={palette.red} emissive={palette.red}/></group>
 <StudySeal/>
 {/* the study: knife in the body, a glowing feather on the fire-escape sill, the Broker's contract on the shelf */}
 <group position={[3.3,.3,-3.45]} rotation={[.2,.4,.12]}><Box position={[0,.08,0]} size={[.03,.16,.012]} color={palette.moon} emissive={palette.moon}/><Cylinder position={[0,.21,0]} radius={.018} height={.12} color={palette.paper}/><Box position={[0,.15,0]} size={[.09,.015,.02]} color={palette.brass}/></group>
 <Box position={[2.55,.86,-4.86]} size={[1.1,.06,.22]} color={palette.wood}/>
 <mesh name="feather-glow" position={[2.55,.9,-4.78]} rotation={[-Math.PI/2,0,.6]}><planeGeometry args={[.07,.3]}/><meshStandardMaterial color="#fffdf2" emissive="#fff4c8" emissiveIntensity={1.4} side={THREE.DoubleSide}/></mesh>
 <group position={[4.98,1.43,-3]} rotation={[0,-Math.PI/2,0]}><Box position={[0,0,0]} size={[.32,.006,.42]} color={palette.paper}/><Cylinder position={[.1,.01,.14]} radius={.04} height={.01} color={palette.red} emissive/></group>
 <Suspense fallback={null}><Detective colors={palette} handle={detective}/></Suspense>
 <Suspense fallback={null}><Detective colors={palette} corpse/></Suspense>
 <Atmosphere/><InteractionVolumes game={game}/><InspectedMarks game={game}/>
 </>;
}
/** Wood casing that seats the living-room window in the back wall: jambs, head and bottom reveal spanning the wall's depth to the glass, plus face trim. */
function WindowCasing() {
 const wood = useMemo(() => new THREE.MeshStandardMaterial({ color: palette.wood, roughness: .8 }), []);
 useEffect(() => () => wood.dispose(), [wood]);
 const depth = .5, z = -4.83;
 return <group>
  {[-3.3, -.7].map(x => <mesh key={x} material={wood} position={[x, 1.99, z]} castShadow receiveShadow><boxGeometry args={[.1, 2.31, depth]}/></mesh>)}
  <mesh material={wood} position={[-2, 3.095, z]} receiveShadow><boxGeometry args={[2.7, .1, depth]}/></mesh>
  <mesh material={wood} position={[-2, .86, z]} receiveShadow><boxGeometry args={[2.7, .04, depth]}/></mesh>
  {/* face trim on the wall around the opening */}
  {[-3.4, -.6].map(x => <mesh key={`t${x}`} material={wood} position={[x, 1.99, -4.9]}><boxGeometry args={[.12, 2.45, .04]}/></mesh>)}
  <mesh material={wood} position={[-2, 3.2, -4.9]}><boxGeometry args={[2.92, .12, .04]}/></mesh>
 </group>;
}
/** Kenney's default colours, swapped for the noir palette: oxblood upholstery, dark stained wood, brass fittings. */
const NOIR_TINT: Record<string, string> = { carpet: '#5a1f26', carpetWhite: '#b9ab8a', wood: '#4a2e1f', metal: '#a38b56', _defaultMat: '#a38b56' };
const BED_TINT: Record<string, string> = { ...NOIR_TINT, carpet: '#3a2a3a', carpetWhite: '#cfc3a4' };
/** A 1930s rotary desk telephone in the same semi-low-poly style: bevelled base, cradle, handset, cord and a dial with finger holes. */
function RotaryPhone({ position }: { position: V3 }) {
 const bakelite = useMemo(() => new THREE.MeshStandardMaterial({ color: '#141210', roughness: .32, metalness: .1 }), []);
 const brass = useMemo(() => new THREE.MeshStandardMaterial({ color: palette.brass, roughness: .35, metalness: .75 }), []);
 const card = useMemo(() => new THREE.MeshStandardMaterial({ color: palette.paper, roughness: .9 }), []);
 const cord = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(.14, .03, .02), new THREE.Vector3(.22, .01, .08), new THREE.Vector3(.27, .02, -.02), new THREE.Vector3(.2, .06, -.06), new THREE.Vector3(.17, .17, -.02)]), 24, .008, 5), []);
 useEffect(() => () => { bakelite.dispose(); brass.dispose(); card.dispose(); cord.dispose(); }, [bakelite, brass, card, cord]);
 return <group position={position} rotation={[0, .35, 0]}>
  <RoundedBox args={[.26, .07, .22]} radius={.025} smoothness={2} position={[0, .035, 0]} material={bakelite} castShadow/>
  <mesh material={bakelite} position={[0, .1, -.01]} castShadow><cylinderGeometry args={[.075, .11, .08, 10]}/></mesh>
  {/* sloped dial face with ten finger holes and a paper number card */}
  <group position={[0, .1, .075]} rotation={[-.75, 0, 0]}>
   <mesh material={brass}><cylinderGeometry args={[.066, .066, .008, 20]}/></mesh>
   <mesh material={bakelite} position={[0, .006, 0]}><cylinderGeometry args={[.06, .06, .008, 20]}/></mesh>
   {Array.from({ length: 10 }, (_, i) => { const a = -Math.PI * .15 + i / 10 * Math.PI * 1.6; return <mesh key={i} material={card} position={[Math.cos(a) * .043, .011, Math.sin(a) * .043]}><cylinderGeometry args={[.009, .009, .004, 8]}/></mesh>; })}
   <mesh material={card} position={[0, .011, 0]}><cylinderGeometry args={[.02, .02, .004, 12]}/></mesh>
  </group>
  {/* cradle prongs */}
  {[-.07, .07].map(x => <mesh key={x} material={bakelite} position={[x, .16, -.03]}><boxGeometry args={[.025, .05, .03]}/></mesh>)}
  {/* handset resting across the cradle */}
  <group position={[0, .2, -.03]}>
   <mesh material={bakelite} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[.018, .018, .22, 8]}/></mesh>
   {[-1, 1].map(side => <mesh key={side} material={bakelite} position={[side * .12, -.012, 0]} rotation={[0, 0, side * .35]} castShadow><cylinderGeometry args={[.038, .03, .05, 12]}/></mesh>)}
  </group>
  <mesh geometry={cord} material={bakelite}/>
 </group>;
}
/** The gold Warden's Seal across the study door: two slowly turning rings of holy light. Gone once the counter-verse is spoken. */
function StudySeal(){
 const gold=useMemo(()=>new THREE.MeshStandardMaterial({color:'#f6d77a',emissive:'#ffcf5a',emissiveIntensity:2.2,transparent:true,opacity:.85,depthWrite:false}),[]);
 return <group name="study-seal" position={[-.1,1.45,-3.05]} rotation={[0,Math.PI/2,0]}>
  <mesh material={gold}><torusGeometry args={[.55,.018,8,64]}/></mesh>
  <mesh material={gold}><torusGeometry args={[.42,.01,8,64]}/></mesh>
  {Array.from({length:8},(_,i)=><mesh key={i} material={gold} position={[Math.cos(i/8*Math.PI*2)*.485,Math.sin(i/8*Math.PI*2)*.485,0]} rotation={[0,0,i/8*Math.PI*2]}><boxGeometry args={[.05,.05,.01]}/></mesh>)}
 </group>;
}
/** Invisible hit boxes for the 10 Hz focus raycast. No visible highlight: the crosshair and the name panel show what is in view. */
/** The telltale above each object you have inspected: a large spinning gold diamond if it gave you evidence, a gold-ringed
 * check badge (always facing you) otherwise. Depth-tested (never shows through walls) and ignored by the focus raycast. */
let badge: THREE.Texture | null = null;
function checkBadge(): THREE.Texture {
 if (badge) return badge;
 const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
 g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fillStyle = 'rgba(12,10,6,.85)'; g.fill(); g.lineWidth = 10; g.strokeStyle = '#e0b85a'; g.stroke();
 g.beginPath(); g.moveTo(38, 66); g.lineTo(56, 84); g.lineTo(90, 46); g.lineWidth = 13; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#f4ead2'; g.stroke();
 badge = new THREE.CanvasTexture(c); badge.colorSpace = THREE.SRGBColorSpace; return badge;
}
function InspectedMarks({game}:{game:GameState}){const map=useMemo(checkBadge,[]);return <>{game.inspected.map(id=>{const p=hotspots[id];const mark=objectMark(game,id);if(!p||!mark)return null;const h=(interactionSizes[id]??[.5,.5,.5])[1];const y=p[1]+h/2+.14;return mark==='evidence'
 ?<mesh key={id} position={[p[0],y,p[2]]} rotation={[0,Math.PI/4,0]} userData={{decorative:true}} name="inspect-mark"><octahedronGeometry args={[.06]}/><meshBasicMaterial color="#f0c860" toneMapped={false}/></mesh>
 :<sprite key={id} position={[p[0],y,p[2]]} scale={[.13,.13,1]} userData={{decorative:true}} name="inspect-badge"><spriteMaterial map={map} transparent depthWrite={false} toneMapped={false}/></sprite>;})}</>;}
function partnersPhoto(): THREE.Texture { const tex = new THREE.CanvasTexture(drawPartnersPhoto()); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex; }
function PhotoPrint({ position }: { position: V3 }) {
 const tex = useMemo(partnersPhoto, []);
 useEffect(() => () => tex.dispose(), [tex]);
 return <mesh position={position} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[.45, .5]}/><meshStandardMaterial map={tex} roughness={.8}/></mesh>;
}
/** Small brass strongbox: the lid pivots on the rear top edge (front = local -z) and swings up and back. */
function BrassStrongbox({ position }: { position: V3 }) {
 const brass = <meshStandardMaterial color="#c9a24a" metalness={1} roughness={.35}/>;
 const dark = <meshStandardMaterial color="#7a5a22" metalness={1} roughness={.45}/>;
 const W = .36, H = .13, D = .26;
 return <group position={position}>
  <RoundedBox args={[W, H, D]} radius={.012} smoothness={2} position={[0, H / 2, 0]} castShadow>{brass}</RoundedBox>
  <mesh position={[0, H + .001, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[W - .03, D - .03]}/><meshStandardMaterial color="#6e1a1f" roughness={.95}/></mesh>
  <mesh position={[0, H + .004, -.01]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[.05, 6]}/><meshStandardMaterial color="#e8c25a" metalness={.9} roughness={.25}/></mesh>
  <mesh position={[0, H + .003, .06]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[.1, .026]}/><meshStandardMaterial color="#1b1712" roughness={.8}/></mesh>
  <mesh position={[0, H * .62, -D / 2 - .004]}><boxGeometry args={[.06, .05, .006]}/>{dark}</mesh>
  <mesh position={[0, H * .6, -D / 2 - .008]}><boxGeometry args={[.008, .016, .004]}/><meshStandardMaterial color="#0b0a08"/></mesh>
  {[-1, 1].map(s => <mesh key={s} position={[s * .11, H, D / 2 + .004]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.007, .007, .05, 10]}/>{dark}</mesh>)}
  <group name="prop-door" userData={{ target: 'lockbox', open: 1.75, axis: 'x' }} position={[0, H, D / 2]}>
   <RoundedBox args={[W + .006, .03, D + .006]} radius={.01} smoothness={2} position={[0, .015, -D / 2]} castShadow>{brass}</RoundedBox>
   <mesh position={[0, -.004, -D - .002]}><boxGeometry args={[.05, .02, .006]}/>{dark}</mesh>
  </group>
 </group>;
}
function InteractionVolumes({game}:{game:GameState}){return <>{Object.entries(hotspots).map(([id,p])=>{const size=interactionSizes[id]??[.5,.5,.5];return <mesh key={id} position={p} userData={{inspect:id}} visible={!(id==='study'&&game.studyOpen)}><boxGeometry args={size}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh>;})}</>;}
function Atmosphere(){const smoke=useMemo(()=>new THREE.CanvasTexture((()=>{const c=document.createElement('canvas');c.width=64;c.height=64;const ctx=c.getContext('2d');if(ctx){const g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(190,210,200,.16)');g.addColorStop(1,'rgba(190,210,200,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);}return c;})()),[]);useEffect(()=>()=>smoke.dispose(),[smoke]);return <>
 <pointLight name="neon" position={[-2,2.2,-5.3]} color={palette.red} intensity={18} distance={10}/>
 <NeonSign/>
 <CityView/>
 <Sparkles count={55} size={1.3} speed={.12} opacity={.25} color={palette.paper} scale={[8,2.5,8]} position={[0,1.7,0]}/>
 <WindowShafts/>
 <Ashtray position={[-4.2,1.064,-3.35]}/><Suspense fallback={null}><Model url={PH('cigarette_case')} position={[-4.0,1.064,-3.22]} rotationY={.5}/></Suspense>
 {[0,1,2,3].map(i=><sprite key={i} position={[-4.2+Math.sin(i)*.07,1.25+i*.13,-3.35]} userData={{decorative:true}} scale={[.2+i*.04,.3,1]}><spriteMaterial map={smoke} transparent opacity={.2} depthWrite={false}/></sprite>)}
 <RotaryPhone position={[-2.85,1.04,-3.8]}/>
 <NewspaperStack position={[-3.25,0,7.25]}/>
 <Cylinder position={[-3.7,2,6.5]} radius={.23} height={.04} color={palette.ink}/><Cylinder position={[-3.7,2.06,6.5]} radius={.14} height={.13} color={palette.ink}/>
 
 
 <StandingPhoto position={[1.78,.7,4.5]} rotationY={Math.PI-.35}/>
 <Box position={[3.6,.45,-4.7]} size={[.6,.9,.32]} surface="wood"/><Suspense fallback={null}><Model url={PH('mantel_clock_01')} position={[3.6,.9,-4.7]} scale={1.5}/></Suspense>
 </>;}
export type SceneApi = { position: V3; yaw: number; pitch: number; keys: Set<string>; touch:[number,number]; trailerStartedAt?:number; /** Camera path of the reel playing in 'pitch' mode. */ /** Props a cinematic has opened (the montage). */ reelOpened?:Set<string>; reelCamera?:((s:number)=>{position:[number,number,number];look:[number,number,number]})&{shotEnd:(s:number)=>number}; /** Cinematic clock cap while a line is still being spoken (seconds). */ cinematicCap?:number; suppressPause?:boolean; performance?:{fps:number;calls:number;triangles:number;frameMs?:number;sceneRenders?:number}; teleport?: (x:number,z:number)=>void; lookAt?: (x:number,y:number,z:number)=>void; detective?: (seconds?:number)=>ReturnType<DetectiveHandle['read']>|undefined };
type Props = { game: GameState; mode: string; api: MutableRefObject<SceneApi>; sensitivity: number; invertY?: boolean; audio: NoirAudio; onReady: () => void; onTarget: (id: string | null) => void; onRoom: (room: string) => void; onPause: () => void };
function Stepper({ game, mode, api, sensitivity, invertY=false, audio, onReady, onTarget, onRoom, onPause, detective }: Props & {detective:MutableRefObject<DetectiveHandle|null>}) {
 const { camera, gl, scene } = useThree(); useEffect(()=>{ if(import.meta.env.DEV) (window as unknown as {__three?:unknown}).__three={scene,camera,THREE,gl}; },[scene,camera,gl]); const lookDelta=useRef<[number,number]>([0,0]); const skipMouse=useRef(2); const smoothLook=useRef<[number,number]|null>(null); const last = useRef<string|null>(null), lastRoom = useRef(''); const ready = useRef(false); const velocity=useRef([0,0]);const footstep=useRef(0),whisper=useRef(0);const reduced=useRef(false);const anim=useRef(0);const named=useRef<{list:THREE.Object3D[];at:number;count:number}>({list:[],at:-9,count:0});const targetTimer = useRef(0); const forward = useMemo(() => new THREE.Vector3(), []); const right = useMemo(() => new THREE.Vector3(), []); const ray = useMemo(() => new THREE.Raycaster(), []); const center = useMemo(() => new THREE.Vector2(), []);
 useEffect(() => { reduced.current=window.matchMedia('(prefers-reduced-motion: reduce)').matches;camera.rotation.order = 'YXZ'; camera.position.set(...api.current.position); api.current.teleport = (x,z) => { api.current.position=[x,1.65,z]; camera.position.set(x,1.65,z); }; api.current.lookAt = (x,y,z) => { camera.lookAt(x,y,z); api.current.yaw=camera.rotation.y; api.current.pitch=camera.rotation.x; }; api.current.detective=(seconds=0)=>{if(import.meta.env.DEV)for(let i=0;i<Math.min(12000,Math.max(0,seconds)*20);i++)detective.current?.step(.05,true,game.studyOpen);return detective.current?.read();}; }, [camera,api,detective,game.studyOpen]);
 useEffect(() => {
  // Only accumulate raw deltas here; the stepper applies them once per frame. Spikes (a Chrome pointer-lock bug) are dropped.
  const mouse = (e: MouseEvent) => { if (document.pointerLockElement !== gl.domElement || mode !== 'explore') return; if (skipMouse.current>0) { skipMouse.current--; return; } const r=filterMouseDelta(e.movementX,e.movementY); if(!r)return; lookDelta.current[0]+=r[0]; lookDelta.current[1]+=r[1]; };
  const lock = () => { api.current.keys.clear(); skipMouse.current=2; lookDelta.current[0]=0; lookDelta.current[1]=0; if (!api.current.suppressPause && !document.pointerLockElement && mode === 'explore') onPause(); };
  const refocus = () => { skipMouse.current=2; };
  document.addEventListener('mousemove',mouse); document.addEventListener('pointerlockchange',lock); window.addEventListener('focus',refocus); document.addEventListener('visibilitychange',refocus); return () => { document.removeEventListener('mousemove',mouse); document.removeEventListener('pointerlockchange',lock); window.removeEventListener('focus',refocus); document.removeEventListener('visibilitychange',refocus); };
 },[mode,sensitivity,gl,api,onPause]);
 // The world changed (study opened, a clue picked up): redraw the shadows once, not every frame for seconds.
 useEffect(()=>{shadowsDirty=true;},[game.studyOpen,game.clues.length,game.ending]);
 useFrame(({ clock, scene, camera },delta) => {
  const frameStart=performance.now();try{
  // Compile every shader once up front, so nothing hitches the first time it comes into view.
  if (!ready.current) { ready.current=true; gl.compile(scene,camera); shadowsDirty=true; onReady(); }
  const t=clock.elapsedTime;anim.current=t;
  if(t-named.current.at>1.5){const list:THREE.Object3D[]=[];let count=0;scene.traverse(o=>{count++;if(o.name)list.push(o);});// New models arrived while loading: warm their shaders now rather than when they first come into view.
   if(count!==named.current.count){shadowsDirty=true;if(count>named.current.count&&t<30)gl.compile(scene,camera);}named.current={list,at:t,count};}
  const namedList=named.current.list;api.current.performance={...api.current.performance,fps:1/Math.max(delta,.001),calls:gl.info.render.calls,triangles:gl.info.render.triangles,sceneRenders:sceneRenders};
  detective.current?.step(Math.min(delta,.05),mode==='explore'||mode==='trailer'||mode==='pitch',game.studyOpen);
  const blood=scene.getObjectByName('crane-blood');if(blood)blood.scale.setScalar(bloodSpread(detective.current?.read().time??0));
  const apparition=scene.getObjectByName('crane-apparition');if(apparition)apparition.visible=game.ending!=='released';
  for(const o of namedList){if(o.name==='study-door'){const r=THREE.MathUtils.damp(o.rotation.y,game.studyOpen?-1.5:0,3,Math.min(delta,.05));if(Math.abs(r-o.rotation.y)>1e-4)shadowsDirty=true;o.rotation.y=r;}if(o.name==='inspect-mark')o.rotation.y+=Math.min(delta,.05)*1.5;if(o.name==='prop-door'){const id=String(o.userData['target']),h=hotspots[id];const ax=o.userData['axis']==='x'?'x':'y',r=THREE.MathUtils.damp(o.rotation[ax],h&&(game.opened?.includes(id)||api.current.reelOpened?.has(id))?Number(o.userData['open']):0,4,Math.min(delta,.05));if(Math.abs(r-o.rotation[ax])>1e-4)shadowsDirty=true;o.rotation[ax]=r;}if(o.name==='desk-drawer'){const z=THREE.MathUtils.damp(o.position.z,game.clues.includes('diary')?.3:0,4,Math.min(delta,.05));if(Math.abs(z-o.position.z)>1e-4)shadowsDirty=true;o.position.z=z;}if(o.name==='neon'&&o instanceof THREE.PointLight)o.color.set(Math.sin(t*.2)>0?palette.green:palette.red);if(o.name==='neon-sign'&&o instanceof THREE.Mesh){const m=o.material as THREE.MeshStandardMaterial;m.emissive.set(Math.sin(t*.2)>0?palette.green:palette.red);}if(o.name==='lamp-flicker'&&o instanceof THREE.PointLight){o.intensity=8*(.96+.04*Math.sin(t*13+o.position.x*9))*(Math.sin(t*.27)>.995?.65:1);}if((o.name==='window-rain'||o.name==='window-glass')&&o instanceof THREE.Mesh)(o.material as THREE.ShaderMaterial).uniforms['uTime']!.value=t;if(o.name==='rain-ripple'&&o instanceof THREE.Mesh){const phase=(t*.7+Number(o.userData['seed']))%1;o.scale.setScalar(.4+phase*2.2);(o.material as THREE.MeshBasicMaterial).opacity=(1-phase)*.2;}if(o.name==='candle-flame')o.scale.y=.85+Math.sin(t*7+o.position.x)*.15;if(o.name==='record-platter')o.rotation.y-=Math.min(delta,.05)*3.5;if(o.name==='study-seal'){if(mode!=='trailer'&&mode!=='pitch')o.visible=!game.studyOpen;o.rotation.x=t*.25;}if(o.name==='feather-glow'&&o instanceof THREE.Mesh)(o.material as THREE.MeshStandardMaterial).emissiveIntensity=1.2+.5*Math.sin(t*1.7);}
  if (mode==='title') { camera.position.set(-.6+Math.sin(t*.045)*.18,1.65,3.5); camera.lookAt(-3.35,1.4,-2.2); for(const o of namedList)if(o.name==='study-seal')o.visible=!game.studyOpen;return; }
  if(mode==='trailer'||mode==='pitch'){
   const elapsed=Math.min(api.current.cinematicCap??Infinity,Math.max(0,(performance.now()-(api.current.trailerStartedAt??performance.now()))/1000)),cam=api.current.reelCamera??pitchCamera,
    // While a voice holds the clock, the camera keeps drifting on real time to the end of the current shot instead of freezing (and then jumping).
    real=Math.max(0,(performance.now()-(api.current.trailerStartedAt??performance.now()))/1000),pose=mode==='pitch'?cam(Math.max(elapsed,Math.min(real,cam.shotEnd(elapsed)-.001))):trailerCamera(elapsed);
   camera.position.set(...pose.position);camera.lookAt(...pose.look);api.current.position=[pose.position[0],pose.position[1],pose.position[2]];
   const broken=false; // the seal never breaks in a cinematic: that's the player's job
   for(const o of namedList)if(o.name==='study-seal')o.visible=!broken;
    // Clear the look smoothing so first-person play starts exactly on the pose the clip ended on.
    smoothLook.current=null;
   return;
  }
  {const dt=Math.min(delta,.05),d=lookDelta.current;if(mode==='explore'&&(d[0]||d[1])){api.current.yaw-=d[0]*LOOK_SCALE*sensitivity;api.current.pitch=clampPitch(api.current.pitch-(invertY?-1:1)*d[1]*LOOK_SCALE*sensitivity);}d[0]=0;d[1]=0;
   const sl=smoothLook.current;if(!sl||Math.abs(sl[0]-api.current.yaw)>1||Math.abs(sl[1]-api.current.pitch)>1||reduced.current)smoothLook.current=[api.current.yaw,api.current.pitch];else{const k=lookBlend(dt);sl[0]+=(api.current.yaw-sl[0])*k;sl[1]+=(api.current.pitch-sl[1])*k;}}
  camera.rotation.set(smoothLook.current![1],smoothLook.current![0],0,'YXZ');
  if (mode==='explore') {
   camera.getWorldDirection(forward); forward.y=0; forward.normalize(); right.crossVectors(forward,camera.up).normalize();
   const keys=api.current.keys,[f,s]=inputVector(keys,api.current.touch),dt=Math.min(delta,.05),speed=WALK_SPEED*(keys.has('ShiftLeft')||keys.has('ShiftRight')?FAST_WALK:1);
   velocity.current[0]=dampVelocity(velocity.current[0]??0,(forward.x*f+right.x*s)*speed,dt);velocity.current[1]=dampVelocity(velocity.current[1]??0,(forward.z*f+right.z*s)*speed,dt);
   const running=keys.has('ShiftLeft')||keys.has('ShiftRight');const next=move([api.current.position[0],api.current.position[2]],(velocity.current[0]??0)*dt,(velocity.current[1]??0)*dt,game.studyOpen);const moved=Math.hypot(next[0]-api.current.position[0],next[1]-api.current.position[2]);footstep.current+=moved;if(footstep.current>=footstepStride(running)){audio.step(floorSurface(next[0],next[1]),running);footstep.current=0;}api.current.position=[next[0],1.65,next[1]];
  }else{velocity.current=[0,0];}
  camera.position.set(...api.current.position);if(!reduced.current){if(mode==='explore')camera.position.y+=Math.sin(t*7)*BOB_HEIGHT*Math.min(1,Math.hypot(...velocity.current));if(mode==='dialogue')camera.rotation.z=Math.sin(t*.8)*.004;}

  targetTimer.current+=delta;
  if (targetTimer.current>.1) {
   targetTimer.current=0;ray.setFromCamera(center,camera);ray.far=3.4;const hits=ray.intersectObjects(scene.children,true);let nearest:string|null=null;
   for(const hit of hits){if(hit.distance>3.3)break;const o=hit.object;if(o.parent?.name==='prop-door'){nearest=String(o.parent.userData['target']);break;}if(o.userData['inspect']){const id=String(o.userData['inspect']);if(objects[id]?.room==='BACK STUDY'&&!game.studyOpen)continue;if(id==='study'&&game.studyOpen)continue;nearest=id;break;}if(o instanceof THREE.Mesh&&!o.userData['decorative']&&!(o.material instanceof THREE.MeshBasicMaterial&&o.material.transparent))break;}
   if(nearest!==last.current){last.current=nearest;onTarget(nearest);audio.proximity(Boolean(nearest));}
   whisper.current+=delta;if(nearest&&!game.inspected.includes(nearest)&&whisper.current>24){audio.whisper();whisper.current=0;}
   const room=roomAt(camera.position.x,camera.position.z);if(room!==lastRoom.current){lastRoom.current=room;onRoom(room);}
  }
  }finally{const p=api.current.performance;if(p)p.frameMs=(p.frameMs??0)*.9+(performance.now()-frameStart)*.1;}
 });
 return null;
}
let sceneRenders=0;
/** Modes whose panels cover the scene: render on demand instead of every frame. */
const COVERED=new Set(['pause','settings','casebook','code','accuse','record','board','chapter','credits']);
const aberration=new THREE.Vector2(.00035,.00035);
/** The only shadow-casting light never moves, so the shadow map is redrawn only when a door or drawer moves (and every 4 s). */
/** Set when a shadow-casting prop moves (doors, the drawer); the shadow map is redrawn on the next frame. */
let shadowsDirty=true;
function ShadowThrottle(){const gl=useThree(s=>s.gl);const last=useRef(0);useEffect(()=>{gl.shadowMap.autoUpdate=false;shadowsDirty=true;return()=>{gl.shadowMap.autoUpdate=true;};},[gl]);useFrame(({clock})=>{if(shadowsDirty||clock.elapsedTime-last.current>4){shadowsDirty=false;last.current=clock.elapsedTime;gl.shadowMap.needsUpdate=true;}});return null;}
export default function Scene(props: Props) {
 sceneRenders++;
 const detective=useRef<DetectiveHandle|null>(null);
 const [probe,setProbe]=useState(false);
 // Drops resolution and the costlier effects when the frame rate stays low (slow GPUs, laptops on battery).
 const [low,setLow]=useState(false);useEffect(()=>{setProbe(import.meta.env.DEV&&new URLSearchParams(window.location.search).has("verify"));},[]);
 return <Canvas onCreated={({gl})=>{/* Integrated graphics start in the lighter mode instead of switching a few seconds in (that switch rebuilds the effects and hitches). */try{const c=gl.getContext(),i=c.getExtension('WEBGL_debug_renderer_info'),r=i?String(c.getParameter(i.UNMASKED_RENDERER_WEBGL)):'';if(/Intel|UHD|Iris|Mali|Adreno|PowerVR|SwiftShader|llvmpipe/i.test(r))setLow(true);}catch{/* no renderer info */}}} shadows={!probe} dpr={probe?.35:props.mode==='pitch'||props.mode==='trailer'?1:low?.85:[1,1.25]} frameloop={COVERED.has(props.mode)||(probe&&!["explore","title","trailer","pitch"].includes(props.mode))?"demand":"always"} camera={{position:[-.6,1.65,3.5],fov:68,near:.05,far:140}} gl={{toneMapping:THREE.AgXToneMapping,toneMappingExposure:1.15,antialias:false,powerPreference:'high-performance'}}><Apartment game={props.game} detective={detective}/><Stepper {...props} detective={detective}/>{!probe&&<><ShadowThrottle/><PerformanceMonitor flipflops={2} onDecline={()=>setLow(true)} onFallback={()=>setLow(true)}/></>}{!probe&&(low
  ?<EffectComposer multisampling={0}><Bloom intensity={.8} luminanceThreshold={.65}/><Vignette offset={.2} darkness={.68}/></EffectComposer>
  :<EffectComposer multisampling={0}><N8AO aoRadius={.6} distanceFalloff={.8} intensity={2.4} quality="low" halfRes color="#050403"/><Bloom intensity={.75} luminanceThreshold={.72} luminanceSmoothing={.2} mipmapBlur/><SMAA/><Vignette offset={.25} darkness={.62}/><Noise opacity={.022}/><ChromaticAberration offset={aberration} radialModulation={false}/></EffectComposer>)}</Canvas>;
}
