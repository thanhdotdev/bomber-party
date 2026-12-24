export type BombElement = 'water' | 'fire' | 'ice' | 'lightning' | 'gold' | 'rainbow';
export type TrailKind = 'none' | 'sparkle' | 'fire' | 'frost' | 'rainbow';

export interface ShopItem {
  id: string;
  category: 'bomb' | 'trail' | 'hat';
  name: string;
  icon: string;
  desc: string;
  blastLabel?: string;
  price: number;
  value: string | number;
  previewColor: string;
  accentColor?: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  // Unified Elemental Bomb Sets
  {
    id: 'bomb_water',
    category: 'bomb',
    name: 'Bóng Nước Cổ Điển',
    icon: '🫧',
    desc: 'Bóng nước trong suốt nảy đàn hồi',
    blastLabel: 'Nổ bọt nước 3D',
    price: 0,
    value: 'water',
    previewColor: '#0284c7',
    accentColor: '#38bdf8',
  },
  {
    id: 'bomb_fire',
    category: 'bomb',
    name: 'Bom Lửa Dung Nham',
    icon: '🔥',
    desc: 'Bom gang ngòi cháy bắn tia lửa',
    blastLabel: 'Nổ mây lửa 3D',
    price: 0,
    value: 'fire',
    previewColor: '#ea580c',
    accentColor: '#facc15',
  },
  {
    id: 'bomb_ice',
    category: 'bomb',
    name: 'Bom Băng Tuyết',
    icon: '❄️',
    desc: 'Tinh thể băng tỏa sương lạnh giá',
    blastLabel: 'Nổ gai băng 3D',
    price: 180,
    value: 'ice',
    previewColor: '#0ea5e9',
    accentColor: '#e0f2fe',
  },
  {
    id: 'bomb_lightning',
    category: 'bomb',
    name: 'Bom Sấm Sét',
    icon: '⚡',
    desc: 'Cầu plasma xoay vòng điện năng',
    blastLabel: 'Nổ tia sét 3D',
    price: 260,
    value: 'lightning',
    previewColor: '#4f46e5',
    accentColor: '#38bdf8',
  },
  {
    id: 'bomb_gold',
    category: 'bomb',
    name: 'Bom Hoàng Kim VIP',
    icon: '👑',
    desc: 'Vỏ vàng ròng hào quang lấp lánh',
    blastLabel: 'Nổ ánh kim & sao',
    price: 320,
    value: 'gold',
    previewColor: '#ca8a04',
    accentColor: '#fef08a',
  },
  {
    id: 'bomb_rainbow',
    category: 'bomb',
    name: 'Bom Cầu Vồng Party',
    icon: '🌈',
    desc: 'Đổi màu 7 sắc RGB siêu mượt',
    blastLabel: 'Nổ mây cầu vồng',
    price: 450,
    value: 'rainbow',
    previewColor: '#db2777',
    accentColor: '#a855f7',
  },

  // Footstep Trails (Vệt Chạy 3D)
  {
    id: 'trail_none',
    category: 'trail',
    name: 'Bụi Nhẹ Mặc Định',
    icon: '💨',
    desc: 'Hạt bụi trắng nhẹ khi chạy',
    price: 0,
    value: 'none',
    previewColor: '#64748b',
  },
  {
    id: 'trail_sparkle',
    category: 'trail',
    name: 'Vệt Sao Vàng',
    icon: '⭐',
    desc: 'Tỏa sao vàng lấp lánh sau chân',
    price: 150,
    value: 'sparkle',
    previewColor: '#eab308',
    accentColor: '#fef08a',
  },
  {
    id: 'trail_fire',
    category: 'trail',
    name: 'Vệt Chân Lửa',
    icon: '🔥',
    desc: 'Bùng tàn lửa cam rực mỗi bước chạy',
    price: 200,
    value: 'fire',
    previewColor: '#ea580c',
    accentColor: '#fb923c',
  },
  {
    id: 'trail_frost',
    category: 'trail',
    name: 'Vệt Băng Tuyết',
    icon: '❄️',
    desc: 'Rải tinh thể băng xanh mát mắt',
    price: 200,
    value: 'frost',
    previewColor: '#0284c7',
    accentColor: '#bae6fd',
  },
  {
    id: 'trail_rainbow',
    category: 'trail',
    name: 'Vệt Cầu Vồng RGB',
    icon: '🌈',
    desc: 'Rải vệt màu cầu vồng cực nổi bật',
    price: 300,
    value: 'rainbow',
    previewColor: '#ec4899',
    accentColor: '#38bdf8',
  },

