import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Copy, Sparkles, LogIn, Play, ShoppingBag, Coins, Flame,
  Globe, Trophy, Compass, X, RefreshCw, Music, Volume2, VolumeX,
  Loader2, Users, UserPlus, SlidersHorizontal, ChevronRight,
} from 'lucide-react';
import { LobbyMember } from '../engine/BomberEngine';
import { PET_ICONS } from '../engine/characters';
import { SHOP_ITEMS } from '../store/shop';

interface LobbyProps {
  connected: boolean;
  roomId: string;
  myId: string | null;
  hostId: string;
  isHost: boolean;
  members: LobbyMember[];
  name: string;
  setName: (v: string) => void;
  petIdx: number;
  setPetIdx: (v: number) => void;
  hatIdx: number;
  cycleHat: () => void;
  mode: 'solo' | 'team' | 'boss';
  setMode: (m: 'solo' | 'team' | 'boss') => void;
  mapId: string;
  setMapId: (m: string) => void;
  bots: number;
  setBots: (b: number) => void;
  coins: number;
  equippedBomb: string;
  bgmOn: boolean;
  sfxOn: boolean;
  onToggleBGM: () => void;
  onToggleSFX: () => void;
  onOpenShop: () => void;
  onEmote: (k: string) => void;
  onJoystick: (dx: number, dy: number) => void;
  onToggleHubRoam: (v: boolean) => void;
  onCopyLink: () => void;
  onNewRoom: () => void;
  onJoinRoom: (code: string) => void;
  onStart: () => void;
}

const PETS = [
  { id: 0, icon: '🐶', label: 'Corgi' },
  { id: 1, icon: '🐱', label: 'Mèo' },
  { id: 2, icon: '🐸', label: 'Ếch' },
  { id: 3, icon: '🐼', label: 'Gấu Trúc' },
  { id: 4, icon: '🐥', label: 'Vịt' },
  { id: 5, icon: '🐰', label: 'Thỏ' },
];

const HAT_LABELS = ['👒 Không mũ', '👑 Vương miện', '🕶️ Kính râm', '🧣 Khăn đỏ', '😇 Cánh Thần', '🏴‍☠️ Hải Tặc'];
const HAT_ICONS = ['', '👑', '🕶️', '🧣', '😇', '🏴‍☠️'];

const MODES = [
  { id: 'solo' as const, icon: '🏆', label: 'Sinh Tồn', desc: 'Chiến đến người cuối cùng' },
  { id: 'team' as const, icon: '⚔️', label: 'Đấu Đội', desc: 'Xanh vs Đỏ phối hợp' },
  { id: 'boss' as const, icon: '🦖', label: 'Săn Trùm', desc: 'Cả phòng hợp sức hạ T-Rex' },
];

const MAPS = [
  { id: 'random', icon: '🎲', name: 'Ngẫu nhiên', desc: 'Xoay vòng 7 map' },
  { id: 'classic', icon: '🌀', name: 'Thành Cổ Portal', desc: '4 Pháo đài & Portal' },
  { id: 'factory', icon: '🏭', name: 'Xưởng Băng Chuyền', desc: 'Vòng chuyền lắp ráp' },
  { id: 'jungle', icon: '🌿', name: 'Rừng Rậm Bụi Cỏ', desc: '4 Khu rừng phục kích' },
  { id: 'ice', icon: '❄️', name: 'Sân Băng Siêu Tốc', desc: 'Sân trượt kim cương' },
  { id: 'pirate', icon: '🏴‍☠️', name: 'Tàu Cướp Biển', desc: 'Khoang hàng & 2 chuyền' },
  { id: 'desert', icon: '🏜️', name: 'Đền Sa Mạc', desc: 'Kim tự tháp & 4 đuốc' },
  { id: 'lego', icon: '🧱', name: 'Thành Phố Lego', desc: '4 Khu phố & Đại lộ' },
];

type ActiveModal = 'none' | 'match_config' | 'room_join' | 'squad' | 'rooms' | 'leaderboard';

