import * as THREE from 'three';
import { makeCanvasTex, texBlobShadow } from './textures';

export type MapThemeId = 'classic' | 'factory' | 'jungle' | 'ice' | 'pirate' | 'desert' | 'lego';

export interface MapThemeConfig {
  id: MapThemeId;
  floorA: number;
  floorB: number;
  floorAccent: number;
  floorRoughness: number;
  floorMetalness: number;
  platformColor: number;
  skyColor: number;
  fogColor: number;
  debrisColors: [number, number];
  debrisSparkHex: number;
}

// Soft pastel, high-readability Bomber VNG palettes
export const MAP_THEMES: Record<MapThemeId, MapThemeConfig> = {
  classic: {
    id: 'classic',
    floorA: 0xf7ecd7,
    floorB: 0xebd8b7,
    floorAccent: 0xd9c29c, // Grand cross-plaza cobblestone road
    floorRoughness: 0.65,
    floorMetalness: 0.0,
    platformColor: 0x8d7b68,
    skyColor: 0x87d8ff,
    fogColor: 0xcbeeff,
    debrisColors: [0xd48a3b, 0x8a4f1d],
    debrisSparkHex: 0xfbbf24,
  },
  factory: {
    id: 'factory',
    floorA: 0xe2e8f0,
    floorB: 0xcbd5e1,
    floorAccent: 0x94a3b8, // Central assembly machinery bay
    floorRoughness: 0.45,
    floorMetalness: 0.1,
    platformColor: 0x334155,
    skyColor: 0x94a3b8,
    fogColor: 0xdbe4ee,
    debrisColors: [0xf97316, 0x64748b],
    debrisSparkHex: 0xfacc15,
  },
  jungle: {
    id: 'jungle',
    floorA: 0x9ae69b,
    floorB: 0x7fd482,
    floorAccent: 0xd9c698, // Sandy forest footpaths & shrine clearing
    floorRoughness: 0.68,
    floorMetalness: 0.0,
    platformColor: 0x6b4423,
    skyColor: 0x7dd3fc,
    fogColor: 0xcffce0,
    debrisColors: [0x22c55e, 0xa16207],
    debrisSparkHex: 0x86efac,
  },
  ice: {
    id: 'ice',
    floorA: 0xdbeeff,
    floorB: 0xc8e4fa,
    floorAccent: 0x7dd3fc, // Glossy central diamond ice-skating rink!
    floorRoughness: 0.28,
    floorMetalness: 0.05,
    platformColor: 0x7cc4eb,
    skyColor: 0xd4f0ff,
    fogColor: 0xeaf7ff,
    debrisColors: [0x7dd3fc, 0xffffff],
    debrisSparkHex: 0xe0f2fe,
  },
  pirate: {
    id: 'pirate',
    floorA: 0xdcb98a,
    floorB: 0xcca472,
    floorAccent: 0xa67948, // Darker oak central ship cargo hold
    floorRoughness: 0.62,
    floorMetalness: 0.0,
    platformColor: 0x784421,
    skyColor: 0x38bdf8,
    fogColor: 0xbae6fd,
    debrisColors: [0xc97a2b, 0x38bdf8],
    debrisSparkHex: 0xfde047,
  },
  desert: {
    id: 'desert',
    floorA: 0xf4dca2,
    floorB: 0xe7c882,
    floorAccent: 0xd4a34c, // Golden inner pyramid sanctum floor
    floorRoughness: 0.68,
    floorMetalness: 0.0,
    platformColor: 0xb4823e,
    skyColor: 0x7dd3fc,
    fogColor: 0xfef3c7,
    debrisColors: [0xeab308, 0x92400e],
    debrisSparkHex: 0xfef08a,
  },
  lego: {
    id: 'lego',
    floorA: 0x93e296,
    floorB: 0x7ed682,
    floorAccent: 0x9ca3af, // Crisp grey Lego City asphalt roads!
    floorRoughness: 0.38,
    floorMetalness: 0.04,
    platformColor: 0x22c55e,
    skyColor: 0x93c5fd,
    fogColor: 0xdbeafe,
    debrisColors: [0xfacc15, 0xef4444],
    debrisSparkHex: 0xfde047,
  },
};

/**
 * Defines architectural floor zones (roads, ice rink diamond, temple sanctum, cargo hold)
 * so every map's concept is immediately recognizable at a glance!
 */
