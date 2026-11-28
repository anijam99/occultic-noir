/**
 * Hand-built set dressing with generated textures: the overcoat on its stand, printed newspapers, the evidence board,
 * soft moonlight shafts from the window, the view across the alley, and the framed photograph on the nightstand.
 * Textures are painted once on canvases (no downloads); everything here is static, so it costs nothing per frame.
 */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { surfaceMaterial } from '../surfaces';
import { drawPartnersPhoto } from '../photo';
import { Reflection, Sedan, StreetLamp, PassingTraffic, WaterTower } from './Street';

type V3 = [number, number, number];
const INK = '#16120e', PAPER = '#d9cdb0', BRASS = '#a38b56';

function canvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d');
  if (ctx) paint(ctx, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; return t;
}
const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Grey "text" lines that read as print from a distance. */
function printLines(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, size: number, r: () => number, color = 'rgba(30,24,18,.55)') {
  ctx.fillStyle = color;
  for (let yy = y; yy < y + h; yy += size * 1.6) { let xx = x; while (xx < x + w - 4) { const word = Math.min(x + w - xx, size * (1.5 + r() * 4)); ctx.fillRect(xx, yy, word, size * .55); xx += word + size * .55; } }
}
function paperGrain(ctx: CanvasRenderingContext2D, w: number, h: number, base: string, r: () => number) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 60; i++) { ctx.fillStyle = `rgba(80,60,30,${r() * .06})`; ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(90,60,20,.28)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

/* ------------------------------------------------------------------ coat and stand */
/** One shell of the hanging coat: shoulders to hem, open down the front (local +z), cloth folds deepening toward the hem. */
function coatShell(phiStart: number, phiLength: number, inflate = 1, from = 0, to = 1) {
  const full = [[.03, 1.0], [.1, .985], [.17, .95], [.2, .9], [.2, .8], [.185, .66], [.18, .52], [.19, .38], [.21, .22], [.235, .06], [.24, 0]];
  const profile = full.filter(([, y]) => y! >= from - 1e-6 && y! <= to + 1e-6).reverse().map(([x, y]) => new THREE.Vector2(x! * inflate, y!));
  const g = new THREE.LatheGeometry(profile, 48, phiStart, phiLength);
  const p = g.attributes['position']!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), drop = 1 - y;
    const fold = 1 + (.02 + .07 * drop) * Math.sin(a * 6 + drop * 2) + .02 * drop * Math.sin(a * 11 + 1);
    p.setX(i, x * fold); p.setZ(i, z * fold * .62); // flatter front-to-back, like cloth hanging
  }
  g.computeVertexNormals(); return g;
}
function sleeveGeometry() {
  const g = new THREE.CylinderGeometry(.05, .068, .6, 14, 8, true); const p = g.attributes['position']!;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + .07 * Math.sin(y * 20) * (.3 - y); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * .8); }
  g.computeVertexNormals(); return g;
}
/** Turned-wood coat stand with a long charcoal wool overcoat hung from one hook. */
export function CoatStand({ position }: { position: V3 }) {
  const parts = useMemo(() => {
    const pole = new THREE.LatheGeometry([[0, 0], [.2, 0], [.21, .03], [.12, .07], [.05, .1], [.035, .2], [.03, 1.7], [.045, 1.76], [.03, 1.86], [.05, 1.9], [0, 1.95]].map(([x, y]) => new THREE.Vector2(x!, y!)), 24);
    const gap = .07; // the opening down the front
    return {
      pole,
      body: coatShell(gap, Math.PI * 2 - gap * 2),
      lapelL: coatShell(gap - .02, .5, 1.035, .55, .97), lapelR: coatShell(Math.PI * 2 - gap - .48, .5, 1.035, .55, .97),
      collar: coatShell(0, Math.PI * 2, 1.06, .9, 1.0),
      sleeve: sleeveGeometry(), button: new THREE.CylinderGeometry(.012, .012, .008, 10),
      belt: new THREE.TorusGeometry(.19, .016, 6, 40), hook: new THREE.TorusGeometry(.05, .008, 6, 12, Math.PI),
    };
  }, []);
  useEffect(() => () => Object.values(parts).forEach(g => g.dispose()), [parts]);
  const wood = surfaceMaterial('wood'), cloth = surfaceMaterial('coat');
  return <group position={position}>
   <mesh geometry={parts.pole} material={wood} castShadow receiveShadow/>
   {[0, 1, 2, 3].map(i => <mesh key={i} geometry={parts.hook} position={[Math.cos(i * Math.PI / 2) * .06, 1.72, Math.sin(i * Math.PI / 2) * .06]} rotation={[0, -i * Math.PI / 2, Math.PI / 2]}><meshStandardMaterial color={BRASS} metalness={.85} roughness={.35}/></mesh>)}
   {/* the overcoat hangs from the room-side hook, its front facing into the hall */}
   <group position={[.2, .55, 0]} rotation={[0, Math.PI / 2, 0]} scale={[1, 1.18, 1]}>
    <mesh geometry={parts.body} material={cloth} castShadow receiveShadow/>
    <mesh geometry={parts.lapelL} material={cloth} castShadow/>
    <mesh geometry={parts.lapelR} material={cloth} castShadow/>
    <mesh geometry={parts.collar} material={cloth}/>
    {[-1, 1].map(s => <mesh key={s} geometry={parts.sleeve} material={cloth} position={[s * .205, .62, -.015]} rotation={[0, 0, s * .06]} castShadow/>)}
    <mesh geometry={parts.belt} material={cloth} position={[0, .48, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.02, .66, 1]}/>
    {[.66, .55, .4, .28].map(y => <mesh key={y} geometry={parts.button} position={[.055, y, .118]} rotation={[Math.PI / 2, 0, 0]}><meshStandardMaterial color="#120e0b" roughness={.35}/></mesh>)}
   </group>
  </group>;
}

