import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { RotateCcw, Home, Trophy, ShoppingBag } from 'lucide-react';
import { Top3Entry } from '../engine/BomberEngine';
import { PET_ICONS } from '../engine/characters';

interface Top3Props {
  mode: 'solo' | 'team' | 'boss';
  winnerTeam: number;
  myId: string | null;
  isHost: boolean;
  top3: Top3Entry[];
  earnedCoins: number;
  onPlayAgain: () => void;
  onBackLobby: () => void;
  onOpenShop: () => void;
}

export const Top3Modal: React.FC<Top3Props> = ({
  mode, winnerTeam, myId, isHost, top3, earnedCoins, onPlayAgain, onBackLobby, onOpenShop,
}) => {
  const myInTop3 = !!myId && top3.some((e) => e.i === myId);
  const didWin = mode === 'boss'
    ? winnerTeam === 0
    : mode === 'team'
      ? winnerTeam >= 0 && myInTop3
      : myInTop3;

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (didWin && !reduced) {
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
    }
  }, [didWin]);

  const title = mode === 'boss'
    ? (winnerTeam === 0 ? 'ĐÃ HẠ GỤC T-REX!' : 'KHỦNG LONG CHIẾN THẮNG')
    : mode === 'team'
      ? (winnerTeam === 0 ? 'ĐỘI XANH CHIẾN THẮNG' : winnerTeam === 1 ? 'ĐỘI ĐỎ CHIẾN THẮNG' : 'HÒA NHAU')
      : 'BẢNG VINH DANH TOP 3';

  const medals = ['🥇', '🥈', '🥉'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className="w-full max-w-md rounded-2xl border-2 border-white/15 bg-slate-950/94 backdrop-blur-2xl p-5 sm:p-6 text-center text-slate-100 shadow-2xl"
      >
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400 mb-2.5">
          <Trophy className="w-6 h-6" />
        </div>
        <h2 className="font-display text-2xl font-bold text-white tracking-wide">{title}</h2>
        {earnedCoins > 0 ? (
          <div className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-400/30 px-3 py-1 text-xs font-bold text-amber-300 mt-2 mb-4 tabular-nums">
            🪙 Thưởng ván này: +{earnedCoins} Xu
          </div>
        ) : (
          <div className="h-3" />
        )}

        <ul className="flex flex-col gap-2 mb-5 text-left">
          {top3.map((e, idx) => {
            const isMe = e.i === myId;
            return (
              <motion.li
                key={e.i}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.08 }}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-bold ${
                  isMe
                    ? 'bg-sky-500/20 border-sky-400/60 text-white ring-1 ring-sky-400/40'
                    : idx === 0
                      ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                      : 'bg-white/[0.04] border-white/10 text-slate-200'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span>{medals[idx] || `#${e.r}`}</span>
                  <span className="truncate">{PET_ICONS[Math.abs(e.c || 0) % 6]} {e.n}{isMe ? ' (Bạn)' : ''}</span>
                </span>
                <span className="font-mono text-xs text-orange-300 tabular-nums shrink-0">💥{e.ko || 0} · 🏆{e.w || 0}</span>
              </motion.li>
            );
          })}
        </ul>

        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <button
              onClick={(e) => { e.currentTarget.blur(); onPlayAgain(); }}
              disabled={!isHost}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-display text-base font-bold transition ${
                isHost
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-white shadow-lg shadow-orange-500/25'
                  : 'bg-white/5 border border-white/10 text-slate-400 cursor-not-allowed'
              }`}
            >
              <RotateCcw className="w-4 h-4" /> {isHost ? 'Chơi Lại' : 'Chờ Chủ phòng'}
            </button>
            <button
              onClick={(e) => { e.currentTarget.blur(); onBackLobby(); }}
              disabled={!isHost}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 font-display text-base font-bold transition ${
                isHost
                  ? 'border-white/15 bg-white/10 hover:bg-white/15 text-slate-100'
                  : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Home className="w-4 h-4" /> Về Sảnh
            </button>
          </div>
          <button
            onClick={(e) => { e.currentTarget.blur(); onOpenShop(); }}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 hover:bg-amber-500/25 py-2 text-xs font-extrabold text-amber-200 transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" /> Mở Cửa Hàng tiêu Xu
          </button>
        </div>
      </motion.div>
    </div>
  );
};
