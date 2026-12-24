import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Coins, Check, ShoppingBag, Sparkles, Lock } from 'lucide-react';
import { PlayerWallet, SHOP_ITEMS, ShopItem } from '../store/shop';

interface ShopModalProps {
  wallet: PlayerWallet;
  onBuyOrEquip: (item: ShopItem) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({ wallet, onBuyOrEquip, onClose }) => {
  const [tab, setTab] = useState<'bomb' | 'trail' | 'hat'>('bomb');
  const items = SHOP_ITEMS.filter((i) => i.category === tab);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const isEquipped = (it: ShopItem) => {
    if (it.category === 'bomb') return wallet.equippedBomb === it.value;
    if (it.category === 'trail') return wallet.equippedTrail === it.value;
    return wallet.equippedHat === it.value;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cửa hàng Bomber"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-[65] flex items-center justify-center md:justify-start md:pl-5 bg-slate-950/65 md:bg-gradient-to-r md:from-slate-950/75 md:via-slate-950/25 md:to-transparent backdrop-blur-sm p-3 sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, x: -16 }}
        animate={{ opacity: 1, scale: 1, x: 0 }}
        exit={{ opacity: 0, scale: 0.95, x: -12 }}
        transition={{ type: 'spring', stiffness: 360, damping: 26 }}
        className="w-full max-w-md sm:max-w-lg rounded-2xl border-2 border-white/20 bg-slate-950/95 backdrop-blur-2xl p-4 sm:p-5 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.75)] max-h-[90vh] overflow-y-auto touch-pan-y"
      >
        <div className="flex items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-none truncate">CỬA HÀNG BOMBER</h2>
              <p className="text-[11px] font-semibold text-slate-400 mt-1 truncate">Thử trực tiếp trên nhân vật 3D bên phải</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-400/35 px-2.5 py-1 font-mono text-sm font-bold text-amber-300 tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-400" /> {wallet.coins}
            </span>
            <button
              onClick={onClose}
              aria-label="Đóng cửa hàng"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 mb-4">
          {[
            { id: 'bomb' as const,  label: '🫧 Bộ Bom' },
            { id: 'trail' as const, label: '✨ Vệt Chạy' },
            { id: 'hat' as const,   label: '👑 Phụ Kiện' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                tab === t.id
                  ? 'bg-sky-600 border-sky-400 text-white shadow-[0_0_16px_rgba(2,132,199,0.45)]'
                  : 'bg-white/[0.05] border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {items.map((it) => {
            const owned = it.price === 0 || wallet.owned.includes(it.id);
            const eq = isEquipped(it);
            const canBuy = wallet.coins >= it.price;
            const deficit = Math.max(0, it.price - wallet.coins);
            const bgStyle = it.accentColor
              ? { background: `linear-gradient(135deg, ${it.previewColor}, ${it.accentColor})` }
              : { backgroundColor: it.previewColor };

            return (
              <div
                key={it.id}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 transition ${
                  eq ? 'bg-emerald-500/12 border-emerald-400/55' : 'bg-white/[0.04] border-white/12'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    style={bgStyle}
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shadow-inner shrink-0 ring-1 ring-white/25"
                  >
                    {it.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white leading-snug">{it.name}</div>
                    <div className="text-[11px] font-medium text-slate-300 leading-snug mt-0.5">{it.desc}</div>
                    {it.blastLabel && (
                      <div className="inline-block mt-1 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/25 text-[10px] font-bold text-sky-300">
                        ✦ {it.blastLabel}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => onBuyOrEquip(it)}
                  disabled={!owned && !canBuy}
                  className={`w-full rounded-lg py-1.5 px-2 text-xs font-extrabold inline-flex items-center justify-center gap-1 transition ${
                    eq
                      ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200'
                      : owned
                        ? 'bg-white/12 hover:bg-white/20 text-white'
                        : canBuy
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                          : 'bg-slate-800/80 border border-white/10 text-slate-300 cursor-not-allowed'
                  }`}
                >
                  {eq ? (
                    <><Check className="w-3.5 h-3.5" /> Đang dùng</>
                  ) : owned ? (
                    <><Sparkles className="w-3.5 h-3.5" /> Trang bị</>
                  ) : canBuy ? (
                    <><Coins className="w-3.5 h-3.5" /> Mua {it.price} Xu</>
                  ) : (
                    <><Lock className="w-3 h-3 text-slate-400" /> {it.price} Xu (Thiếu {deficit})</>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};
