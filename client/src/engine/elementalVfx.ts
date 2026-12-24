import * as THREE from 'three';
import { makeCanvasTex, toonGradientMap } from './textures';

export type ElementalKind = 'water' | 'fire' | 'ice' | 'lightning' | 'gold' | 'rainbow' | 'boss';

export interface ElementStyle {
  outerHex: number;
  innerHex: number;
  sparkHex: number;
  secondarySparkHex: number | null;
  decalHex: number;
  decalOpacity: number;
  lightHex: number;
  idleParticleHex: number;
  idleParticleGravity: number;
}

export const ELEMENT_STYLES: Record<ElementalKind, ElementStyle> = {
  water: {
    outerHex: 0x0ea5e9,
    innerHex: 0xffffff,
    sparkHex: 0x38bdf8,
    secondarySparkHex: 0xffffff,
    decalHex: 0x0ea5e9,
    decalOpacity: 0.3,
    lightHex: 0x38bdf8,
    idleParticleHex: 0xbae6fd,
    idleParticleGravity: 6.5,
  },
  fire: {
    outerHex: 0xf97316,
    innerHex: 0xfef08a,
    sparkHex: 0xfb923c,
    secondarySparkHex: 0xef4444,
    decalHex: 0x451a03,
    decalOpacity: 0.34,
    lightHex: 0xf97316,
    idleParticleHex: 0xfef08a,
    idleParticleGravity: 8.5,
  },
  ice: {
    outerHex: 0x38bdf8,
    innerHex: 0xf0f9ff,
    sparkHex: 0x7dd3fc,
    secondarySparkHex: 0xffffff,
    decalHex: 0xbae6fd,
    decalOpacity: 0.38,
    lightHex: 0x7dd3fc,
    idleParticleHex: 0xe0f2fe,
    idleParticleGravity: 1.5,
  },
  lightning: {
    outerHex: 0x6366f1,
    innerHex: 0x67e8f9,
    sparkHex: 0x38bdf8,
    secondarySparkHex: 0xa855f7,
    decalHex: 0x312e81,
    decalOpacity: 0.32,
    lightHex: 0x818cf8,
    idleParticleHex: 0x67e8f9,
    idleParticleGravity: 2.0,
  },
  gold: {
    outerHex: 0xf59e0b,
    innerHex: 0xfef9c3,
    sparkHex: 0xfacc15,
    secondarySparkHex: 0xffffff,
    decalHex: 0xeab308,
    decalOpacity: 0.28,
    lightHex: 0xfacc15,
    idleParticleHex: 0xfef08a,
    idleParticleGravity: -1.5,
  },
  rainbow: {
    outerHex: 0xec4899,
    innerHex: 0xffffff,
    sparkHex: 0xf472b6,
    secondarySparkHex: 0x38bdf8,
    decalHex: 0xc084fc,
    decalOpacity: 0.26,
    lightHex: 0xe879f9,
    idleParticleHex: 0xfde047,
    idleParticleGravity: 2.5,
  },
  boss: {
    outerHex: 0xdc2626,
    innerHex: 0xfda4af,
    sparkHex: 0xf43f5e,
    secondarySparkHex: 0x7f1d1d,
    decalHex: 0x450a0a,
    decalOpacity: 0.4,
    lightHex: 0xef4444,
    idleParticleHex: 0xf87171,
    idleParticleGravity: 7.0,
  },
};

export function normalizeElement(raw?: string): ElementalKind {
  switch (raw) {
    case 'water':
    case 'blue':
      return 'water';
    case 'fire':
    case 'default':
    case 'orange':
      return 'fire';
    case 'ice':
    case 'emerald':
      return 'ice';
    case 'lightning':
    case 'purple':
      return 'lightning';
    case 'gold':
    case 'rainbow':
    case 'boss':
      return raw;
    default:
      return 'water';
  }
}

export interface BombView {
  grp: THREE.Group;
  body: THREE.Group;
  sphere: THREE.Object3D;
  mat: THREE.MeshStandardMaterial | null;
  rings: THREE.Object3D[];
  skin: ElementalKind;
  sparkT: number;
}

// ============================================================================
// 1. 3D TOY / BRAWL STARS ELEMENTAL BLAST MATERIALS (Cohesive with 3D Chibi World!)
// ============================================================================

