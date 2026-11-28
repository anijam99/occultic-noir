import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { surfaceMaterial } from './surfaces';

const RAIN_COUNT = 150;
const rainVertex = `
  attribute vec3 rainOffset;
  attribute vec3 rainParams;
  uniform float uTime;
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    vUv = uv;
    vAlpha = rainParams.z;
    vec3 p = position;
    p.x *= mix(.006, .018, rainParams.z * 2.0);
    p.y *= rainParams.y;
    float falling = mod(rainOffset.y - uTime * rainParams.x + 4.4, 4.4);
    vec3 world = vec3(rainOffset.x + p.x + p.y * .14, .65 + falling + p.y, rainOffset.z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
  }
`;
const rainFragment = `
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    float sides = smoothstep(0.0, .32, vUv.x) * (1.0 - smoothstep(.68, 1.0, vUv.x));
    float ends = smoothstep(0.0, .16, vUv.y) * (1.0 - smoothstep(.72, 1.0, vUv.y));
    float blurredCore = .55 + .45 * (1.0 - smoothstep(.15, .5, abs(vUv.x - .5)));
    gl_FragColor = vec4(uColor, sides * ends * blurredCore * vAlpha);
  }
`;
const glassVertex = `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const glassFragment = `
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;
  float hash(float n){return fract(sin(n*91.17)*43758.5453);}
  void main(){
    float column=floor(vUv.x*22.0);
    float lane=fract(vUv.x*22.0);
    float phase=hash(column+3.0);
    float y=fract(vUv.y+uTime*mix(.025,.065,phase)+phase);
    float wiggle=sin(vUv.y*38.0+column)*.045;
    float dx=abs(lane-.5+wiggle);
    float drop=(1.0-smoothstep(.06,.2,length(vec2(dx*2.4,(y-.5)*.65))))*step(.18,dx+.18);
    float trail=(1.0-smoothstep(.018,.055,dx))*smoothstep(.12,.7,y)*(1.0-smoothstep(.72,1.0,y));
    float mist=(1.0-smoothstep(.0,.7,abs(vUv.y-.45)))*.012;
    float alpha=mist+trail*.065+drop*.2;
    vec3 color=mix(uColor,vec3(.78,.88,.85),drop*.45);
    gl_FragColor=vec4(color,alpha);
  }
`;

export function RainWindow({ color, woodColor }: { color: string; woodColor: string }) {
  const rain = useMemo(() => {
    const base = new THREE.PlaneGeometry(1, 1), geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(base.index); geometry.setAttribute('position', base.getAttribute('position')); geometry.setAttribute('uv', base.getAttribute('uv'));
    const offsets = new Float32Array(RAIN_COUNT * 3), params = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const layer = i % 3, r = (n: number) => { const x = Math.sin((i + 1) * (12.9898 + n * 31.17)) * 43758.5453; return x - Math.floor(x); };
      offsets.set([-3.35 + r(1) * 2.7, r(2) * 4.4, -5.12 - layer * .52 - r(3) * .25], i * 3);
      params.set([2.8 + (2 - layer) * .85 + r(4) * .6, .2 + (2 - layer) * .11 + r(5) * .12, .1 + (2 - layer) * .1], i * 3);
    }
    geometry.setAttribute('rainOffset', new THREE.InstancedBufferAttribute(offsets, 3)); geometry.setAttribute('rainParams', new THREE.InstancedBufferAttribute(params, 3)); geometry.instanceCount = RAIN_COUNT;
    const material = new THREE.ShaderMaterial({ vertexShader: rainVertex, fragmentShader: rainFragment, uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    return { geometry, material };
  }, [color]);
  const glass = useMemo(() => new THREE.ShaderMaterial({ vertexShader: glassVertex, fragmentShader: glassFragment, uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }), [color]);
  useEffect(() => () => { rain.geometry.dispose(); rain.material.dispose(); glass.dispose(); }, [rain, glass]);
  return <group userData={{ decorative: true }}>
    <mesh name="window-rain" geometry={rain.geometry} material={rain.material} frustumCulled={false} userData={{ decorative: true }} />
    <mesh name="window-glass" position={[-2, 1.95, -4.67]} material={glass} userData={{ decorative: true }}><planeGeometry args={[2.58, 2.18]} /></mesh>
    <mesh position={[-2, 1.8, -4.72]} userData={{ decorative: true }}><planeGeometry args={[3.2, 2.7]} /><meshBasicMaterial color={color} transparent opacity={.018} depthWrite={false} /></mesh>
    <mesh position={[-2, .87, -4.61]} userData={{ decorative: true }}><boxGeometry args={[2.85, .08, .35]} /><primitive object={surfaceMaterial('wood')} attach="material" /></mesh>
    {[0, 1, 2, 3, 4].map(i => <mesh key={i} name="rain-ripple" position={[-2.85 + i * .43, .916, -4.55]} rotation={[-Math.PI / 2, 0, 0]} userData={{ decorative: true, seed: i * .19 }}><ringGeometry args={[.035, .047, 20]} /><meshBasicMaterial color={color} transparent opacity={.16} depthWrite={false} /></mesh>)}
  </group>;
}