export function isFloorAccentTile(themeId: MapThemeId, x: number, y: number, gridSize = 19): boolean {
  const mid = Math.floor(gridSize / 2); // 9
  const dx = Math.abs(x - mid);
  const dy = Math.abs(y - mid);

  if (themeId === 'lego') {
    // Crisp city road network: outer ring (1, 17), central cross-avenue (9), and quadrant cross-streets (5, 13)!
    return x === 1 || y === 1 || x === gridSize - 2 || y === gridSize - 2 || x === mid || y === mid || x === 5 || y === 5 || x === 13 || y === 13;
  }
  if (themeId === 'ice') {
    // Central Diamond Ice-Skating Rink!
    return dx + dy <= 5;
  }
  if (themeId === 'classic') {
    // Grand Cross-Plaza cobblestone road separating the 4 quadrant castles
    return dx <= 1 || dy <= 1;
  }
  if (themeId === 'pirate') {
    // Central Ship Cargo Hold deck
    return dx <= 5 && dy <= 2;
  }
  if (themeId === 'desert') {
    // Inner Pyramid Sanctum floor
    return dx <= 3 && dy <= 3;
  }
  if (themeId === 'factory') {
    // Central Machinery Core bay inside conveyor loop
    return dx <= 3 && dy <= 3;
  }
  if (themeId === 'jungle') {
    // Forest dirt crossroads & central shrine clearing
    return dx === 0 || dy === 0 || (dx <= 1 && dy <= 1);
  }
  return false;
}

export function normalizeMapTheme(mapId?: string): MapThemeId {
  if (
    mapId === 'factory' || mapId === 'jungle' || mapId === 'ice' ||
    mapId === 'pirate' || mapId === 'desert' || mapId === 'lego'
  ) return mapId;
  return 'classic';
}

// Deterministic hash for consistent multi-variant prop placement across all clients
function tileHash(gx: number, gy: number): number {
  return Math.abs((gx * 37 + gy * 91 + gx * gy * 13) % 97);
}

// ============================================================================
// Handcrafted Procedural Top & Side Textures (Bomber VNG Toy-Box Style)
// ============================================================================

const texPineGradient = makeCanvasTex(128, (ctx, s) => {
  // Hand-painted pine gradient: sunlit mint-green tip -> lush emerald -> deep forest base
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#86efac');
  g.addColorStop(0.35, '#22c55e');
  g.addColorStop(0.75, '#15803d');
  g.addColorStop(1, '#14532d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  // Subtle painterly needle dabs
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(187,247,208,0.22)' : 'rgba(20,83,45,0.2)';
    ctx.beginPath();
    ctx.ellipse((i * 37) % s, (i * 29) % s, 10, 5, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
});

const texCanopyGradient = makeCanvasTex(128, (ctx, s) => {
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#bef264');
  g.addColorStop(0.38, '#4ade80');
  g.addColorStop(0.78, '#16a34a');
  g.addColorStop(1, '#15803d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
});

const texSnowSoft = makeCanvasTex(128, (ctx, s) => {
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.68, '#f0f9ff');
  g.addColorStop(1, '#bae6fd');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
});

const texSnowflakeIce = makeCanvasTex(256, (ctx, s) => {
  // Glossy soft cyan ice block with delicate white snowflake embossed on top (like Bomber VNG Noel map!)
  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#bae6fd');
  g.addColorStop(0.5, '#7dd3fc');
  g.addColorStop(1, '#38bdf8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Soft beveled highlight border
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, s - 20, s - 20);

  // Crisp 6-branch snowflake in center
  ctx.save();
  ctx.translate(s / 2, s / 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -64);
    ctx.moveTo(0, -34);
    ctx.lineTo(-18, -50);
    ctx.moveTo(0, -34);
    ctx.lineTo(18, -50);
    ctx.stroke();
  }
  ctx.restore();
});

const texSnowWoodCrate = makeCanvasTex(256, (ctx, s) => {
  // Warm golden-brown wooden crate (Bomber VNG style)
  ctx.fillStyle = '#d98a3c';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e3994b' : '#cd7c2f';
    ctx.fillRect(16, 16 + i * 56, s - 32, 50);
  }
  ctx.strokeStyle = '#9a541a';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, s - 22, s - 22);
  // Diagonal brace
  ctx.strokeStyle = '#b46522';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(22, 22); ctx.lineTo(s - 22, s - 22);
  ctx.stroke();
  // Cute snow patch splat on top corner!
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(s * 0.62, s * 0.42, 54, 34, -0.3, 0, Math.PI * 2);
  ctx.ellipse(s * 0.45, s * 0.52, 28, 20, 0.2, 0, Math.PI * 2);
  ctx.fill();
});

const texWoodCrateClean = makeCanvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#d98a3c';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e59f54' : '#cf7e31';
    ctx.fillRect(16, 16 + i * 56, s - 32, 50);
  }
  ctx.strokeStyle = '#a45a1e';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(24, 24); ctx.lineTo(s - 24, s - 24);
  ctx.moveTo(s - 24, 24); ctx.lineTo(24, s - 24);
  ctx.stroke();
  ctx.strokeStyle = '#8b4513';
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, s - 24, s - 24);
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, s - 52, s - 52);
});