// Glossy Water & Fluffy Foam materials
const MAT_WATER_MAIN = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0284c7,
  emissiveIntensity: 0.22,
  roughness: 0.08,
  metalness: 0.06,
  transparent: true,
  opacity: 0.88,
});
const MAT_WATER_DEEP = new THREE.MeshStandardMaterial({
  color: 0x0ea5e9,
  emissive: 0x0369a1,
  emissiveIntensity: 0.2,
  roughness: 0.1,
  metalness: 0.05,
  transparent: true,
  opacity: 0.92,
});
const MAT_WATER_FOAM = new THREE.MeshToonMaterial({
  color: 0xf8fafc,
  emissive: 0xe0f2fe,
  emissiveIntensity: 0.35,
  gradientMap: toonGradientMap,
});

// Brawl Stars 3-Tone Cel-Shaded Fire Cloud materials (Yellow Core -> Orange Mid -> Red Rim!)
const MAT_FIRE_HOT = new THREE.MeshToonMaterial({
  color: 0xfef08a,
  emissive: 0xfde047,
  emissiveIntensity: 0.65,
  gradientMap: toonGradientMap,
});
const MAT_FIRE_MID = new THREE.MeshToonMaterial({
  color: 0xf97316,
  emissive: 0xea580c,
  emissiveIntensity: 0.45,
  gradientMap: toonGradientMap,
});
const MAT_FIRE_OUT = new THREE.MeshToonMaterial({
  color: 0xdc2626,
  emissive: 0x991b1b,
  emissiveIntensity: 0.3,
  gradientMap: toonGradientMap,
});

// Boss Magma Cloud materials
const MAT_BOSS_HOT = new THREE.MeshToonMaterial({ color: 0xfecdd3, emissive: 0xf43f5e, emissiveIntensity: 0.65, gradientMap: toonGradientMap });
const MAT_BOSS_MID = new THREE.MeshToonMaterial({ color: 0xe11d48, emissive: 0xbe123c, emissiveIntensity: 0.45, gradientMap: toonGradientMap });
const MAT_BOSS_OUT = new THREE.MeshToonMaterial({ color: 0x7f1d1d, emissive: 0x450a0a, emissiveIntensity: 0.3, gradientMap: toonGradientMap });

// Glossy Crystal Ice & Soft Snow Cloud materials
const MAT_ICE_CRYSTAL = new THREE.MeshStandardMaterial({
  color: 0x7dd3fc,
  emissive: 0x0ea5e9,
  emissiveIntensity: 0.25,
  roughness: 0.08,
  metalness: 0.18,
  flatShading: true,
  transparent: true,
  opacity: 0.9,
});
const MAT_ICE_GLINT = new THREE.MeshStandardMaterial({
  color: 0xf0f9ff,
  emissive: 0xbae6fd,
  emissiveIntensity: 0.38,
  roughness: 0.06,
  metalness: 0.2,
  flatShading: true,
});

// Electric 3D Plasma & Neon Bolt materials
const MAT_BOLT_CORE = new THREE.MeshBasicMaterial({ color: 0xffffff });
const MAT_BOLT_CYAN = new THREE.MeshToonMaterial({ color: 0x38bdf8, emissive: 0x22d3ee, emissiveIntensity: 0.75, gradientMap: toonGradientMap });
const MAT_BOLT_INDIGO = new THREE.MeshToonMaterial({ color: 0x6366f1, emissive: 0x4338ca, emissiveIntensity: 0.45, gradientMap: toonGradientMap, transparent: true, opacity: 0.85 });

// Gold & Rainbow 3D Toy Cloud materials
const MAT_GOLD_HOT = new THREE.MeshToonMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 0.6, gradientMap: toonGradientMap });
const MAT_GOLD_MID = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.3, roughness: 0.2, metalness: 0.6 });
const MAT_RAINBOW_A = new THREE.MeshToonMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.35, gradientMap: toonGradientMap });
const MAT_RAINBOW_B = new THREE.MeshToonMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, gradientMap: toonGradientMap });

