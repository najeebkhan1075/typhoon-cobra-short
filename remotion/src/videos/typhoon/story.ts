// Typhoon Cobra, Philippine Sea, Dec 1944. Timed to words.json (208 words, 61.409 s).
export const FPS = 30;
export const TOTAL = 1842;
export const D0 = 0.0;
export const PARK: V3 = [150, D0, -150];
export const POND_AT: V3 = [150, D0, -150];
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const EXPLODE = 22.92; // capsizing (kick)
export const PATCH = 15.74; // warnings wrong
export const KETTLE = 37.95; // bathtub analogy
export type Light = "day" | "golden";
export type Crowd = "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 240, light: "day", crowd: "none", tau: (t) => t },
  { id: 2, a: 240, b: 472, light: "day", crowd: "none", tau: (t) => t },
  { id: 3, a: 472, b: 688, light: "day", crowd: "none", tau: (t) => t },
  { id: 4, a: 688, b: 908, light: "day", crowd: "none", tau: (t) => t },
  { id: 5, a: 908, b: 1026, light: "golden", crowd: "none", tau: (t) => t },
  { id: 6, a: 1026, b: 1138, light: "day", crowd: "none", tau: (t) => t },
  { id: 7, a: 1138, b: 1365, light: "golden", crowd: "none", tau: (t) => t },
  { id: 8, a: 1365, b: 1603, light: "golden", crowd: "none", tau: (t) => t },
  { id: 9, a: 1603, b: 1749, light: "day", crowd: "none", tau: (t) => t },
  { id: 10, a: 1749, b: TOTAL, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 2: 8, 5: 8, 7: 8, 8: 8, 10: 8 };
export const FLASH_AT = 240;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera (bridge grammar: glides 18-40 f, creeping holds, rolls) ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });


const S1a=(f:number)=>dolly([36,20,82],[0,6,0],pushK(f,0,0.002),{fov:47});
const S1b=(f:number)=>dolly([26,16,68],[-2,6,0],pushK(f,120,0.0018,0.004,28),{fov:44,roll:-0.04});
const S2a=(f:number)=>dolly([-24,14,58],[0,4,10],pushK(f,908,0.002),{fov:45});
const S2b=(f:number)=>dolly([24,14,56],[0,4,10],pushK(f,970,0.002),{fov:43,roll:0.035});
const S3a=(f:number)=>dolly([30,18,74],[0,6,0],pushK(f,472,0.0018),{fov:45});
const S3b=(f:number)=>dolly([-26,15,66],[0,6,0],pushK(f,580,0.002),{fov:43,roll:-0.04});
const S4a=(f:number)=>dolly([34,20,84],[0,6,0],pushK(f,688,0.002),{fov:43});
const S4b=(f:number)=>dolly([-34,20,84],[0,6,0],pushK(f,800,0.002),{fov:45,roll:0.035});
const S5a=(f:number)=>dolly([40,26,98],[0,6,0],pushK(f,240,0.0016),{fov:46});
const S5b=(f:number)=>dolly([32,21,84],[0,6,0],pushK(f,360,0.0016,0.003,24),{fov:44,roll:-0.035});
const S6a=(f:number)=>dolly([-26,15,60],[0,4,8],pushK(f,1603,0.002),{fov:45});
const S6b=(f:number)=>dolly([26,15,58],[0,4,8],pushK(f,1680,0.002),{fov:43,roll:0.035});
const S7a=(f:number)=>dolly([POND_AT[0]-9,6,POND_AT[2]-13],[POND_AT[0],1.3,POND_AT[2]+4],pushK(f,1138,0.0016),{fov:42});
const S7b=(f:number)=>dolly([POND_AT[0]+9,6,POND_AT[2]-13],[POND_AT[0],1.3,POND_AT[2]+4],pushK(f,1250,0.0016),{fov:42,roll:0.035});
const S8a=(f:number)=>dolly([13,6,32],[0,2,-10],pushK(f,1365,0.0016),{fov:44});
const S8b=(f:number)=>dolly([-11,5.5,30],[0,2,-10],pushK(f,1480,0.0016),{fov:42,roll:-0.035});
const S9a=(f:number)=>dolly([-17,8,34],[0,1.5,0],pushK(f,1603,0.002),{fov:43});
const S9b=(f:number)=>dolly([17,8,32],[0,1.5,0],pushK(f,1680,0.002),{fov:42,roll:0.035});
const S10a=(f:number)=>zoom([28,16,74],[0,4,-4],46,pushK(f,1749,0.0016));
const S10b=(f:number)=>dolly([20,12,60],[0,4,-4],pushK(f,1790,0.0016),{fov:42,roll:-0.035});
const CAMS: Record<number, Key[]> = {
 1:[{f:0,s:S1a},{f:120,dur:28,s:S1b}],2:[{f:240,s:S5a},{f:360,dur:28,s:S5b}],
 3:[{f:472,s:S3a},{f:580,dur:28,s:S3b}],4:[{f:688,s:S4a},{f:800,dur:24,s:S4b}],
 5:[{f:908,s:S2a},{f:970,dur:24,s:S2b}],6:[{f:1026,s:S1b},{f:1080,dur:24,s:S1a}],
 7:[{f:1138,s:S7a},{f:1250,dur:28,s:S7b}],8:[{f:1365,s:S8a},{f:1480,dur:26,s:S8b}],
 9:[{f:1603,s:S6a},{f:1680,dur:28,s:S6b}],10:[{f:1749,s:S10a},{f:1790,dur:24,s:S10b}],
};

const KICKS: [number, number][] = [[EXPLODE, 1.0]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
 {f:0,cInf:0},{f:240,cInf:0},{f:472,cInf:6,focus:()=>[0,6,-6]},{f:688,cInf:0},
 {f:908,cInf:8,focus:()=>[0,5,0]},{f:1026,cInf:6,focus:()=>[0,6,0]},
 {f:1138,cInf:10,focus:()=>[POND_AT[0],1.6,POND_AT[2]+4]},
 {f:1365,cInf:8,focus:()=>[0,3,-10]},{f:1603,cInf:0},{f:1749,cInf:0},
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