const texFactoryContainer = makeCanvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#fb923c' : '#ea580c';
    ctx.fillRect(22 + i * 42, 22, 30, s - 44);
  }
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, s - 22, s - 22);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(s / 2 - 42, s / 2 - 18, 84, 36);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(s / 2 - 28, s / 2 - 5, 56, 10);
});

const texFactorySteel = makeCanvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(18, 18, s - 36, s - 36);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, s - 16, s - 16);
  // Subtle hazard accent strip at bottom
  ctx.fillStyle = '#facc15';
  ctx.fillRect(18, s - 48, s - 36, 26);
  ctx.fillStyle = '#1e293b';
  for (let i = 18; i < s - 18; i += 32) {
    ctx.fillRect(i, s - 48, 14, 26);
  }
});

const texJungleTiki = makeCanvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#78716c';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#a8a29e';
  ctx.fillRect(14, 14, s - 28, s - 28);
  ctx.strokeStyle = '#57534e';
  ctx.lineWidth = 10;
  ctx.strokeRect(28, 28, s - 56, s - 56);
  // Glowing turquoise tribal diamond
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 56); ctx.lineTo(192, 128); ctx.lineTo(128, 200); ctx.lineTo(64, 128); ctx.closePath();
  ctx.stroke();
  // Lush green moss cap
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, 0, s, 28);
});

const texJungleBamboo = makeCanvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#ca8a04';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#eab308' : '#a16207';
    ctx.fillRect(14 + i * 46, 14, 38, s - 28);
  }
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35); ctx.lineTo(s, s * 0.35);
  ctx.moveTo(0, s * 0.68); ctx.lineTo(s, s * 0.68);
  ctx.stroke();
  ctx.strokeStyle = '#713f12';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, s - 16, s - 16);
});

const texPirateAnchor = makeCanvasTex(256, (ctx, s) => {
  // White-cream nautical crate with dark anchor emblem (Bomber VNG Pirate Ship!)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#9a5b2c';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, s - 22, s - 22);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 126px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚓', s / 2, s / 2 + 8);
});

const texPirateStripe = makeCanvasTex(256, (ctx, s) => {
  // Blue-white sailor striped cargo crate (Bomber VNG Pirate Ship!)
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#f8fafc';
    ctx.fillRect(0, i * (s / 6), s, s / 6 + 1);
  }
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, s - 18, s - 18);
});

const texDesertSwirl = makeCanvasTex(256, (ctx, s) => {
  // Warm golden sandstone block with carved swirl motif (Bomber VNG Desert Temple!)
  ctx.fillStyle = '#f6d265';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#fbe088';
  ctx.fillRect(16, 16, s - 32, s - 32);
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, s - 20, s - 20);
  // Carved spiral in center
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 3.6; a += 0.25) {
    const r = a * 5.2;
    const x = s / 2 + Math.cos(a) * r;
    const y = s / 2 + Math.sin(a) * r;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
});

// ============================================================================
// Shared Miniature Toy-Box Geometries & Soft Materials
// ============================================================================

// Helper: creates a smooth beveled rounded-corner toy block (zero razor-sharp raw BoxGeometry edges!)
function makeBeveledBlockGeo(w: number, h: number, d: number, r = 0.08, bevel = 0.05): THREE.BufferGeometry {
  const hw = w / 2 - bevel;
  const hd = d / 2 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  geo.computeVertexNormals();
  return geo;
}

const GEO_BLOCK_STD = makeBeveledBlockGeo(0.86, 0.68, 0.86, 0.09, 0.05);
const GEO_BLOCK_ICE = makeBeveledBlockGeo(0.88, 0.64, 0.88, 0.11, 0.06);
const GEO_BORDER_CURB = makeBeveledBlockGeo(0.96, 0.52, 0.96, 0.06, 0.04);
const GEO_BORDER_CAP = makeBeveledBlockGeo(1.0, 0.14, 1.0, 0.06, 0.03);

// Mini House / Cabin pieces (like Bomber VNG Noel & Village!)
const GEO_HOUSE_BASE = new THREE.BoxGeometry(0.78, 0.52, 0.72);
const GEO_HOUSE_ROOF = new THREE.ConeGeometry(0.66, 0.44, 4);
const GEO_HOUSE_DOOR = new THREE.BoxGeometry(0.22, 0.3, 0.08);
const GEO_CHIMNEY = new THREE.BoxGeometry(0.16, 0.28, 0.16);

