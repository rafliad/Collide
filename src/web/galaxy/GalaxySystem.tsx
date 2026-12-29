// Adapted from Cosmograph, MIT © 2026 Interspace Venture. See licenses/cosmograph-MIT.txt.
import * as THREE from "three";
const mulberry32 = (a: number) => () => {
  let t = (a += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// Soft radial glow sprite for the stellar halo (canvas, runs in-browser).
let _glowTex: THREE.Texture | null = null;
function glowTexture(): THREE.Texture | null {
  if (_glowTex) return _glowTex;
  if (typeof document === "undefined") return null;
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2,
  );
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,0.7)");
  g.addColorStop(0.4, "rgba(255,244,214,0.28)");
  g.addColorStop(0.75, "rgba(255,238,200,0.06)");
  g.addColorStop(1, "rgba(255,238,200,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  _glowTex = t;
  return t;
}
let _sunSurfaceTex: THREE.Texture | null = null;
function sunSurfaceTexture(): THREE.Texture | null {
  if (_sunSurfaceTex) return _sunSurfaceTex;
  if (typeof document === "undefined") return null;
  const w = 1024;
  const h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const rng = mulberry32(20260624);

  // Bright near-white base so the multiply by per-domain colour stays luminous.
  ctx.fillStyle = "rgb(214,214,214)";
  ctx.fillRect(0, 0, w, h);

  const blob = (x: number, y: number, r: number, col: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // Wrap blobs across the seam so granulation tiles around the sphere.
  const wrapBlob = (x: number, y: number, r: number, col: string) => {
    blob(x, y, r, col);
    if (x < 28) blob(x + w, y, r, col);
    else if (x > w - 28) blob(x - w, y, r, col);
  };

  // Hot granule centres (additive so cells glow brighter than the base).
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 2600; i++) {
    const a = (0.18 + rng() * 0.22).toFixed(3);
    wrapBlob(rng() * w, rng() * h, 4 + rng() * 11, `rgba(255,255,255,${a})`);
  }
  // Darker intergranular network between the cells.
  ctx.globalCompositeOperation = "source-over";
  for (let i = 0; i < 1500; i++) {
    const a = (0.1 + rng() * 0.16).toFixed(3);
    wrapBlob(rng() * w, rng() * h, 2 + rng() * 5, `rgba(0,0,0,${a})`);
  }
  // A handful of sunspots: dark umbra inside a softer penumbra.
  const spots = 4 + Math.floor(rng() * 4);
  for (let s = 0; s < spots; s++) {
    const sx = rng() * w;
    const sy = h * (0.22 + rng() * 0.56);
    const r = 12 + rng() * 24;
    wrapBlob(sx, sy, r * 1.9, "rgba(0,0,0,0.45)");
    wrapBlob(sx, sy, r, "rgba(0,0,0,0.82)");
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  _sunSurfaceTex = t;
  return t;
}
export function Body({radius,color,onPick}:{radius:number,color:string,onPick:()=>void}){
  return <>
    <sprite scale={[radius*7,radius*7,1]} raycast={()=>{}}>
      <spriteMaterial map={glowTexture()} color={color} blending={THREE.AdditiveBlending} transparent depthWrite={false}/>
    </sprite>
    <mesh onClick={e=>{e.stopPropagation();if(e.delta<6)onPick()}}>
      <sphereGeometry args={[radius,32,24]}/>
      <meshStandardMaterial map={sunSurfaceTexture()} color={color} emissive={color} emissiveIntensity={0.48}/>
    </mesh>
  </>
}
import type {Common} from '../model.js'
import type {Report} from '../../core/index.js'
export default function GalaxySystem({report,select}:Common & {report:Report}){
  return report.hotspots.map(({key},i)=><group key={key} position={[(i-1)*190,0,0]}>
    <Body color="#ff9955" radius={40} onPick={()=>select({key})}/>
  </group>)
}
