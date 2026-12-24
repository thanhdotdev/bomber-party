import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Music, Volume2, VolumeX, Settings, RotateCcw, Bot, Home, MessageCircle, Eye, Keyboard } from 'lucide-react';
import { HudSnapshot } from '../engine/BomberEngine';
import { SHOP_ITEMS } from '../store/shop';

interface HudProps {
  hud: HudSnapshot;
  isHost: boolean;
  equippedBomb: string;
  bgmOn: boolean;
  sfxOn: boolean;
  onToggleBGM: () => void;
  onToggleSFX: () => void;
  onRestart: () => void;
  onAddBot: () => void;
  onBackLobby: () => void;
  onEmote: (k: string) => void;
  onJoystick: (dx: number, dy: number) => void;
  onBomb: () => void;
  onSecondary: () => void;
}

/** Bomber VNG-style segmented circular stat dial (Speed / Fire / Bombs)! */
const RadialStatDial: React.FC<{
  icon: string;
  value: number;
  max: number;
  badgeText?: string;
  color: string;
  label: string;
}> = ({ icon, value, max, badgeText, color, label }) => {
  const segments = max;
  const filled = Math.min(max, Math.max(0, value));
  const r = 21;
  const cx = 26;
  const cy = 26;
  const circ = 2 * Math.PI * r;
  const gap = 3.5;
  const segLen = circ / segments - gap;

  return (
    <div className="relative flex flex-col items-center" title={`${label}: ${badgeText ?? value}/${max}`}>
      <div className="relative w-11 h-11 sm:w-[52px] sm:h-[52px] rounded-full bg-slate-950/90 border-2 border-white/25 shadow-[0_6px_16px_rgba(0,0,0,0.45)] flex items-center justify-center">
        <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 52 52">
          {Array.from({ length: segments }).map((_, i) => {
            const offset = -(i * (circ / segments));
            const active = i < filled;
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={active ? color : 'rgba(255,255,255,0.14)'}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={`${Math.max(2, segLen)} ${circ}`}
                strokeDashoffset={offset}
              />
            );
          })}
        </svg>
        <span className="text-base sm:text-lg leading-none drop-shadow">{icon}</span>
        <span className="absolute -bottom-1 right-0 min-w-[18px] h-[18px] rounded-full bg-slate-950 border border-white/30 px-1 text-[9px] sm:text-[10px] font-extrabold text-white flex items-center justify-center tabular-nums shadow">
          {badgeText ?? value}
        </span>
      </div>
    </div>
  );
};

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const GameHUD: React.FC<HudProps> = ({
  hud, isHost, equippedBomb, bgmOn, sfxOn, onToggleBGM, onToggleSFX, onRestart, onAddBot, onBackLobby,
  onEmote, onJoystick, onBomb, onSecondary,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const joyRef = useRef<HTMLDivElement>(null);
  const ptrId = useRef<number | null>(null);

  // Auto-hide onboarding control hint after 7s of playing
  useEffect(() => {
    if (hud.phase !== 'playing') return;
    const t = window.setTimeout(() => setShowHint(false), 7000);
    return () => clearTimeout(t);
  }, [hud.phase]);

  // Close dropdowns on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setChatOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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

  const me = hud.me;
  const isAlive = !!(me && me.alive);
  const isSpectating = hud.phase === 'playing' && !isAlive;
  const isTrapped = !!(me && me.alive && me.trapped > 0);
  const hasNeedles = (me?.needles ?? 0) > 0;
  const maxBombs = me?.maxBombs || 1;
  const availBombs = Math.max(0, maxBombs - (me?.activeBombs || 0));
  const bombIcon = SHOP_ITEMS.find((i) => i.category === 'bomb' && i.value === equippedBomb)?.icon || '🫧';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none text-slate-100">
      {/* Red pulsing screen border when trapped in water bubble! */}
      {isTrapped && (
        <div className="fixed inset-0 pointer-events-none border-[6px] border-red-500/80 animate-pulse z-10 shadow-[inset_0_0_48px_rgba(239,68,68,0.55)]" />
      )}

      {/* Unified Non-Overlapping Top Bar (Desktop & Mobile!) */}
      <div className="fixed top-2.5 inset-x-2.5 sm:top-3 sm:inset-x-3.5 flex items-start justify-between gap-1.5 z-30">
        {/* Top-Left: Alive & KO Pill */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5 rounded-2xl border-2 border-white/25 bg-slate-950/88 backdrop-blur-xl px-2.5 sm:px-3.5 py-1.5 shadow-[0_8px_20px_rgba(0,0,0,0.4)] shrink-0">
          <span className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 ${hud.connected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-red-500'}`} />
          <span className="text-[11px] sm:text-xs font-extrabold tracking-wide text-white tabular-nums whitespace-nowrap">
            {hud.mode === 'team' ? `🔵${hud.blueAlive}·🔴${hud.redAlive}` : `${hud.aliveCount}/${hud.totalPlayers}`}
          </span>
          <span className="h-3 w-px bg-white/20" />
          <span className="inline-flex items-center gap-0.5 rounded-lg bg-orange-500/20 border border-orange-400/35 px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-xs font-extrabold text-orange-300 tabular-nums whitespace-nowrap">
            💥{me?.ko || 0}
          </span>
          {hud.champName && (
            <span className="hidden lg:inline-flex items-center gap-1 rounded-lg bg-amber-400/20 border border-amber-300/35 px-2 py-0.5 text-xs font-extrabold text-amber-200 whitespace-nowrap">
              👑 {hud.champName}
            </span>
          )}
        </div>

        {/* Top-Center: Match Clock Capsule & Boss HP */}
        <div className="flex flex-col items-center gap-1.5 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2.5 rounded-2xl border-2 border-white/25 bg-slate-950/88 backdrop-blur-xl px-2 sm:px-3.5 py-1.5 shadow-[0_8px_20px_rgba(0,0,0,0.4)]">
            <span className="hidden md:inline text-xs font-extrabold text-sky-200 whitespace-nowrap">{hud.mapName}</span>
            <span
              title="Thời gian trận đấu (chiến đấu đến người cuối cùng)"
              className={`rounded-xl px-2 sm:px-2.5 py-0.5 font-mono text-xs sm:text-sm font-black tracking-wider tabular-nums shadow-inner ${
                hud.suddenDeath
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950'
              }`}
            >
              ⏱ {formatClock(hud.timeLeft)}
            </span>
            <span className={`rounded-lg px-1.5 sm:px-2 py-0.5 text-[10px] font-extrabold tracking-wide whitespace-nowrap ${
              hud.mode === 'boss'
                ? 'bg-red-500/25 text-red-200 border border-red-400/40'
                : (hud.suddenDeath ? 'bg-red-500/25 text-red-200' : 'bg-white/10 text-amber-200')
            }`}>
              {hud.mode === 'boss'
                ? '🦖 BOSS'
                : hud.suddenDeath
                  ? '🔥 SẬP TƯỜNG'
                  : (
                    <>
                      <span className="sm:hidden">🧱{hud.suddenIn}s</span>
                      <span className="hidden sm:inline">Tường sập {hud.suddenIn}s</span>
                    </>
                  )}
            </span>
          </div>

          {hud.boss && hud.boss.alive && (
            <div className="w-56 sm:w-80 rounded-2xl border-2 border-red-400/50 bg-slate-950/92 backdrop-blur-xl px-3 py-1.5 sm:py-2 shadow-2xl">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-extrabold tracking-wide mb-1">
                <span className={hud.boss.enraged ? 'text-amber-300' : 'text-red-300'}>
                  {hud.boss.enraged ? '🔥 T-REX NỔI GIẬN!' : '🦖 KHỦNG LONG T-REX'}
                </span>
                <span className="font-mono text-slate-200 tabular-nums">{hud.boss.hp}/{hud.boss.maxHP}</span>
              </div>
              <div className="w-full h-2.5 sm:h-3 rounded-full bg-slate-800 overflow-hidden border border-white/15">
                <div
                  style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHP)) * 100))}%` }}
                  className={`h-full transition-all duration-150 ${hud.boss.enraged ? 'bg-gradient-to-r from-red-600 via-orange-500 to-amber-400' : 'bg-gradient-to-r from-red-600 to-orange-500'}`}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Tactile Controls & Kill Feed */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto shrink-0">
          <div className="relative z-[60] flex items-center gap-1 sm:gap-1.5">
            <button
              onClick={(e) => { e.currentTarget.blur(); onToggleBGM(); }}
              title="Bật/tắt nhạc nền"
              aria-label="Bật hoặc tắt nhạc nền"
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border-2 border-white/25 bg-slate-950/88 border-b-[3px] border-b-slate-950 shadow-lg flex items-center justify-center text-white hover:bg-slate-800 transition ${!bgmOn ? 'opacity-45' : ''}`}
            >
              <Music className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={(e) => { e.currentTarget.blur(); onToggleSFX(); }}
              title="Bật/tắt âm thanh"
              aria-label="Bật hoặc tắt hiệu ứng âm thanh"
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border-2 border-white/25 bg-slate-950/88 border-b-[3px] border-b-slate-950 shadow-lg flex items-center justify-center text-white hover:bg-slate-800 transition ${!sfxOn ? 'opacity-45' : ''}`}
            >
              {sfxOn ? <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
            <button
              onClick={(e) => { e.currentTarget.blur(); setMenuOpen((o) => !o); }}
              title="Cài đặt"
              aria-label="Mở menu cài đặt"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border-2 border-white/25 bg-slate-950/88 border-b-[3px] border-b-slate-950 shadow-lg flex items-center justify-center text-white hover:bg-slate-800 transition"
            >
              <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  className="absolute top-11 right-0 z-[70] w-56 rounded-2xl border-2 border-white/25 bg-slate-950/96 backdrop-blur-2xl p-2 shadow-2xl flex flex-col gap-1"
                >
                  <button
                    disabled={!isHost}
                    onClick={() => { setMenuOpen(false); onRestart(); }}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                      isHost ? 'hover:bg-white/10 text-slate-100' : 'text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-orange-400" /> Chơi lại ván này
                  </button>
                  <button
                    disabled={!isHost}
                    onClick={() => { setMenuOpen(false); onAddBot(); }}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                      isHost ? 'hover:bg-white/10 text-slate-100' : 'text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5 text-sky-400" /> +1 Bot (vào ván sau)
                  </button>
                  <button
                    disabled={!isHost}
                    onClick={() => { setMenuOpen(false); onBackLobby(); }}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                      isHost ? 'hover:bg-white/10 text-slate-100' : 'text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Home className="w-3.5 h-3.5 text-amber-400" /> Về Sảnh
                  </button>
                  <div className="mt-1 pt-2 border-t border-white/10 px-2.5 pb-1 text-[10px] font-bold text-slate-400 leading-relaxed hidden sm:block">
                    <div className="flex items-center gap-1 text-sky-300 mb-0.5"><Keyboard className="w-3 h-3" /> Phím tắt</div>
                    WASD / Mũi tên: Di chuyển<br />
                    SPACE: Đặt bom · Q: Kim cứu<br />
                    E / Shift: Ném bom · 1–8: Cảm xúc
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex flex-col items-end gap-1 pointer-events-none">
            <AnimatePresence>
              {hud.killFeed.map((e) => (
                <motion.div
                  key={e.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="rounded-xl border border-white/15 bg-slate-950/88 backdrop-blur-md px-2.5 py-1 text-[10px] sm:text-[11px] font-extrabold text-slate-100 shadow-lg whitespace-nowrap"
                >
                  {e.tx ? e.tx : e.self ? `${e.v} 💣 tự nổ` : <><strong className="text-orange-400">{e.k}</strong> 💥 {e.v}</>}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Trapped with 0 needles warning banner */}
      <AnimatePresence>
        {isTrapped && !hasNeedles && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-30 rounded-2xl border-2 border-red-400/70 bg-red-950/92 px-4 py-1.5 text-xs sm:text-sm font-extrabold text-red-100 shadow-2xl whitespace-nowrap"
          >
            🫧 BỊ KẸT BÓNG — HẾT KIM! CHỜ ĐỒNG ĐỘI CỨU!
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Onboarding Control Hint (auto-fades after 7s) */}
      <AnimatePresence>
        {showHint && hud.phase === 'playing' && isAlive && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="hidden md:flex fixed bottom-24 left-1/2 -translate-x-1/2 z-20 items-center gap-3 rounded-2xl border border-white/15 bg-slate-950/85 backdrop-blur-md px-4 py-1.5 text-[11px] font-bold text-slate-200 shadow-xl"
          >
            <span>⌨️ <strong className="text-sky-300">WASD / Mũi tên</strong> Di chuyển</span>
            <span>•</span>
            <span><strong className="text-amber-300">SPACE</strong> Đặt bom</span>
            <span>•</span>
            <span><strong className="text-emerald-300">Q</strong> Kim cứu</span>
            <span>•</span>
            <span><strong className="text-pink-300">E</strong> Ném bom</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spectator Mode Banner when eliminated or joined mid-game */}
      {isSpectating && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-2.5 rounded-2xl border-2 border-sky-400/45 bg-slate-950/92 backdrop-blur-xl px-4 py-2.5 shadow-2xl max-w-[94vw]">
          <Eye className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="text-xs sm:text-sm font-extrabold text-white whitespace-nowrap">
            Đang theo dõi trận đấu
          </span>
          {isHost && (
            <div className="flex items-center gap-1.5 ml-1">
              <button
                onClick={onRestart}
                className="rounded-xl bg-orange-500 hover:bg-orange-400 px-2.5 py-1 text-[11px] font-extrabold text-white transition"
              >
                Chơi lại
              </button>
              <button
                onClick={onBackLobby}
                className="rounded-xl bg-white/12 hover:bg-white/20 px-2.5 py-1 text-[11px] font-extrabold text-slate-100 transition"
              >
                Về Sảnh
              </button>
            </div>
          )}
        </div>
      )}

      {/* Active Player Bottom Controls & Stats */}
      {!isSpectating && (
        <>
          {/* Mobile Compact Stat + Quick Chat Bar positioned cleanly ABOVE joystick/action buttons */}
          <div className="md:hidden fixed bottom-36 inset-x-3 pointer-events-auto flex items-center justify-between gap-2 z-20">
            <div className="flex items-center gap-1.5 rounded-2xl border border-white/20 bg-slate-950/88 backdrop-blur-xl px-2.5 py-1 text-[11px] font-extrabold shadow-lg tabular-nums">
              <span className="text-emerald-300">⚡{me?.speedLv || 1}</span>
              <span className="text-white/20">|</span>
              <span className="text-orange-300">🔥{me?.fire || 2}</span>
              <span className="text-white/20">|</span>
              <span className="text-sky-300">{bombIcon}{availBombs}/{maxBombs}</span>
            </div>

            <button
              onClick={(e) => { e.currentTarget.blur(); setChatOpen((o) => !o); }}
              aria-label="Mở chat nhanh"
              className={`w-9 h-9 rounded-full border-2 flex items-center justify-center shadow-lg transition active:scale-90 ${
                chatOpen ? 'bg-sky-500 border-sky-300 text-white' : 'bg-slate-950/88 border-white/25 text-sky-300'
              }`}
            >
              <MessageCircle className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Quick Chat Popover */}
          <AnimatePresence>
            {chatOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.94 }}
                className="md:hidden fixed bottom-48 right-3 z-40 pointer-events-auto grid grid-cols-2 gap-1.5 rounded-2xl border-2 border-white/25 bg-slate-950/95 backdrop-blur-xl p-2 shadow-2xl"
              >
                {[
                  { k: 'c1', label: '🆘 Cứu tui!' },
                  { k: 'c2', label: '🔥 Xông lên!' },
                  { k: 'c3', label: '⚠️ Cẩn thận!' },
                  { k: 'c4', label: '👏 GG!' },
                  { k: 'c5', label: '🏃 Chạy ngay!' },
                  { k: 'c6', label: '💚 Cảm ơn!' },
                ].map((c) => (
                  <button
                    key={c.k}
                    onClick={(e) => { e.currentTarget.blur(); onEmote(c.k); setChatOpen(false); }}
                    className="rounded-xl bg-white/10 hover:bg-sky-500/40 border border-white/15 px-2.5 py-1.5 text-[11px] font-extrabold text-white whitespace-nowrap transition"
                  >
                    {c.label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Desktop Bottom-Center: Segmented Radial Stat Dials + Active Powerups + High-Contrast Emotes */}
          <div className="hidden md:flex fixed bottom-3.5 left-1/2 -translate-x-1/2 pointer-events-auto flex-col items-center gap-2 z-20">
            {(me?.canKick || me?.shield || me?.canThrow || me?.pierce || me?.mount) && (
              <div className="flex flex-wrap justify-center items-center gap-1.5">
                {me?.mount === 'turtle' && <span className="rounded-full bg-green-600/95 border-2 border-green-200 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-md">🐢 RÙA GIÁP</span>}
                {me?.mount === 'ufo' && <span className="rounded-full bg-sky-500/95 border-2 border-sky-200 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-md">🛸 UFO BAY QUA THÙNG</span>}
                {me?.mount === 'owl' && <span className="rounded-full bg-amber-500/95 border-2 border-amber-200 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950 shadow-md">🦉 CÚ SIÊU TỐC</span>}
                {me?.canKick && <span className="rounded-full bg-emerald-500/90 border-2 border-emerald-200 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-md">🥾 ĐÁ BOM</span>}
                {me?.shield && <span className="rounded-full bg-cyan-500/90 border-2 border-cyan-200 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-md">🛡️ KHIÊN</span>}
                {me?.canThrow && <span className="rounded-full bg-pink-500/90 border-2 border-pink-200 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-md">🥊 NÉM (E)</span>}
                {me?.pierce && <span className="rounded-full bg-purple-500/90 border-2 border-purple-200 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-md">💥 XUYÊN</span>}
              </div>
            )}

            <AnimatePresence>
              {chatOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.94 }}
                  className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-white/25 bg-slate-950/95 backdrop-blur-xl p-2 shadow-2xl"
                >
                  {[
                    { k: 'c1', label: '🆘 Cứu tui!' },
                    { k: 'c2', label: '🔥 Xông lên!' },
                    { k: 'c3', label: '⚠️ Cẩn thận!' },
                    { k: 'c4', label: '👏 GG!' },
                    { k: 'c5', label: '🏃 Chạy ngay!' },
                    { k: 'c6', label: '💚 Cảm ơn!' },
                  ].map((c) => (
                    <button
                      key={c.k}
                      onClick={(e) => { e.currentTarget.blur(); onEmote(c.k); setChatOpen(false); }}
                      className="rounded-xl bg-white/10 hover:bg-sky-500/40 border border-white/15 px-2.5 py-1.5 text-[11px] font-extrabold text-white whitespace-nowrap transition"
                    >
                      {c.label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center gap-2.5 rounded-3xl border-2 border-white/25 bg-slate-950/88 backdrop-blur-xl px-3.5 py-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
              <RadialStatDial icon="⚡" value={me?.speedLv || 1} max={6} color="#4ade80" label="Tốc độ" />
              <RadialStatDial icon="🔥" value={me?.fire || 2} max={7} color="#fb923c" label="Tầm nổ" />
              <RadialStatDial icon={bombIcon} value={availBombs} max={maxBombs} badgeText={`${availBombs}/${maxBombs}`} color="#38bdf8" label="Bom khả dụng" />

              <span className="h-8 w-px bg-white/20 mx-0.5" />

              <div className="flex items-center gap-1">
                {['1', '2', '3', '4'].map((k, idx) => (
                  <button
                    key={k}
                    onClick={(e) => { e.currentTarget.blur(); onEmote(k); }}
                    aria-label={`Biểu cảm ${idx + 1}`}
                    className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/25 border border-white/20 flex items-center justify-center text-base transition active:scale-90"
                  >
                    {['😂', '😈', '💀', '👋'][idx]}
                  </button>
                ))}
                <button
                  onClick={(e) => { e.currentTarget.blur(); setChatOpen((o) => !o); }}
                  title="Chat nhanh (Phím 5-8)"
                  aria-label="Mở chat nhanh"
                  className={`w-8 h-8 rounded-full border flex items-center justify-center transition active:scale-90 ${
                    chatOpen ? 'bg-sky-500 border-sky-300 text-white' : 'bg-white/12 hover:bg-white/25 border-white/20 text-sky-300'
                  }`}
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Bottom-Right: Juicy Circular 3D Action Buttons (Synced Bomb Icon, Touch-Friendly Labels) */}
          <div className="fixed bottom-4 right-3 sm:bottom-5 sm:right-5 flex items-end gap-2.5 pointer-events-auto z-20 touch-none">
            <button
              onPointerDown={(e) => { e.preventDefault(); onSecondary(); }}
              disabled={isTrapped && !hasNeedles}
              aria-label={isTrapped ? 'Dùng kim cứu' : 'Dùng kim hoặc ném bom'}
              className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full border-[3px] flex flex-col items-center justify-center shadow-xl active:scale-90 transition ${
                isTrapped && hasNeedles
                  ? 'bg-gradient-to-b from-red-400 to-red-600 border-yellow-300 text-white animate-bounce shadow-[0_0_24px_rgba(239,68,68,0.85)]'
                  : isTrapped && !hasNeedles
                    ? 'bg-slate-800/90 border-red-400/50 text-red-300 opacity-80 cursor-not-allowed'
                    : 'bg-gradient-to-b from-amber-300 to-amber-500 border-white/80 text-slate-950'
              }`}
              title="Dùng Kim Chích tự cứu (Phím Q) hoặc Ném Bom (Phím E)"
            >
              <span className="text-xl leading-none">{isTrapped ? '📌' : (me?.canThrow ? '🥊' : '📌')}</span>
              <span className="text-[9px] font-black tracking-wide mt-0.5">
                {isTrapped
                  ? (hasNeedles ? (<>CỨU<span className="hidden sm:inline"> (Q)</span></>) : 'HẾT KIM')
                  : (me?.canThrow ? 'NÉM' : (<>KIM<span className="hidden sm:inline"> (Q)</span></>))}
              </span>
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 rounded-full bg-slate-950 border-2 border-white px-1 text-[10px] font-extrabold text-amber-300 flex items-center justify-center tabular-nums">
                {me?.needles ?? 0}
              </span>
            </button>

            <button
              onPointerDown={(e) => { e.preventDefault(); onBomb(); }}
              aria-label="Đặt bom"
              className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-b from-sky-300 via-sky-500 to-blue-600 border-[4px] border-white shadow-[0_10px_28px_rgba(14,165,233,0.55)] active:scale-90 flex flex-col items-center justify-center text-white transition"
              title="Đặt Bom (Phím SPACE)"
            >
              <span className="text-2xl sm:text-3xl leading-none drop-shadow">{bombIcon}</span>
              <span className="hidden sm:inline text-[10px] font-black tracking-wider mt-0.5 drop-shadow">SPACE</span>
              <span className="sm:hidden text-[9px] font-black tracking-wider mt-0.5 drop-shadow">BOM</span>
            </button>
          </div>

          {/* Mobile Touch Virtual Joystick */}
          <div className="md:hidden">
            <div
              ref={joyRef}
              onPointerDown={(e) => { e.preventDefault(); ptrId.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); updateJoy(e.clientX, e.clientY); }}
              onPointerMove={(e) => { if (ptrId.current === e.pointerId) updateJoy(e.clientX, e.clientY); }}
              onPointerUp={(e) => { if (ptrId.current === e.pointerId) resetJoy(); }}
              onPointerCancel={resetJoy}
              className="fixed bottom-4 left-3 w-28 h-28 rounded-full bg-slate-950/55 border-2 border-white/35 backdrop-blur-md pointer-events-auto flex items-center justify-center shadow-xl touch-none z-20"
            >
              <div
                style={{ transform: `translate(${knobPos.x}px, ${knobPos.y}px)` }}
                className="w-12 h-12 rounded-full bg-gradient-to-b from-sky-300 to-blue-600 border-2 border-white shadow-lg"
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};