// Mini Pine Tree (smooth 16-segment sculpted tiers + fluffy snow puff clusters!)
const GEO_TRUNK = new THREE.CylinderGeometry(0.11, 0.17, 0.3, 12);
const GEO_PINE_1 = new THREE.ConeGeometry(0.44, 0.44, 16);
const GEO_PINE_2 = new THREE.ConeGeometry(0.35, 0.38, 16);
const GEO_PINE_3 = new THREE.ConeGeometry(0.24, 0.32, 16);
const GEO_SNOW_PUFF = new THREE.SphereGeometry(0.15, 10, 8);
const GEO_CONTACT_SHADOW = new THREE.PlaneGeometry(0.96, 0.96);

// Lush multi-puff park tree canopy
const GEO_ROUND_CANOPY = new THREE.SphereGeometry(0.32, 16, 12);
const GEO_POT_BASE = new THREE.CylinderGeometry(0.34, 0.28, 0.34, 10);
const GEO_BARREL = new THREE.CylinderGeometry(0.36, 0.36, 0.74, 14);
const GEO_BARREL_RIM = new THREE.TorusGeometry(0.36, 0.04, 6, 16);
const GEO_SILO = new THREE.CylinderGeometry(0.38, 0.4, 0.84, 14);
const GEO_SILO_DOME = new THREE.SphereGeometry(0.38, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const GEO_BEACON = new THREE.CylinderGeometry(0.12, 0.15, 0.16, 10);
const GEO_FLOWER_DOT = new THREE.SphereGeometry(0.11, 8, 6);
const GEO_SNOW_MOUND = new THREE.SphereGeometry(0.42, 10, 8);
const GEO_LEGO_STUD = new THREE.CylinderGeometry(0.13, 0.13, 0.11, 14);
const GEO_LEGO_BRICK = makeBeveledBlockGeo(0.88, 0.6, 0.88, 0.08, 0.04);
const GEO_LEGO_TREE_CUBE = new THREE.BoxGeometry(0.68, 0.42, 0.68);
const GEO_VASE_BODY = new THREE.SphereGeometry(0.32, 12, 10);
const GEO_VASE_NECK = new THREE.CylinderGeometry(0.16, 0.2, 0.26, 10);
const GEO_TORCH_FLAME = new THREE.OctahedronGeometry(0.22, 0);

// Materials (soft, bright, hand-painted toy-box shading)
const MAT_SNOW_WHITE = new THREE.MeshStandardMaterial({ map: texSnowSoft, roughness: 0.42 });
const MAT_ICE_CURB = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.32 });
const MAT_ICE_BLOCK = new THREE.MeshStandardMaterial({ map: texSnowflakeIce, roughness: 0.18, metalness: 0.06 });
const MAT_ICE_BLOCK_LIGHT = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.2, metalness: 0.05 });
const MAT_SNOW_WOOD_CRATE = new THREE.MeshStandardMaterial({ map: texSnowWoodCrate, roughness: 0.58 });
const MAT_CABIN_WOOD = new THREE.MeshStandardMaterial({ color: 0xe6a15c, roughness: 0.6 });
const MAT_CABIN_DOOR = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.35, roughness: 0.3 });
const MAT_PINE_GREEN = new THREE.MeshStandardMaterial({ map: texPineGradient, roughness: 0.58 });
const MAT_CANOPY_GREEN = new THREE.MeshStandardMaterial({ map: texCanopyGradient, roughness: 0.54 });
const MAT_TRUNK = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.8 });
const MAT_CONTACT_SHADOW = new THREE.MeshBasicMaterial({ map: texBlobShadow, transparent: true, opacity: 0.62, depthWrite: false });

const MAT_CLASSIC_WALL = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
const MAT_CLASSIC_CURB = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.65 });
const MAT_CLASSIC_CAP = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55 });
const MAT_ROOF_CORAL = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 });
const MAT_ROOF_SKY = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.45 });
const MAT_WOOD_CRATE = new THREE.MeshStandardMaterial({ map: texWoodCrateClean, roughness: 0.58 });
const MAT_POT_CLAY = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 });
const MAT_FLOWER_PINK = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 });
const MAT_FLOWER_YELLOW = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.4 });

const MAT_FACTORY_WALL = new THREE.MeshStandardMaterial({ map: texFactorySteel, roughness: 0.4, metalness: 0.35 });
const MAT_FACTORY_CURB = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.35 });
const MAT_FACTORY_STRIPE = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
const MAT_FACTORY_CRATE = new THREE.MeshStandardMaterial({ map: texFactoryContainer, roughness: 0.45, metalness: 0.2 });
const MAT_BARREL_BLUE = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.35 });
const MAT_METAL_SILVER = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.55 });
const MAT_BEACON = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.8 });

