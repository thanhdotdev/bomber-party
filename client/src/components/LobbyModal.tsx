import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Sparkles, LogIn, Play, ShoppingBag, Coins, Flame, Globe, Trophy, Compass, X, RefreshCw } from 'lucide-react';
import { LobbyMember } from '../engine/BomberEngine';
import { PET_ICONS } from '../engine/characters';
import { SHOP_ITEMS } from '../store/shop';

interface LobbyProps {
  roomId: string;
  myId: string | null;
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
  onOpenShop: () => void;
  onEmote: (k: string) => void;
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

const HAT_LABELS = ['✨ Tự nhiên', '👑 Vương miện', '🕶️ Kính râm', '🧣 Khăn đỏ', '😇 Cánh Thần', '🏴‍☠️ Hải Tặc'];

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
  roomId, myId, members, name, setName, petIdx, setPetIdx, hatIdx, cycleHat,
  mode, setMode, mapId, setMapId, bots, setBots, coins, equippedBomb, onOpenShop, onEmote, onToggleHubRoam, onCopyLink, onNewRoom, onJoinRoom, onStart,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [roamMode, setRoamMode] = useState(false);
  const [panel, setPanel] = useState<'none' | 'rooms' | 'leaderboard'>('none');
  const [publicRooms, setPublicRooms] = useState<{ id: string; humans: number; total: number; phase: string; mapName: string; mode: string }[]>([]);
  const [leaders, setLeaders] = useState<{ name: string; wins: number; kos: number; games: number; petIdx: number }[]>([]);

  const fetchPanelData = (which: 'rooms' | 'leaderboard') => {
    if (which === 'rooms') {
      fetch('/api/rooms').then((r) => r.json()).then((d) => setPublicRooms(Array.isArray(d) ? d : [])).catch(() => {});
    } else {
      fetch('/api/leaderboard').then((r) => r.json()).then((d) => setLeaders(Array.isArray(d) ? d : [])).catch(() => {});
    }
  };

  useEffect(() => {
    if (panel === 'rooms' || panel === 'leaderboard') fetchPanelData(panel);
  }, [panel]);

  const toggleRoam = (next: boolean) => {
    setRoamMode(next);
    onToggleHubRoam(next);
  };

  const humans = members.filter((m) => !m.isBot);
  const currentBombItem = SHOP_ITEMS.find((i) => i.category === 'bomb' && i.value === equippedBomb) || SHOP_ITEMS[0];
  const currentMap = MAPS.find((m) => m.id === mapId) || MAPS[0];

