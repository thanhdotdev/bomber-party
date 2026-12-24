import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Music, Volume2, VolumeX, Settings, RotateCcw, Bot, Home } from 'lucide-react';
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

export const GameHUD: React.FC<HudProps> = ({
  hud, bgmOn, sfxOn, onToggleBGM, onToggleSFX, onRestart, onAddBot, onBackLobby,
  onEmote, onJoystick, onBomb, onSecondary,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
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

  return (
    <div className="fixed inset-0 z-20 pointer-events-none text-slate-100">
      {/* Top-Left: Sleek Obsidian Status Bar */}
      <div className="fixed top-3.5 left-4 pointer-events-auto flex items-center gap-3 rounded-xl border border-white/12 bg-slate-950/75 backdrop-blur-xl px-3.5 py-2 shadow-xl">
        <span className={`w-2 h-2 rounded-full ${hud.connected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-red-500'}`} />
        <span className="text-xs font-extrabold tracking-wide text-slate-200 tabular-nums whitespace-nowrap">
          {hud.mode === 'team' ? `🔵 ${hud.blueAlive}  ·  🔴 ${hud.redAlive}` : `Còn ${hud.aliveCount}/${hud.totalPlayers}`}
        </span>
        <span className="h-3.5 w-px bg-white/15" />
        <span className="text-xs font-extrabold text-orange-400 tabular-nums whitespace-nowrap">💥 {me?.ko || 0}</span>
        {hud.champName && (
          <>
            <span className="h-3.5 w-px bg-white/15" />
            <span className="text-xs font-extrabold text-amber-300 whitespace-nowrap">👑 {hud.champName}</span>
          </>
        )}
      </div>

      {/* Top-Center: Match Clock & Boss Raid HP Bar */}
      <div className="fixed top-3.5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        <div className="flex items-center gap-3 rounded-xl border border-white/12 bg-slate-950/75 backdrop-blur-xl px-4 py-1.5 shadow-xl">
          <span className="text-xs font-bold text-slate-300 whitespace-nowrap">{hud.mapName}</span>
          <span className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold tracking-wide whitespace-nowrap ${
            hud.mode === 'boss'
              ? 'bg-red-500/20 text-red-300 border border-red-400/30'
              : (hud.suddenDeath ? 'bg-red-500/25 text-red-300 animate-pulse' : 'bg-amber-500/15 text-amber-300')
          }`}>
            {hud.mode === 'boss' ? '🦖 BOSS RAID' : (hud.suddenDeath ? '🔥 SUDDEN DEATH' : `SD ${hud.suddenIn}s`)}
          </span>
          <span className="font-mono text-sm font-bold text-white tabular-nums">{hud.timeLeft}s</span>
        </div>

        {hud.boss && hud.boss.alive && (
          <div className="w-72 sm:w-80 rounded-xl border border-red-400/30 bg-slate-950/85 backdrop-blur-xl px-3.5 py-2 shadow-2xl">
            <div className="flex items-center justify-between text-[11px] font-extrabold tracking-wide mb-1.5">
              <span className={hud.boss.enraged ? 'text-amber-300' : 'text-red-300'}>
                {hud.boss.enraged ? '🔥 T-REX NỔI GIẬN!' : '🦖 KHỦNG LONG T-REX'}
              </span>
              <span className="font-mono text-slate-200 tabular-nums">{hud.boss.hp} / {hud.boss.maxHP}</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden border border-white/10">
              <div
                style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHP)) * 100))}%` }}
                className={`h-full transition-all duration-150 ${hud.boss.enraged ? 'bg-gradient-to-r from-red-600 via-orange-500 to-amber-400' : 'bg-gradient-to-r from-red-600 to-orange-500'}`}
              />
            </div>
          </div>
        )}
      </div>

      {/* Top-Right: Minimalist Controls & Animated Kill Feed */}
      <div className="fixed top-3.5 right-4 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="relative z-50 flex items-center gap-1.5">
          <button
            onClick={(e) => { e.currentTarget.blur(); onToggleBGM(); }}
            title="Bật/tắt nhạc nền"
            className={`w-9 h-9 rounded-xl border border-white/12 bg-slate-950/75 backdrop-blur-xl shadow-lg flex items-center justify-center text-slate-200 hover:bg-slate-900 transition ${!bgmOn ? 'opacity-40' : ''}`}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => { e.currentTarget.blur(); onToggleSFX(); }}
            title="Bật/tắt âm thanh"
            className={`w-9 h-9 rounded-xl border border-white/12 bg-slate-950/75 backdrop-blur-xl shadow-lg flex items-center justify-center text-slate-200 hover:bg-slate-900 transition ${!sfxOn ? 'opacity-40' : ''}`}
          >
            {sfxOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            onClick={(e) => { e.currentTarget.blur(); setMenuOpen((o) => !o); }}
            title="Cài đặt"
            className="w-9 h-9 rounded-xl border border-white/12 bg-slate-950/75 backdrop-blur-xl shadow-lg flex items-center justify-center text-slate-200 hover:bg-slate-900 transition"
          >
            <Settings className="w-4 h-4" />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                className="absolute top-11 right-0 w-48 rounded-xl border border-white/15 bg-slate-950/92 backdrop-blur-xl p-1.5 shadow-2xl flex flex-col gap-1"
              >
                <button
                  onClick={() => { setMenuOpen(false); onRestart(); }}
                  className="flex items-center gap-2 rounded-lg hover:bg-white/10 px-3 py-2 text-xs font-bold text-slate-200 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-orange-400" /> Chơi lại ván này
                </button>
                <button
                  onClick={() => { setMenuOpen(false); onAddBot(); }}
                  className="flex items-center gap-2 rounded-lg hover:bg-white/10 px-3 py-2 text-xs font-bold text-slate-200 transition"
                >
                  <Bot className="w-3.5 h-3.5 text-sky-400" /> +1 Bot vào phòng
                </button>
                <button
                  onClick={() => { setMenuOpen(false); onBackLobby(); }}
                  className="flex items-center gap-2 rounded-lg hover:bg-white/10 px-3 py-2 text-xs font-bold text-slate-200 transition"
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
                className="rounded-lg border border-white/10 bg-slate-950/75 backdrop-blur-md px-2.5 py-1 text-[11px] font-bold text-slate-200 shadow-lg whitespace-nowrap"
              >
                {e.tx ? e.tx : e.self ? `${e.v} 💣 tự nổ` : <><strong className="text-orange-400">{e.k}</strong> 💣 {e.v}</>}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom-Center: Clean Tactical Loadout Dock */}
      <div className="fixed bottom-3.5 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-slate-950/78 backdrop-blur-xl px-3.5 py-1.5 shadow-xl max-w-[96vw]">
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-bold tabular-nums">💣 {me?.maxBombs || 1}</span>
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-bold tabular-nums">🔥 {me?.fire || 2}</span>
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-bold tabular-nums">⚡ Lv{me?.speedLv || 1}</span>
        <span className={`rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${
          me && me.trapped > 0
            ? 'bg-red-500 text-white animate-pulse'
            : 'bg-amber-500/20 text-amber-300 border border-amber-400/25'
        }`}>
          {me && me.trapped > 0 ? `🫧 BẤM Q! (${me.needles})` : `📌 Q: ${me?.needles ?? 1}`}
        </span>
        {me?.canKick && <span className="rounded-md bg-white/10 text-emerald-300 px-2 py-0.5 text-xs font-bold">🥾 Đá</span>}
        {me?.shield && <span className="rounded-md bg-cyan-500/20 text-cyan-300 px-2 py-0.5 text-xs font-bold">🛡️ Khiên</span>}
        {me?.canThrow && <span className="rounded-md bg-pink-500/20 text-pink-300 px-2 py-0.5 text-xs font-bold">🥊 Ném (E)</span>}
        {me?.pierce && <span className="rounded-md bg-purple-500/20 text-purple-300 px-2 py-0.5 text-xs font-bold">💥 Xuyên</span>}

        <span className="h-4 w-px bg-white/15 mx-0.5" />
        <div className="flex items-center gap-1">
          {['1', '2', '3', '4'].map((k, idx) => (
            <button
              key={k}
              onClick={(e) => { e.currentTarget.blur(); onEmote(k); }}
              className="rounded-md bg-white/5 hover:bg-white/15 px-1.5 py-0.5 text-sm transition"
            >
              {['😂', '😈', '💀', '👋'][idx]}
            </button>
          ))}
        </div>
        <span className="hidden lg:inline text-[11px] font-semibold text-slate-400 ml-1">
          WASD • SPACE Bom • Q Kim • E Ném
        </span>
      </div>

      {/* Mobile Touch Controls */}
      <div className="md:hidden">
        <div
          ref={joyRef}
          onPointerDown={(e) => { e.preventDefault(); ptrId.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); updateJoy(e.clientX, e.clientY); }}
          onPointerMove={(e) => { if (ptrId.current === e.pointerId) updateJoy(e.clientX, e.clientY); }}
          onPointerUp={(e) => { if (ptrId.current === e.pointerId) resetJoy(); }}
          onPointerCancel={resetJoy}
          className="fixed bottom-6 left-5 w-28 h-28 rounded-full bg-slate-950/45 border border-white/25 backdrop-blur-md pointer-events-auto flex items-center justify-center"
        >
          <div
            style={{ transform: `translate(${knobPos.x}px, ${knobPos.y}px)` }}
            className="w-11 h-11 rounded-full bg-orange-500 border-2 border-white/80 shadow-lg"
          />
        </div>
        <div className="fixed bottom-6 right-5 flex gap-3 pointer-events-auto">
          <button
            onPointerDown={(e) => { e.preventDefault(); onSecondary(); }}
            className="w-16 h-16 rounded-2xl border border-white/25 bg-slate-950/75 backdrop-blur-md text-amber-300 font-display text-xs font-bold shadow-xl"
          >
            📌 KIM
          </button>
          <button
            onPointerDown={(e) => { e.preventDefault(); onBomb(); }}
            className="w-16 h-16 rounded-2xl border border-orange-300/60 bg-gradient-to-b from-orange-500 to-orange-600 text-white font-display text-xs font-bold shadow-xl flex flex-col items-center justify-center"
          >
            <span>💣</span><span>ĐẶT</span>
          </button>
        </div>
      </div>
    </div>
  );
};
