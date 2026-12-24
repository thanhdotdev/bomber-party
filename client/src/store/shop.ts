export type BombElement = 'water' | 'fire' | 'ice' | 'lightning' | 'gold' | 'rainbow';

export interface ShopItem {
  id: string;
  category: 'bomb' | 'hat';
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
  // Unified Elemental Bomb Sets (Vỏ Bom + Tia Nổ + Hạt VFX + Âm Thanh đồng bộ!)
  {
    id: 'bomb_water',
    category: 'bomb',
    name: 'Bóng Nước Cổ Điển',
    icon: '🫧',
    desc: 'Bóng nước trong suốt nảy đàn hồi',
    blastLabel: 'Tia nước + Vũng nước',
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
    blastLabel: 'Tia lửa xoáy + Vệt cháy',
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
    blastLabel: 'Gai băng + Mảnh pha lê',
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
    blastLabel: 'Tia sét zic-zac + Chớp điện',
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
    blastLabel: 'Tia ánh kim + Pháo sao',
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
    blastLabel: 'Tia cầu vồng + Confetti',
    price: 450,
    value: 'rainbow',
    previewColor: '#db2777',
    accentColor: '#a855f7',
  },

  // Rare Accessories (hatIdx 4 & 5)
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
  equippedHat: number;
}

const STORAGE_KEY = 'bomber_party_3d_wallet_v1';
const VALID_ELEMENTS: BombElement[] = ['water', 'fire', 'ice', 'lightning', 'gold', 'rainbow'];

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
      // Migrate legacy purchases smoothly
      if (ownedSet.has('fire_blue')) ownedSet.add('bomb_water');
      if (ownedSet.has('fire_purple')) ownedSet.add('bomb_lightning');
      if (ownedSet.has('fire_emerald')) ownedSet.add('bomb_ice');

      const el = parsed.equippedBomb ? normalizeElement(parsed.equippedBomb) : 'water';
      return {
        coins: typeof parsed.coins === 'number' ? parsed.coins : 350,
        owned: Array.from(ownedSet),
        equippedBomb: el,
        equippedFire: el,
        equippedHat: typeof parsed.equippedHat === 'number' ? parsed.equippedHat : 0,
      };
    }
  } catch (_) {}
  return {
    coins: 350,
    owned: ['bomb_water', 'bomb_fire'],
    equippedBomb: 'water',
    equippedFire: 'water',
    equippedHat: 0,
  };
}

export function saveWallet(w: PlayerWallet) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(w));
  } catch (_) {}
}