const MAT_JUNGLE_TIKI = new THREE.MeshStandardMaterial({ map: texJungleTiki, roughness: 0.65 });
const MAT_JUNGLE_CURB = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
const MAT_JUNGLE_MOSS = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 });
const MAT_JUNGLE_CRATE = new THREE.MeshStandardMaterial({ map: texJungleBamboo, roughness: 0.62 });
const MAT_MUSHROOM_RED = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 });

const MAT_PIRATE_ANCHOR = new THREE.MeshStandardMaterial({ map: texPirateAnchor, roughness: 0.55 });
const MAT_PIRATE_STRIPE = new THREE.MeshStandardMaterial({ map: texPirateStripe, roughness: 0.55 });
const MAT_PIRATE_DECK_RAIL = new THREE.MeshStandardMaterial({ color: 0x9a5b2c, roughness: 0.65 });
const MAT_PIRATE_GOLD = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.65 });
const MAT_PIRATE_IRON = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.55 });

const MAT_DESERT_SWIRL = new THREE.MeshStandardMaterial({ map: texDesertSwirl, roughness: 0.62 });
const MAT_DESERT_STONE = new THREE.MeshStandardMaterial({ color: 0xd9a854, roughness: 0.65 });
const MAT_DESERT_VASE = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.48 });
const MAT_TORCH_BASE = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.7 });
const MAT_TORCH_FLAME = new THREE.MeshBasicMaterial({ color: 0xfef08a });

const MAT_LEGO_YELLOW = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.05 });
const MAT_LEGO_RED = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.22, metalness: 0.05 });
const MAT_LEGO_BLUE = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.22, metalness: 0.05 });
const MAT_LEGO_PURPLE = new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.22, metalness: 0.05 });
const MAT_LEGO_GREEN = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.25, metalness: 0.05 });

const debrisMatCache = new Map<number, THREE.MeshStandardMaterial>();
export function getDebrisMaterial(hex: number): THREE.MeshStandardMaterial {
  let m = debrisMatCache.get(hex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.52, metalness: 0.08 });
    debrisMatCache.set(hex, m);
  }
  return m;
}

// --- Helper Builders for Sculpted Miniature Props ---

function addContactShadow(g: THREE.Group, scale = 1.0) {
  const sh = new THREE.Mesh(GEO_CONTACT_SHADOW, MAT_CONTACT_SHADOW);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.014;
  sh.scale.setScalar(scale);
  g.add(sh);
}

function buildMiniHouse(roofMat: THREE.Material, wallMat: THREE.Material, snowRoof: boolean): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, 1.08);
  const base = new THREE.Mesh(GEO_HOUSE_BASE, wallMat);
  base.position.y = 0.26; base.castShadow = true; base.receiveShadow = true;
  const roof = new THREE.Mesh(GEO_HOUSE_ROOF, roofMat);
  roof.position.y = 0.72; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
  const door = new THREE.Mesh(GEO_HOUSE_DOOR, MAT_CABIN_DOOR);
  door.position.set(0, 0.16, 0.35);
  const chim = new THREE.Mesh(GEO_CHIMNEY, snowRoof ? MAT_CLASSIC_CAP : MAT_POT_CLAY);
  chim.position.set(0.22, 0.76, -0.14);
  g.add(base, roof, door, chim);
  return g;
}

function buildMiniSnowPine(): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, 1.0);
  const tr = new THREE.Mesh(GEO_TRUNK, MAT_TRUNK); tr.position.y = 0.15; tr.castShadow = true;
  const p1 = new THREE.Mesh(GEO_PINE_1, MAT_PINE_GREEN); p1.position.y = 0.42; p1.castShadow = true;
  const p2 = new THREE.Mesh(GEO_PINE_2, MAT_PINE_GREEN); p2.position.y = 0.7; p2.castShadow = true;
  const p3 = new THREE.Mesh(GEO_PINE_3, MAT_PINE_GREEN); p3.position.y = 0.94; p3.castShadow = true;
  g.add(tr, p1, p2, p3);

  // Fluffy rounded snow puffs tucked softly around the pine tiers (like Bomber VNG Noel!)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sp = new THREE.Mesh(GEO_SNOW_PUFF, MAT_SNOW_WHITE);
    sp.position.set(Math.cos(a) * 0.26, 0.46, Math.sin(a) * 0.26);
    sp.scale.set(1.05, 0.65, 1.05);
    g.add(sp);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const sp = new THREE.Mesh(GEO_SNOW_PUFF, MAT_SNOW_WHITE);
    sp.position.set(Math.cos(a) * 0.17, 0.74, Math.sin(a) * 0.17);
    sp.scale.set(0.85, 0.55, 0.85);
    g.add(sp);
  }
  const topSnow = new THREE.Mesh(GEO_SNOW_PUFF, MAT_SNOW_WHITE);
  topSnow.position.y = 1.06; topSnow.scale.set(0.62, 0.52, 0.62);
  g.add(topSnow);
  return g;
}

