export type Bound = { x: number; z: number; w: number; d: number; h: number; y?: number };
export const WALK_SPEED = 1.65;
export const PLAYER_RADIUS = 0.23;
export const walls: Bound[] = [
 { x: -6, z: 0, w: .16, d: 10, h: 3.5 }, { x: 6, z: 0, w: .16, d: 10, h: 3.5 },
 { x: 0, z: -5, w: 12, d: .16, h: 3.5 },
 // z=5: living room / foyer / bathroom / bedroom boundary
 { x: -4.6, z: 5, w: 2.8, d: .16, h: 3.5 }, { x: -.8, z: 5, w: 2.4, d: .16, h: 3.5 }, { x: 3.7, z: 5, w: 4.6, d: .16, h: 3.5 },
 // foyer (x -4..-1.2, z 5..8) and a compact bathroom (x -1.2..1.9, z 5..7.2)
 { x: -4, z: 6.5, w: .16, d: 3, h: 3.5 }, { x: -1.2, z: 6.5, w: .16, d: 3, h: 3.5 }, { x: -2.6, z: 8, w: 2.8, d: .16, h: 3.5 }, { x: .35, z: 7.2, w: 3.1, d: .16, h: 3.5 }, { x: 1.9, z: 6.1, w: .16, d: 2.2, h: 3.5 },
 // living room / bedroom / study divider
 { x: 0, z: 4.35, w: .16, d: 1.3, h: 3.5 }, { x: 0, z: 0, w: .16, d: 4.6, h: 3.5 }, { x: 0, z: -4.4, w: .16, d: 1.2, h: 3.5 },
 { x: 3, z: 0, w: 6, d: .16, h: 3.5 },
];
/** Every opening in the walls above: rendered with a header and casing so rooms read as connected. */
export const doorways: { x: number; z: number; along: 'x' | 'z'; w: number }[] = [
 { x: -2.6, z: 5, along: 'x', w: 1.2 }, { x: 0, z: 3, along: 'z', w: 1.4 }, { x: 0, z: -3.05, along: 'z', w: 1.5 }, { x: .9, z: 5, along: 'x', w: 1 },
];
/** Bedroom set dressing you shouldn't walk through: armchair, ottoman, laundry basket. */
export const bedroomDecor: Bound[] = [{ x: 5.35, z: 3.3, w: .75, d: .75, h: 1 }, { x: 3.4, z: 1.75, w: .85, d: .6, h: .6 }, { x: 4.85, z: 4.65, w: .5, d: .5, h: .5 }];
export const furniture: Record<string, Bound> = {
 desk: { x: -3.65, z: -3.65, w: 2.65, d: 1.25, h: .95 },
 chair: { x: -3.3, z: 1.1, w: 1, d: 1, h: 1.05 },
 sidetable: { x: -3.3, z: 2.15, w: .5, d: .5, h: .5 },
 loreshelf: { x: -5.72, z: .2, w: .5, d: 1.7, h: 2.2 },
 record: { x: -.45, z: 1.1, w: .65, d: 1.2, h: .85 },
 bourbon: { x: -.66, z: -.5, w: .85, d: .6, h: .8 },
 bed: { x: 3.4, z: 3.6, w: 1.9, d: 2.6, h: .55 },
 nightstand: { x: 1.95, z: 4.6, w: .6, d: .45, h: .6 },
 wardrobe: { x: 5.25, z: .78, w: 1.15, d: 1.35, h: 2.45 },
 lockbox: { x: .62, z: 1.3, w: .7, d: 1, h: .8 },
 books: { x: 5.35, z: -3, w: .6, d: 2.8, h: 2.55 },
 counter: { x: -5.7, z: 3.75, w: .6, d: 2.3, h: .92 }, peninsula: { x: -4.85, z: 2.3, w: 1.1, d: .45, h: 1 }, icebox: { x: -4.95, z: 4.6, w: .7, d: .7, h: 1.7 },
 tub: { x: .9, z: 6.75, w: 1.7, d: .8, h: .6 }, toilet: { x: -.75, z: 6.8, w: .45, d: .65, h: .8 }, basin: { x: -.9, z: 5.6, w: .5, d: .45, h: .85 },
};
/** Objects the crosshair can pick. The armchair is scenery only (no clue, no purpose), so it has no hotspot. */
export const hotspots: Record<string, [number, number, number]> = {
 portrait: [1.78,.82,4.5], clock: [3.6,.65,-4.65], ashtray: [-4.2,1.12,-3.35], telephone: [-2.85,1.2,-3.8], newspapers: [-3.25,.1,7.25], fedora: [-3.7,2,6.5],
 door: [-2.6, 1.35, 7.82], coat: [-3.8, 1.5, 6.5], letters: [-2.3, .05, 7.45],
 desk: [-3.6, .78, -3.02], typewriter: [-3.65, 1.18, -3.65], board: [-5.87, 1.95, -2.3],
 bourbon: [-.66, 1.02, -.5], window: [-2, 2, -4.83],
 record: [-.45, 1.03, 1.1], bed: [3.4, .72, 3.6], nightstand: [1.95, .72, 4.5], lore: [-5.42, 1.45, .2],
 wardrobe: [4.64, 1.45, .78], lockbox: [.62, 1.02, 1.3], study: [0, 1.55, -3.05],
 books: [4.95, 1.5, -3], note: [2.15, .15, -2.4], feather: [2.55, .9, -4.75], circle: [3.15, .08, -3.1], body: [3.2, .25, -4.05],
 kettle: [-5.7, 1.08, 4.1], icebox: [-4.95, 1, 4.24], tub: [.9, .7, 6.75], cabinet: [-1.1, 1.6, 5.6],
};
export function blocked(x: number, z: number, studyOpen: boolean) {
 // the window's sill and glass stand in front of the wall: stop there, so the camera never passes through the glass
 const obstacles = [...walls, ...Object.values(furniture), { x: -2, z: -4.6, w: 2.85, d: .35, h: .95 }, ...bedroomDecor];
 if (!studyOpen) obstacles.push({ x: 0, z: -3.05, w: .2, d: 1.5, h: 3 });
 return obstacles.some(b => Math.abs(x - b.x) < b.w / 2 + PLAYER_RADIUS && Math.abs(z - b.z) < b.d / 2 + PLAYER_RADIUS);
}
export function move(position: [number, number], dx: number, dz: number, studyOpen: boolean): [number, number] {
 let [x, z] = position;
 if (!blocked(x + dx, z, studyOpen)) x += dx;
 if (!blocked(x, z + dz, studyOpen)) z += dz;
 return [x, z];
}
export function roomAt(x: number, z: number) { if (x < -3.6 && z > 2.05 && z < 5) return 'KITCHEN'; return z > 5 ? (x < -1.2 ? 'ENTRY HALL' : 'BATHROOM') : x < 0 ? 'LIVING ROOM' : z < 0 ? 'BACK STUDY' : 'BEDROOM'; }