  // Default & Rare Accessories (hatIdx 0..5)
  {
    id: 'hat_none',
    category: 'hat',
    name: 'Không Phụ Kiện',
    icon: '✨',
    desc: 'Phong cách tự nhiên, gọn gàng',
    price: 0,
    value: 0,
    previewColor: '#475569',
  },
  {
    id: 'hat_crown',
    category: 'hat',
    name: 'Vương Miện Vàng',
    icon: '👑',
    desc: 'Vương miện hoàng gia mặc định',
    price: 0,
    value: 1,
    previewColor: '#ca8a04',
  },
  {
    id: 'hat_shades',
    category: 'hat',
    name: 'Kính Râm Ngầu',
    icon: '🕶️',
    desc: 'Kính râm đen phong cách chất chơi',
    price: 0,
    value: 2,
    previewColor: '#334155',
  },
  {
    id: 'hat_scarf',
    category: 'hat',
    name: 'Khăn Choàng Đỏ',
    icon: '🧣',
    desc: 'Khăn đỏ năng động ấm áp',
    price: 0,
    value: 3,
    previewColor: '#dc2626',
  },
  {
    id: 'hat_wings',
    category: 'hat',
    name: 'Cánh Thiên Thần 3D',
    icon: '😇',
    desc: 'Đôi cánh trắng vỗ sau lưng',
    price: 250,
    value: 4,
    previewColor: '#38bdf8',
  },
  {
    id: 'hat_pirate',
    category: 'hat',
    name: 'Mũ Hải Tặc 3D',
    icon: '🏴‍☠️',
    desc: 'Mũ cướp biển viền vàng',
    price: 350,
    value: 5,
    previewColor: '#1e293b',
  },
];

export interface PlayerWallet {
  coins: number;
  owned: string[];
  equippedBomb: BombElement;
  equippedFire: BombElement;
  equippedTrail: TrailKind;
  equippedHat: number;
}

const STORAGE_KEY = 'bomber_party_3d_wallet_v1';
const VALID_ELEMENTS: BombElement[] = ['water', 'fire', 'ice', 'lightning', 'gold', 'rainbow'];
const VALID_TRAILS: TrailKind[] = ['none', 'sparkle', 'fire', 'frost', 'rainbow'];

function normalizeElement(raw: unknown): BombElement {
  if (typeof raw === 'string') {
    if (VALID_ELEMENTS.includes(raw as BombElement)) return raw as BombElement;
    if (raw === 'default' || raw === 'orange') return 'fire';
    if (raw === 'blue') return 'water';
    if (raw === 'purple') return 'lightning';
    if (raw === 'emerald') return 'ice';
  }
  return 'water';
}

export function loadWallet(): PlayerWallet {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const ownedSet = new Set<string>(Array.isArray(parsed.owned) ? parsed.owned : []);
      ownedSet.add('bomb_water');
      ownedSet.add('bomb_fire');
      ownedSet.add('trail_none');
      if (ownedSet.has('fire_blue')) ownedSet.add('bomb_water');
      if (ownedSet.has('fire_purple')) ownedSet.add('bomb_lightning');
      if (ownedSet.has('fire_emerald')) ownedSet.add('bomb_ice');

      const el = parsed.equippedBomb ? normalizeElement(parsed.equippedBomb) : 'water';
      const trail = VALID_TRAILS.includes(parsed.equippedTrail) ? parsed.equippedTrail : 'none';
      return {
        coins: typeof parsed.coins === 'number' ? parsed.coins : 350,
        owned: Array.from(ownedSet),
        equippedBomb: el,
        equippedFire: el,
        equippedTrail: trail,
        equippedHat: typeof parsed.equippedHat === 'number' ? parsed.equippedHat : 0,
      };
    }
  } catch (_) {}
  return {
    coins: 350,
    owned: ['bomb_water', 'bomb_fire', 'trail_none'],
    equippedBomb: 'water',
    equippedFire: 'water',
    equippedTrail: 'none',
    equippedHat: 0,
  };
}

export function saveWallet(w: PlayerWallet) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(w));
  } catch (_) {}
}

export interface PlayerPrefs {
  name: string;
  petIdx: number;
  bgmOn: boolean;
  sfxOn: boolean;
}

const PREFS_KEY = 'bomber_party_3d_prefs_v1';
const NAME_KEY = 'bomber_party_3d_name_v1';

export function loadPrefs(): PlayerPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        name: typeof p.name === 'string' && p.name.trim() ? p.name.slice(0, 14) : 'PixelHero',
        petIdx: typeof p.petIdx === 'number' ? Math.abs(p.petIdx) % 6 : 0,
        bgmOn: typeof p.bgmOn === 'boolean' ? p.bgmOn : true,
        sfxOn: typeof p.sfxOn === 'boolean' ? p.sfxOn : true,
      };
    }
  } catch (_) {}
  return { name: 'PixelHero', petIdx: 0, bgmOn: true, sfxOn: true };
}

export function savePrefs(p: PlayerPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    localStorage.setItem(NAME_KEY, p.name);
  } catch (_) {}
}