function buildParkTree(withFlowers: boolean): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, 1.02);
  const tr = new THREE.Mesh(GEO_TRUNK, MAT_TRUNK); tr.position.y = 0.18; tr.castShadow = true;
  g.add(tr);
  // Sculpted 5-puff cloud-like leafy canopy with hand-painted sunlit gradient!
  const puffs: [number, number, number, number][] = [
    [0, 0.68, 0, 1.05],
    [-0.2, 0.56, 0.14, 0.82],
    [0.2, 0.58, 0.12, 0.8],
    [0.14, 0.56, -0.18, 0.78],
    [-0.16, 0.58, -0.15, 0.76],
  ];
  for (const [px, py, pz, sc] of puffs) {
    const m = new THREE.Mesh(GEO_ROUND_CANOPY, MAT_CANOPY_GREEN);
    m.position.set(px, py, pz);
    m.scale.set(sc, sc * 0.88, sc);
    m.castShadow = true;
    g.add(m);
  }
  if (withFlowers) {
    const f1 = new THREE.Mesh(GEO_FLOWER_DOT, MAT_FLOWER_PINK); f1.position.set(0.24, 0.78, 0.22); f1.scale.setScalar(0.85);
    const f2 = new THREE.Mesh(GEO_FLOWER_DOT, MAT_FLOWER_YELLOW); f2.position.set(-0.22, 0.72, 0.25); f2.scale.setScalar(0.8);
    const f3 = new THREE.Mesh(GEO_FLOWER_DOT, MAT_FLOWER_PINK); f3.position.set(0.05, 0.96, 0.08); f3.scale.setScalar(0.75);
    g.add(f1, f2, f3);
  }
  return g;
}

function buildCleanBorder(curbMat: THREE.Material, capMat: THREE.Material, softSnow = false): THREE.Group {
  const g = new THREE.Group();
  const curb = new THREE.Mesh(GEO_BORDER_CURB, curbMat);
  curb.castShadow = true; curb.receiveShadow = true;
  const cap = new THREE.Mesh(GEO_BORDER_CAP, capMat);
  cap.position.y = 0.48; cap.receiveShadow = true;
  g.add(curb, cap);
  if (softSnow) {
    const mound = new THREE.Mesh(GEO_SNOW_MOUND, MAT_SNOW_WHITE);
    mound.position.y = 0.54;
    mound.scale.set(1.15, 0.3, 1.15);
    g.add(mound);
  }
  return g;
}

function buildLegoBrick(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, 1.06);
  const base = new THREE.Mesh(GEO_LEGO_BRICK, mat);
  base.castShadow = true; base.receiveShadow = true;
  g.add(base);
  const offs = [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]];
  for (const [ox, oz] of offs) {
    const stud = new THREE.Mesh(GEO_LEGO_STUD, mat);
    stud.position.set(ox, 0.63, oz);
    stud.castShadow = true;
    g.add(stud);
  }
  return g;
}

/**
 * Builds calm, symmetrical Bomber VNG-style beveled Walls (type=1) & Crates (type=2).
 * Uses 4-way mirror coordinates so patterns are visually rhythmic instead of chaotic!
 */