export const interactionSizes:Record<string,[number,number,number]>={body:[1.7,.5,1.1],door:[1.4,2.6,.2],coat:[.7,1.4,.6],letters:[.45,.15,.45],desk:[1.05,.6,.35],typewriter:[.8,.65,.7],board:[.25,1.6,2.2],bourbon:[.8,.5,.65],chair:[1.4,1.4,1.4],window:[2.7,2.3,.2],record:[.75,.55,1.3],lore:[.3,1.9,1.6],bed:[2.1,.65,3],nightstand:[.6,.25,.6],wardrobe:[.25,2.3,1.3],lockbox:[.6,.4,.8],study:[.25,2.7,1.5],books:[.35,2.4,2.8],note:[.35,.15,.35],feather:[.4,.35,.25],circle:[2.65,.1,2.65],portrait:[.25,.3,.22],clock:[.5,.5,.2],ashtray:[.3,.2,.3],telephone:[.5,.35,.4],newspapers:[.6,.25,.5],fedora:[.5,.25,.5],kettle:[.35,.3,.3],icebox:[.7,1.6,.15],tub:[1.7,.6,.8],cabinet:[.15,.6,.5]};
export const ACCELERATION=6,DECELERATION=9,FAST_WALK=1.85,BOB_HEIGHT=.022;
export function dampVelocity(current:number,target:number,dt:number){return target+(current-target)*Math.exp(-(target===0?DECELERATION:ACCELERATION)*Math.min(dt,.05));}
export function inputVector(keys:Set<string>,touch:[number,number]):[number,number]{const f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))-touch[1];const s=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+touch[0];const length=Math.max(1,Math.hypot(f,s));return[f/length,s/length];}

/** The sealed study door, in the living-room wall. */
export const STUDY_DOOR: [number, number] = [0, -3.05];
/** Close enough to the study door to recite the counter-verse at it, whatever the crosshair is on. */
export function nearStudyDoor(x: number, z: number, radius = 3) { return roomAt(x, z) === 'LIVING ROOM' && Math.hypot(x - STUDY_DOOR[0], z - STUDY_DOOR[1]) <= radius; }