/* ------------------------------------------------------------------ newspapers */
function newspaperTexture(seed: number, headline: string, sub: string) {
  return canvasTexture(512, 400, (ctx, w, h) => {
    const r = rng(seed); paperGrain(ctx, w, h, '#ddd3bb', r);
    ctx.fillStyle = INK; ctx.textAlign = 'center';
    ctx.font = 'bold 34px Georgia, serif'; ctx.fillText('THE EVENING STAR', w / 2, 44);
    ctx.fillRect(20, 54, w - 40, 3); ctx.font = '12px Georgia, serif'; ctx.fillText('NEW YORK · SUNDAY · TWO CENTS', w / 2, 72); ctx.fillRect(20, 80, w - 40, 1);
    ctx.font = 'bold 30px "Arial Narrow", Impact, sans-serif'; ctx.fillText(headline, w / 2, 118);
    ctx.font = 'italic 15px Georgia, serif'; ctx.fillText(sub, w / 2, 142);
    ctx.fillStyle = '#3a3128'; ctx.fillRect(28, 158, 170, 120); ctx.fillStyle = 'rgba(220,210,190,.25)'; ctx.beginPath(); ctx.arc(113, 205, 28, 0, Math.PI * 2); ctx.fill();
    printLines(ctx, 28, 290, 170, 100, 6, r);
    for (let c = 0; c < 2; c++) printLines(ctx, 214 + c * 140, 158, 126, 230, 6, r);
  });
}
/** A stack of evening papers by the door, the top one readable. */
export function NewspaperStack({ position }: { position: V3 }) {
  const tex = useMemo(() => [newspaperTexture(3, 'GRINNING COUNT STRIKES AGAIN', 'Eleventh joker card found; police baffled'), newspaperTexture(9, 'TRIBUNAL TO HEAR LARK CASE', 'Nocturne court sets Monday hearing'), newspaperTexture(15, 'RAIN TO CONTINUE ALL WEEK', 'Hudson at record height')], []);
  useEffect(() => () => tex.forEach(t => t.dispose()), [tex]);
  return <group position={position}>
   {[0, 1, 2, 3].map(i => <group key={i} position={[(i % 2) * .02, .006 + i * .024, -(i % 3) * .015]} rotation={[0, i * .07 - .1, 0]}>
    <mesh castShadow receiveShadow><boxGeometry args={[.55, .02, .42]}/><meshStandardMaterial color="#d4c9ae" roughness={.95}/></mesh>
    <mesh position={[0, .0105, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[.55, .42]}/><meshStandardMaterial map={tex[Math.min(i, 2)]!} roughness={.95}/></mesh>
   </group>)}
  </group>;
}

/* ------------------------------------------------------------------ evidence board */
const CARDS: { kind: 'note' | 'photo' | 'clipping' | 'joker' | 'map'; w: number; h: number; y: number; z: number; tilt: number; text?: string[] }[] = [
  { kind: 'photo', w: .26, h: .2, y: 2.3, z: -3.05, tilt: -.06 },
  { kind: 'clipping', w: .28, h: .34, y: 1.95, z: -2.7, tilt: .04, text: ['GRINNING COUNT', 'CLAIMS 11th'] },
  { kind: 'joker', w: .14, h: .2, y: 2.32, z: -2.3, tilt: .12 },
  { kind: 'note', w: .22, h: .17, y: 1.62, z: -3.0, tilt: .05, text: ['L. LARK', 'Velvet Coffin', 'MUrray Hill 6-0666'] },
  { kind: 'map', w: .34, h: .26, y: 1.55, z: -2.25, tilt: -.03 },
  { kind: 'note', w: .2, h: .15, y: 2.05, z: -1.75, tilt: -.08, text: ['No living', 'witnesses.', 'Need the dead', 'to talk. See S.'] },
  { kind: 'photo', w: .22, h: .17, y: 1.6, z: -1.6, tilt: .07 },
  { kind: 'note', w: .18, h: .14, y: 2.35, z: -1.62, tilt: .03, text: ['TRIBUNAL', 'MONDAY'] },
];
function cardTexture(card: typeof CARDS[number], seed: number) {
  const W = 256, H = Math.round(256 * card.h / card.w);
  return canvasTexture(W, H, (ctx, w, h) => {
    const r = rng(seed);
    if (card.kind === 'photo') {
      ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a5146'); g.addColorStop(1, '#2a241d'); ctx.fillStyle = g; ctx.fillRect(10, 10, w - 20, h - 26);
      ctx.fillStyle = 'rgba(15,12,9,.85)'; ctx.beginPath(); ctx.arc(w * .5, h * .38, h * .12, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(w * .36, h * .48, w * .28, h * .4);
      for (let i = 0; i < 300; i++) { ctx.fillStyle = `rgba(255,255,255,${r() * .05})`; ctx.fillRect(r() * w, r() * h, 2, 2); }
      return;
    }
    if (card.kind === 'joker') {
      ctx.fillStyle = '#f2ecdf'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#222'; ctx.lineWidth = 3; ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#8a1a1a'; ctx.font = 'bold 40px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('JOKER', w / 2, h * .2);
      ctx.strokeStyle = '#8a1a1a'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(w / 2, h * .5, w * .25, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(w * .38, h * .42, 9, 0, 7); ctx.arc(w * .62, h * .42, 9, 0, 7); ctx.fill();
      return;
    }
    paperGrain(ctx, w, h, card.kind === 'map' ? '#d8ccaa' : card.kind === 'clipping' ? '#ddd3bb' : '#e8dfc8', r);
    if (card.kind === 'map') {
      ctx.strokeStyle = 'rgba(60,50,40,.6)'; ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(0, r() * h); ctx.lineTo(w, r() * h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r() * w, 0); ctx.lineTo(r() * w, h); ctx.stroke(); }
      ctx.strokeStyle = '#9a1c1c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(w * .62, h * .44, 18, 0, 7); ctx.stroke(); ctx.fillStyle = '#9a1c1c'; ctx.font = 'italic 18px Georgia, serif'; ctx.fillText('M. Hill', w * .62 + 24, h * .44 + 6);
      return;
    }
    ctx.fillStyle = card.kind === 'clipping' ? INK : '#1d2a52';
    if (card.kind === 'clipping') { ctx.font = 'bold 26px "Arial Narrow", Impact, sans-serif'; ctx.textAlign = 'center'; card.text?.forEach((t, i) => ctx.fillText(t, w / 2, 40 + i * 30)); printLines(ctx, 16, 110, w - 32, h - 130, 7, r); return; }
    ctx.font = 'italic 25px "Brush Script MT", "Segoe Script", cursive'; card.text?.forEach((t, i) => ctx.fillText(t, 16, 40 + i * 32));
  });
}
/** Cork board of the Lark case: pinned photographs, clippings, a joker card, a map and notes, joined by red string. */
export function EvidenceBoard() {
  const tex = useMemo(() => ({
    cork: canvasTexture(512, 512, (ctx, w, h) => { const r = rng(42); ctx.fillStyle = '#8a6440'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = r(); ctx.fillStyle = v < .5 ? `rgba(60,38,20,${.15 + r() * .35})` : `rgba(190,150,100,${.1 + r() * .3})`; ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } }),
    cards: CARDS.map((c, i) => cardTexture(c, 7 + i * 13)),
  }), []);
  useEffect(() => () => { tex.cork.dispose(); tex.cards.forEach(t => t.dispose()); }, [tex]);
  tex.cork.wrapS = tex.cork.wrapT = THREE.RepeatWrapping; tex.cork.repeat.set(2, 1.5);
  const pins = CARDS.map(c => new THREE.Vector3(-5.715, c.y + c.h / 2 - .03, c.z));
  const string = useMemo(() => { const order = [0, 1, 3, 5, 7, 2, 4, 6]; return new THREE.Line(new THREE.BufferGeometry().setFromPoints(order.map(i => pins[i]!)), new THREE.LineBasicMaterial({ color: '#a41616' })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { string.geometry.dispose(); (string.material as THREE.Material).dispose(); }, [string]);
  return <group>
   <mesh position={[-5.85, 1.9, -2.3]} castShadow receiveShadow><boxGeometry args={[.06, 1.55, 2.15]}/><meshStandardMaterial color="#3a2414" roughness={.6}/></mesh>
   <mesh position={[-5.815, 1.9, -2.3]} rotation={[0, Math.PI / 2, 0]} receiveShadow><planeGeometry args={[2.0, 1.4]}/><meshStandardMaterial map={tex.cork} roughness={1}/></mesh>
   {CARDS.map((c, i) => <group key={i} position={[-5.81 + i * .0008, c.y, c.z]} rotation={[c.tilt, Math.PI / 2, 0]}>
    <mesh receiveShadow><planeGeometry args={[c.w, c.h]}/><meshStandardMaterial map={tex.cards[i]!} roughness={.9} side={THREE.DoubleSide}/></mesh>
   </group>)}
   {pins.map((p, i) => <mesh key={`p${i}`} position={[p.x, p.y, p.z]}><sphereGeometry args={[.012, 8, 6]}/><meshStandardMaterial color={i % 2 ? '#b01e1e' : BRASS} metalness={.4} roughness={.4}/></mesh>)}
   <primitive object={string}/>
  </group>;
}

/* ------------------------------------------------------------------ moonlight through the window */
const SHAFT_VERTEX = `varying vec3 vLocal; varying vec3 vWorld; void main() { vLocal = position; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SHAFT_FRAGMENT = `
uniform vec3 uColor; uniform float uIntensity; uniform vec3 uSize;
varying vec3 vLocal; varying vec3 vWorld;
void main() {
 if (vWorld.z < -4.6) discard;                 // only inside the room, never over the view outside
 vec3 q = vLocal / (uSize * .5);              // -1..1 across the window opening (x, y) and along the beam (z)
 float along = clamp(q.z * .5 + .5, 0.0, 1.0); // 0 at the window, 1 where the beam ends
 float edge = smoothstep(1.0, .55, abs(q.x)) * smoothstep(1.0, .45, abs(q.y));
 float bars = smoothstep(.0, .05, abs(q.x - .02)) * smoothstep(.0, .06, abs(q.y - .05)); // the window's cross bars
 float near = smoothstep(.9, 2.4, distance(cameraPosition, vWorld)); // fade around the player so its faces never cut across the view
 float a = uIntensity * pow(1.0 - along, 1.6) * edge * mix(.55, 1.0, bars) * near;
 gl_FragColor = vec4(uColor * a, a);
}`;
/** Soft moonlight shafts from the window, fading into the room: no hard-edged cone. */
export function WindowShafts() {
  const { geo, mat, quat, pos } = useMemo(() => {
    const from = new THREE.Vector3(-2, 1.95, -4.75), to = new THREE.Vector3(-2.5, .15, -1.7), dir = to.clone().sub(from), len = dir.length();
    const geo = new THREE.BoxGeometry(2.5, 2.1, len, 1, 1, 1);
    const mat = new THREE.ShaderMaterial({ vertexShader: SHAFT_VERTEX, fragmentShader: SHAFT_FRAGMENT, uniforms: { uColor: { value: new THREE.Color('#9fc4d8') }, uIntensity: { value: .085 }, uSize: { value: new THREE.Vector3(2.5, 2.1, len) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    return { geo, mat, quat, pos: from.clone().add(dir.multiplyScalar(.5)) };
  }, []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  return <mesh geometry={geo} material={mat} position={pos} quaternion={quat} userData={{ decorative: true }} renderOrder={2}/>;
}

/* ------------------------------------------------------------------ the view across the alley */
/** Brick facade with 4 x 6 windows (one tile = 6 m wide, 9 m tall). Side walls use another seed and no fire escape. */
function facadeTexture(seed = 77, fireEscape = true) {
  return canvasTexture(1024, 1536, (ctx, w, h) => {
    const r = rng(seed);
    ctx.fillStyle = '#2a1712'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 14) for (let x = (y / 14) % 2 ? -14 : 0; x < w; x += 32) { ctx.fillStyle = `rgb(${52 + r() * 22},${28 + r() * 10},${22 + r() * 8})`; ctx.fillRect(x + 1, y + 1, 30, 12); }
    const cols = 4, rows = 6, ww = 150, wh = 190;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const x = 70 + col * 240, y = 90 + row * 240, lit = r() < .4;
      ctx.fillStyle = '#1a1310'; ctx.fillRect(x - 10, y - 10, ww + 20, wh + 22); ctx.fillStyle = '#3d2a20'; ctx.fillRect(x - 14, y + wh + 6, ww + 28, 12);
      if (lit) { const g = ctx.createLinearGradient(x, y, x, y + wh); g.addColorStop(0, '#ffcf7a'); g.addColorStop(1, '#c97a2e'); ctx.fillStyle = g; ctx.fillRect(x, y, ww, wh);
        ctx.fillStyle = 'rgba(90,30,25,.75)'; ctx.fillRect(x, y, ww * .22, wh); ctx.fillRect(x + ww * .78, y, ww * .22, wh);
        if (r() < .5) { ctx.fillStyle = 'rgba(40,20,10,.8)'; ctx.beginPath(); ctx.arc(x + ww * .5, y + wh * .45, 16, 0, 7); ctx.fill(); ctx.fillRect(x + ww * .5 - 20, y + wh * .52, 40, wh * .5); } }
      else { const g = ctx.createLinearGradient(x, y, x + ww, y + wh); g.addColorStop(0, '#16222a'); g.addColorStop(1, '#0a1014'); ctx.fillStyle = g; ctx.fillRect(x, y, ww, wh); ctx.fillStyle = 'rgba(160,190,200,.08)'; ctx.fillRect(x + 8, y + 8, ww * .4, wh * .3); }
      ctx.fillStyle = '#1a1310'; ctx.fillRect(x + ww / 2 - 3, y, 6, wh); ctx.fillRect(x, y + wh / 2 - 3, ww, 6);
    }
    if (!fireEscape) return;
    // fire escape
    ctx.strokeStyle = '#0c0907'; ctx.lineWidth = 5;
    for (let row = 1; row < rows; row++) { const y = 90 + row * 240 - 30; ctx.beginPath(); ctx.moveTo(300, y); ctx.lineTo(560, y); ctx.stroke(); for (let x = 300; x <= 560; x += 16) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 40); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(320, y); ctx.lineTo(540, y - 210); ctx.stroke(); }
  });
}
function skylineTexture() {
  return canvasTexture(2048, 1024, (ctx, w, h) => {
    const r = rng(5);
    const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#04080c'); sky.addColorStop(.55, '#0d1c22'); sky.addColorStop(.8, '#1f3333'); sky.addColorStop(1, '#2b3a34'); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const moon = ctx.createRadialGradient(w * .7, h * .2, 0, w * .7, h * .2, 220); moon.addColorStop(0, 'rgba(230,228,200,.95)'); moon.addColorStop(.12, 'rgba(210,214,190,.75)'); moon.addColorStop(.13, 'rgba(160,180,170,.25)'); moon.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = moon; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { const cx = r() * w, cy = h * (.1 + r() * .35), cw = 300 + r() * 500; const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cw * .5); g.addColorStop(0, 'rgba(60,80,80,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(cx - cw, cy - cw * .3, cw * 2, cw * .6); }
    const layers = [{ base: .62, height: .3, color: '#0f1a1c', lights: .015 }, { base: .72, height: .38, color: '#0a1214', lights: .03 }, { base: .82, height: .5, color: '#05090a', lights: .05 }];
    for (const L of layers) {
      let x = 0;
      while (x < w) {
        const bw = 40 + r() * 110, top = h * (L.base - r() * L.height * .6);
        ctx.fillStyle = L.color; ctx.fillRect(x, top, bw, h - top);
        if (r() < .15) { ctx.fillRect(x + bw * .4, top - 40 - r() * 60, bw * .2, 60 + r() * 60); }
        for (let wy = top + 10; wy < h - 10; wy += 9) for (let wx = x + 5; wx < x + bw - 5; wx += 8) if (r() < L.lights) { ctx.fillStyle = r() < .8 ? 'rgba(255,200,120,.9)' : 'rgba(170,220,255,.8)'; ctx.fillRect(wx, wy, 3, 4); }
        x += bw + r() * 6;
      }
    }
    const haze = ctx.createLinearGradient(0, h * .6, 0, h); haze.addColorStop(0, 'rgba(40,60,60,0)'); haze.addColorStop(1, 'rgba(40,60,60,.45)'); ctx.fillStyle = haze; ctx.fillRect(0, h * .6, w, h * .4);
  });
}
/** Equirectangular night sky for the dome: deep blue-green, soft cloud banks and faint stars; no hard edges anywhere. */
function skyDomeTexture() {
  return canvasTexture(2048, 1024, (ctx, w, h) => {
    const r = rng(19);
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#020407'); g.addColorStop(.35, '#06101a'); g.addColorStop(.5, '#10222a'); g.addColorStop(.56, '#1b2e2f'); g.addColorStop(1, '#0a1112'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { ctx.fillStyle = `rgba(210,225,235,${r() * .35})`; ctx.fillRect(r() * w, r() * h * .4, 1.2, 1.2); }
    for (let i = 0; i < 60; i++) { const cx = r() * w, cy = h * (.2 + r() * .3), cw = 160 + r() * 420; const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, cw * .5); cg.addColorStop(0, 'rgba(70,95,100,.16)'); cg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = cg; ctx.save(); ctx.translate(cx, cy); ctx.scale(1, .3); ctx.fillRect(-cw, -cw, cw * 2, cw * 2); ctx.restore(); }
  });
}
/** A ring of skyline silhouettes with lit windows; transparent above the rooftops so the dome sky shows through. */
function skylineRingTexture() {
  return canvasTexture(4096, 512, (ctx, w, h) => {
    const r = rng(5); ctx.clearRect(0, 0, w, h);
    const layers = [{ base: .5, height: .45, color: '#0d181a', lights: .012 }, { base: .62, height: .5, color: '#081012', lights: .025 }, { base: .74, height: .55, color: '#040809', lights: .045 }];
    for (const L of layers) {
      let x = 0;
      while (x < w) {
        const bw = 30 + r() * 90, top = h * (L.base - r() * L.height * .55);
        ctx.fillStyle = L.color; ctx.fillRect(x, top, bw, h - top);
        if (r() < .12) ctx.fillRect(x + bw * .42, top - 30 - r() * 50, bw * .16, 50 + r() * 50);
        if (r() < .06) { ctx.fillRect(x + bw * .48, top - 120, 3, 120); ctx.fillStyle = '#c33'; ctx.fillRect(x + bw * .48 - 1, top - 122, 5, 4); ctx.fillStyle = L.color; }
        for (let wy = top + 8; wy < h - 6; wy += 8) for (let wx = x + 4; wx < x + bw - 4; wx += 7) if (r() < L.lights) { ctx.fillStyle = r() < .8 ? 'rgba(255,196,110,.95)' : 'rgba(170,215,255,.85)'; ctx.fillRect(wx, wy, 2.5, 3.5); }
        x += bw + r() * 4;
      }
    }
    const haze = ctx.createLinearGradient(0, h * .45, 0, h); haze.addColorStop(0, 'rgba(40,62,62,0)'); haze.addColorStop(1, 'rgba(40,62,62,.55)'); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = haze; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
  });
}
function moonTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(245,242,220,1)'); g.addColorStop(.1, 'rgba(232,232,210,1)'); g.addColorStop(.12, 'rgba(170,190,185,.35)'); g.addColorStop(.35, 'rgba(90,120,125,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const r = rng(3); for (let i = 0; i < 14; i++) { ctx.fillStyle = `rgba(150,150,130,${.15 + r() * .2})`; ctx.beginPath(); ctx.arc(w / 2 + (r() - .5) * 70, h / 2 + (r() - .5) * 70, 4 + r() * 10, 0, 7); ctx.fill(); }
  });
}
function brickTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => { const r = rng(8); ctx.fillStyle = '#1d100c'; ctx.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 14) for (let x = (y / 14) % 2 ? -16 : 0; x < w; x += 32) { ctx.fillStyle = `rgb(${40 + r() * 16},${22 + r() * 8},${17 + r() * 6})`; ctx.fillRect(x + 1, y + 1, 30, 12); } });
}
function asphaltTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => { const r = rng(21); ctx.fillStyle = '#0b0d0e'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { ctx.fillStyle = `rgba(${90 + r() * 60},${100 + r() * 60},${110 + r() * 60},${r() * .08})`; ctx.fillRect(r() * w, r() * h, 2, 2); } for (let i = 0; i < 14; i++) { const cx = r() * w, cy = r() * h; const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 30 + r() * 50); g.addColorStop(0, 'rgba(150,175,185,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(cx - 90, cy - 90, 180, 180); } });
}
/** What you see from the window: a real brick building across the alley (with corners, depth and a roof line), a second
 * building further right, a wet alley four floors down, a ring of skyline all the way round, a sky dome and a hazy moon.
 * Nothing is a flat card with an edge you can catch sight of. */
/** Street level, metres below the apartment floor (third floor up). */
const STREET = -8;
export function CityView() {
  const tex = useMemo(() => {
    const facade = facadeTexture(); facade.wrapS = facade.wrapT = THREE.RepeatWrapping;
    const sideFacade = facadeTexture(131, false); sideFacade.wrapS = sideFacade.wrapT = THREE.RepeatWrapping;
    const brick = brickTexture(); brick.wrapS = brick.wrapT = THREE.RepeatWrapping; brick.repeat.set(4, 12);
    const ground = asphaltTexture(); ground.wrapS = ground.wrapT = THREE.RepeatWrapping; ground.repeat.set(18, 18);
    const ring = skylineRingTexture(); ring.wrapS = THREE.RepeatWrapping; ring.repeat.set(2, 1);
    const ownWall = brickTexture(); ownWall.wrapS = ownWall.wrapT = THREE.RepeatWrapping; ownWall.repeat.set(9, 3.4);
    const glow = canvasTexture(256, 256, (ctx, w, h) => { const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,214,150,.9)'); g.addColorStop(.25, 'rgba(255,170,90,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); });
    return { facade, sideFacade, brick, ground, ring, ownWall, glow, dome: skyDomeTexture(), moon: moonTexture() };
  }, []);
  useEffect(() => () => Object.values(tex).forEach(t => t.dispose()), [tex]);
  const building = (key: string, x: number, z: number, wdt: number, hgt: number, dep: number, facadeRepeat: [number, number], shade = 1) => {
    const f = tex.facade.clone(); f.repeat.set(...facadeRepeat); f.needsUpdate = true;
    // side walls get windows too (a different pattern, a little darker as they face away from the street lights)
    const sf = tex.sideFacade.clone(); sf.repeat.set(dep / 6, hgt / 9); sf.needsUpdate = true;
    const side = new THREE.MeshBasicMaterial({ map: sf, color: new THREE.Color(.62 * shade, .62 * shade, .62 * shade), fog: false, toneMapped: false });
    const front = new THREE.MeshBasicMaterial({ map: f, color: new THREE.Color(.85 * shade, .85 * shade, .85 * shade), fog: false, toneMapped: false });
    const roof = new THREE.MeshBasicMaterial({ color: '#070a0b', fog: false });
    return <mesh key={key} position={[x, STREET + hgt / 2, z - dep / 2]} material={[side, side, roof, roof, front, side]} userData={{ decorative: true }}><boxGeometry args={[wdt, hgt, dep]}/></mesh>;
  };
  return <group userData={{ decorative: true }}>
   <mesh userData={{ decorative: true }}><sphereGeometry args={[60, 48, 24]}/><meshBasicMaterial map={tex.dome} side={THREE.BackSide} fog={false} depthWrite={false}/></mesh>
   <mesh position={[5, 13, -52]} userData={{ decorative: true }} rotation={[0, -.1, 0]}><planeGeometry args={[16, 16]}/><meshBasicMaterial map={tex.moon} transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false}/></mesh>
   <mesh position={[0, 0, 0]} userData={{ decorative: true }}><cylinderGeometry args={[45, 45, 26, 64, 1, true]}/><meshBasicMaterial map={tex.ring} transparent side={THREE.BackSide} fog={false} depthWrite={false}/></mesh>
   {/* the alley four floors down: wet asphalt, a kerb strip each side, warm wall lamps pooling light, and our own building's brick below the window */}
   <mesh position={[0, STREET, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={{ decorative: true }}><circleGeometry args={[62, 48]}/><meshBasicMaterial map={tex.ground} color="#d4dde0" fog={false}/></mesh>
   {/* raised pavements along our street and in front of the building at the end */}
   {([[-2.4, -14.8, .7, 19.4], [2.65, -14.8, .7, 19.4], [0, -29.6, 44, .8]] as const).map(([x, z, w, d]) => <group key={`${x}${z}`}>
    <mesh position={[x, STREET + .075, z]} userData={{ decorative: true }}><boxGeometry args={[w, .15, d]}/><meshStandardMaterial color="#3d3f3e" roughness={.55} metalness={.2} fog={false}/></mesh>
   </group>)}
   {/* street lamps on both pavements, arms out over the road */}
   {([[-2.45, -10.5, 0], [-2.45, -19.5, 0], [2.7, -14.5, Math.PI], [2.7, -23.5, Math.PI], [-6, -29.3, -Math.PI / 2], [6, -29.3, -Math.PI / 2]] as const).map(([x, z, f]) => <group key={`${x}${z}`}>
    <StreetLamp position={[x, STREET + .15, z]} facing={f} glow={tex.glow}/>
    <Reflection position={[x + Math.cos(f) * .85, STREET, z - Math.sin(f) * .85]} glow={tex.glow}/>
   </group>)}
   {/* parked cars along the kerbs, and traffic crossing the junction at the end */}
   <Sedan position={[1.35, STREET, -11.2]} rotationY={Math.PI / 2} color="#2a4034"/>
   <Sedan position={[1.35, STREET, -18.6]} rotationY={Math.PI / 2} color="#121314"/>
   <Sedan position={[-1.15, STREET, -15.2]} rotationY={-Math.PI / 2} color="#5a1f22"/>
   <PassingTraffic z={-26.2} street={STREET} glow={tex.glow}/>
   <WaterTower position={[9.5, STREET + 26, -17]}/>
   {([[-5, -7.3], [-3.3, -7.3], [4.4, -12.5], [7.4, -12.5], [-3.4, -30], [3.6, -30]] as const).map(([x, fz]) => <group key={x}>
    <mesh position={[x, STREET + 3.4, fz + .02]} userData={{ decorative: true }}><boxGeometry args={[.18, .3, .12]}/><meshBasicMaterial color="#111" fog={false}/></mesh>
    <mesh position={[x, STREET + 3.25, fz + .08]} userData={{ decorative: true }}><planeGeometry args={[2.4, 2.4]}/><meshBasicMaterial map={tex.glow} transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false}/></mesh>
    <mesh position={[x, STREET + .04, fz + 1.4]} rotation={[-Math.PI / 2, 0, 0]} userData={{ decorative: true }}><planeGeometry args={[4.6, 3.6]}/><meshBasicMaterial map={tex.glow} color="#ffb766" transparent opacity={.8} blending={THREE.AdditiveBlending} depthWrite={false} fog={false}/></mesh>
   </group>)}
   <mesh position={[-2, (STREET + .8) / 2, -5.12]} userData={{ decorative: true }}><planeGeometry args={[24, .8 - STREET]}/><meshBasicMaterial map={tex.ownWall} fog={false}/></mesh>
   {building('across', -8.2, -7.3, 11, 36, 10, [11 / 6, 36 / 9])}
   {building('right', 7.5, -12.5, 9, 26, 10, [9 / 6, 26 / 9], .65)}
   {building('end', -.5, -30, 16, 22, 8, [16 / 6, 22 / 9], .45)}
  </group>;
}

/** "Velvet Coffin" in neon script on the building across the alley. The scene stepper flips its colour red/green
 * (mesh named neon-sign); the lettering is an emissive map so only the tubes glow. */
export function NeonSign() {
  const tex = useMemo(() => canvasTexture(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    ctx.font = 'italic bold 120px "Brush Script MT", "Segoe Script", Georgia, cursive'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#fff'; ctx.shadowBlur = 26; ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.strokeText('Velvet Coffin', w / 2, h / 2 + 6);
    ctx.shadowBlur = 0; ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.strokeRect(40, 30, w - 80, h - 60);
  }, false), []);
  useEffect(() => () => tex.dispose(), [tex]);
  return <group position={[-4.2, 3.0, -7.22]} rotation={[0, 0, 0]}>
   <mesh position={[0, 0, -.03]}><boxGeometry args={[2.3, .62, .05]}/><meshStandardMaterial color="#0b0b0c" roughness={.6} metalness={.4}/></mesh>
   <mesh name="neon-sign"><planeGeometry args={[2.2, .55]}/><meshStandardMaterial color="#000" emissive="#ff3a3a" emissiveMap={tex} emissiveIntensity={3.2} transparent alphaMap={tex} depthWrite={false} toneMapped={false}/></mesh>
  </group>;
}

/* ------------------------------------------------------------------ the photograph */
function photoTexture() { const t = new THREE.CanvasTexture(drawPartnersPhoto()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/** Small brass-framed photograph standing on the nightstand (the "photo" clue). */
export function StandingPhoto({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const tex = useMemo(photoTexture, []); useEffect(() => () => tex.dispose(), [tex]);
  return <group position={position} rotation={[0, rotationY, 0]}>
   <group rotation={[-.18, 0, 0]} position={[0, .11, 0]}>
    <mesh castShadow><boxGeometry args={[.18, .2, .012]}/><meshStandardMaterial color={BRASS} metalness={.85} roughness={.3}/></mesh>
    <mesh position={[0, 0, .0065]}><planeGeometry args={[.156, .173]}/><meshStandardMaterial map={tex} roughness={.6}/></mesh>
   </group>
   <mesh position={[0, .07, -.04]} rotation={[.35, 0, 0]}><boxGeometry args={[.02, .14, .006]}/><meshStandardMaterial color={BRASS} metalness={.8} roughness={.35}/></mesh>
  </group>;
}
export const DECOR_COLOURS = { PAPER };

/* ------------------------------------------------------------------ gramophone */
function grooveTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const r = rng(31); ctx.fillStyle = '#060606'; ctx.fillRect(0, 0, w, h);
    for (let rad = 70; rad < 250; rad += 1.6) { ctx.strokeStyle = `rgba(${40 + r() * 30},${40 + r() * 30},${40 + r() * 30},.55)`; ctx.lineWidth = .8; ctx.beginPath(); ctx.arc(w / 2, h / 2, rad, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#7a1f1f'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 62, 0, 7); ctx.fill();
    ctx.fillStyle = '#e6d6b0'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('BRUNSWICK', w / 2, h / 2 - 22); ctx.font = 'italic 13px Georgia, serif'; ctx.fillText('Billie Holiday', w / 2, h / 2 + 30);
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 5, 0, 7); ctx.fill();
  });
}
/** A 1930s tabletop gramophone: walnut case with brass trim, felt platter and a spinning record, a brass tonearm,
 * a flared brass horn and a winding crank. The platter is named "record-platter" so the scene can spin it. */
export function Gramophone({ position, rotationY = 0 }: { position: V3; rotationY?: number }) {
  const g = useMemo(() => {
    const hornPath = new THREE.CatmullRomCurve3([new THREE.Vector3(.13, .1, -.08), new THREE.Vector3(.16, .26, -.12), new THREE.Vector3(.1, .42, -.12), new THREE.Vector3(0, .52, -.06), new THREE.Vector3(-.08, .58, .06)]);
    const pts = hornPath.getPoints(40), frames = hornPath.computeFrenetFrames(40, false);
    const radial = 40, pos: number[] = [], idx: number[] = [];
    pts.forEach((p, i) => { const t = i / 40, rad = .012 + Math.pow(t, 3.2) * .26; for (let k = 0; k <= radial; k++) { const a = k / radial * Math.PI * 2, n = frames.normals[i]!, b = frames.binormals[i]!; pos.push(p.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * rad, p.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * rad, p.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * rad); } });
    for (let i = 0; i < 40; i++) for (let k = 0; k < radial; k++) { const a = i * (radial + 1) + k, b2 = a + radial + 1; idx.push(a, b2, a + 1, b2, b2 + 1, a + 1); }
    const horn = new THREE.BufferGeometry(); horn.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); horn.setIndex(idx); horn.computeVertexNormals();
    const arm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(.13, .1, -.08), new THREE.Vector3(.13, .13, -.02), new THREE.Vector3(.08, .135, .06), new THREE.Vector3(.03, .13, .09)]), 24, .009, 8);
    const crank = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(.08, 0, 0), new THREE.Vector3(.09, -.06, 0), new THREE.Vector3(.13, -.065, 0)]), 16, .006, 6);
    return { horn, arm, crank, case: new THREE.BoxGeometry(.4, .14, .4), lid: new THREE.BoxGeometry(.42, .015, .42), platter: new THREE.CylinderGeometry(.155, .155, .012, 48), record: new THREE.CylinderGeometry(.15, .15, .004, 64), spindle: new THREE.CylinderGeometry(.004, .004, .02, 8), knob: new THREE.CylinderGeometry(.014, .014, .025, 12), head: new THREE.CylinderGeometry(.022, .018, .025, 14), grooves: grooveTexture() };
  }, []);
  useEffect(() => () => Object.values(g).forEach(x => (x as { dispose: () => void }).dispose()), [g]);
  const wood = surfaceMaterial('wood');
  const brass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b9954f', metalness: .9, roughness: .28, side: THREE.DoubleSide }), []);
  const hornInside = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6e5428', metalness: .7, roughness: .45, side: THREE.BackSide }), []);
  useEffect(() => () => { brass.dispose(); hornInside.dispose(); }, [brass, hornInside]);
  return <group position={position} rotation={[0, rotationY, 0]}>
   <mesh geometry={g.case} material={wood} position={[0, .07, 0]} castShadow receiveShadow/>
   <mesh geometry={g.lid} material={wood} position={[0, .1425, 0]}/>
   <group name="record-platter" position={[-.03, .155, .02]}>
    <mesh geometry={g.platter}><meshStandardMaterial color="#2a1414" roughness={1}/></mesh>
    <mesh geometry={g.record} position={[0, .008, 0]}><meshStandardMaterial map={g.grooves} roughness={.35} metalness={.2}/></mesh>
    <mesh geometry={g.spindle} material={brass} position={[0, .012, 0]}/>
   </group>
   <mesh geometry={g.horn} material={brass} castShadow/>
   <mesh geometry={g.horn} material={hornInside}/>
   <mesh geometry={g.arm} material={brass}/>
   <mesh geometry={g.head} material={brass} position={[.03, .128, .09]}/>
   <mesh geometry={g.knob} material={brass} position={[.16, .142, .16]}/>
   <mesh geometry={g.crank} material={brass} position={[.2, .08, 0]}/>
  </group>;
}