export function updateElementalBlastTextures(now: number, _dt: number) {
  MAT_RAINBOW_A.color.setHSL((now * 0.002) % 1, 0.9, 0.58);
  MAT_RAINBOW_A.emissive.setHSL((now * 0.002) % 1, 0.9, 0.35);
  MAT_RAINBOW_B.color.setHSL((now * 0.002 + 0.35) % 1, 0.9, 0.58);
  MAT_RAINBOW_B.emissive.setHSL((now * 0.002 + 0.35) % 1, 0.9, 0.35);
}

// Shared 3D Blast Geometries (Smooth, chunky, toy-like!)
const GEO_PUFF = new THREE.SphereGeometry(0.32, 14, 12);
const GEO_PUFF_SM = new THREE.SphereGeometry(0.18, 10, 8);
const GEO_WATER_BRIDGE = new THREE.CapsuleGeometry(0.24, 0.54, 6, 12);
const GEO_ICE_SHARD_LG = new THREE.ConeGeometry(0.22, 0.86, 5);
const GEO_ICE_SHARD_SM = new THREE.ConeGeometry(0.14, 0.54, 5);
const GEO_BOLT_ROD = new THREE.CylinderGeometry(0.055, 0.055, 0.44, 6);
const GEO_STAR_3D = new THREE.OctahedronGeometry(0.22, 0);

// ============================================================================
// 2. STYLIZED TOY-BOX 3D BOMBS
// ============================================================================

function makeStylizedBombTex(topCol: string, midCol: string, botCol: string, emblem?: string, emblemCol = '#ffffff'): THREE.CanvasTexture {
  return makeCanvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, topCol);
    g.addColorStop(0.55, midCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, s * 0.44, s, s * 0.12);

    if (emblem) {
      ctx.fillStyle = emblemCol;
      ctx.font = 'bold 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emblem, s * 0.25, s * 0.52);
      ctx.fillText(emblem, s * 0.75, s * 0.52);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(s * 0.3, s * 0.22, 26, 12, -0.2, 0, Math.PI * 2);
    ctx.ellipse(s * 0.8, s * 0.22, 26, 12, -0.2, 0, Math.PI * 2);
    ctx.fill();
  });
}

const TEX_BOMB_WATER = makeStylizedBombTex('#7dd3fc', '#0ea5e9', '#0369a1', '🫧', '#e0f2fe');
const TEX_BOMB_FIRE  = makeStylizedBombTex('#475569', '#1e293b', '#0f172a', '🔥', '#fb923c');
const TEX_BOMB_ICE   = makeStylizedBombTex('#f0f9ff', '#38bdf8', '#0284c7', '❄', '#ffffff');
const TEX_BOMB_BOLT  = makeStylizedBombTex('#818cf8', '#4338ca', '#1e1b4b', '⚡', '#fde047');
const TEX_BOMB_GOLD  = makeStylizedBombTex('#fef08a', '#f59e0b', '#b45309', '★', '#ffffff');
const TEX_BOMB_BOSS  = makeStylizedBombTex('#ef4444', '#991b1b', '#450a0a', '☠', '#fecdd3');

const GEO_BOMB_PLUMP = new THREE.SphereGeometry(0.41, 22, 16);
const GEO_WATER_KNOT = new THREE.ConeGeometry(0.12, 0.16, 12);
const GEO_WATER_FRILL = new THREE.CylinderGeometry(0.08, 0.17, 0.08, 12);
const GEO_SPEC_SHINE = new THREE.SphereGeometry(0.1, 10, 8);
const GEO_BASE_RING = new THREE.RingGeometry(0.36, 0.45, 24);
const GEO_FUSE_COLLAR = new THREE.CylinderGeometry(0.14, 0.17, 0.13, 12);
const GEO_FUSE_CORD = new THREE.TorusGeometry(0.12, 0.03, 6, 12, Math.PI * 0.85);
const GEO_SPARK_STAR = new THREE.OctahedronGeometry(0.12, 0);
const GEO_ORBIT_RING = new THREE.TorusGeometry(0.49, 0.032, 8, 24);
const GEO_ICE_SHARD = new THREE.ConeGeometry(0.11, 0.3, 5);
const GEO_CROWN_RING = new THREE.CylinderGeometry(0.22, 0.18, 0.16, 8);

