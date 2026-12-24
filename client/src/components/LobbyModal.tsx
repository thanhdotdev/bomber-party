import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, Sparkles, LogIn, Play, ShoppingBag, Coins, Flame } from 'lucide-react';
import { LobbyMember } from '../engine/BomberEngine';
import { PET_ICONS } from '../engine/characters';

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
  onOpenShop: () => void;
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
  { id: 'classic', icon: '🌀', name: 'Thành Cổ Portal', desc: 'Cổng dịch chuyển' },
  { id: 'factory', icon: '🏭', name: 'Xưởng Băng Chuyền', desc: 'Cuốn người & bom' },
  { id: 'jungle', icon: '🌿', name: 'Rừng Rậm Bụi Cỏ', desc: 'Nấp giấu bom' },
  { id: 'ice', icon: '❄️', name: 'Sân Băng Siêu Tốc', desc: 'Tăng tốc & tuyết rơi' },
  { id: 'pirate', icon: '🏴‍☠️', name: 'Tàu Cướp Biển', desc: 'Boong gỗ & băng chuyền' },
  { id: 'desert', icon: '🏜️', name: 'Đền Sa Mạc', desc: 'Đài đuốc & gió cát' },
  { id: 'lego', icon: '🧱', name: 'Thành Phố Lego', desc: 'Gạch 4 nút & cổng' },
];

