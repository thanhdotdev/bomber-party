import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Copy, Sparkles, LogIn, Play, ShoppingBag, Coins, Flame,
  Globe, Trophy, Compass, X, RefreshCw, Music, Volume2, VolumeX, Loader2,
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

export const LobbyModal: React.FC<LobbyProps> = ({
  connected, roomId, myId, hostId, isHost, members, name, setName, petIdx, setPetIdx, hatIdx, cycleHat,
  mode, setMode, mapId, setMapId, bots, setBots, coins, equippedBomb, bgmOn, sfxOn, onToggleBGM, onToggleSFX,
  onOpenShop, onEmote, onJoystick, onToggleHubRoam, onCopyLink, onNewRoom, onJoinRoom, onStart,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [roamMode, setRoamMode] = useState(false);
  const [panel, setPanel] = useState<'none' | 'rooms' | 'leaderboard'>('none');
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
    if (panel === 'rooms' || panel === 'leaderboard') fetchPanelData(panel);
  }, [panel]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (panel !== 'none') setPanel('none');
        else if (roamMode) toggleRoam(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, roamMode]);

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
    }
  };

  const humans = members.filter((m) => !m.isBot);
  const currentBombItem = SHOP_ITEMS.find((i) => i.category === 'bomb' && i.value === equippedBomb) || SHOP_ITEMS[0];
  const currentMap = MAPS.find((m) => m.id === mapId) || MAPS[0];

  if (roamMode) {
    return (
      <div className="fixed inset-0 z-50 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => toggleRoam(false)}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-slate-950/90 hover:bg-slate-800 border-2 border-white/25 border-b-4 border-b-slate-950 px-3.5 py-2 text-xs font-extrabold text-white shadow-xl transition"
          >
            📋 Mở Bảng Sảnh <span className="hidden sm:inline text-slate-400">(Esc)</span>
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

        {/* Mobile Touch Joystick during 3D Hub Roam */}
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

        {/* Social Hub Quick Chat & Emotes Bar */}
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
    <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center md:justify-between p-3 sm:p-5 bg-gradient-to-r from-slate-950/70 via-slate-950/20 to-transparent">
      {/* Compact Left Command Dock — leaves the Live 3D Showcase Podium completely open on Desktop */}
      <motion.div
        initial={{ opacity: 0, x: -28 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -28 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
        className="pointer-events-auto w-full max-w-[400px] max-h-[94vh] overflow-y-auto touch-pan-y rounded-3xl border-2 border-white/20 bg-slate-950/90 backdrop-blur-xl p-3.5 sm:p-4 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
      >
        {/* Header & Shop */}
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 border-b-2 border-blue-800 flex items-center justify-center shadow-lg shadow-sky-500/30 shrink-0">
              <Flame className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white leading-none truncate">
                BOMBER PARTY <span className="text-sky-400">3D</span>
              </h1>
              <p className="text-[10px] font-bold text-slate-400 mt-0.5 truncate">
                Đấu Trường 19×19 • 7 Map Concept
              </p>
            </div>
          </div>

          <button
            onClick={(e) => { e.currentTarget.blur(); onOpenShop(); }}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 border-b-[3px] border-amber-700 active:border-b-0 active:translate-y-[2px] px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-md transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Shop</span>
            <span className="inline-flex items-center gap-0.5 bg-slate-950/20 rounded-md px-1.5 py-0.5 text-[11px] tabular-nums">
              <Coins className="w-3 h-3 text-slate-950" />{coins}
            </span>
          </button>
        </div>

        {/* Mobile Quick Utility Row (Rooms / Leaderboard / Roam / Audio) */}
        <div className="flex md:hidden items-center justify-between gap-1.5 mb-3">
          <div className="flex items-center gap-1 flex-wrap">
            <button
              onClick={() => setPanel(panel === 'rooms' ? 'none' : 'rooms')}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                panel === 'rooms' ? 'bg-sky-600 border-sky-400 text-white' : 'bg-white/[0.06] border-white/15 text-sky-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" /> Phòng
            </button>
            <button
              onClick={() => setPanel(panel === 'leaderboard' ? 'none' : 'leaderboard')}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                panel === 'leaderboard' ? 'bg-amber-500 border-amber-300 text-slate-950' : 'bg-white/[0.06] border-white/15 text-amber-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" /> BXH
            </button>
            <button
              onClick={() => toggleRoam(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-600/80 px-2.5 py-1.5 text-[11px] font-extrabold text-white"
            >
              <Compass className="w-3.5 h-3.5" /> Dạo 3D
            </button>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onToggleBGM}
              aria-label="Bật hoặc tắt nhạc nền"
              className={`w-8 h-8 rounded-xl border border-white/15 bg-white/[0.06] flex items-center justify-center text-white ${!bgmOn ? 'opacity-45' : ''}`}
            >
              <Music className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onToggleSFX}
              aria-label="Bật hoặc tắt hiệu ứng âm thanh"
              className={`w-8 h-8 rounded-xl border border-white/15 bg-white/[0.06] flex items-center justify-center text-white ${!sfxOn ? 'opacity-45' : ''}`}
            >
              {sfxOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Private Room Bar */}
        <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-2.5 mb-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-amber-400 animate-pulse'}`} />
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Phòng</span>
              <span className="font-mono text-xs font-extrabold tracking-widest text-sky-300 bg-sky-500/15 border border-sky-400/30 px-2 py-0.5 rounded-lg">
                {roomId || '----'}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={(e) => { e.currentTarget.blur(); onCopyLink(); }}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/15 px-2 py-1 text-[11px] font-bold text-slate-100 transition"
              >
                <Copy className="w-3 h-3" /> Link
              </button>
              <button
                onClick={(e) => { e.currentTarget.blur(); onNewRoom(); }}
                className="inline-flex items-center gap-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 px-2 py-1 text-[11px] font-bold text-slate-300 transition"
                title="Tạo mã phòng mới"
              >
                <Sparkles className="w-3 h-3" /> Mới
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === 'Enter') submitJoin(); }}
              maxLength={6}
              placeholder="Nhập mã phòng bạn bè..."
              aria-label="Nhập mã phòng bạn bè"
              className="flex-1 rounded-xl border border-white/10 bg-slate-950/75 px-2.5 py-1.5 text-xs font-bold text-white placeholder-slate-500 uppercase tracking-wider focus:border-sky-400/70 focus:outline-none select-text"
            />
            <button
              onClick={(e) => { e.currentTarget.blur(); submitJoin(); }}
              className="inline-flex items-center gap-1 rounded-xl bg-sky-500 hover:bg-sky-400 border-b-2 border-sky-700 active:border-b-0 px-3 py-1.5 text-xs font-extrabold text-white transition"
            >
              <LogIn className="w-3 h-3" /> Vào
            </button>
          </div>

          {humans.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-white/5">
              {humans.map((m) => (
                <span key={m.id} className="inline-flex items-center gap-1 rounded-lg bg-slate-800/90 border border-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                  {m.id === hostId && <span title="Chủ phòng">👑</span>}
                  {PET_ICONS[Math.abs(m.color || 0) % 6]} {m.name}{m.id === myId ? ' (Bạn)' : ''}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Name & Hat */}
        <div className="flex gap-1.5 mb-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && connected && isHost) onStart(); }}
            maxLength={14}
            placeholder="Tên nhân vật..."
            aria-label="Tên nhân vật"
            className="flex-1 rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 text-xs font-extrabold text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none select-text"
          />
          <button
            onClick={(e) => { e.currentTarget.blur(); cycleHat(); }}
            title="Đổi nhanh phụ kiện đã mở khóa"
            className="rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 border-b-2 border-b-slate-950 px-2.5 py-2 text-xs font-extrabold text-amber-200 transition whitespace-nowrap"
          >
            {HAT_LABELS[hatIdx] || HAT_LABELS[0]}
          </button>
        </div>

        {/* 6 Chibi Pets */}
        <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400 mb-1.5">Chọn Thú Cưng 3D</div>
        <div className="grid grid-cols-6 gap-1 mb-3">
          {PETS.map((p) => {
            const active = petIdx === p.id;
            return (
              <button
                key={p.id}
                onClick={(e) => { e.currentTarget.blur(); setPetIdx(p.id); }}
                className={`flex flex-col items-center rounded-xl border py-1.5 px-0.5 transition ${
                  active
                    ? 'bg-sky-500/25 border-sky-400 border-b-[3px] border-b-sky-600 text-white shadow-[0_0_14px_rgba(56,189,248,0.3)]'
                    : 'bg-white/[0.04] border-white/10 text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="text-lg leading-none">{p.icon}</span>
                <span className="text-[9px] font-extrabold mt-1">{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mobile Equipped Bomb Quick Bar */}
        <div className="flex md:hidden items-center justify-between gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-2.5 py-1.5 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base">{currentBombItem.icon}</span>
            <span className="text-[11px] font-extrabold text-white truncate">{currentBombItem.name}</span>
          </div>
          <button
            onClick={(e) => { e.currentTarget.blur(); onOpenShop(); }}
            className="shrink-0 rounded-lg bg-amber-400/20 border border-amber-400/40 px-2.5 py-1 text-[10px] font-extrabold text-amber-200"
          >
            Đổi Bom
          </button>
        </div>

        {/* Mode */}
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">Chế độ chơi</span>
          {!isHost && <span className="text-[10px] font-bold text-amber-300">👑 Chủ phòng chọn</span>}
        </div>
        <div className="grid grid-cols-3 gap-1.5 mb-3">
          {[
            { id: 'solo' as const, label: '🏆 Sinh Tồn' },
            { id: 'team' as const, label: '⚔️ Đấu Đội' },
            { id: 'boss' as const, label: '🦖 Săn Trùm' },
          ].map((m) => (
            <button
              key={m.id}
              disabled={!isHost}
              onClick={(e) => { e.currentTarget.blur(); setMode(m.id); }}
              className={`rounded-xl border py-1.5 px-1.5 text-[11px] font-extrabold transition ${
                mode === m.id
                  ? 'bg-gradient-to-b from-orange-400 to-orange-500 border-orange-300 border-b-[3px] border-b-orange-700 text-white shadow-md'
                  : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/10'
              } ${!isHost ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* 7 Concept Maps (Live Preview!) */}
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">Bản Đồ (Xem trước 3D)</span>
          <span className="text-[10px] font-bold text-sky-300">{currentMap.icon} {currentMap.name}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 mb-3">
          {MAPS.map((mp) => {
            const active = mapId === mp.id;
            return (
              <button
                key={mp.id}
                disabled={!isHost}
                onClick={(e) => { e.currentTarget.blur(); setMapId(mp.id); }}
                className={`flex flex-col items-start rounded-xl border px-2.5 py-1.5 text-left transition ${
                  active
                    ? 'bg-amber-400/20 border-amber-400 border-b-[3px] border-b-amber-600 text-white'
                    : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/10'
                } ${!isHost ? 'opacity-70 cursor-not-allowed' : ''}`}
              >
                <span className="text-[11px] font-extrabold leading-tight">{mp.icon} {mp.name}</span>
                <span className="text-[9px] text-slate-400 mt-0.5">{mp.desc}</span>
              </button>
            );
          })}
        </div>

        {/* Bots */}
        <div className="flex items-center justify-between mb-3.5">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">Thêm Bot AI</span>
          <div className="flex gap-1">
            {[0, 7, 11, 15].map((n) => (
              <button
                key={n}
                disabled={!isHost}
                onClick={(e) => { e.currentTarget.blur(); setBots(n); }}
                className={`rounded-lg border px-2 py-1 text-[11px] font-extrabold tabular-nums transition ${
                  bots === n
                    ? 'bg-white text-slate-950 border-white border-b-2 border-b-slate-400'
                    : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-white'
                } ${!isHost ? 'opacity-65 cursor-not-allowed' : ''}`}
              >
                {n === 0 ? '0 Bot' : `+${n}`}
              </button>
            ))}
          </div>
        </div>

        {/* Juicy 3D Arcade Start Button */}
        <motion.button
          whileHover={connected && isHost ? { scale: 1.015 } : undefined}
          whileTap={connected && isHost ? { scale: 0.97 } : undefined}
          disabled={!connected || !isHost}
          onClick={(e) => { e.currentTarget.blur(); onStart(); }}
          className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl border-b-4 py-3 font-display text-base sm:text-lg font-extrabold tracking-wide text-white shadow-xl transition ${
            connected && isHost
              ? 'bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 border-emerald-800 active:border-b-0 active:translate-y-1 shadow-emerald-500/30'
              : 'bg-slate-800 border-slate-950 text-slate-400 cursor-not-allowed'
          }`}
        >
          <Play className="w-5 h-5 fill-current" />
          {!connected ? 'ĐANG KẾT NỐI SERVER...' : isHost ? 'VÀO TRẬN NGAY' : 'CHỜ CHỦ PHÒNG BẮT ĐẦU...'}
        </motion.button>
      </motion.div>

      {/* Right Side Floating Controls (Desktop) */}
      <div className="hidden md:flex flex-col justify-between items-end self-stretch pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={onToggleBGM}
            title="Bật/tắt nhạc nền"
            aria-label="Bật hoặc tắt nhạc nền"
            className={`w-9 h-9 rounded-full border-2 border-white/25 bg-slate-950/88 hover:bg-slate-800 shadow-xl flex items-center justify-center text-white transition ${!bgmOn ? 'opacity-45' : ''}`}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleSFX}
            title="Bật/tắt âm thanh"
            aria-label="Bật hoặc tắt hiệu ứng âm thanh"
            className={`w-9 h-9 rounded-full border-2 border-white/25 bg-slate-950/88 hover:bg-slate-800 shadow-xl flex items-center justify-center text-white transition ${!sfxOn ? 'opacity-45' : ''}`}
          >
            {sfxOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setPanel(panel === 'rooms' ? 'none' : 'rooms')}
            className={`inline-flex items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2 text-xs font-extrabold shadow-xl transition ${
              panel === 'rooms'
                ? 'bg-sky-600 border-sky-300 text-white'
                : 'bg-slate-950/88 hover:bg-slate-800 border-white/25 text-sky-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" /> Phòng Công Khai
          </button>
          <button
            onClick={() => setPanel(panel === 'leaderboard' ? 'none' : 'leaderboard')}
            className={`inline-flex items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2 text-xs font-extrabold shadow-xl transition ${
              panel === 'leaderboard'
                ? 'bg-amber-500 border-amber-300 text-slate-950'
                : 'bg-slate-950/88 hover:bg-slate-800 border-white/25 text-amber-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> Xếp Hạng
          </button>
          <button
            onClick={() => toggleRoam(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-emerald-300/45 bg-emerald-600/92 hover:bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-white shadow-xl transition"
          >
            <Compass className="w-3.5 h-3.5" /> Dạo Sảnh 3D
          </button>
        </div>

        {/* Bottom-Right Live Showcase Tag */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-white/25 bg-slate-950/88 backdrop-blur-xl px-4 py-2.5 shadow-2xl"
        >
          <div
            style={{ background: `linear-gradient(135deg, ${currentBombItem.previewColor}, ${currentBombItem.accentColor || currentBombItem.previewColor})` }}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-inner ring-2 ring-white/30"
          >
            {currentBombItem.icon}
          </div>
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300">Đang trang bị</div>
            <div className="text-xs font-extrabold text-white">{currentBombItem.name}</div>
          </div>
          <button
            onClick={(e) => { e.currentTarget.blur(); onOpenShop(); }}
            className="ml-1 rounded-xl bg-white/15 hover:bg-white/25 border-b-2 border-slate-950/60 px-3 py-1.5 text-[11px] font-extrabold text-amber-200 transition"
          >
            Đổi Bom
          </button>
        </motion.div>
      </div>

      {/* High-Contrast Dark Overlay Modal for Public Rooms & Leaderboard (works cleanly on BOTH Desktop & Mobile!) */}
      <AnimatePresence>
        {panel !== 'none' && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={panel === 'rooms' ? 'Danh sách phòng công khai' : 'Bảng xếp hạng Server'}
            onClick={(e) => { if (e.target === e.currentTarget) setPanel('none'); }}
            className="fixed inset-0 z-[60] pointer-events-auto flex items-center justify-center md:items-start md:justify-end bg-slate-950/55 md:bg-transparent p-4 md:pt-16 md:pr-5"
          >
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              className="w-full max-w-sm md:w-80 max-h-[70vh] overflow-y-auto touch-pan-y rounded-2xl border-2 border-white/25 bg-slate-950/96 backdrop-blur-2xl p-4 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.8)]"
            >
              <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/15">
                <span className="text-sm font-extrabold text-white">
                  {panel === 'rooms' ? '🌐 Danh Sách Phòng Đang Mở' : '🏆 Bảng Xếp Hạng Server'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => fetchPanelData(panel)}
                    aria-label="Làm mới danh sách"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${panelLoading ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    onClick={() => setPanel('none')}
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
              ) : panel === 'rooms' ? (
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
                          onClick={() => { onJoinRoom(rm.id); setPanel('none'); }}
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
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