  if (roamMode) {
    return (
      <div className="fixed inset-0 z-50 pointer-events-none flex flex-col justify-between p-4">
        <div className="flex items-center justify-between">
          <button
            onClick={() => toggleRoam(false)}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-slate-900/85 hover:bg-slate-800 border-2 border-white/25 border-b-4 border-b-slate-950 px-4 py-2 text-xs font-extrabold text-white shadow-xl transition"
          >
            📋 Mở Bảng Sảnh
          </button>
          <button
            onClick={() => { toggleRoam(false); onStart(); }}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 border-b-4 border-emerald-800 px-5 py-2 font-display text-sm font-extrabold text-white shadow-xl"
          >
            <Play className="w-4 h-4 fill-current" /> VÀO TRẬN
          </button>
        </div>

        {/* Social Hub Quick Chat & Emotes Bar */}
        <div className="pointer-events-auto self-center flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 border-white/20 bg-slate-900/80 backdrop-blur-xl px-3.5 py-2 shadow-2xl">
          <span className="text-[11px] font-extrabold text-sky-300 mr-1">🏝️ Sảnh 3D (WASD đi dạo):</span>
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
    <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-between p-4 sm:p-5 bg-gradient-to-r from-slate-950/65 via-slate-950/15 to-transparent">
      {/* Compact Left Command Dock — leaves the Live 3D Showcase Podium completely open on the right! */}
      <motion.div
        initial={{ opacity: 0, x: -28 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -28 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
        className="pointer-events-auto w-full max-w-[390px] max-h-[93vh] overflow-y-auto rounded-3xl border-2 border-white/20 bg-slate-900/85 backdrop-blur-xl p-4 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.5)]"
      >
        {/* Header & Shop */}
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 border-b-2 border-blue-800 flex items-center justify-center shadow-lg shadow-sky-500/30">
              <Flame className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-display text-lg font-extrabold tracking-tight text-white leading-none">
                BOMBER PARTY <span className="text-sky-400">3D</span>
              </h1>
              <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                Đấu Trường 19×19 • 7 Map Concept
              </p>
            </div>
          </div>

          <button
            onClick={(e) => { e.currentTarget.blur(); onOpenShop(); }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 border-b-[3px] border-amber-700 active:border-b-0 active:translate-y-[2px] px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-md transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Shop</span>
            <span className="ml-0.5 inline-flex items-center gap-0.5 bg-slate-950/20 rounded-md px-1.5 py-0.5 text-[11px] tabular-nums">
              <Coins className="w-3 h-3 text-slate-950" />{coins}
            </span>
          </button>
        </div>

        {/* Private Room Bar */}
        <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-2.5 mb-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5">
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
              maxLength={6}
              placeholder="Nhập mã phòng bạn bè..."
              className="flex-1 rounded-xl border border-white/10 bg-slate-950/75 px-2.5 py-1.5 text-xs font-bold text-white placeholder-slate-500 uppercase tracking-wider focus:border-sky-400/70 focus:outline-none select-text"
            />
            <button
              onClick={(e) => {
                e.currentTarget.blur();
                if (joinCode.trim()) { onJoinRoom(joinCode.trim()); setJoinCode(''); }
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-sky-500 hover:bg-sky-400 border-b-2 border-sky-700 active:border-b-0 px-3 py-1.5 text-xs font-extrabold text-white transition"
            >
              <LogIn className="w-3 h-3" /> Vào
            </button>
          </div>

          {humans.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-white/5">
              {humans.map((m) => (
                <span key={m.id} className="inline-flex items-center gap-1 rounded-lg bg-slate-800/90 border border-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-200">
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
            onKeyDown={(e) => { if (e.key === 'Enter') onStart(); }}
            maxLength={14}
            placeholder="Tên nhân vật..."
            className="flex-1 rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 text-xs font-extrabold text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none select-text"
          />
          <button
            onClick={(e) => { e.currentTarget.blur(); cycleHat(); }}
            className="rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 border-b-2 border-b-slate-950 px-2.5 py-2 text-xs font-extrabold text-amber-200 transition whitespace-nowrap"
          >
            {HAT_LABELS[hatIdx]}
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

        {/* Mode */}
        <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400 mb-1.5">Chế độ chơi</div>
        <div className="grid grid-cols-3 gap-1.5 mb-3">
          {[
            { id: 'solo' as const, label: '🏆 Sinh Tồn' },
            { id: 'team' as const, label: '⚔️ Đấu Đội' },
            { id: 'boss' as const, label: '🦖 Săn Trùm' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={(e) => { e.currentTarget.blur(); setMode(m.id); }}
              className={`rounded-xl border py-1.5 px-1.5 text-[11px] font-extrabold transition ${
                mode === m.id
                  ? 'bg-gradient-to-b from-orange-400 to-orange-500 border-orange-300 border-b-[3px] border-b-orange-700 text-white shadow-md'
                  : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/10'
              }`}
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
                onClick={(e) => { e.currentTarget.blur(); setMapId(mp.id); }}
                className={`flex flex-col items-start rounded-xl border px-2.5 py-1.5 text-left transition ${
                  active
                    ? 'bg-amber-400/20 border-amber-400 border-b-[3px] border-b-amber-600 text-white'
                    : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span className="text-[11px] font-extrabold leading-tight">{mp.icon} {mp.name}</span>
                <span className="text-[9px] text-slate-400 mt-0.5">{mp.desc}</span>
              </button>
            );
          })}
        </div>

        {/* Bots */}
        <div className="flex items-center justify-between mb-3.5">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">Số Bot AI</span>
          <div className="flex gap-1">
            {[0, 7, 11, 15].map((n) => (
              <button
                key={n}
                onClick={(e) => { e.currentTarget.blur(); setBots(n); }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold tabular-nums transition ${
                  bots === n
                    ? 'bg-white text-slate-950 border-white border-b-2 border-b-slate-400'
                    : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {n === 0 ? '0' : `${n + 1}P`}
              </button>
            ))}
          </div>
        </div>

        {/* Juicy 3D Arcade Start Button */}
        <motion.button
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.97 }}
          onClick={(e) => { e.currentTarget.blur(); onStart(); }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 border-b-4 border-emerald-800 active:border-b-0 active:translate-y-1 py-3 font-display text-lg font-extrabold tracking-wide text-white shadow-xl shadow-emerald-500/30 transition"
        >
          <Play className="w-5 h-5 fill-current" /> VÀO TRẬN NGAY
        </motion.button>
      </motion.div>

      {/* Right Side Floating Controls: Public Rooms, Leaderboard, Social Hub Roam & Live Showcase Tag */}
      <div className="hidden md:flex flex-col justify-between items-end self-stretch pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => setPanel(panel === 'rooms' ? 'none' : 'rooms')}
            className={`inline-flex items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2 text-xs font-extrabold shadow-xl transition ${
              panel === 'rooms'
                ? 'bg-sky-500 border-sky-300 text-white'
                : 'bg-slate-900/80 hover:bg-slate-800 border-white/20 text-sky-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" /> Phòng Công Khai
          </button>
          <button
            onClick={() => setPanel(panel === 'leaderboard' ? 'none' : 'leaderboard')}
            className={`inline-flex items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2 text-xs font-extrabold shadow-xl transition ${
              panel === 'leaderboard'
                ? 'bg-amber-500 border-amber-300 text-slate-950'
                : 'bg-slate-900/80 hover:bg-slate-800 border-white/20 text-amber-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> Xếp Hạng
          </button>
          <button
            onClick={() => toggleRoam(true)}
            className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-emerald-300/40 bg-emerald-600/85 hover:bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-white shadow-xl transition"
          >
            <Compass className="w-3.5 h-3.5" /> Dạo Sảnh 3D
          </button>
        </div>

        {/* Public Rooms / Leaderboard Popover */}
        <AnimatePresence>
          {panel !== 'none' && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              className="pointer-events-auto w-80 max-h-[55vh] overflow-y-auto rounded-2xl border-2 border-white/20 bg-slate-900/92 backdrop-blur-xl p-3.5 text-slate-100 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                <span className="text-xs font-extrabold text-white">
                  {panel === 'rooms' ? '🌐 Danh Sách Phòng Đang Mở' : '🏆 Bảng Xếp Hạng Server'}
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => fetchPanelData(panel)} className="p-1 rounded-lg hover:bg-white/10 text-slate-300"><RefreshCw className="w-3.5 h-3.5" /></button>
                  <button onClick={() => setPanel('none')} className="p-1 rounded-lg hover:bg-white/10 text-slate-300"><X className="w-3.5 h-3.5" /></button>
                </div>
              </div>

              {panel === 'rooms' ? (
                <div className="flex flex-col gap-1.5">
                  {publicRooms.length === 0 ? (
                    <div className="text-xs text-slate-400 text-center py-4">Chưa có phòng công khai nào khác</div>
                  ) : publicRooms.map((rm) => (
                    <div key={rm.id} className="flex items-center justify-between rounded-xl bg-white/[0.05] border border-white/10 px-2.5 py-2">
                      <div>
                        <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                          <span className="font-mono text-sky-300">{rm.id}</span>
                          <span className="text-[10px] text-slate-400">• {rm.humans} người</span>
                        </div>
                        <div className="text-[10px] text-slate-400">{rm.mapName} • {rm.phase === 'lobby' ? 'Đang chờ' : 'Đang đấu'}</div>
                      </div>
                      {rm.id !== roomId ? (
                        <button
                          onClick={() => { onJoinRoom(rm.id); setPanel('none'); }}
                          className="rounded-lg bg-sky-500 hover:bg-sky-400 px-2.5 py-1 text-[11px] font-extrabold text-white"
                        >
                          Vào
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-400">Phòng bạn</span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {leaders.length === 0 ? (
                    <div className="text-xs text-slate-400 text-center py-4">Hãy chơi 1 trận để ghi danh lên bảng vàng!</div>
                  ) : leaders.map((ld, idx) => (
                    <div key={ld.name} className="flex items-center justify-between rounded-xl bg-white/[0.05] border border-white/10 px-2.5 py-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-black w-5 text-center">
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
        </AnimatePresence>

        {/* Bottom-Right Live Showcase Tag */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-white/25 bg-slate-900/75 backdrop-blur-xl px-4 py-2.5 shadow-2xl"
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
    </div>
  );
};
