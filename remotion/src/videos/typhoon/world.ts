// Tybee Island, Georgia, 1958: beach town + lighthouse, Wassaw Sound, a B-47
// with its Mark 15 hydrogen bomb, an F-86 collision, the jettison + splash,
// sinking into silt, search boats/divers/blimp, keys-in-pond analogy, callback.
// update(id, f, camera) poses everything for shot `id` at frame f (pure).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, house, prop, Kit, kitClone } from "./build";
import { beam, rep, ctex, planksHD, grassHD, cloudHD, facadeHD, roofHD, water } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import {
  FPS, D0, SHOTS, POND_AT, camAt, smooth, clamp01,
  FOREGROUND, ShotDef, EXPLODE, clamp01 as clamp01b,
} from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: -55, el: 10 }, 2: { az: 150 }, 3: { az: 155 }, 4: { az: 150 },
  5: { az: -50, el: 9 }, 6: { az: -55, el: 11 }, 7: { az: 145 }, 8: { az: -55, el: 10 },
  9: { az: 140 }, 10: { az: -55, el: 10 },
};

function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private fighter = new THREE.Group();
  private boats: THREE.Group[] = [];
  private blimp = new THREE.Group();
  private sea: THREE.Mesh;
  private uwBack: THREE.Mesh;
  private siltBed: THREE.Group = new THREE.Group();
  private bomber = new THREE.Group();
  private bomb = new THREE.Group();
  private bayDoors: THREE.Mesh[] = [];
  private warnLight: THREE.Mesh;
  private moon=new THREE.Group(); private earth=new THREE.Group(); private capsule=new THREE.Group();
  private rocket=new THREE.Group(); private flame:THREE.Mesh|null=null; private torts:THREE.Group[]=[];
  private bowl=new THREE.Group(); private ball:THREE.Mesh|null=null; private chute=new THREE.Group();
  private stars=new THREE.Group(); private lettuce=new THREE.Group();
  private boat=new THREE.Group(); private wheels:THREE.Group[]=[]; private fire=new THREE.Group();
  private steamPuffs:THREE.Mesh[]=[]; private boiler=new THREE.Group(); private kettle=new THREE.Group();
  private kettleLid:THREE.Mesh|null=null; private kettleSteam:THREE.Mesh[]=[]; private memorial=new THREE.Group();
  private inquiry=new THREE.Group(); private smoke:THREE.Mesh[]=[]; private cargo=new THREE.Group(); private goldBars:THREE.Mesh[]=[]; private cottonRain:THREE.Mesh[]=[];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    // ---- sky + light (same rig/look as the template) ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- materials ----
    const grass = lam("grassHD", () => ({ map: grassHD() }));
    const dirt = lam("dirtRoad", () => ({ color: "#b08a5e" }));
    const soil = lam("gardenSoil", () => ({ color: "#7a5638" }));
    const wood = lam("wood", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const cream = lam("farmCream", () => ({ color: "#f2e3c2" }));
    const white = lam("paintWhite", () => ({ color: "#f7f2e4" }));
    const roofM = lam("farmRoof", () => ({ map: rep(roofHD("#a34a3a"), 3, 2) }));
    const facade = lam("farmFacade", () => ({ map: facadeHD("farm", 11, 4.6, { wall: "#f2e3c2", shutter: "#3e7d86", door: true }) }));
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#aeb6bd", specular: "#d8dde2", shininess: 45 }), 0.15);
    const steelDark = twoTone(new THREE.MeshPhongMaterial({ color: "#6e767e", specular: "#a8b0b8", shininess: 40 }), 0.15);
    const olive = lam("bombOlive", () => ({ color: "#75824f" }));
    const yellow = lam("bombBand", () => ({ color: "#e8b93a" }));
    const glass = twoTone(new THREE.MeshPhongMaterial({ color: "#7fb6c9", specular: "#ffffff", shininess: 80 }), 0.1);
    const craterM = lam("craterSoil", () => ({ color: "#6e4e30" }));
    const craterIn = lam("craterInner", () => ({ color: "#4e3620" }));

    // ---- ground: sand beach, sea, town, lighthouse, pond lawn ----
    const sand = lam("beachSand", () => ({ color: "#2e6b8a" }));
    const sandWet = lam("wetSand", () => ({ color: "#3a7d9c" }));
    const marsh = lam("marshGrass", () => ({ color: "#2a6484" }));
    const b = new Batch();
    b.add(quadUp(-900, 900, -900, 900, 450, 450, -0.6), lam("deepSea", () => ({ color: "#2a6484" })));
    b.add(quadUp(-220, 220, -18, -12, 60, 2, 0.0), sand);                    // mud bank
    b.add(quadUp(-220, 220, -13, -11.5, 60, 1, 0.02), sandWet);                  // wet band
    b.add(quadUp(-220, 220, -70, -14, 60, 10, 0.01), lam("townGrass", () => ({ color: "#35748f" })));
    b.add(quadUp(-220, 220, 58, 120, 60, 8, -0.1), marsh);                    // far marsh shore
    b.add(quadUp(POND_AT[0] - 30, POND_AT[0] + 30, POND_AT[2] - 30, POND_AT[2] + 30, 15, 15, 0.01), lam("parkGrass", () => ({ color: "#86b364" })));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", POND_AT[0] + Math.cos(a) * 17, 0, POND_AT[2] + Math.sin(a) * 15, 7 + (i % 4));
    }
    for (const dx of [-8, -4.5, 5.5, 9]) prop(b, kit, "hedge", POND_AT[0] + dx, 0, POND_AT[2] + 11.5, 1.5);
    for (let i = 0; i < 16; i++)
      prop(b, kit, ["flower_redA", "flower_yellowA", "flower_purpleA"][i % 3], POND_AT[0] - 7 + (i % 8) * 2, 0, POND_AT[2] + 8.6 + Math.floor(i / 8) * 1.4, 0.55);
    b.build(R);
    // sea (Wassaw Sound): translucent so the sinking bomb reads in cutaway shots
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 260),
      new THREE.MeshLambertMaterial({ color: "#2f7fa3", transparent: false, opacity: 1 }));
    this.sea.rotation.x = -Math.PI / 2;
    this.sea.position.set(0, -0.25, 30);
    this.sea.receiveShadow = true;
    R.add(this.sea);
    // silt bed under the sound + mud mounds (bomb sleeps here)
    {
      const S = this.siltBed;
      const bed = mesh(new THREE.PlaneGeometry(120, 60), lam("silt", () => ({ color: "#6e6248" })), 0, -10.5, 42);
      bed.rotation.x = -Math.PI / 2; S.add(bed);
      for (let i = 0; i < 26; i++) {
        const x = -40 + ((i * 67) % 800) / 10, z = 20 + ((i * 43) % 380) / 10;
        if (false) continue;
        const mound = mesh(new THREE.SphereGeometry(1.2 + ((i * 29) % 40) / 22, 10, 7), lam("siltDark", () => ({ color: "#6e5a3e" })), x, -10.6, z);
        mound.scale.y = 0.38; S.add(mound);
      }
      // seaweed tufts
      for (let i = 0; i < 20; i++) {
        const x = -34 + ((i * 53) % 720) / 10, z = 22 + ((i * 31) % 340) / 10;
        const weed = mesh(new THREE.ConeGeometry(0.28, 2.8, 6), lam("seaweed", () => ({ color: "#2e6b4a" })), x, -9.2, z);
        weed.rotation.z = ((i * 17) % 40) / 100 - 0.2; S.add(weed);
      }
      // underwater backdrop so cutaway shots read as below the surface, not sky
      const back = new THREE.Mesh(new THREE.PlaneGeometry(220, 30),
        new THREE.MeshBasicMaterial({ color: "#2e6b7a", fog: false }));
      back.position.set(0, 0, 58); this.uwBack = back; back.rotation.y = Math.PI;
      back.layers.set(NOINK);
      S.add(back);
      R.add(S);
    }
    // lighthouse (Tybee light: black/white bands)
    {
      const L = new THREE.Group(); L.position.set(-78, 0, -30);
      for (let i = 0; i < 5; i++) {
        const seg = mesh(new THREE.CylinderGeometry(2.5 - i * 0.22, 2.72 - i * 0.22, 3.6, 18),
          i % 2 ? lam("lhBlack", () => ({ color: "#2c2c34" })) : white, 0, 1.8 + i * 3.6, 0);
        L.add(seg);
      }
      L.add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.9, 14), glass, 0, 19.4, 0));
      const cap = mesh(new THREE.ConeGeometry(2.1, 1.8, 14), lam("lhCap", () => ({ color: "#2c2c34" })), 0, 21.2, 0);
      L.add(cap);
      L.add(mesh(boxGeo(V(-2.6, 0, -2.2), V(2.6, 3.2, 2.2), 0), cream, 4.6, 0, 0));
      L.visible=false; R.add(L);
    }
    // beach umbrellas + towels
    for (const [x, z, col] of [[-10, 4, "#e2453c"], [8, 2, "#3e7d86"], [16, 9, "#e8b93a"], [-18, 9, "#7b5ac9"]] as const) {
      const U = new THREE.Group(); U.position.set(x, 0, z); U.rotation.z = 0.14; U.visible=false;
      U.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), wood, 0, 1.3, 0));
      U.add(mesh(new THREE.ConeGeometry(1.9, 0.7, 12), lam("umb" + col, () => ({ color: col })), 0, 2.7, 0));
      R.add(U);
      const towel = mesh(boxGeo(V(-0.8, 0, -1.6), V(0.8, 0.05, 1.6), 0), lam("towel" + col, () => ({ color: col })), x + 1.8, 0.03, z + 0.6);
      towel.rotation.y = 0.4; towel.visible=false; R.add(towel);
    }
    // analogy pond: murky disc + muddy rim + reeds
    {
      const pondM = mesh(new THREE.CircleGeometry(3.9, 30), lam("pondWater", () => ({ color: "#7fb069" })), POND_AT[0], 0.3, POND_AT[2]);
      pondM.rotation.x = -Math.PI / 2; pondM.visible=false; R.add(pondM);
      const rim = mesh(new THREE.TorusGeometry(3.9, 0.45, 8, 32), lam("pondMud", () => ({ color: "#7a5c38" })), POND_AT[0], 0.22, POND_AT[2]);
      rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1, 0.5); rim.visible=false; R.add(rim);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const reed = mesh(new THREE.ConeGeometry(0.16, 1.5, 6), lam("reed", () => ({ color: "#5e8c46" })),
          POND_AT[0] + Math.cos(a) * 4.4, 0.75, POND_AT[2] + Math.sin(a) * 4.4);
        reed.rotation.z = Math.cos(a) * 0.16; reed.visible=false; R.add(reed);
      }
    }
    // search boats (two) with cabin + mast
    for (const [x, z, yaw] of [[-8, 30, 0.35], [20, 40, -0.3]] as const) {
      const Bt = new THREE.Group(); Bt.position.set(x, 0, z); Bt.rotation.y = yaw;
      const hull = mesh(boxGeo(V(-4.4, -0.7, -1.5), V(4.4, 0.8, 1.5), 0), lam("hullGrey", () => ({ color: "#7e8894" })));
      const bow = mesh(new THREE.ConeGeometry(1.5, 3, 4), lam("hullGrey", () => ({ color: "#7e8894" })), 5.6, 0.05, 0);
      bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.set(1, 1, 0.55);
      const cabin = mesh(boxGeo(V(-2.6, 0.8, -1.15), V(0.4, 2.5, 1.15), 0), white);
      const win = mesh(boxGeo(V(-2.45, 1.7, -1.2), V(0.25, 2.3, 1.2), 0), glass);
      const mast = mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.6, 6), wood, 1.8, 3, 0);
      Bt.add(hull, bow, cabin, win, mast);
      Bt.visible = false;
      this.boats.push(Bt); R.add(Bt);
    }
    // search blimp
    {
      const Bl = this.blimp;
      const env = mesh(new THREE.CapsuleGeometry(2.6, 8, 8, 18), lam("blimpSilver", () => ({ color: "#c8ccd2" })));
      env.rotation.z = Math.PI / 2; Bl.add(env);
      const stripe = mesh(new THREE.CylinderGeometry(2.66, 2.66, 1.2, 18, 1, true), lam("usafBlue", () => ({ color: "#2c4a7c" })), -1.5, 0, 0);
      stripe.rotation.z = Math.PI / 2; Bl.add(stripe);
      for (let i = 0; i < 4; i++) {
        const fin = mesh(boxGeo(V(-1.4, 0, -0.08), V(0.8, 2.0, 0.08), 0), lam("blimpSilver", () => ({ color: "#c8ccd2" })), -6.4, 0.5, 0);
        fin.rotation.x = (i * Math.PI) / 2; Bl.add(fin);
      }
      Bl.add(mesh(boxGeo(V(-1.8, -3.6, -0.9), V(1.8, -2.5, 0.9), 0), steelDark));
      Bl.position.set(-14, 24, 44);
      Bl.visible = false;
      R.add(Bl);
    }
    // ---- B-47 Stratojet ----
    {
      const B = this.bomber;
      const fus = mesh(new THREE.CylinderGeometry(1.55, 1.25, 26, 20), steel);
      fus.rotation.z = Math.PI / 2; B.add(fus);
      const nose = mesh(new THREE.SphereGeometry(1.55, 20, 14), steel, 13, 0, 0); nose.scale.set(1.5, 1, 1); B.add(nose);
      const canopy = mesh(new THREE.SphereGeometry(1.05, 18, 12), glass, 11.4, 1.05, 0); canopy.scale.set(1.9, 0.8, 0.95); B.add(canopy);
      const tailCone = mesh(new THREE.CylinderGeometry(1.25, 0.35, 6, 16), steel, -15.5, 0.35, 0);
      tailCone.rotation.z = Math.PI / 2 - 0.12; B.add(tailCone);
      const wing = mesh(boxGeo(V(-3.4, -0.16, -11), V(3.4, 0.16, 11), 0), steel, 0.5, 1.15, 0);
      B.add(wing);
      for (const sgn of [-1, 1]) {
        const tip = mesh(boxGeo(V(-2.2, -0.13, 0), V(2.2, 0.13, 5), 0), steel, -2.6, 1.3, sgn * 12.5);
        tip.rotation.y = sgn * 0.5; B.add(tip);
        for (const [pz, px] of [[4, 2.6], [7.5, 0.6], [10.5, -1.6]] as const) {
          const pod = mesh(new THREE.CylinderGeometry(0.62, 0.55, 4.6, 14), steelDark, px, 0.1, sgn * pz);
          pod.rotation.z = Math.PI / 2; B.add(pod);
          const intake = mesh(new THREE.CircleGeometry(0.5, 14), lam("intake", () => ({ color: "#22262c" })), px + 2.32, 0.1, sgn * pz);
          intake.rotation.y = Math.PI / 2; B.add(intake);
        }
      }
      const fin = mesh(boxGeo(V(-3.2, 0, -0.16), V(1.6, 4.6, 0.16), 0), steel, -16.5, 1.2, 0);
      fin.rotation.z = 0.35; B.add(fin);
      const stab = mesh(boxGeo(V(-1.5, -0.12, -5.5), V(1.5, 0.12, 5.5), 0), steel, -17.5, 3.4, 0);
      B.add(stab);
      const stripe = mesh(new THREE.CylinderGeometry(1.58, 1.58, 1.1, 20, 1, true), lam("usafBlue", () => ({ color: "#2c4a7c" })), -8, 0, 0);
      stripe.rotation.z = Math.PI / 2; B.add(stripe);
      for (const sgn of [-1, 1]) {
        const door = mesh(boxGeo(V(-3.6, -0.08, 0), V(3.6, 0.08, 1.5), 0), steelDark, 1, -1.5, sgn * 0.75);
        B.add(door); this.bayDoors.push(door);
      }
      this.warnLight = mesh(new THREE.SphereGeometry(0.34, 12, 10),
        new THREE.MeshBasicMaterial({ color: "#ff3b30" }), 9.2, 1.9, -1.2);
      this.warnLight.visible = false;
      B.add(this.warnLight);
      B.position.set(-26, 30, 0);
      R.add(B);
    }
    // ---- F-86 Sabre fighter ----
    {
      const F = this.fighter;
      const fus = mesh(new THREE.CylinderGeometry(0.95, 0.7, 11, 16), steel);
      fus.rotation.z = Math.PI / 2; F.add(fus);
      const nose = mesh(new THREE.SphereGeometry(0.95, 16, 12), steel, 5.5, 0, 0); nose.scale.set(1.2, 1, 1); F.add(nose);
      const intake = mesh(new THREE.CircleGeometry(0.62, 16), lam("intake", () => ({ color: "#22262c" })), 6.55, 0, 0);
      intake.rotation.y = Math.PI / 2; F.add(intake);
      const canopy = mesh(new THREE.SphereGeometry(0.72, 16, 12), glass, 3.4, 0.75, 0); canopy.scale.set(1.8, 0.8, 0.9); F.add(canopy);
      const wing = mesh(boxGeo(V(-2.0, -0.12, -5.6), V(2.0, 0.12, 5.6), 0), steel, -0.4, -0.25, 0);
      F.add(wing);
      const fin = mesh(boxGeo(V(-2.0, 0, -0.12), V(0.9, 2.7, 0.12), 0), lam("sabreRed", () => ({ color: "#c0353a" })), -5.2, 0.6, 0);
      fin.rotation.z = 0.4; F.add(fin);
      const stab = mesh(boxGeo(V(-1.0, -0.1, -3.2), V(1.0, 0.1, 3.2), 0), steel, -5.6, 1.6, 0);
      F.add(stab);
      F.visible = false;
      R.add(F);
    }
    // ---- Mark 15 bomb ----
    {
      const M = this.bomb;
      const body = mesh(new THREE.CapsuleGeometry(1.05, 3.4, 8, 18), olive);
      body.rotation.z = Math.PI / 2; M.add(body);
      const band = mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.7, 18, 1, true), yellow, 1.4, 0, 0);
      band.rotation.z = Math.PI / 2; M.add(band);
      for (let i = 0; i < 4; i++) {
        const fin = mesh(boxGeo(V(-1.1, 0, -0.07), V(0.5, 1.5, 0.07), 0), olive, -2.9, 0.4, 0);
        fin.rotation.x = (i * Math.PI) / 2; M.add(fin);
      }
      R.add(M);
    }

    // ---- Zond 5 props ----
    {
      const moonM=new THREE.MeshBasicMaterial({color:"#e9e4d8"}); const craterM2=new THREE.MeshBasicMaterial({color:"#c9c2b2"});
      const mm=mesh(new THREE.SphereGeometry(11,28,20),moonM); this.moon.add(mm);
      for(const [x,y,r] of [[-4,3,2.2],[3,5,1.6],[5,-2,2.6],[-2,-5,1.8],[0,0,1.2]] as const){
        const c=mesh(new THREE.CircleGeometry(r,18),craterM2,x,y,10.4); this.moon.add(c);
      }
      R.add(this.moon);
      const em=mesh(new THREE.SphereGeometry(6,24,18),new THREE.MeshBasicMaterial({color:"#3e7fd2"})); this.earth.add(em);
      for(const [x,y,r] of [[-2,1.5,2],[2.5,-1,1.7],[0.5,3,1.3]] as const){
        const c=mesh(new THREE.CircleGeometry(r,16),new THREE.MeshBasicMaterial({color:"#5e9b4a"}),x,y,5.7); this.earth.add(c);
      }
      R.add(this.earth);
      // capsule: sphere + cone + antenna + window
      const capBody=mesh(new THREE.SphereGeometry(2.6,24,18),steel); this.capsule.add(capBody);
      const capTop=mesh(new THREE.CylinderGeometry(1.1,2.0,2.2,18),steelDark,0,2.8,0); this.capsule.add(capTop);
      const win2=mesh(new THREE.CircleGeometry(0.75,18),glass,0,0.7,2.55); this.capsule.add(win2);
      const ant=mesh(new THREE.CylinderGeometry(0.06,0.06,3.4,6),steelDark,1.8,3.6,0); ant.rotation.z=-0.5; this.capsule.add(ant);
      const dish=mesh(new THREE.ConeGeometry(1.1,0.7,16),white,2.7,5.1,0); dish.rotation.z=-0.9; this.capsule.add(dish);
      const band2=mesh(new THREE.CylinderGeometry(2.64,2.64,0.8,24,1,true),lam("sovRed",()=>({color:"#c0353a"})),0,-1.2,0); this.capsule.add(band2);
      R.add(this.capsule);
      // parachute
      const canopy2=mesh(new THREE.SphereGeometry(4.2,20,10,0,Math.PI*2,0,Math.PI/2),lam("chuteOrange",()=>({color:"#e8732c"})),0,5.5,0);
      canopy2.scale.y=0.55; this.chute.add(canopy2);
      for(const a of [0,1.57,3.14,4.71]){const line=mesh(new THREE.CylinderGeometry(0.04,0.04,5.6,4),steelDark,Math.cos(a)*2,2.8,Math.sin(a)*2);line.rotation.z=Math.cos(a)*0.65;line.rotation.x=-Math.sin(a)*0.65;this.chute.add(line);}
      this.chute.visible=false; R.add(this.chute);
      // Proton rocket
      const core=mesh(new THREE.CylinderGeometry(1.7,1.9,26,18),white,0,13,0); this.rocket.add(core);
      const nose2=mesh(new THREE.ConeGeometry(1.7,5,18),lam("sovRed",()=>({color:"#c0353a"})),0,28.5,0); this.rocket.add(nose2);
      for(let i=0;i<6;i++){const a=i/6*Math.PI*2;const bst=mesh(new THREE.CylinderGeometry(0.85,1.0,13,12),steel,Math.cos(a)*2.6,6.5,Math.sin(a)*2.6);this.rocket.add(bst);
        const tip=mesh(new THREE.ConeGeometry(0.85,2.4,12),steelDark,Math.cos(a)*2.6,14.2,Math.sin(a)*2.6);this.rocket.add(tip);}
      const stripe2=mesh(new THREE.CylinderGeometry(1.74,1.74,2.2,18,1,true),lam("sovRed",()=>({color:"#c0353a"})),0,20,0); this.rocket.add(stripe2);
      this.flame=mesh(new THREE.ConeGeometry(2.4,9,16),new THREE.MeshBasicMaterial({color:"#ffb03a"}),0,-4.5,0);
      this.flame.rotation.x=Math.PI; this.flame.visible=false; this.rocket.add(this.flame);
      // launch tower
      const tower=mesh(boxGeo(V(-0.4,0,-0.4),V(0.4,24,0.4),0),steelDark,5.5,12,0); this.rocket.add(tower);
      for(let i=0;i<5;i++){const arm=mesh(boxGeo(V(0,-0.18,-0.18),V(4.2,0.18,0.18),0),steelDark,1.2,4+i*5,0);this.rocket.add(arm);}
      R.add(this.rocket);
      // tortoises x2
      for(let k=0;k<2;k++){
        const T=new THREE.Group();
        const shell=mesh(new THREE.SphereGeometry(1.35,20,14),lam("shell"+k,()=>({color:k?"#7d8c46":"#8c9a52"})),0,0.75,0);
        shell.scale.set(1.25,0.62,1); T.add(shell);
        const rim2=mesh(new THREE.TorusGeometry(1.32,0.22,8,22),lam("shellRim",()=>({color:"#c9b078"})),0,0.55,0);
        rim2.rotation.x=Math.PI/2; rim2.scale.set(1.25,1,0.6); T.add(rim2);
        for(const [x,z,r] of [[-0.6,0,0.5],[0.5,0.4,0.42],[0.4,-0.5,0.42]] as const){
          const spot=mesh(new THREE.CircleGeometry(r,12),lam("shellSpot",()=>({color:"#5e6b34"})),x,1.52,z); spot.rotation.x=-Math.PI/2; T.add(spot);
        }
        const head=mesh(new THREE.SphereGeometry(0.48,14,10),lam("tortSkin",()=>({color:"#a8b878"})),1.85,0.65,0); T.add(head);
        for(const dz of [-0.22,0.22]){const eye=mesh(new THREE.SphereGeometry(0.09,8,8),lam("eyeBlk",()=>({color:"#1c1c22"})),2.22,0.85,dz);T.add(eye);}
        for(const [x,z] of [[-1.1,-0.95],[-1.1,0.95],[1.05,-0.95],[1.05,0.95]] as const){
          const leg=mesh(new THREE.CylinderGeometry(0.3,0.36,0.7,10),lam("tortSkin",()=>({color:"#a8b878"})),x,0.35,z); T.add(leg);
        }
        this.torts.push(T); R.add(T);
      }
      // lettuce pile
      for(let i=0;i<7;i++){const leaf=mesh(new THREE.SphereGeometry(0.55,10,8),lam("lettuce",()=>({color:"#7fc24e"})),((i*37)%10)/5-1,0.3,((i*53)%10)/5-1);leaf.scale.y=0.45;this.lettuce.add(leaf);}
      this.lettuce.visible=false; R.add(this.lettuce);
      // bowl analogy at PARK
      this.bowl.position.set(POND_AT[0],0,POND_AT[2]+7);
      const bowlM=mesh(new THREE.CylinderGeometry(3.6,1.6,1.7,26,1,true),lam("bowlBlue",()=>({color:"#dfeaf4"})),0,1.15,0);
      (bowlM.material as THREE.Material).side=THREE.DoubleSide; this.bowl.add(bowlM);
      const bowlIn=mesh(new THREE.CircleGeometry(3.55,26),lam("bowlIn",()=>({color:"#bfe3f2"})),0,1.95,0); bowlIn.rotation.x=-Math.PI/2; this.bowl.add(bowlIn);
      const base=mesh(new THREE.CylinderGeometry(1.7,1.9,0.4,20),lam("bowlBlue",()=>({color:"#dfeaf4"})),0,0.2,0); this.bowl.add(base);
      this.ball=mesh(new THREE.SphereGeometry(0.62,16,12),lam("ballRed",()=>({color:"#ffffff"})),0,2.4,0); this.bowl.add(this.ball);
      this.bowl.visible=false; R.add(this.bowl);
      // stars
      for(let i=0;i<90;i++){
        const a=(i*137.5)%360*Math.PI/180, y=18+((i*53)%70), d=260+((i*31)%120);
        const st=mesh(new THREE.SphereGeometry(0.7,6,6),new THREE.MeshBasicMaterial({color:"#ffffff"}),Math.cos(a)*d,y,Math.sin(a)*d);
        st.castShadow=false; this.stars.add(st);
      }
      R.add(this.stars);
    }

    // ---- Eastland steamboat ----
    {
      const B=this.boat;
      const hullM=lam("eastHull",()=>({color:"#46525e"}));
      const whiteM=lam("eastWhite",()=>({color:"#8a97a3"}));
      const trimM=lam("eastTrim",()=>({color:"#5a6a76"}));
      const deckM=lam("eastDeck",()=>({map:planksHD()}));
      const darkM=lam("eastDark",()=>({color:"#2c2c34"}));
      const hull=mesh(boxGeo(V(-21,-1.2,-4.2),V(17,2.6,4.2),0),hullM); B.add(hull);
      const bow=mesh(new THREE.ConeGeometry(4.2,9,4),hullM,21.5,0.7,0);
      bow.rotation.z=-Math.PI/2; bow.rotation.y=Math.PI/4; bow.scale.set(1,1,0.62); B.add(bow);
      const stern=mesh(boxGeo(V(-23,-0.6,-3.6),V(-21,2.6,3.6),0),hullM); B.add(stern);
      // decks + cabins
      const deck1=mesh(boxGeo(V(-20,2.6,-4.6),V(18,3.05,4.6),0),deckM); B.add(deck1);
      const cab1=mesh(boxGeo(V(-18,3.05,-3.4),V(14,5.5,3.4),0),whiteM); B.add(cab1);
      const win1=mesh(boxGeo(V(-17.6,4.15,3.4),V(13.6,5.05,3.52),0),glass); B.add(win1);
      const win1b=mesh(boxGeo(V(-17.6,4.15,-3.52),V(13.6,5.05,-3.4),0),glass); B.add(win1b);
      const deck2=mesh(boxGeo(V(-19,5.5,-4.3),V(16,5.9,4.3),0),deckM); B.add(deck2);
      const cab2=mesh(boxGeo(V(-16,5.9,-2.9),V(11,8.1,2.9),0),whiteM); B.add(cab2);
      const win2=mesh(boxGeo(V(-15.6,6.9,2.9),V(10.6,7.7,3.02),0),glass); B.add(win2);
      const deck3=mesh(boxGeo(V(-17.5,8.1,-3.9),V(14,8.45,3.9),0),deckM); B.add(deck3);
      const pilot=mesh(boxGeo(V(8,8.45,-2),V(13,11,2),0),whiteM); B.add(pilot);
      const pilotWin=mesh(boxGeo(V(8.4,9.7,2),V(12.6,10.6,2.12),0),glass); B.add(pilotWin);
      const pilotRoof=mesh(boxGeo(V(7.6,11,-2.4),V(13.4,11.35,2.4),0),trimM); B.add(pilotRoof);
      // twin stacks with crowns
      for(const dz of [-2.3,2.3]){
        const stack=mesh(new THREE.CylinderGeometry(0.95,1.15,10.5,16),darkM,4.5,12.5,dz); B.add(stack);
        const crown=mesh(new THREE.CylinderGeometry(1.45,1.05,1.5,16,1,true),darkM,4.5,18.2,dz); B.add(crown);
        const band=mesh(new THREE.CylinderGeometry(1.02,1.02,0.8,16,1,true),trimM,4.5,16.4,dz); B.add(band);
      }
      // paddle wheels + housings
      for(const dz of [-5.4,5.4]){
        
        const W=new THREE.Group(); W.position.set(-3,3.4,dz+(dz>0?0.85:-0.85));
        const rim=mesh(new THREE.TorusGeometry(3.1,0.28,8,24),trimM); W.add(rim);
        for(let i=0;i<8;i++){const sp=mesh(boxGeo(V(-3.1,-0.22,-0.18),V(3.1,0.22,0.18),0),wood); sp.rotation.z=i*Math.PI/8; W.add(sp);}
        const hub=mesh(new THREE.CylinderGeometry(0.55,0.55,0.7,12),darkM); hub.rotation.x=Math.PI/2; W.add(hub);
        this.wheels.push(W); B.add(W);
      }
      // rails on hurricane deck
      for(let x=-17;x<=13.5;x+=2.2){
        B.add(mesh(new THREE.CylinderGeometry(0.06,0.06,1.05,6),darkM,x,8.95,3.8));
        B.add(mesh(new THREE.CylinderGeometry(0.06,0.06,1.05,6),darkM,x,8.95,-3.8));
      }
      B.add(mesh(boxGeo(V(-17.5,9.42,3.74),V(14,9.55,3.86),0),darkM));
      B.add(mesh(boxGeo(V(-17.5,9.42,-3.86),V(14,9.55,-3.74),0),darkM));
      // many lifeboats + rafts piled on top deck (1915 Seamen's Act)
      for(const lz of [-2.2,2.2]) for(let li=0;li<5;li++){
        const lb=new THREE.Group(); lb.position.set(-14+li*6.4,9.0,lz);
        lb.add(mesh(boxGeo(V(-2.7,-0.35,-0.9),V(2.7,0.45,0.9),0),whiteM));
        lb.add(mesh(boxGeo(V(-2.7,0.45,-0.9),V(2.7,0.62,0.9),0),trimM));
        const lbBow=mesh(new THREE.ConeGeometry(0.9,1.6,4),whiteM,3.4,0.05,0);
        lbBow.rotation.z=-Math.PI/2; lbBow.rotation.y=Math.PI/4; lbBow.scale.set(1,1,0.55); lb.add(lbBow);
        B.add(lb);
        const raft=mesh(boxGeo(V(-2.2,0,-0.8),V(2.2,0.35,0.8),0),lam("raftWood",()=>({color:"#7a8894"})),-14+li*6.4,10.15,lz);
        B.add(raft);
      }
      // flag staff + plain ensign (no text)
      B.add(mesh(new THREE.CylinderGeometry(0.07,0.07,6,6),wood,-19,11,0));
      const flag=mesh(boxGeo(V(0,-0.75,-0.04),V(2.6,0.75,0.04),0),lam("ensign",()=>({color:"#2c4a7c"})),-19,13.2,0);
      B.add(flag);
      B.traverse(o=>{o.frustumCulled=false;});
      R.add(B);
      // fire cones + steam/smoke puffs (posed in update)
      for(let i=0;i<19;i++){
        const cone=mesh(new THREE.ConeGeometry(0.85+((i*37)%10)/14,6.5+((i*53)%10)/1.7,9),
          new THREE.MeshBasicMaterial({color:i%3===0?"#ff6a1c":i%2?"#ff8a2c":"#ffc23a"}),-15+i*1.65,11.5,((i*29)%5)-2);
        cone.castShadow=false; this.fire.add(cone);
      }
      this.fire.visible=false; R.add(this.fire);
      for(let i=0;i<14;i++){
        const puff=mesh(new THREE.SphereGeometry(1.6+((i*41)%10)/5,12,10),
          new THREE.MeshBasicMaterial({color:"#f4f1ea",transparent:true,opacity:0.5}),0,14,0);
        puff.castShadow=false; puff.visible=false; this.steamPuffs.push(puff); R.add(puff);
      }
      for(let i=0;i<10;i++){
        const sm=mesh(new THREE.SphereGeometry(2+((i*31)%10)/4,12,10),
          new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:0.26}),0,16,0);
        sm.castShadow=false; sm.visible=false; sm.layers.set(NOINK); this.smoke.push(sm); R.add(sm);
      }
    }

    // ---- Richard Montgomery cargo: cotton bales, oil barrels, shell crates, gold crates ----
    {
      const G=this.cargo;
      const cottonM=lam("cottonBale",()=>({color:"#f2ead8"}));
      const strapM=lam("baleStrap",()=>({color:"#8c6a4a"}));
      const oilM=lam("oilBarrel",()=>({color:"#3d5a6b"}));
      const crateM=lam("shellCrate",()=>({color:"#7d8c46"}));
      const goldM=new THREE.MeshBasicMaterial({color:"#f2c14e"});
      for(let i=0;i<14;i++){
        const x=-15+(i%7)*4.6, y=9.0+Math.floor(i/7)*1.5, z=(i%2?2.1:-2.1);
        G.add(mesh(boxGeo(V(-1.9,-0.65,-1.1),V(1.9,0.65,1.1),0),cottonM,x,y,z));
        G.add(mesh(boxGeo(V(-0.18,-0.68,-1.14),V(0.18,0.68,1.14),0),strapM,x,y,z));
      }
      for(let i=0;i<8;i++){
        const x=-13+i*3.8;
        G.add(mesh(new THREE.CylinderGeometry(0.75,0.75,1.9,14),oilM,x,9.0,-3.3));
        G.add(mesh(boxGeo(V(-1.1,-0.7,-0.9),V(1.1,0.7,0.9),0),crateM,x+1.6,9.0,3.3));
      }
      for(let i=0;i<5;i++){
        G.add(mesh(boxGeo(V(-1.0,-0.55,-0.8),V(1.0,0.55,0.8),0),lam("goldCrate",()=>({color:"#a97c50"})),-8+i*4.2,11.2,0));
        G.add(mesh(boxGeo(V(-0.85,0.55,-0.3),V(0.85,0.95,0.3),0),goldM,-8+i*4.2,11.2,0));
      }
      G.traverse(o=>{o.frustumCulled=false;});
      this.boat.add(G);
      // falling gold bars + burning cotton (posed in update, world space)
      for(let i=0;i<26;i++){
        const bar=mesh(boxGeo(V(-0.85,-0.22,-0.32),V(0.85,0.22,0.32),0),goldM,0,20,0);
        bar.castShadow=false; bar.visible=false; this.goldBars.push(bar); R.add(bar);
      }
      for(let i=0;i<20;i++){
        const bale=mesh(boxGeo(V(-1.1,-0.5,-0.7),V(1.1,0.5,0.7),0),
          new THREE.MeshBasicMaterial({color:"#ffffff"}),0,20,0);
        bale.castShadow=false; bale.visible=false; bale.layers.set(NOINK); this.cottonRain.push(bale); R.add(bale);
      }
    }
    // ---- boiler close-up group (shot 4, on dock at z=8) ----
    {
      const G=this.boiler; G.position.set(0,0,8);
      const iron=twoTone(new THREE.MeshPhongMaterial({color:"#6e767e",specular:"#a8b0b8",shininess:40}),0.15);
      const ironD=lam("boilerDark",()=>({color:"#3d444c"}));
      for(const dz of [-2.6,0,2.6]){
        const cyl=mesh(new THREE.CylinderGeometry(1.45,1.45,10,20),iron,0,1.9,dz);
        cyl.rotation.z=Math.PI/2; G.add(cyl);
        const cap=mesh(new THREE.SphereGeometry(1.45,18,12),ironD,5,1.9,dz); cap.scale.x=0.45; G.add(cap);
        for(const bx of [-3.6,-1.2,1.2,3.6]){
          const band=mesh(new THREE.TorusGeometry(1.47,0.09,8,24),ironD,bx,1.9,dz);
          band.rotation.y=Math.PI/2; G.add(band);
        }
      }
      // patch plate + rivets on front boiler
      const patch=mesh(boxGeo(V(-1.7,-1.05,0),V(1.7,1.05,0.16),0),lam("patchPlate",()=>({color:"#9aa2ab"})),0.4,1.95,4.02);
      G.add(patch);
      for(let i=0;i<8;i++){
        const riv=mesh(new THREE.SphereGeometry(0.13,8,8),ironD,-1.1+(i%4)*1.0,1.25+Math.floor(i/4)*1.4,4.2);
        G.add(riv);
      }
      // steam leak jet origin marker pipes + gauge
      const pipe=mesh(new THREE.CylinderGeometry(0.28,0.28,3.2,10),iron,3.8,4.4,0); G.add(pipe);
      const gauge=mesh(new THREE.CylinderGeometry(0.62,0.62,0.22,18),lam("gaugeFace",()=>({color:"#f7f2e4"})),3.8,6.2,0.4);
      gauge.rotation.x=Math.PI/2.4; G.add(gauge);
      const needle=mesh(boxGeo(V(-0.05,0,0),V(0.05,0.5,0.06),0),lam("needleRed",()=>({color:"#c0353a"})),3.8,6.25,0.72);
      needle.rotation.z=-0.9; G.add(needle);
      // brick base
      G.add(mesh(boxGeo(V(-5.6,0,-4.4),V(5.6,0.75,4.4),0),lam("boilerBrick",()=>({color:"#9a5a48"}))));
      G.visible=false; R.add(G);
    }
    // ---- bookcase analogy (park): every book on the TOP shelf, then it tips ----
    {
      const G=this.kettle; G.position.set(POND_AT[0],0,POND_AT[2]+4); G.rotation.y=Math.PI;
      const frameM=lam("caseWood",()=>({map:planksHD()}));
      const darkW=lam("caseDark",()=>({color:"#6e4e30"}));
      // narrow bookcase: sides, back, 4 shelves (pivot at base for tipping)
      for(const sx of [-2.2,2.2]) G.add(mesh(boxGeo(V(sx-0.16,0,-0.75),V(sx+0.16,7.2,0.75),0),frameM));
      G.add(mesh(boxGeo(V(-2.36,0,-0.92),V(2.36,7.2,-0.72),0),darkW));
      G.add(mesh(boxGeo(V(-2.36,7.05,-0.85),V(2.36,7.35,0.85),0),frameM));
      G.add(mesh(boxGeo(V(-2.36,-0.05,-0.85),V(2.36,0.28,0.85),0),frameM));
      const shelfY=[1.9,3.7,5.5];
      for(const y of shelfY) G.add(mesh(boxGeo(V(-2.2,y,-0.72),V(2.2,y+0.18,0.72),0),frameM));
      // books: ALL on top shelf (5.68..), lower shelves empty; a few leaning
      const cols=["#f2ead8","#e8dcc2","#f7f2e4","#e8b93a","#f2ead8","#d9c9a8","#f2ead8","#e8732c"];
      let bx2=-1.95;
      for(let i=0;i<13;i++){
        const w=0.26+((i*37)%10)/38, h=1.05+((i*53)%10)/16;
        const bk=mesh(boxGeo(V(-w/2,0,-0.5),V(w/2,h,0.5),0),new THREE.MeshBasicMaterial({color:cols[i%8]}),bx2+w/2,5.68,0);
        if(i>=11) bk.rotation.z=-0.38;
        G.add(bk); bx2+=w+0.045;
      }
      // second row stacked flat on top of the case
      for(let i=0;i<4;i++){
        const bk=mesh(boxGeo(V(-0.85,0,-0.55),V(0.85,0.3,0.55),0),new THREE.MeshBasicMaterial({color:cols[(i+3)%8]}),-0.9+i*0.55,7.35+i*0.31,0);
        bk.rotation.y=(i-1.5)*0.16; G.add(bk);
      }
      // one lonely book on the bottom shelf for contrast
      G.add(mesh(boxGeo(V(-0.16,0,-0.5),V(0.16,1.1,0.5),0),lam("bookLow",()=>({color:"#8a8494"})),-1.7,0.28,0));
      for(let i=0;i<8;i++){
        const puff=mesh(new THREE.SphereGeometry(0.42,10,8),
          new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:0.8}),0,8,0);
        puff.castShadow=false; puff.visible=false; this.kettleSteam.push(puff); G.add(puff);
      }
      G.visible=false; R.add(G);
    }
    // ---- memorial wreath + flowers (bank) ----
    {
      const G=this.memorial; G.position.set(0,0,-10);
      const wreath=mesh(new THREE.TorusGeometry(1.35,0.34,10,26),lam("wreathGreen",()=>({color:"#3f6b3a"})),0,1.7,0);
      G.add(wreath);
      const cols=["#e2453c","#f4f1ea","#e8b93a","#c25a7a"];
      for(let i=0;i<16;i++){
        const a=i/16*Math.PI*2;
        G.add(mesh(new THREE.SphereGeometry(0.24,10,8),lam("memFl"+(i%4),()=>({color:cols[i%4]})),
          Math.cos(a)*1.35,1.7+Math.sin(a)*1.35,0.34));
      }
      G.add(mesh(new THREE.CylinderGeometry(0.09,0.09,1.6,8),wood,0,0.55,-0.2));
      G.add(mesh(boxGeo(V(-9,-0.35,-3.4),V(9,0.05,3.4),0),lam("memDeck",()=>({color:"#6e7a86"})),0,0,0));
      for(let i=0;i<12;i++){
        G.add(mesh(new THREE.SphereGeometry(0.3,10,8),lam("memFl"+(i%4),()=>({color:cols[i%4]})),
          -3.4+i*0.62,0.32,0.9+((i*29)%3)*0.35));
      }
      G.visible=false; R.add(G);
    }
    // ---- deck platform (shots 5/9: captains / Tabberer rescue) ----
    {
      const G=this.inquiry; G.position.set(0,0,16);
      G.add(mesh(boxGeo(V(-16,-0.5,-3.6),V(16,0.1,3.6),0),lam("deckGrey",()=>({color:"#5a6a76"}))));
      G.add(mesh(boxGeo(V(-16,0.1,3.3),V(16,0.85,3.55),0),lam("deckRail",()=>({color:"#46525e"}))));
      const mast2=mesh(new THREE.CylinderGeometry(0.14,0.2,7,8),wood,11,3.5,-1); mast2.rotation.z=0.5; G.add(mast2);
      G.visible=false; R.add(G);
    }
    // ---- inquiry table (unused) ----
    {
      const G=new THREE.Group(); G.position.set(0,-60,-14);
      G.add(mesh(boxGeo(V(-4.2,1.0,-1.3),V(4.2,1.24,1.3),0),lam("inqTable",()=>({map:planksHD()}))));
      for(const [lx,lz] of [[-3.8,-1],[3.8,-1],[-3.8,1],[3.8,1]] as const)
        G.add(mesh(boxGeo(V(lx-0.14,0,lz-0.14),V(lx+0.14,1.0,lz+0.14),0),wood));
      for(let i=0;i<5;i++){
        const paper=mesh(boxGeo(V(-0.85,0,-0.6),V(0.85,0.05,0.6),0),lam("paperW",()=>({color:"#f7f2e4"})),-2.8+i*1.45,1.3,((i*37)%3-1)*0.3);
        paper.rotation.y=(i-2)*0.22; G.add(paper);
      }
      G.visible=false; R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- story state ----
    this.bomber.visible=false; this.fighter.visible=false; this.bomb.visible=false; this.blimp.visible=false;
    this.siltBed.visible=false; this.uwBack.visible=false;
    this.moon.visible=false; this.earth.visible=false; this.capsule.visible=false;
    this.rocket.visible=false; this.chute.visible=false;
    this.lettuce.visible=false; this.stars.visible=false;
    this.torts.forEach(T=>T.visible=false);
    const bx=0;
    // Typhoon Cobra: grey destroyer rolling on a blue sea, rain streaks,
    // spray/wave crests, fleet boats, bathtub analogy, memorial, Tabberer.
    const rollAmp: Record<number, number> = {1:0.34,2:0.06,3:0.48,4:0.85,5:0.16,6:0.52,9:0.10};
    this.boat.visible=[1,2,3,4,5,6].includes(id);
    this.boat.rotation.set(Math.sin(t*0.85)*(rollAmp[id]??0.1),0,Math.sin(t*0.5)*0.02);
    this.boat.position.set(0,(id===4?-2.2:0)+Math.sin(t*0.85+1.2)*(id===2?0.25:0.9),0);
    this.cargo.visible=false;
    for(const W of this.wheels) W.visible=false;
    this.fire.visible=false;
    const storm=[1,3,4,6].includes(id);
    const stormK=id===1?smooth(tau/3):id===3?smooth((tau-15.74)/3):1;
    this.smoke.forEach((sm,i)=>{
      sm.visible=storm&&stormK>0.05;
      if(sm.visible){const u=((t*0.22+i/10)%1);
        sm.position.set(-42+u*84,0.9+((i*37)%4),i%2?10+((i*29)%8):-20+((i*29)%8));
        const s2=(id===4?1.3:1.0)*stormK*(0.7+u*0.8);sm.scale.set(s2*2.2,s2*0.42,s2);}
    });
    this.goldBars.forEach((bar)=>{bar.visible=false;});
    this.cottonRain.forEach((bale,i)=>{
      bale.visible=storm&&stormK>0.05;
      if(bale.visible){const u=((t*0.9+i/20)%1);
        bale.position.set(-36+u*72,3+((i*41)%120)/10,-6+((i*31)%30));
        bale.rotation.set(0,0,0.55);bale.scale.set(2.6*stormK,0.11,0.11);}
    });
    this.bowl.visible=(id===7); this.bowl.scale.setScalar(0.55);
    if(this.ball)this.ball.visible=false;
    this.steamPuffs.forEach((puff)=>{puff.visible=false;});
    this.boiler.visible=false;
    this.kettle.visible=false; this.kettle.rotation.z=0; this.kettle.position.y=0;
    this.boats.forEach((bt,i)=>{
      if(id===2){bt.visible=true;bt.scale.setScalar(2.0);bt.position.set(i?-30:32,Math.sin(t*0.8+i*2)*0.4,16+i*14);bt.rotation.set(Math.sin(t*0.8+i)*0.05,i?0.4:-0.35,0);}
      else if(id===4&&i===1){bt.visible=true;bt.scale.setScalar(3.2);bt.position.set(38,0.5,34);bt.rotation.set(Math.sin(t*0.7)*0.18,-0.4,0);}
      else if(id===7&&i===1){bt.visible=true;bt.scale.setScalar(0.27);const calm=smooth((tau-40.35)/2.5);
        bt.position.set(POND_AT[0]+Math.sin(t*1.6)*(1-calm*0.7)*0.8,1.25,POND_AT[2]+7);
        bt.rotation.set(Math.sin(t*2.1)*(0.5-calm*0.38),0.3,0);}
      else if(id===9&&i===0){bt.visible=true;bt.scale.setScalar(1.9);bt.position.set(-6,Math.sin(t*0.8)*0.35,8);bt.rotation.set(Math.sin(t*0.8)*0.1,0.25,0);}
      else bt.visible=false;
    });
    this.memorial.visible=(id===8||id===10); this.memorial.scale.setScalar(1.7);
    this.inquiry.visible=(id===5||id===9);
    (this.sea.material as THREE.MeshLambertMaterial).color.set(id===8||id===10?"#3a86a8":"#2f7fa3");

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, bx);
    splashFx(tau, st); sparkFx(tau, st, bx);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