export const LobbyModal: React.FC<LobbyProps> = ({
  roomId, myId, members, name, setName, petIdx, setPetIdx, hatIdx, cycleHat,
  mode, setMode, mapId, setMapId, bots, setBots, coins, onOpenShop, onCopyLink, onNewRoom, onJoinRoom, onStart,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const humans = members.filter((m) => !m.isBot);

  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-start p-4 sm:p-6 bg-gradient-to-r from-slate-950/75 via-slate-950/25 to-transparent">
      {/* Sleek Obsidian Glass Left Command Dock — leaves live 3D arena unobstructed on the right! */}
      <motion.div
        initial={{ opacity: 0, x: -32 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -32 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="pointer-events-auto w-full max-w-[420px] max-h-[92vh] overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/82 backdrop-blur-xl p-5 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
      >
        {/* Header & Shop */}
        <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center shadow-lg shadow-orange-500/25">
              <Flame className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-white leading-none">
                BOMBER PARTY <span className="text-orange-400">3D</span>
              </h1>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">
                Multiplayer 8–16P • Boss Raid • GLB 3D
              </p>
            </div>
          </div>

          <button
            onClick={(e) => { e.currentTarget.blur(); onOpenShop(); }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300 transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Shop</span>
            <span className="ml-0.5 inline-flex items-center gap-0.5 text-amber-200 tabular-nums">
              <Coins className="w-3 h-3 text-amber-400" />{coins}
            </span>
          </button>
        </div>

        {/* Private Room Bar */}
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5 mb-3.5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Phòng</span>
              <span className="font-mono text-sm font-bold tracking-widest text-orange-300 bg-orange-500/15 border border-orange-400/25 px-2.5 py-0.5 rounded-md">
                {roomId || '----'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={(e) => { e.currentTarget.blur(); onCopyLink(); }}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/15 px-2.5 py-1 text-[11px] font-bold text-slate-200 transition"
              >
                <Copy className="w-3 h-3" /> Copy Link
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
              className="flex-1 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-white placeholder-slate-500 uppercase tracking-wider focus:border-orange-400/60 focus:outline-none select-text"
            />
            <button
              onClick={(e) => {
                e.currentTarget.blur();
                if (joinCode.trim()) { onJoinRoom(joinCode.trim()); setJoinCode(''); }
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 hover:bg-white/15 px-3 py-1 text-xs font-bold text-white transition"
            >
              <LogIn className="w-3 h-3" /> Vào
            </button>
          </div>

          {humans.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-white/5">
              {humans.map((m) => (
                <span key={m.id} className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 border border-white/10 px-2 py-0.5 text-[11px] font-bold text-slate-200">
                  {PET_ICONS[Math.abs(m.color || 0) % 6]} {m.name}{m.id === myId ? ' (Bạn)' : ''}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Name & Accessory */}
        <div className="flex gap-2 mb-3.5">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') onStart(); }}
            maxLength={14}
            placeholder="Tên nhân vật..."
            className="flex-1 rounded-xl border border-white/12 bg-slate-900/90 px-3 py-2 text-sm font-bold text-white placeholder-slate-500 focus:border-orange-400/70 focus:outline-none select-text"
          />
          <button
            onClick={(e) => { e.currentTarget.blur(); cycleHat(); }}
            className="rounded-xl border border-white/12 bg-white/[0.06] hover:bg-white/12 px-3 py-2 text-xs font-bold text-slate-200 transition whitespace-nowrap"
          >
            {HAT_LABELS[hatIdx]}
          </button>
        </div>

        {/* 6 Adorable 2-Legged Chibi Pets */}
        <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1.5">Thú Cưng Chibi 3D</div>
        <div className="grid grid-cols-6 gap-1.5 mb-3.5">
          {PETS.map((p) => {
            const active = petIdx === p.id;
            return (
              <button
                key={p.id}
                onClick={(e) => { e.currentTarget.blur(); setPetIdx(p.id); }}
                className={`flex flex-col items-center rounded-xl border py-1.5 px-1 transition ${
                  active
                    ? 'bg-orange-500/20 border-orange-400 text-white shadow-[0_0_16px_rgba(249,115,22,0.28)]'
                    : 'bg-white/[0.03] border-white/10 text-slate-400 hover:bg-white/[0.08] hover:text-slate-200'
                }`}
              >
                <span className="text-lg leading-none">{p.icon}</span>
                <span className="text-[10px] font-bold mt-1">{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mode */}
        <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1.5">Chế độ chơi</div>
        <div className="grid grid-cols-3 gap-1.5 mb-3.5">
          {[
            { id: 'solo' as const, label: '🏆 Sinh Tồn' },
            { id: 'team' as const, label: '⚔️ Đấu Đội' },
            { id: 'boss' as const, label: '🦖 Săn Trùm' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={(e) => { e.currentTarget.blur(); setMode(m.id); }}
              className={`rounded-xl border py-2 px-2 text-xs font-bold transition ${
                mode === m.id
                  ? 'bg-orange-500 border-orange-400 text-white shadow-md shadow-orange-500/25'
                  : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.09]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* 4 Interactive Maps */}
        <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-1.5">Đấu trường</div>
        <div className="grid grid-cols-2 gap-1.5 mb-3.5">
          {MAPS.map((mp) => {
            const active = mapId === mp.id;
            return (
              <button
                key={mp.id}
                onClick={(e) => { e.currentTarget.blur(); setMapId(mp.id); }}
                className={`flex flex-col items-start rounded-xl border px-2.5 py-1.5 text-left transition ${
                  active
                    ? 'bg-amber-500/15 border-amber-400/70 text-white'
                    : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                <span className="text-xs font-bold">{mp.icon} {mp.name}</span>
                <span className="text-[10px] text-slate-400">{mp.desc}</span>
              </button>
            );
          })}
        </div>

        {/* Bots */}
        <div className="flex items-center justify-between mb-4">
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Bot AI</span>
          <div className="flex gap-1">
            {[0, 7, 11, 15].map((n) => (
              <button
                key={n}
                onClick={(e) => { e.currentTarget.blur(); setBots(n); }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold tabular-nums transition ${
                  bots === n
                    ? 'bg-white text-slate-950 border-white'
                    : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {n === 0 ? '0' : `${n + 1}P`}
              </button>
            ))}
          </div>
        </div>

        {/* Start CTA */}
        <motion.button
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.98 }}
          onClick={(e) => { e.currentTarget.blur(); onStart(); }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 py-3 font-display text-lg font-bold tracking-wide text-white shadow-lg shadow-orange-500/30 transition"
        >
          <Play className="w-5 h-5 fill-current" /> VÀO TRẬN
        </motion.button>
      </motion.div>
    </div>
  );
};
