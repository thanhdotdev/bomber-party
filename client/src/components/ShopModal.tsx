import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Coins, Check, ShoppingBag, Sparkles } from 'lucide-react';
import { PlayerWallet, SHOP_ITEMS, ShopItem } from '../store/shop';

interface ShopModalProps {
  wallet: PlayerWallet;
  onBuyOrEquip: (item: ShopItem) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({ wallet, onBuyOrEquip, onClose }) => {
  const [tab, setTab] = useState<'bomb' | 'trail' | 'hat'>('bomb');
  const items = SHOP_ITEMS.filter((i) => i.category === tab);

  const isEquipped = (it: ShopItem) => {
    if (it.category === 'bomb') return wallet.equippedBomb === it.value;
    if (it.category === 'trail') return wallet.equippedTrail === it.value;
    return wallet.equippedHat === it.value;
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 10 }}
        transition={{ type: 'spring', stiffness: 360, damping: 26 }}
        className="w-full max-w-lg rounded-2xl border border-white/15 bg-slate-950/92 backdrop-blur-2xl p-5 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.65)] max-h-[88vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white leading-none">CỬA HÀNG BOMBER</h2>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">Bộ Bom + Tia Nổ Đồng Bộ Theo Hệ & Phụ Kiện 3D</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-400/30 px-3 py-1 font-mono text-sm font-bold text-amber-300 tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-400" /> {wallet.coins}
            </span>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 transition"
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
              className={`rounded-xl border py-2 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-sky-500 border-sky-400 text-white shadow-[0_0_18px_rgba(14,165,233,0.35)]'
                  : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {items.map((it) => {
            const owned = it.price === 0 || wallet.owned.includes(it.id);
            const eq = isEquipped(it);
            const canBuy = wallet.coins >= it.price;
            const bgStyle = it.accentColor
              ? { background: `linear-gradient(135deg, ${it.previewColor}, ${it.accentColor})` }
              : { backgroundColor: it.previewColor };

            return (
              <div
                key={it.id}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 transition ${
                  eq ? 'bg-emerald-500/10 border-emerald-400/50' : 'bg-white/[0.03] border-white/10'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    style={bgStyle}
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shadow-inner shrink-0 ring-1 ring-white/20"
                  >
                    {it.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{it.name}</div>
                    <div className="text-[10px] font-medium text-slate-400 leading-snug mt-0.5">{it.desc}</div>
                    {it.blastLabel && (
                      <div className="inline-block mt-1 px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[9px] font-bold text-sky-300">
                        ✦ {it.blastLabel}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => onBuyOrEquip(it)}
                  disabled={!owned && !canBuy}
                  className={`w-full rounded-lg py-1.5 text-xs font-bold inline-flex items-center justify-center gap-1 transition ${
                    eq
                      ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                      : owned
                        ? 'bg-white/10 hover:bg-white/20 text-white'
                        : canBuy
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {eq ? (
                    <><Check className="w-3.5 h-3.5" /> Đang dùng</>
                  ) : owned ? (
                    <><Sparkles className="w-3.5 h-3.5" /> Trang bị</>
                  ) : (
                    <><Coins className="w-3.5 h-3.5" /> {it.price} Xu</>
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