export function createThemedBlockGroup(themeId: MapThemeId, type: number, gx: number, gy: number, gridSize = 19): THREE.Group {
  const isBorder = gx === 0 || gy === 0 || gx === gridSize - 1 || gy === gridSize - 1;
  const sx = Math.min(gx, gridSize - 1 - gx);
  const sy = Math.min(gy, gridSize - 1 - gy);
  const symAlt = ((sx + sy) % 2) === 0;
  const symBand = ((Math.floor(sx / 2) + Math.floor(sy / 2)) % 2) === 0;
  const h = tileHash(sx, sy);
  const v3 = h % 3;
  const v2 = h % 2;

  if (type === 1) {
    if (isBorder) {
      if (themeId === 'ice') return buildCleanBorder(MAT_ICE_CURB, MAT_SNOW_WHITE, symAlt);
      if (themeId === 'factory') return buildCleanBorder(MAT_FACTORY_CURB, symAlt ? MAT_METAL_SILVER : MAT_FACTORY_STRIPE);
      if (themeId === 'jungle') return buildCleanBorder(MAT_JUNGLE_CURB, MAT_JUNGLE_MOSS);
      if (themeId === 'pirate') return buildCleanBorder(MAT_PIRATE_DECK_RAIL, symAlt ? MAT_WOOD_CRATE : MAT_PIRATE_GOLD);
      if (themeId === 'desert') return buildCleanBorder(MAT_DESERT_STONE, MAT_DESERT_SWIRL);
      if (themeId === 'lego') return buildLegoBrick(symBand ? MAT_LEGO_PURPLE : MAT_LEGO_BLUE);
      return buildCleanBorder(MAT_CLASSIC_CURB, MAT_CLASSIC_WALL);
    }

    if (themeId === 'pirate') {
      const g = new THREE.Group();
      addContactShadow(g, 1.0);
      if (symBand) {
        const base = new THREE.Mesh(GEO_POT_BASE, MAT_PIRATE_IRON); base.position.y = 0.2; base.castShadow = true;
        const cap = new THREE.Mesh(GEO_BARREL, MAT_PIRATE_IRON); cap.position.y = 0.44; cap.scale.set(0.75, 0.75, 0.75);
        const rope = new THREE.Mesh(GEO_BARREL_RIM, MAT_SNOW_WHITE); rope.rotation.x = Math.PI / 2; rope.position.y = 0.56; rope.scale.setScalar(0.8);
        g.add(base, cap, rope);
      } else {
        const bar = new THREE.Mesh(GEO_BARREL, MAT_PIRATE_DECK_RAIL); bar.position.y = 0.37; bar.castShadow = true;
        const r1 = new THREE.Mesh(GEO_BARREL_RIM, MAT_PIRATE_IRON); r1.rotation.x = Math.PI / 2; r1.position.y = 0.22;
        const r2 = new THREE.Mesh(GEO_BARREL_RIM, MAT_PIRATE_GOLD); r2.rotation.x = Math.PI / 2; r2.position.y = 0.56;
        g.add(bar, r1, r2);
      }
      return g;
    }

    if (themeId === 'desert') {
      if (sx === sy) {
        const g = new THREE.Group();
        addContactShadow(g, 1.02);
        const ped = new THREE.Mesh(GEO_HOUSE_BASE, MAT_TORCH_BASE); ped.position.y = 0.26; ped.scale.set(0.88, 1, 0.88); ped.castShadow = true;
        const trim = new THREE.Mesh(GEO_BORDER_CAP, MAT_PIRATE_GOLD); trim.position.y = 0.52; trim.scale.set(0.72, 0.6, 0.72);
        const flame = new THREE.Mesh(GEO_TORCH_FLAME, MAT_TORCH_FLAME); flame.position.y = 0.82; flame.scale.set(1, 1.4, 1);
        g.add(ped, trim, flame);
        return g;
      }
      if (symBand) return buildParkTree(false);
      const g = new THREE.Group();
      addContactShadow(g, 1.04);
      const blk = new THREE.Mesh(GEO_BLOCK_STD, MAT_JUNGLE_TIKI); blk.castShadow = true; blk.receiveShadow = true;
      const crown = new THREE.Mesh(GEO_BORDER_CAP, MAT_PIRATE_GOLD); crown.position.y = 0.66; crown.scale.set(0.82, 0.6, 0.82);
      g.add(blk, crown);
      return g;
    }

    if (themeId === 'lego') {
      if (sx === sy && sx >= 4) {
        const g = new THREE.Group();
        addContactShadow(g, 1.0);
        const tr = new THREE.Mesh(GEO_TRUNK, MAT_TRUNK); tr.position.y = 0.16;
        const c1 = new THREE.Mesh(GEO_LEGO_TREE_CUBE, MAT_LEGO_GREEN); c1.position.y = 0.46; c1.castShadow = true;
        const c2 = new THREE.Mesh(GEO_LEGO_TREE_CUBE, MAT_LEGO_GREEN); c2.position.y = 0.78; c2.scale.set(0.68, 0.8, 0.68); c2.castShadow = true;
        g.add(tr, c1, c2);
        return g;
      }
      return buildLegoBrick(symBand ? MAT_LEGO_RED : MAT_LEGO_PURPLE);
    }

    if (themeId === 'ice') {
      if (sx === sy) return buildMiniHouse(MAT_SNOW_WHITE, MAT_CABIN_WOOD, true);
      if (symBand) return buildMiniSnowPine();
      const g = new THREE.Group();
      addContactShadow(g, 1.04);
      const blk = new THREE.Mesh(GEO_BLOCK_ICE, MAT_ICE_BLOCK);
      blk.castShadow = true; blk.receiveShadow = true;
      g.add(blk);
      return g;
    }

    if (themeId === 'factory') {
      const g = new THREE.Group();
      addContactShadow(g, 1.04);
      if (symBand) {
        const silo = new THREE.Mesh(GEO_SILO, MAT_METAL_SILVER); silo.position.y = 0.42; silo.castShadow = true;
        const dome = new THREE.Mesh(GEO_SILO_DOME, MAT_BARREL_BLUE); dome.position.y = 0.84;
        const rim = new THREE.Mesh(GEO_BARREL_RIM, MAT_FACTORY_STRIPE); rim.rotation.x = Math.PI / 2; rim.position.y = 0.46;
        g.add(silo, dome, rim);
      } else {
        const body = new THREE.Mesh(GEO_BLOCK_STD, MAT_FACTORY_WALL); body.castShadow = true; body.receiveShadow = true;
        g.add(body);
        if (sx === sy) {
          const bcn = new THREE.Mesh(GEO_BEACON, MAT_BEACON); bcn.position.y = 0.76;
          g.add(bcn);
        }
      }
      return g;
    }

    if (themeId === 'jungle') {
      if (symBand) return buildParkTree(true);
      const g = new THREE.Group();
      addContactShadow(g, 1.02);
      if (sx === sy) {
        const stem = new THREE.Mesh(GEO_POT_BASE, MAT_CLASSIC_WALL); stem.position.y = 0.22; stem.castShadow = true;
        const cap = new THREE.Mesh(GEO_SILO_DOME, MAT_MUSHROOM_RED); cap.position.y = 0.38; cap.scale.set(1.25, 1.0, 1.25); cap.castShadow = true;
        const dot = new THREE.Mesh(GEO_FLOWER_DOT, MAT_SNOW_WHITE); dot.position.set(0.18, 0.66, 0.16);
        g.add(stem, cap, dot);
      } else {
        const body = new THREE.Mesh(GEO_BLOCK_STD, MAT_JUNGLE_TIKI); body.castShadow = true; body.receiveShadow = true;
        g.add(body);
      }
      return g;
    }

    if (sx === sy) return buildParkTree(true);
    return buildMiniHouse(symBand ? MAT_ROOF_CORAL : MAT_ROOF_SKY, MAT_CLASSIC_WALL, false);
  }

  // Type 2: Destructible Crates — clean, cohesive primary look per map!
  const g = new THREE.Group();
  addContactShadow(g, 1.02);
  if (themeId === 'pirate') {
    const mat = sy % 2 === 0 ? MAT_PIRATE_ANCHOR : (sx % 2 === 0 ? MAT_PIRATE_STRIPE : MAT_WOOD_CRATE);
    const box = new THREE.Mesh(GEO_BLOCK_STD, mat);
    box.castShadow = true; box.receiveShadow = true;
    g.add(box);
  } else if (themeId === 'desert') {
    if (v2 === 0 || sx % 2 === 1) {
      const box = new THREE.Mesh(GEO_BLOCK_STD, MAT_DESERT_SWIRL);
      box.castShadow = true; box.receiveShadow = true;
      g.add(box);
    } else {
      const body = new THREE.Mesh(GEO_VASE_BODY, MAT_DESERT_VASE); body.position.y = 0.34; body.scale.set(1, 1.15, 1); body.castShadow = true;
      const neck = new THREE.Mesh(GEO_VASE_NECK, MAT_DESERT_VASE); neck.position.y = 0.66;
      const rim = new THREE.Mesh(GEO_BARREL_RIM, MAT_PIRATE_GOLD); rim.rotation.x = Math.PI / 2; rim.position.y = 0.78; rim.scale.setScalar(0.5);
      g.add(body, neck, rim);
    }
  } else if (themeId === 'lego') {
    return buildLegoBrick(MAT_LEGO_YELLOW);
  } else if (themeId === 'ice') {
    const box = new THREE.Mesh(GEO_BLOCK_ICE, symBand ? MAT_ICE_BLOCK : MAT_SNOW_WOOD_CRATE);
    box.castShadow = true; box.receiveShadow = true;
    g.add(box);
  } else if (themeId === 'factory') {
    if (v3 !== 0) {
      const box = new THREE.Mesh(GEO_BLOCK_STD, MAT_FACTORY_CRATE);
      box.castShadow = true; box.receiveShadow = true;
      g.add(box);
    } else {
      const bar = new THREE.Mesh(GEO_BARREL, MAT_BARREL_BLUE); bar.position.y = 0.37; bar.castShadow = true;
      const r1 = new THREE.Mesh(GEO_BARREL_RIM, MAT_METAL_SILVER); r1.rotation.x = Math.PI / 2; r1.position.y = 0.22;
      const r2 = new THREE.Mesh(GEO_BARREL_RIM, MAT_METAL_SILVER); r2.rotation.x = Math.PI / 2; r2.position.y = 0.56;
      g.add(bar, r1, r2);
    }
  } else if (themeId === 'jungle') {
    const box = new THREE.Mesh(GEO_BLOCK_STD, MAT_JUNGLE_CRATE);
    box.castShadow = true; box.receiveShadow = true;
    g.add(box);
  } else {
    const box = new THREE.Mesh(GEO_BLOCK_STD, MAT_WOOD_CRATE);
    box.castShadow = true; box.receiveShadow = true;
    g.add(box);
  }
  return g;
}