export function createElementalBomb3D(
  b: any,
  wx: number,
  wz: number,
  _matWallCap: THREE.Material,
  matBombShadow: THREE.Material,
): BombView {
  const grp = new THREE.Group();
  const body = new THREE.Group();
  const sk = normalizeElement(b.sk);
  const rings: THREE.Object3D[] = [];
  let mat: THREE.MeshStandardMaterial | null = null;
  const bombRoot = new THREE.Group();

  const auraColor = b.pr ? 0xc084fc : ELEMENT_STYLES[sk].outerHex;
  const baseRing = new THREE.Mesh(
    GEO_BASE_RING,
    new THREE.MeshBasicMaterial({ color: auraColor, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }),
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.025;
  grp.add(baseRing);

  if (sk === 'water') {
    mat = new THREE.MeshStandardMaterial({ map: TEX_BOMB_WATER, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.94 });
    const sp = new THREE.Mesh(GEO_BOMB_PLUMP, mat);
    sp.position.y = 0.39; sp.scale.set(1.04, 0.94, 1.04); sp.castShadow = true;
    const knotMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25 });
    const frill = new THREE.Mesh(GEO_WATER_FRILL, knotMat); frill.position.y = 0.78;
    const knot = new THREE.Mesh(GEO_WATER_KNOT, knotMat); knot.position.y = 0.85; knot.rotation.x = Math.PI;
    const shine = new THREE.Mesh(GEO_SPEC_SHINE, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    shine.position.set(-0.16, 0.56, 0.22); shine.scale.set(1.1, 0.7, 0.5);
    bombRoot.add(sp, frill, knot, shine);
  } else if (sk === 'ice') {
    mat = new THREE.MeshStandardMaterial({ map: TEX_BOMB_ICE, roughness: 0.14, metalness: 0.12, transparent: true, opacity: 0.95 });
    const sp = new THREE.Mesh(GEO_BOMB_PLUMP, mat); sp.position.y = 0.4; sp.castShadow = true;
    const shardMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.35, roughness: 0.1 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const sh = new THREE.Mesh(GEO_ICE_SHARD, shardMat);
      sh.position.set(Math.cos(a) * 0.12, 0.84, Math.sin(a) * 0.12);
      sh.rotation.set(Math.sin(a) * 0.28, a, -Math.cos(a) * 0.28);
      bombRoot.add(sh);
    }
    const ring = new THREE.Mesh(GEO_ORBIT_RING, new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.85 }));
    ring.position.y = 0.42; ring.rotation.x = Math.PI / 2.3;
    rings.push(ring);
    bombRoot.add(sp, ring);
  } else if (sk === 'lightning') {
    mat = new THREE.MeshStandardMaterial({ map: TEX_BOMB_BOLT, emissive: 0x312e81, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.3 });
    const sp = new THREE.Mesh(GEO_BOMB_PLUMP, mat); sp.position.y = 0.42; sp.castShadow = true;
    const r1 = new THREE.Mesh(GEO_ORBIT_RING, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    r1.position.y = 0.42; r1.rotation.set(Math.PI / 3, 0, 0.3);
    const r2 = new THREE.Mesh(GEO_ORBIT_RING, new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    r2.position.y = 0.42; r2.rotation.set(-Math.PI / 3, 0.5, -0.3);
    rings.push(r1, r2);
    bombRoot.add(sp, r1, r2);
  } else if (sk === 'gold') {
    mat = new THREE.MeshStandardMaterial({ map: TEX_BOMB_GOLD, emissive: 0x854d0e, emissiveIntensity: 0.25, roughness: 0.18, metalness: 0.65 });
    const sp = new THREE.Mesh(GEO_BOMB_PLUMP, mat); sp.position.y = 0.4; sp.castShadow = true;
    const crown = new THREE.Mesh(GEO_CROWN_RING, new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.7, roughness: 0.2 }));
    crown.position.y = 0.84;
    rings.push(crown);
    bombRoot.add(sp, crown);
  } else if (sk === 'rainbow') {
    mat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.14, metalness: 0.1 });
    const sp = new THREE.Mesh(GEO_BOMB_PLUMP, mat); sp.position.y = 0.39; sp.scale.set(1.04, 0.94, 1.04); sp.castShadow = true;
    const frill = new THREE.Mesh(GEO_WATER_FRILL, mat); frill.position.y = 0.78;
    const shine = new THREE.Mesh(GEO_SPEC_SHINE, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    shine.position.set(-0.16, 0.56, 0.22); shine.scale.set(1.1, 0.7, 0.5);
    bombRoot.add(sp, frill, shine);
  } else {
    mat = new THREE.MeshStandardMaterial({
      map: sk === 'boss' ? TEX_BOMB_BOSS : TEX_BOMB_FIRE,
      emissive: sk === 'boss' ? 0x7f1d1d : 0x3b1206,
      emissiveIntensity: sk === 'boss' ? 0.65 : 0.25,
      roughness: 0.35, metalness: 0.28,
    });
    const sp = new THREE.Mesh(GEO_BOMB_PLUMP, mat); sp.position.y = 0.39; sp.castShadow = true;
    const collar = new THREE.Mesh(GEO_FUSE_COLLAR, new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.6 }));
    collar.position.y = 0.78;
    const cord = new THREE.Mesh(GEO_FUSE_CORD, new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.85 }));
    cord.position.set(0.11, 0.85, 0);
    const spark = new THREE.Mesh(GEO_SPARK_STAR, new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    spark.position.set(0.22, 0.92, 0);
    rings.push(spark);
    bombRoot.add(sp, collar, cord, spark);
  }

  body.add(bombRoot);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), matBombShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  grp.add(body, shadow);
  grp.position.set(wx, 0, wz);

  return { grp, body, sphere: bombRoot, mat, rings, skin: sk, sparkT: 0 };
}

