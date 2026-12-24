import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Music, Volume2, VolumeX, Settings, RotateCcw, Bot, Home, MessageCircle } from 'lucide-react';
import { HudSnapshot } from '../engine/BomberEngine';

interface HudProps {
  hud: HudSnapshot;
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
  color: string;
  label: string;
}> = ({ icon, value, max, color, label }) => {
  const segments = max;
  const filled = Math.min(max, Math.max(0, value));
  const r = 21;
  const cx = 26;
  const cy = 26;
  const circ = 2 * Math.PI * r;
  const gap = 3.5;
  const segLen = circ / segments - gap;

  return (
    <div className="relative flex flex-col items-center" title={`${label}: ${value}/${max}`}>
      <div className="relative w-[52px] h-[52px] rounded-full bg-slate-900/85 border-2 border-white/25 shadow-[0_6px_16px_rgba(0,0,0,0.45)] flex items-center justify-center">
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
        <span className="text-lg leading-none drop-shadow">{icon}</span>
        <span className="absolute -bottom-1 right-0 min-w-[18px] h-[18px] rounded-full bg-slate-950 border border-white/30 px-1 text-[10px] font-extrabold text-white flex items-center justify-center tabular-nums shadow">
          {value}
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
  hud, bgmOn, sfxOn, onToggleBGM, onToggleSFX, onRestart, onAddBot, onBackLobby,
  onEmote, onJoystick, onBomb, onSecondary,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const joyRef = useRef<HTMLDivElement>(null);
  const ptrId = useRef<number | null>(null);

  const updateJoy = (cx: number, cy: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let dx = cx - (rect.left + rect.width / 2);
    let dy = cy - (rect.top + rect.height / 2);
    const d = Math.hypot(dx, dy);
    const MAX = 36;
    if (d > MAX) { dx = (dx / d) * MAX; dy = (dy / d) * MAX; }
    setKnobPos({ x: dx, y: dy });
    onJoystick(d > 6 ? dx / MAX : 0, d > 6 ? dy / MAX : 0);
  };
  const resetJoy = () => { ptrId.current = null; setKnobPos({ x: 0, y: 0 }); onJoystick(0, 0); };

  const me = hud.me;
  const isTrapped = !!(me && me.trapped > 0);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none text-slate-100">
      {/* Top-Left: Bright Casual Alive & KO Pill */}
      <div className="fixed top-3 left-3.5 pointer-events-auto flex items-center gap-2.5 rounded-2xl border-2 border-white/25 bg-slate-900/80 backdrop-blur-xl px-3.5 py-1.5 shadow-[0_8px_20px_rgba(0,0,0,0.35)]">
        <span className={`w-2.5 h-2.5 rounded-full ${hud.connected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-red-500'}`} />
        <span className="text-xs font-extrabold tracking-wide text-white tabular-nums whitespace-nowrap">
          {hud.mode === 'team' ? `🔵 ${hud.blueAlive}  ·  🔴 ${hud.redAlive}` : `Còn ${hud.aliveCount}/${hud.totalPlayers}`}
        </span>
        <span className="h-3.5 w-px bg-white/20" />
        <span className="inline-flex items-center gap-1 rounded-lg bg-orange-500/20 border border-orange-400/35 px-2 py-0.5 text-xs font-extrabold text-orange-300 tabular-nums whitespace-nowrap">
          💥 {me?.ko || 0}
        </span>
        {hud.champName && (
          <span className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-amber-400/20 border border-amber-300/35 px-2 py-0.5 text-xs font-extrabold text-amber-200 whitespace-nowrap">
            👑 {hud.champName}
          </span>
        )}
      </div>

      {/* Top-Center: Bomber VNG Match Clock Capsule & Boss HP Bar */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        <div className="flex items-center gap-2.5 rounded-2xl border-2 border-white/25 bg-slate-900/82 backdrop-blur-xl px-3.5 py-1.5 shadow-[0_8px_20px_rgba(0,0,0,0.38)]">
          <span className="hidden sm:inline text-xs font-extrabold text-sky-200 whitespace-nowrap">{hud.mapName}</span>
          <span className={`rounded-xl px-2.5 py-0.5 font-mono text-sm font-black tracking-wider tabular-nums shadow-inner ${
            hud.suddenDeath
              ? 'bg-red-500 text-white animate-pulse'
              : 'bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950'
          }`}>
            {formatClock(hud.timeLeft)}
          </span>
          <span className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold tracking-wide whitespace-nowrap ${
            hud.mode === 'boss'
              ? 'bg-red-500/25 text-red-200 border border-red-400/40'
              : (hud.suddenDeath ? 'bg-red-500/25 text-red-200' : 'bg-white/10 text-amber-200')
          }`}>
            {hud.mode === 'boss' ? '🦖 BOSS' : (hud.suddenDeath ? '🔥 SUDDEN DEATH' : `SD ${hud.suddenIn}s`)}
          </span>
        </div>

        {hud.boss && hud.boss.alive && (
          <div className="w-72 sm:w-80 rounded-2xl border-2 border-red-400/50 bg-slate-950/88 backdrop-blur-xl px-3.5 py-2 shadow-2xl">
            <div className="flex items-center justify-between text-[11px] font-extrabold tracking-wide mb-1.5">
              <span className={hud.boss.enraged ? 'text-amber-300' : 'text-red-300'}>
                {hud.boss.enraged ? '🔥 T-REX NỔI GIẬN!' : '🦖 KHỦNG LONG T-REX'}
              </span>
              <span className="font-mono text-slate-200 tabular-nums">{hud.boss.hp} / {hud.boss.maxHP}</span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden border border-white/15">
              <div
                style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHP)) * 100))}%` }}
                className={`h-full transition-all duration-150 ${hud.boss.enraged ? 'bg-gradient-to-r from-red-600 via-orange-500 to-amber-400' : 'bg-gradient-to-r from-red-600 to-orange-500'}`}
              />
            </div>
          </div>
        )}
      </div>

      {/* Top-Right: Tactile Circular Controls & Animated Kill Feed */}
      <div className="fixed top-3 right-3.5 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="relative z-50 flex items-center gap-1.5">
          <button
            onClick={(e) => { e.currentTarget.blur(); onToggleBGM(); }}
            title="Bật/tắt nhạc nền"
            className={`w-9 h-9 rounded-full border-2 border-white/25 bg-slate-900/80 border-b-[3px] border-b-slate-950 shadow-lg flex items-center justify-center text-white hover:bg-slate-800 transition ${!bgmOn ? 'opacity-45' : ''}`}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => { e.currentTarget.blur(); onToggleSFX(); }}
            title="Bật/tắt âm thanh"
            className={`w-9 h-9 rounded-full border-2 border-white/25 bg-slate-900/80 border-b-[3px] border-b-slate-950 shadow-lg flex items-center justify-center text-white hover:bg-slate-800 transition ${!sfxOn ? 'opacity-45' : ''}`}
          >
            {sfxOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            onClick={(e) => { e.currentTarget.blur(); setMenuOpen((o) => !o); }}
            title="Cài đặt"
            className="w-9 h-9 rounded-full border-2 border-white/25 bg-slate-900/80 border-b-[3px] border-b-slate-950 shadow-lg flex items-center justify-center text-white hover:bg-slate-800 transition"
          >
            <Settings className="w-4 h-4" />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                className="absolute top-11 right-0 w-48 rounded-2xl border-2 border-white/20 bg-slate-900/95 backdrop-blur-xl p-1.5 shadow-2xl flex flex-col gap-1"
              >
                <button
                  onClick={() => { setMenuOpen(false); onRestart(); }}
                  className="flex items-center gap-2 rounded-xl hover:bg-white/10 px-3 py-2 text-xs font-extrabold text-slate-100 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-orange-400" /> Chơi lại ván này
                </button>
                <button
                  onClick={() => { setMenuOpen(false); onAddBot(); }}
                  className="flex items-center gap-2 rounded-xl hover:bg-white/10 px-3 py-2 text-xs font-extrabold text-slate-100 transition"
                >
                  <Bot className="w-3.5 h-3.5 text-sky-400" /> +1 Bot vào phòng
                </button>
                <button
                  onClick={() => { setMenuOpen(false); onBackLobby(); }}
                  className="flex items-center gap-2 rounded-xl hover:bg-white/10 px-3 py-2 text-xs font-extrabold text-slate-100 transition"
                >
                  <Home className="w-3.5 h-3.5 text-amber-400" /> Về Sảnh
                </button>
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
                className="rounded-xl border border-white/15 bg-slate-900/80 backdrop-blur-md px-2.5 py-1 text-[11px] font-extrabold text-slate-100 shadow-lg whitespace-nowrap"
              >
                {e.tx ? e.tx : e.self ? `${e.v} 💣 tự nổ` : <><strong className="text-orange-400">{e.k}</strong> 💥 {e.v}</>}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom-Center: Bomber VNG Segmented Radial Stat Dials + Active Powerup Badges + Emotes */}
      <div className="fixed bottom-3.5 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-2">
        {/* Active Special Abilities & 3D Mount Row */}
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

        {/* Quick Chat Callout Popover */}
        <AnimatePresence>
          {chatOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.94 }}
              className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-white/20 bg-slate-900/92 backdrop-blur-xl p-2 shadow-2xl"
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

        <div className="flex items-center gap-2.5 rounded-3xl border-2 border-white/20 bg-slate-900/72 backdrop-blur-xl px-3.5 py-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
          <RadialStatDial icon="⚡" value={me?.speedLv || 1} max={6} color="#4ade80" label="Tốc độ" />
          <RadialStatDial icon="🔥" value={me?.fire || 2} max={7} color="#fb923c" label="Tầm nổ" />
          <RadialStatDial icon="🫧" value={me?.maxBombs || 1} max={6} color="#38bdf8" label="Số bom" />

          <span className="hidden sm:block h-8 w-px bg-white/15 mx-0.5" />

          {/* Quick Emotes + Quick Chat Trigger */}
          <div className="flex items-center gap-1">
            {['1', '2', '3', '4'].map((k, idx) => (
              <button
                key={k}
                onClick={(e) => { e.currentTarget.blur(); onEmote(k); }}
                className="hidden sm:flex w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 items-center justify-center text-base transition active:scale-90"
              >
                {['😂', '😈', '💀', '👋'][idx]}
              </button>
            ))}
            <button
              onClick={(e) => { e.currentTarget.blur(); setChatOpen((o) => !o); }}
              title="Chat nhanh (Phím 5-8)"
              className={`w-8 h-8 rounded-full border flex items-center justify-center transition active:scale-90 ${
                chatOpen ? 'bg-sky-500 border-sky-300 text-white' : 'bg-white/10 hover:bg-white/20 border-white/15 text-sky-300'
              }`}
            >
              <MessageCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom-Right: Juicy Bomber VNG Circular 3D Action Buttons (Desktop + Mobile!) */}
      <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 flex items-end gap-2.5 pointer-events-auto">
        {/* Needle Rescue Button (Pulses Bright Red when Trapped in Water Bubble!) */}
        <button
          onPointerDown={(e) => { e.preventDefault(); onSecondary(); }}
          className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full border-[3px] flex flex-col items-center justify-center shadow-xl active:scale-90 transition ${
            isTrapped
              ? 'bg-gradient-to-b from-red-400 to-red-600 border-yellow-300 text-white animate-bounce shadow-[0_0_24px_rgba(239,68,68,0.85)]'
              : 'bg-gradient-to-b from-amber-300 to-amber-500 border-white/80 text-slate-950'
          }`}
          title="Dùng Kim Chích tự cứu (Phím Q) hoặc Ném Bom (Phím E)"
        >
          <span className="text-xl leading-none">{isTrapped ? '📌' : (me?.canThrow ? '🥊' : '📌')}</span>
          <span className="text-[9px] font-black tracking-wide mt-0.5">
            {isTrapped ? 'CỨU (Q)' : (me?.canThrow ? 'NÉM/KIM' : 'KIM (Q)')}
          </span>
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 rounded-full bg-slate-950 border-2 border-white px-1 text-[10px] font-extrabold text-amber-300 flex items-center justify-center tabular-nums">
            {me?.needles ?? 0}
          </span>
        </button>

        {/* Big Iconic Bomber VNG Water-Blue Circular Bomb Button! */}
        <button
          onPointerDown={(e) => { e.preventDefault(); onBomb(); }}
          className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-b from-sky-300 via-sky-500 to-blue-600 border-[4px] border-white shadow-[0_10px_28px_rgba(14,165,233,0.55)] active:scale-90 flex flex-col items-center justify-center text-white transition"
          title="Đặt Bom (Phím SPACE)"
        >
          <span className="text-2xl sm:text-3xl leading-none drop-shadow">🫧</span>
          <span className="text-[9px] sm:text-[10px] font-black tracking-wider mt-0.5 drop-shadow">SPACE</span>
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
          className="fixed bottom-5 left-4 w-28 h-28 rounded-full bg-slate-900/45 border-2 border-white/35 backdrop-blur-md pointer-events-auto flex items-center justify-center shadow-xl"
        >
          <div
            style={{ transform: `translate(${knobPos.x}px, ${knobPos.y}px)` }}
            className="w-12 h-12 rounded-full bg-gradient-to-b from-sky-300 to-blue-600 border-2 border-white shadow-lg"
          />
        </div>
      </div>
    </div>
  );
};