export const LobbyModal: React.FC<LobbyProps> = ({
  connected, roomId, myId, hostId, isHost, members, name, setName, petIdx, setPetIdx, hatIdx, cycleHat,
  mode, setMode, mapId, setMapId, bots, setBots, coins, equippedBomb, bgmOn, sfxOn, onToggleBGM, onToggleSFX,
  onOpenShop, onEmote, onJoystick, onToggleHubRoam, onCopyLink, onNewRoom, onJoinRoom, onStart,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [roamMode, setRoamMode] = useState(false);
  const [modal, setModal] = useState<ActiveModal>('none');
  const [panelLoading, setPanelLoading] = useState(false);
  const [panelError, setPanelError] = useState('');
  const [publicRooms, setPublicRooms] = useState<{ id: string; humans: number; total: number; phase: string; mapName: string; mode: string }[]>([]);
  const [leaders, setLeaders] = useState<{ name: string; wins: number; kos: number; games: number; petIdx: number }[]>([]);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const joyRef = useRef<HTMLDivElement>(null);
  const ptrId = useRef<number | null>(null);

  const fetchPanelData = (which: 'rooms' | 'leaderboard') => {
    setPanelLoading(true);
    setPanelError('');
    const url = which === 'rooms' ? '/api/rooms' : '/api/leaderboard';
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        if (which === 'rooms') setPublicRooms(Array.isArray(d) ? d : []);
        else setLeaders(Array.isArray(d) ? d : []);
      })
      .catch(() => setPanelError('Không tải được dữ liệu. Hãy thử làm mới!'))
      .finally(() => setPanelLoading(false));
  };

  useEffect(() => {
    if (modal === 'rooms' || modal === 'leaderboard') fetchPanelData(modal);
  }, [modal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modal !== 'none') setModal('none');
        else if (roamMode) toggleRoam(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, roamMode]);

  const toggleRoam = (next: boolean) => {
    setRoamMode(next);
    onToggleHubRoam(next);
    if (!next) {
      ptrId.current = null;
      setKnobPos({ x: 0, y: 0 });
      onJoystick(0, 0);
    }
  };

  const updateJoy = (cx: number, cy: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let dx = cx - (rect.left + rect.width / 2);
    let dy = cy - (rect.top + rect.height / 2);
    const d = Math.hypot(dx, dy);
    const MAX = 34;
    if (d > MAX) { dx = (dx / d) * MAX; dy = (dy / d) * MAX; }
    setKnobPos({ x: dx, y: dy });
    onJoystick(d > 6 ? dx / MAX : 0, d > 6 ? dy / MAX : 0);
  };
  const resetJoy = () => { ptrId.current = null; setKnobPos({ x: 0, y: 0 }); onJoystick(0, 0); };

  const submitJoin = () => {
    if (joinCode.trim()) {
      onJoinRoom(joinCode.trim());
      setJoinCode('');
      setModal('none');
    }
  };

  const humans = members.filter((m) => !m.isBot);
  const currentBombItem = SHOP_ITEMS.find((i) => i.category === 'bomb' && i.value === equippedBomb) || SHOP_ITEMS[0];
  const currentMap = MAPS.find((m) => m.id === mapId) || MAPS[0];
  const currentMode = MODES.find((m) => m.id === mode) || MODES[0];

  if (roamMode) {
    return (
      <div className="fixed inset-0 z-50 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => toggleRoam(false)}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-slate-950/90 hover:bg-slate-800 border-2 border-white/25 border-b-4 border-b-slate-950 px-3.5 py-2 text-xs font-extrabold text-white shadow-xl transition"
          >
            📋 Về Sảnh Đội <span className="hidden sm:inline text-slate-400">(Esc)</span>
          </button>
          <button
            onClick={() => { toggleRoam(false); if (connected && isHost) onStart(); }}
            disabled={!connected || !isHost}
            className={`pointer-events-auto inline-flex items-center gap-2 rounded-2xl border-b-4 px-4 sm:px-5 py-2 font-display text-sm font-extrabold text-white shadow-xl ${
              connected && isHost
                ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 border-emerald-800'
                : 'bg-slate-800 border-slate-950 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Play className="w-4 h-4 fill-current" /> {isHost ? 'VÀO TRẬN' : 'CHỜ CHỦ PHÒNG'}
          </button>
        </div>

        <div className="md:hidden">
          <div
            ref={joyRef}
            onPointerDown={(e) => { e.preventDefault(); ptrId.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); updateJoy(e.clientX, e.clientY); }}
            onPointerMove={(e) => { if (ptrId.current === e.pointerId) updateJoy(e.clientX, e.clientY); }}
            onPointerUp={(e) => { if (ptrId.current === e.pointerId) resetJoy(); }}
            onPointerCancel={resetJoy}
            className="fixed bottom-16 left-4 w-24 h-24 rounded-full bg-slate-950/60 border-2 border-white/35 backdrop-blur-md pointer-events-auto flex items-center justify-center shadow-xl touch-none"
          >
            <div
              style={{ transform: `translate(${knobPos.x}px, ${knobPos.y}px)` }}
              className="w-10 h-10 rounded-full bg-gradient-to-b from-sky-300 to-blue-600 border-2 border-white shadow-lg"
            />
          </div>
        </div>

        <div className="pointer-events-auto self-center flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 border-white/20 bg-slate-950/90 backdrop-blur-xl px-3 py-2 shadow-2xl">
          <span className="hidden sm:inline text-[11px] font-extrabold text-sky-300 mr-1">🏝️ Sảnh 3D (WASD đi dạo):</span>
          {[
            { k: '4', label: '👋 Chào!' },
            { k: '1', label: '😂' },
            { k: 'c2', label: '🔥 Xông lên!' },
            { k: 'c4', label: '👏 GG!' },
            { k: 'c6', label: '💚 Cảm ơn!' },
          ].map((b) => (
            <button
              key={b.k}
              onClick={(e) => { e.currentTarget.blur(); onEmote(b.k); }}
              className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-2.5 py-1 text-xs font-bold text-white transition active:scale-95"
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR — Battle Royale Perimeter Header (leaves entire center 3D Squad Stage 100% open!) */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Brand + Room Code + Quick Invite/Join + Audio */}
        <div className="pointer-events-auto flex flex-col gap-1.5 max-w-[60vw] sm:max-w-none">
          <div className="flex items-center gap-2 rounded-2xl border-2 border-white/20 bg-slate-950/85 backdrop-blur-xl px-3 py-2 shadow-2xl">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 border-b-2 border-blue-800 flex items-center justify-center shadow-lg shrink-0">
              <Flame className="w-4 h-4 text-white" />
            </div>
            <div className="hidden sm:block">
              <h1 className="font-display text-sm font-extrabold tracking-tight text-white leading-none">
                BOMBER PARTY <span className="text-sky-400">3D</span>
              </h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                <span className="text-[10px] font-bold text-slate-300">Phòng chờ đội hình</span>
              </div>
            </div>

            <span className="hidden sm:block h-6 w-px bg-white/15 mx-0.5" />

            {/* Room Code & Invite */}
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-black tracking-widest text-sky-300 bg-sky-500/20 border border-sky-400/35 px-2 py-1 rounded-lg">
                #{roomId || '----'}
              </span>
              <button
                onClick={(e) => { e.currentTarget.blur(); onCopyLink(); }}
                title="Copy link mời bạn bè"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 px-2 py-1 text-[11px] font-extrabold text-emerald-200 transition"
              >
                <Copy className="w-3 h-3" /> <span className="hidden sm:inline">Mời</span>
              </button>
              <button
                onClick={(e) => { e.currentTarget.blur(); setModal(modal === 'room_join' ? 'none' : 'room_join'); }}
                title="Vào mã phòng hoặc tạo phòng mới"
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2 py-1 text-[11px] font-extrabold text-slate-100 transition"
              >
                <LogIn className="w-3 h-3" /> <span className="hidden sm:inline">Đổi phòng</span>
              </button>
            </div>
          </div>

          {/* Squad Roster Pill Strip (compact live avatars of everyone in the waiting room!) */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setModal(modal === 'squad' ? 'none' : 'squad')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-slate-950/82 hover:bg-slate-900/95 backdrop-blur-xl px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-lg transition"
            >
              <Users className="w-3.5 h-3.5 text-sky-400" />
              <span>Đội hình</span>
              <span className="rounded bg-sky-500/25 border border-sky-400/40 px-1.5 py-0.5 text-[10px] text-sky-200 tabular-nums">
                {humans.length}/16
              </span>
              <div className="hidden sm:flex items-center -space-x-1 ml-0.5">
                {humans.slice(0, 5).map((m) => (
                  <span
                    key={m.id}
                    title={m.name}
                    className="w-5 h-5 rounded-full bg-slate-800 border border-white/30 flex items-center justify-center text-[11px]"
                  >
                    {PET_ICONS[Math.abs(m.color || 0) % 6]}
                  </span>
                ))}
                {humans.length > 5 && (
                  <span className="w-5 h-5 rounded-full bg-slate-800 border border-white/30 flex items-center justify-center text-[9px] font-black text-sky-300">
                    +{humans.length - 5}
                  </span>
                )}
              </div>
            </button>

            <button
              onClick={onToggleBGM}
              title="Bật/tắt nhạc nền"
              aria-label="Bật hoặc tắt nhạc nền"
              className={`w-8 h-8 rounded-xl border border-white/20 bg-slate-950/82 hover:bg-slate-800 flex items-center justify-center text-white shadow-lg transition ${!bgmOn ? 'opacity-45' : ''}`}
            >
              <Music className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onToggleSFX}
              title="Bật/tắt âm thanh"
              aria-label="Bật hoặc tắt hiệu ứng âm thanh"
              className={`w-8 h-8 rounded-xl border border-white/20 bg-slate-950/82 hover:bg-slate-800 flex items-center justify-center text-white shadow-lg transition ${!sfxOn ? 'opacity-45' : ''}`}
            >
              {sfxOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Top-Right: Shop, Public Rooms, Leaderboard, 3D Free Roam */}
        <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1.5">
          <button
            onClick={(e) => { e.currentTarget.blur(); onOpenShop(); }}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-b from-amber-400 to-amber-500 border-b-[3px] border-amber-700 active:border-b-0 active:translate-y-[2px] px-3 py-2 text-xs font-extrabold text-slate-950 shadow-xl transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Shop</span>
            <span className="inline-flex items-center gap-0.5 bg-slate-950/20 rounded-md px-1.5 py-0.5 text-[11px] tabular-nums">
              <Coins className="w-3 h-3 text-slate-950" />{coins}
            </span>
          </button>

          <button
            onClick={() => setModal(modal === 'rooms' ? 'none' : 'rooms')}
            className={`inline-flex items-center gap-1.5 rounded-2xl border-2 px-2.5 sm:px-3 py-2 text-xs font-extrabold shadow-xl transition ${
              modal === 'rooms'
                ? 'bg-sky-600 border-sky-300 text-white'
                : 'bg-slate-950/85 hover:bg-slate-800 border-white/20 text-sky-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" /> <span className="hidden md:inline">Phòng Công Khai</span>
          </button>

          <button
            onClick={() => setModal(modal === 'leaderboard' ? 'none' : 'leaderboard')}
            className={`inline-flex items-center gap-1.5 rounded-2xl border-2 px-2.5 sm:px-3 py-2 text-xs font-extrabold shadow-xl transition ${
              modal === 'leaderboard'
                ? 'bg-amber-500 border-amber-300 text-slate-950'
                : 'bg-slate-950/85 hover:bg-slate-800 border-white/20 text-amber-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> <span className="hidden md:inline">Xếp Hạng</span>
          </button>

          <button
            onClick={() => toggleRoam(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-emerald-300/45 bg-emerald-600/90 hover:bg-emerald-500 px-2.5 sm:px-3 py-2 text-xs font-extrabold text-white shadow-xl transition"
          >
            <Compass className="w-3.5 h-3.5" /> <span className="hidden md:inline">Dạo 3D</span>
          </button>
        </div>
      </div>

      {/* BOTTOM BAR — Battle Royale Loadout (Left) + Emotes (Center) + Mode/Map & PLAY CTA (Right) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-2.5">
        {/* Bottom-Left: Compact Hero Loadout Dock (Name, 6 Pets, Hat, Equipped Bomb) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="pointer-events-auto w-full md:w-auto md:max-w-[360px] rounded-2xl border-2 border-white/20 bg-slate-950/88 backdrop-blur-xl p-2.5 sm:p-3 text-slate-100 shadow-2xl"
        >
          <div className="flex items-center gap-1.5 mb-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && connected && isHost) onStart(); }}
              maxLength={14}
              placeholder="Tên nhân vật..."
              aria-label="Tên nhân vật"
              className="flex-1 min-w-0 rounded-xl border border-white/15 bg-slate-900/90 px-2.5 py-1.5 text-xs font-extrabold text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none select-text"
            />
            <button
              onClick={(e) => { e.currentTarget.blur(); cycleHat(); }}
              title="Đổi nhanh phụ kiện"
              className="shrink-0 rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-200 transition whitespace-nowrap"
            >
              {HAT_LABELS[hatIdx] || HAT_LABELS[0]}
            </button>
            <button
              onClick={(e) => { e.currentTarget.blur(); onOpenShop(); }}
              title={`Bom đang dùng: ${currentBombItem.name}`}
              style={{ background: `linear-gradient(135deg, ${currentBombItem.previewColor}, ${currentBombItem.accentColor || currentBombItem.previewColor})` }}
              className="shrink-0 w-8 h-8 rounded-xl flex items-center justify-center text-base shadow-inner ring-1 ring-white/30 hover:scale-105 transition"
            >
              {currentBombItem.icon}
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1">
            {PETS.map((p) => {
              const active = petIdx === p.id;
              return (
                <button
                  key={p.id}
                  onClick={(e) => { e.currentTarget.blur(); setPetIdx(p.id); }}
                  className={`flex flex-col items-center rounded-xl border py-1 px-0.5 transition ${
                    active
                      ? 'bg-sky-500/30 border-sky-400 border-b-2 border-b-sky-600 text-white shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                      : 'bg-white/[0.05] border-white/10 text-slate-300 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <span className="text-base sm:text-lg leading-none">{p.icon}</span>
                  <span className="text-[9px] font-extrabold mt-0.5">{p.label}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Bottom-Center: Live Stage Emote Bar (Desktop) */}
        <div className="hidden lg:flex pointer-events-auto items-center gap-1 rounded-2xl border border-white/20 bg-slate-950/82 backdrop-blur-xl px-2.5 py-1.5 shadow-xl mb-1">
          {[
            { k: '4', label: '👋' },
            { k: '1', label: '😂' },
            { k: '2', label: '😈' },
            { k: 'c2', label: '🔥 Sẵn sàng!' },
          ].map((b) => (
            <button
              key={b.k}
              onClick={(e) => { e.currentTarget.blur(); onEmote(b.k); }}
              className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 px-2.5 py-1 text-xs font-extrabold text-white transition active:scale-90"
            >
              {b.label}
            </button>
          ))}
        </div>

        {/* Bottom-Right: Battle Royale Mode/Map Selector Card + Giant PLAY Button! */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="pointer-events-auto w-full md:w-[300px] flex flex-col gap-2"
        >
          {/* Clickable Match Settings Card (Mode • Map • Bots) */}
          <button
            onClick={(e) => { e.currentTarget.blur(); setModal('match_config'); }}
            className="w-full flex items-center justify-between gap-2.5 rounded-2xl border-2 border-white/25 bg-slate-950/88 hover:bg-slate-900/95 backdrop-blur-xl px-3.5 py-2.5 text-left shadow-2xl transition group"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                <SlidersHorizontal className="w-3 h-3" />
                <span>{currentMode.icon} {currentMode.label}</span>
                <span className="text-white/30">•</span>
                <span className="text-amber-300">{bots === 0 ? 'Không Bot' : `+${bots} Bot`}</span>
              </div>
              <div className="text-sm font-extrabold text-white truncate mt-0.5">
                {currentMap.icon} {currentMap.name}
              </div>
            </div>
            <div className="shrink-0 flex items-center gap-1 rounded-xl bg-white/10 group-hover:bg-sky-500/30 border border-white/15 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-100 transition">
              <span>{isHost ? 'Đổi' : 'Xem'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </div>
          </button>

          {/* Iconic Giant Battle Royale Start Button */}
          <motion.button
            whileHover={connected && isHost ? { scale: 1.02 } : undefined}
            whileTap={connected && isHost ? { scale: 0.97 } : undefined}
            disabled={!connected || !isHost}
            onClick={(e) => { e.currentTarget.blur(); onStart(); }}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl border-b-4 py-3.5 font-display text-lg sm:text-xl font-extrabold tracking-wide text-white shadow-2xl transition ${
              connected && isHost
                ? 'bg-gradient-to-b from-amber-400 via-orange-500 to-orange-600 hover:from-amber-300 hover:to-orange-500 border-orange-800 active:border-b-0 active:translate-y-1 shadow-orange-500/35'
                : 'bg-slate-800/90 border-slate-950 text-slate-300 cursor-not-allowed'
            }`}
          >
            <Play className="w-5 h-5 fill-current" />
            {!connected ? 'ĐANG KẾT NỐI...' : isHost ? 'BẮT ĐẦU TRẬN' : 'CHỜ CHỦ PHÒNG...'}
          </motion.button>
        </motion.div>
      </div>

      {/* OVERLAY MODALS (Match Config / Room Join / Squad List / Public Rooms / Leaderboard) */}
      <AnimatePresence>
        {modal !== 'none' && (
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => { if (e.target === e.currentTarget) setModal('none'); }}
            className="fixed inset-0 z-[60] pointer-events-auto flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          >
            {/* 1. Match Config Modal (Mode + 7 Maps + Bots) */}
            {modal === 'match_config' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                className="w-full max-w-md max-h-[86vh] overflow-y-auto touch-pan-y rounded-2xl border-2 border-white/25 bg-slate-950/96 backdrop-blur-2xl p-4 sm:p-5 text-slate-100 shadow-2xl"
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white leading-none">CÀI ĐẶT TRẬN ĐẤU</h2>
                    <p className="text-[11px] font-semibold text-slate-400 mt-1">
                      {isHost ? 'Chọn chế độ, bản đồ (xem trước 3D) và số Bot AI' : '👑 Chỉ Chủ phòng có thể thay đổi cài đặt'}
                    </p>
                  </div>
                  <button onClick={() => setModal('none')} aria-label="Đóng" className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">Chế độ chơi</div>
                <div className="grid grid-cols-3 gap-1.5 mb-3.5">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      disabled={!isHost}
                      onClick={() => setMode(m.id)}
                      className={`rounded-xl border py-2 px-2 text-center transition ${
                        mode === m.id
                          ? 'bg-gradient-to-b from-orange-400 to-orange-500 border-orange-300 border-b-[3px] border-b-orange-700 text-white shadow-md'
                          : 'bg-white/[0.05] border-white/12 text-slate-300 hover:bg-white/10'
                      } ${!isHost ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                      <div className="text-xs font-extrabold">{m.icon} {m.label}</div>
                    </button>
                  ))}
                </div>

                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">Bản đồ (7 Map Concept)</div>
                <div className="grid grid-cols-2 gap-1.5 mb-3.5">
                  {MAPS.map((mp) => {
                    const active = mapId === mp.id;
                    return (
                      <button
                        key={mp.id}
                        disabled={!isHost}
                        onClick={() => setMapId(mp.id)}
                        className={`flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition ${
                          active
                            ? 'bg-amber-400/20 border-amber-400 border-b-[3px] border-b-amber-600 text-white'
                            : 'bg-white/[0.05] border-white/12 text-slate-300 hover:bg-white/10'
                        } ${!isHost ? 'opacity-70 cursor-not-allowed' : ''}`}
                      >
                        <span className="text-xs font-extrabold leading-tight">{mp.icon} {mp.name}</span>
                        <span className="text-[10px] text-slate-400 mt-0.5">{mp.desc}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between mb-4">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Thêm Bot AI</span>
                  <div className="flex gap-1.5">
                    {[0, 7, 11, 15].map((n) => (
                      <button
                        key={n}
                        disabled={!isHost}
                        onClick={() => setBots(n)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-extrabold tabular-nums transition ${
                          bots === n
                            ? 'bg-white text-slate-950 border-white border-b-2 border-b-slate-400'
                            : 'bg-white/[0.05] border-white/12 text-slate-300 hover:text-white'
                        } ${!isHost ? 'opacity-65 cursor-not-allowed' : ''}`}
                      >
                        {n === 0 ? '0 Bot' : `+${n}`}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => setModal('none')}
                  className="w-full rounded-xl bg-sky-600 hover:bg-sky-500 py-2.5 text-xs font-extrabold text-white transition"
                >
                  Xong
                </button>
              </motion.div>
            )}

            {/* 2. Room Join / Create Modal */}
            {modal === 'room_join' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                className="w-full max-w-sm rounded-2xl border-2 border-white/25 bg-slate-950/96 backdrop-blur-2xl p-4 text-slate-100 shadow-2xl"
              >
                <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-white/10">
                  <span className="text-sm font-extrabold text-white">🚪 Vào Phòng / Tạo Phòng Mới</span>
                  <button onClick={() => setModal('none')} aria-label="Đóng" className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 mb-3">
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => { if (e.key === 'Enter') submitJoin(); }}
                    maxLength={6}
                    autoFocus
                    placeholder="Nhập mã phòng (vd: AB12)..."
                    className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-extrabold text-white placeholder-slate-500 uppercase tracking-widest focus:border-sky-400 focus:outline-none select-text"
                  />
                  <button
                    onClick={submitJoin}
                    className="inline-flex items-center gap-1 rounded-xl bg-sky-500 hover:bg-sky-400 px-3.5 py-2 text-xs font-extrabold text-white transition"
                  >
                    <LogIn className="w-3.5 h-3.5" /> Vào
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => { onCopyLink(); setModal('none'); }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 py-2 text-xs font-extrabold text-emerald-200 transition"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Link #{roomId}
                  </button>
                  <button
                    onClick={() => { onNewRoom(); setModal('none'); }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 py-2 text-xs font-extrabold text-white transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Tạo phòng mới
                  </button>
                </div>
              </motion.div>
            )}

            {/* 3. Full Squad / Waiting Room Members Modal */}
            {modal === 'squad' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                className="w-full max-w-sm max-h-[75vh] overflow-y-auto touch-pan-y rounded-2xl border-2 border-white/25 bg-slate-950/96 backdrop-blur-2xl p-4 text-slate-100 shadow-2xl"
              >
                <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-white/15">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-sky-400" />
                    <span className="text-sm font-extrabold text-white">Thành Viên Phòng #{roomId || '----'}</span>
                    <span className="rounded bg-sky-500/20 border border-sky-400/35 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-300 tabular-nums">
                      {humans.length}/16
                    </span>
                  </div>
                  <button onClick={() => setModal('none')} aria-label="Đóng" className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  {humans.map((m) => {
                    const isMe = m.id === myId;
                    const isRoomHost = m.id === hostId;
                    const hatIcon = HAT_ICONS[Math.abs(m.hat || 0) % HAT_ICONS.length];
                    return (
                      <div
                        key={m.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                          isMe ? 'bg-sky-500/20 border-sky-400/55 text-white' : 'bg-white/[0.06] border-white/12 text-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-xl bg-slate-900 border border-white/15 flex items-center justify-center text-lg shrink-0">
                            {PET_ICONS[Math.abs(m.color || 0) % 6]}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold truncate flex items-center gap-1">
                              {isRoomHost && <span title="Chủ phòng">👑</span>}
                              <span className="truncate">{m.name}</span>
                              {hatIcon && <span>{hatIcon}</span>}
                            </div>
                            <div className="text-[10px] font-bold text-slate-400">
                              {isRoomHost ? 'Chủ phòng' : 'Thành viên'}{isMe ? ' • Bạn' : ''}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md bg-emerald-500/20 border border-emerald-400/35 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                          Sẵn sàng
                        </span>
                      </div>
                    );
                  })}

                  {humans.length < 16 && (
                    <button
                      onClick={() => { onCopyLink(); setModal('none'); }}
                      className="mt-1 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/25 hover:border-sky-400/60 hover:bg-sky-500/10 py-2.5 text-xs font-extrabold text-slate-200 hover:text-sky-200 transition"
                    >
                      <UserPlus className="w-4 h-4" /> Mời bạn vào phòng (Copy Link)
                    </button>
                  )}
                </div>
              </motion.div>
            )}

            {/* 4 & 5. Public Rooms & Leaderboard Modals */}
            {(modal === 'rooms' || modal === 'leaderboard') && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                className="w-full max-w-sm max-h-[75vh] overflow-y-auto touch-pan-y rounded-2xl border-2 border-white/25 bg-slate-950/96 backdrop-blur-2xl p-4 text-slate-100 shadow-2xl"
              >
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/15">
                  <span className="text-sm font-extrabold text-white">
                    {modal === 'rooms' ? '🌐 Danh Sách Phòng Đang Mở' : '🏆 Bảng Xếp Hạng Server'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => fetchPanelData(modal)}
                      aria-label="Làm mới danh sách"
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${panelLoading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      onClick={() => setModal('none')}
                      aria-label="Đóng bảng"
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {panelLoading ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs font-bold text-slate-300">
                    <Loader2 className="w-4 h-4 animate-spin text-sky-400" /> Đang tải dữ liệu...
                  </div>
                ) : panelError ? (
                  <div className="text-xs font-bold text-red-300 text-center py-6">{panelError}</div>
                ) : modal === 'rooms' ? (
                  <div className="flex flex-col gap-2">
                    {publicRooms.length === 0 ? (
                      <div className="text-xs font-semibold text-slate-300 text-center py-5">Chưa có phòng công khai nào khác</div>
                    ) : publicRooms.map((rm) => (
                      <div key={rm.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.07] border border-white/15 px-3 py-2">
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                            <span className="font-mono text-sky-300">{rm.id}</span>
                            <span className="text-[11px] text-slate-300">• {rm.humans} người</span>
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">{rm.mapName} • {rm.phase === 'lobby' ? 'Đang chờ' : 'Đang đấu'}</div>
                        </div>
                        {rm.id !== roomId ? (
                          <button
                            onClick={() => { onJoinRoom(rm.id); setModal('none'); }}
                            className="shrink-0 rounded-lg bg-sky-500 hover:bg-sky-400 px-3 py-1 text-[11px] font-extrabold text-white"
                          >
                            Vào
                          </button>
                        ) : (
                          <span className="shrink-0 text-[11px] font-extrabold text-emerald-300">Phòng bạn</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {leaders.length === 0 ? (
                      <div className="text-xs font-semibold text-slate-300 text-center py-5">Hãy chơi 1 trận để ghi danh lên bảng vàng!</div>
                    ) : leaders.map((ld, idx) => (
                      <div key={`${ld.name}-${idx}`} className="flex items-center justify-between rounded-xl bg-white/[0.07] border border-white/15 px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-black w-5 text-center text-white">
                            {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                          </span>
                          <span className="text-sm">{PET_ICONS[Math.abs(ld.petIdx || 0) % 6]}</span>
                          <span className="text-xs font-extrabold text-white truncate">{ld.name}</span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-bold tabular-nums shrink-0">
                          <span className="text-amber-300">🏆 {ld.wins}</span>
                          <span className="text-orange-400">💥 {ld.kos}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