// ============================================================================
// 3. 3D TOY / BRAWL STARS ELEMENTAL BLAST CLUSTERS
//    (Glossy 3D Water Bubbles, Toon Fire Clouds, Faceted Ice Crystals, 3D Neon Bolts!)
// ============================================================================

function addPuff(
  grp: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  scale: number,
  phase: number,
  surgeX = 0,
  surgeZ = 0,
  rise = 0.14,
) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.setScalar(scale);
  m.userData = { isPuff: true, bx: x, by: y, bz: z, bs: scale, phase, sx: surgeX, sz: surgeZ, rise };
  grp.add(m);
  return m;
}

export function createDirectionalBlastMesh(el: ElementalKind, mask: number): THREE.Group {
  const grp = new THREE.Group();

  const hasL = (mask & 1) !== 0;
  const hasR = (mask & 2) !== 0;
  const hasU = (mask & 4) !== 0;
  const hasD = (mask & 8) !== 0;
  const count = (hasL ? 1 : 0) + (hasR ? 1 : 0) + (hasU ? 1 : 0) + (hasD ? 1 : 0);
  const isTip = count === 1;
  const isCenter = count === 0 || count >= 3 || ((hasL || hasR) && (hasU || hasD));
  const tipDirX = isTip ? (hasL ? 1 : (hasR ? -1 : 0)) : 0;
  const tipDirZ = isTip ? (hasU ? 1 : (hasD ? -1 : 0)) : 0;
  grp.userData.tipDirX = tipDirX;
  grp.userData.tipDirZ = tipDirZ;

  // Direction along this tile for orienting bridges & clusters
  const isHoriz = (hasL || hasR) && !(hasU || hasD);
  const isVert = (hasU || hasD) && !(hasL || hasR);

  if (el === 'water') {
    // 🫧 Glossy 3D Water Stream + Plump White Foam Bubbles!
    if (isHoriz || isVert) {
      const bridge = new THREE.Mesh(GEO_WATER_BRIDGE, MAT_WATER_MAIN);
      bridge.position.y = 0.34;
      if (isHoriz) bridge.rotation.z = Math.PI / 2;
      else bridge.rotation.x = Math.PI / 2;
      bridge.userData = { isPuff: true, bx: 0, by: 0.34, bz: 0, bs: 1.0, phase: 0.2, sx: tipDirX * 0.12, sz: tipDirZ * 0.12, rise: 0.04 };
      grp.add(bridge);
    }

    // Fluffy white foam & aqua bubble puffs dancing along the stream!
    addPuff(grp, GEO_PUFF, MAT_WATER_DEEP, 0, 0.38, 0, isCenter ? 1.45 : 1.05, 0, tipDirX * 0.18, tipDirZ * 0.18, 0.12);
    addPuff(grp, GEO_PUFF_SM, MAT_WATER_FOAM, 0.26, 0.52, 0.2, 1.05, 1.1, tipDirX * 0.26, tipDirZ * 0.26, 0.24);
    addPuff(grp, GEO_PUFF_SM, MAT_WATER_FOAM, -0.24, 0.44, -0.22, 0.95, 2.3, tipDirX * 0.22, tipDirZ * 0.22, 0.22);
    addPuff(grp, GEO_PUFF_SM, MAT_WATER_MAIN, -0.22, 0.3, 0.24, 1.1, 3.4, tipDirX * 0.18, tipDirZ * 0.18, 0.16);

    if (isCenter) {
      // Big bubbly water splash crown at the center!
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        addPuff(grp, GEO_PUFF_SM, MAT_WATER_FOAM, Math.cos(a) * 0.36, 0.56, Math.sin(a) * 0.36, 1.25, k * 1.4, Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.26);
      }
    } else if (isTip) {
      // Crashing 3D wave tip: extra foam bubbles surge forward past the tip!
      addPuff(grp, GEO_PUFF, MAT_WATER_FOAM, tipDirX * 0.22, 0.46, tipDirZ * 0.22, 0.92, 0.6, tipDirX * 0.36, tipDirZ * 0.36, 0.22);
      addPuff(grp, GEO_PUFF_SM, MAT_WATER_MAIN, tipDirX * 0.3 + tipDirZ * 0.2, 0.36, tipDirZ * 0.3 + tipDirX * 0.2, 1.05, 1.8, tipDirX * 0.42, tipDirZ * 0.42, 0.28);
      addPuff(grp, GEO_PUFF_SM, MAT_WATER_FOAM, tipDirX * 0.3 - tipDirZ * 0.2, 0.42, tipDirZ * 0.3 - tipDirX * 0.2, 0.9, 2.7, tipDirX * 0.4, tipDirZ * 0.4, 0.3);
    }
  } else if (el === 'fire' || el === 'boss') {
    // 🔥 Brawl Stars 3-Tone Cel-Shaded 3D Billowing Fire Clouds!
    const mHot = el === 'boss' ? MAT_BOSS_HOT : MAT_FIRE_HOT;
    const mMid = el === 'boss' ? MAT_BOSS_MID : MAT_FIRE_MID;
    const mOut = el === 'boss' ? MAT_BOSS_OUT : MAT_FIRE_OUT;

    addPuff(grp, GEO_PUFF, mHot, 0, 0.46, 0, isCenter ? 1.38 : 1.02, 0, tipDirX * 0.16, tipDirZ * 0.16, 0.22);
    addPuff(grp, GEO_PUFF, mMid, 0.24, 0.36, 0.18, isCenter ? 1.15 : 0.9, 1.0, tipDirX * 0.24, tipDirZ * 0.24, 0.26);
    addPuff(grp, GEO_PUFF, mMid, -0.24, 0.38, -0.18, isCenter ? 1.15 : 0.88, 2.1, tipDirX * 0.22, tipDirZ * 0.22, 0.28);
    addPuff(grp, GEO_PUFF_SM, mOut, -0.26, 0.28, 0.24, 1.15, 3.0, tipDirX * 0.2, tipDirZ * 0.2, 0.32);
    addPuff(grp, GEO_PUFF_SM, mOut, 0.24, 0.56, -0.22, 1.05, 4.1, tipDirX * 0.2, tipDirZ * 0.2, 0.36);

    if (isTip) {
      addPuff(grp, GEO_PUFF, mMid, tipDirX * 0.25, 0.38, tipDirZ * 0.25, 0.85, 0.7, tipDirX * 0.38, tipDirZ * 0.38, 0.25);
      addPuff(grp, GEO_PUFF_SM, mHot, tipDirX * 0.32, 0.5, tipDirZ * 0.32, 0.95, 1.9, tipDirX * 0.45, tipDirZ * 0.45, 0.34);
    }
  } else if (el === 'ice') {
    // ❄️ Glossy 3D Glacier Ice Crystal Spikes erupting from soft snow puffs!
    addPuff(grp, GEO_PUFF, MAT_WATER_FOAM, 0, 0.2, 0, isCenter ? 1.2 : 0.9, 0, 0, 0, 0.04);

    const s1 = addPuff(grp, GEO_ICE_SHARD_LG, MAT_ICE_CRYSTAL, 0, 0.44, 0, isCenter ? 1.25 : 0.95, 0.3, tipDirX * 0.14, tipDirZ * 0.14, 0.18);
    s1.rotation.set(tipDirZ * 0.28, 0.4, -tipDirX * 0.28);

    const s2 = addPuff(grp, GEO_ICE_SHARD_SM, MAT_ICE_GLINT, 0.22, 0.34, 0.18, 1.05, 1.2, tipDirX * 0.2, tipDirZ * 0.2, 0.14);
    s2.rotation.set(0.35, 1.2, -0.3);

    const s3 = addPuff(grp, GEO_ICE_SHARD_SM, MAT_ICE_CRYSTAL, -0.22, 0.32, -0.18, 1.0, 2.1, tipDirX * 0.18, tipDirZ * 0.18, 0.14);
    s3.rotation.set(-0.32, 2.4, 0.32);

    if (isTip) {
      const st = addPuff(grp, GEO_ICE_SHARD_LG, MAT_ICE_GLINT, tipDirX * 0.24, 0.42, tipDirZ * 0.24, 0.95, 0.8, tipDirX * 0.34, tipDirZ * 0.34, 0.16);
      st.rotation.set(tipDirZ * 0.55, 0.2, -tipDirX * 0.55);
    }
  } else if (el === 'lightning') {
    // ⚡ 3D Neon Plasma Spheres + Crackling 3D Zigzag Thunder Rods!
    addPuff(grp, GEO_PUFF, MAT_BOLT_INDIGO, 0, 0.42, 0, isCenter ? 1.25 : 0.85, 0, tipDirX * 0.15, tipDirZ * 0.15, 0.08);
    addPuff(grp, GEO_PUFF_SM, MAT_BOLT_CYAN, 0, 0.45, 0, isCenter ? 1.25 : 0.95, 1.5, tipDirX * 0.18, tipDirZ * 0.18, 0.1);

    // 3D crackling lightning rods
    for (let k = 0; k < 2; k++) {
      const rod = new THREE.Mesh(GEO_BOLT_ROD, k === 0 ? MAT_BOLT_CORE : MAT_BOLT_CYAN);
      const off = k === 0 ? -0.18 : 0.18;
      rod.position.set(isHoriz ? off : (k === 0 ? -0.12 : 0.12), 0.48, isVert ? off : (k === 0 ? 0.12 : -0.12));
      rod.rotation.set(isVert ? Math.PI / 2 + 0.35 : 0.45, 0.4, isHoriz ? Math.PI / 2 - 0.35 : -0.45);
      rod.userData = { isBolt: true };
      grp.add(rod);
    }
    if (isTip) {
      const spark = addPuff(grp, GEO_STAR_3D, MAT_BOLT_CORE, tipDirX * 0.26, 0.48, tipDirZ * 0.26, 1.15, 0.5, tipDirX * 0.36, tipDirZ * 0.36, 0.15);
      spark.userData.isSpin = true;
    }
  } else {
    // 👑 Gold / 🌈 Rainbow 3D Toy Clouds + Spinning 3D Stars!
    const mA = el === 'rainbow' ? MAT_RAINBOW_A : MAT_GOLD_MID;
    const mB = el === 'rainbow' ? MAT_RAINBOW_B : MAT_GOLD_HOT;
    addPuff(grp, GEO_PUFF, mB, 0, 0.44, 0, isCenter ? 1.3 : 0.95, 0, tipDirX * 0.16, tipDirZ * 0.16, 0.18);
    addPuff(grp, GEO_PUFF, mA, 0.24, 0.36, 0.18, 0.85, 1.2, tipDirX * 0.22, tipDirZ * 0.22, 0.22);
    addPuff(grp, GEO_PUFF, mA, -0.24, 0.38, -0.18, 0.82, 2.4, tipDirX * 0.22, tipDirZ * 0.22, 0.24);
    const star = addPuff(grp, GEO_STAR_3D, MAT_GOLD_HOT, tipDirX * 0.2, 0.72, tipDirZ * 0.2, isCenter ? 1.25 : 0.95, 0.8, tipDirX * 0.3, tipDirZ * 0.3, 0.25);
    star.userData.isSpin = true;
  }

  return grp;
}
