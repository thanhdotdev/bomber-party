import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { RotateCcw, Home, Trophy } from 'lucide-react';
import { Top3Entry } from '../engine/BomberEngine';
import { PET_ICONS } from '../engine/characters';

interface Top3Props {
  mode: 'solo' | 'team' | 'boss';
  winnerTeam: number;
  myId: string | null;
  top3: Top3Entry[];
  earnedCoins: number;
  onPlayAgain: () => void;
  onBackLobby: () => void;
}

export const Top3Modal: React.FC<Top3Props> = ({ mode, winnerTeam, myId, top3, earnedCoins, onPlayAgain, onBackLobby }) => {
  useEffect(() => {
    confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
  }, []);

  const title = mode === 'boss'
    ? (winnerTeam === 0 ? 'ĐÃ HẠ GỤC T-REX!' : 'KHỦNG LONG CHIẾN THẮNG')
    : mode === 'team'
      ? (winnerTeam === 0 ? 'ĐỘI XANH CHIẾN THẮNG' : winnerTeam === 1 ? 'ĐỘI ĐỎ CHIẾN THẮNG' : 'HÒA NHAU')
      : 'BẢNG VINH DANH TOP 3';

  const medals = ['🥇', '🥈', '🥉'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-950/92 backdrop-blur-2xl p-6 text-center text-slate-100 shadow-2xl"
      >
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400 mb-2.5">
          <Trophy className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-bold text-white tracking-wide">{title}</h2>
        {earnedCoins > 0 && (
          <div className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-400/30 px-3 py-1 text-xs font-bold text-amber-300 mt-2 mb-4 tabular-nums">
            🪙 Thưởng ván này: +{earnedCoins} Xu
          </div>
        )}

        <ul className="flex flex-col gap-2 mb-5 text-left">
          {top3.map((e, idx) => (
            <motion.li
              key={e.i}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.08 }}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-bold ${
                idx === 0 ? 'bg-amber-500/15 border-amber-400/40 text-amber-200' : 'bg-white/[0.04] border-white/10 text-slate-200'
              }`}
            >
              <span className="flex items-center gap-2">
                <span>{medals[idx] || `#${e.r}`}</span>
                <span>{PET_ICONS[Math.abs(e.c || 0) % 6]} {e.n}{e.i === myId ? ' (Bạn)' : ''}</span>
              </span>
              <span className="font-mono text-xs text-orange-300 tabular-nums">💥{e.ko || 0} · 🏆{e.w || 0}</span>
            </motion.li>
          ))}
        </ul>

        <div className="flex gap-2.5">
          <button
            onClick={(e) => { e.currentTarget.blur(); onPlayAgain(); }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 py-2.5 font-display text-base font-bold text-white shadow-lg shadow-orange-500/25 transition"
          >
            <RotateCcw className="w-4 h-4" /> Chơi Lại
          </button>
          <button
            onClick={(e) => { e.currentTarget.blur(); onBackLobby(); }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 py-2.5 font-display text-base font-bold text-slate-200 transition"
          >
            <Home className="w-4 h-4" /> Về Sảnh
          </button>
        </div>
      </motion.div>
    </div>
  );
};
