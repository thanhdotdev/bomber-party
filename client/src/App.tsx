import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BomberEngine, HudSnapshot, PopupEvent } from './engine/BomberEngine';
import { LobbyModal } from './components/LobbyModal';
import { GameHUD } from './components/GameHUD';
import { Top3Modal } from './components/Top3Modal';
import { ShopModal } from './components/ShopModal';
import { loadWallet, saveWallet, PlayerWallet, ShopItem, BombElement, TrailKind } from './store/shop';

const INITIAL_HUD: HudSnapshot = {
  connected: false, myId: null, roomId: '', phase: 'lobby', mode: 'solo',
  mapName: '🌀 Thành Cổ Portal', timeLeft: 120, suddenDeath: false, suddenIn: 45,
  aliveCount: 0, totalPlayers: 0, blueAlive: 0, redAlive: 0, winnerTeam: -1,
  champName: '', boss: null, members: [], killFeed: [], top3: [], me: null,
};

export default function App() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<BomberEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [popup, setPopup] = useState<PopupEvent | null>(null);
  const [wallet, setWallet] = useState<PlayerWallet>(() => loadWallet());
  const [shopOpen, setShopOpen] = useState(false);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const prevPhaseRef = useRef<HudSnapshot['phase']>('lobby');
  const [name, setName] = useState('PixelHero');
  const [petIdx, setPetIdx] = useState(0);
  const [mode, setMode] = useState<'solo' | 'team' | 'boss'>('solo');
  const [mapId, setMapId] = useState('random');
  const [bots, setBots] = useState(11);
  const [bgmOn, setBgmOn] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);

  // Award Coins when round finishes!
  useEffect(() => {
    if (hud.phase === 'round_over' && prevPhaseRef.current !== 'round_over') {
      const base = hud.mode === 'boss' && hud.winnerTeam === 0 ? 220 : 80;
      const bonus = Math.min(180, (hud.me?.ko || 0) * (hud.mode === 'boss' ? 1 : 30));
      const gain = base + bonus;
      setEarnedCoins(gain);
      setWallet((w) => {
        const next = { ...w, coins: w.coins + gain };
        saveWallet(next);
        return next;
      });
    }
    prevPhaseRef.current = hud.phase;
  }, [hud.phase, hud.mode, hud.winnerTeam, hud.me?.ko]);

  useEffect(() => {
    if (!sceneRef.current || !labelsRef.current) return;
    let popTimer: number | null = null;
    const eng = new BomberEngine(
      sceneRef.current,
      labelsRef.current,
      (snap) => setHud(snap),
      (ev) => {
        setPopup(ev);
        if (popTimer) clearTimeout(popTimer);
        popTimer = window.setTimeout(() => setPopup(null), ev.durationMs);
      }
    );
    engineRef.current = eng;
    return () => {
      if (popTimer) clearTimeout(popTimer);
      eng.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep Live 3D Showcase Podium, Footstep Trail & Lobby Map synced!
  useEffect(() => {
    engineRef.current?.setMyTrail(wallet.equippedTrail);
    engineRef.current?.setLobbyPreview({
      petIdx,
      hatIdx: wallet.equippedHat,
      bombSkin: wallet.equippedBomb,
      mapId,
    });
  }, [petIdx, wallet.equippedHat, wallet.equippedBomb, wallet.equippedTrail, mapId, hud.phase]);

  const syncCosmetics = (color: number, hat: number, bombSkin: string, fireSkin: string) => {
    engineRef.current?.sendWS({ type: 'set_cosmetic', color, hat, bombSkin, fireSkin });
  };

  const handlePetChange = (idx: number) => {
    setPetIdx(idx);
    syncCosmetics(idx, wallet.equippedHat, wallet.equippedBomb, wallet.equippedFire);
  };
  const handleCycleHat = () => {
    const unlockedHats = [0, 1, 2, 3];
    if (wallet.owned.includes('hat_wings')) unlockedHats.push(4);
    if (wallet.owned.includes('hat_pirate')) unlockedHats.push(5);
    const curPos = unlockedHats.indexOf(wallet.equippedHat);
    const nextHat = unlockedHats[(curPos + 1) % unlockedHats.length];
    const nextW = { ...wallet, equippedHat: nextHat };
    setWallet(nextW); saveWallet(nextW);
    syncCosmetics(petIdx, nextHat, nextW.equippedBomb, nextW.equippedFire);
  };
  const handleBuyOrEquip = (item: ShopItem) => {
    const owned = item.price === 0 || wallet.owned.includes(item.id);
    if (!owned && wallet.coins < item.price) return;
    const nextBomb = item.category === 'bomb' ? (String(item.value) as BombElement) : wallet.equippedBomb;
    const nextTrail = item.category === 'trail' ? (String(item.value) as TrailKind) : wallet.equippedTrail;
    const nextW: PlayerWallet = {
      ...wallet,
      coins: owned ? wallet.coins : wallet.coins - item.price,
      owned: owned ? wallet.owned : [...wallet.owned, item.id],
      equippedBomb: nextBomb,
      equippedFire: nextBomb,
      equippedTrail: nextTrail,
      equippedHat: item.category === 'hat' ? Number(item.value) : wallet.equippedHat,
    };
    setWallet(nextW);
    saveWallet(nextW);
    engineRef.current?.sound.powerup();
    syncCosmetics(petIdx, nextW.equippedHat, nextW.equippedBomb, nextW.equippedFire);
    engineRef.current?.emitPopup(owned ? `✨ Đã trang bị ${item.name}!` : `🎉 Đã mua ${item.name}!`, 'go', 1300);
  };
  const handleModeChange = (m: 'solo' | 'team' | 'boss') => {
    setMode(m);
    engineRef.current?.sendWS({ type: 'set_mode', mode: m });
  };
  const handleMapChange = (m: string) => {
    setMapId(m);
    engineRef.current?.sendWS({ type: 'set_map', mapId: m });
  };

  return (
    <>
      <div ref={sceneRef} className="fixed inset-0 w-screen h-screen" />
      <div ref={labelsRef} className="fixed inset-0 pointer-events-none z-10 overflow-hidden" />

      {hud.phase !== 'lobby' && (
        <GameHUD
          hud={hud}
          bgmOn={bgmOn}
          sfxOn={sfxOn}
          onToggleBGM={() => setBgmOn(engineRef.current?.sound.toggleBGM() ?? true)}
          onToggleSFX={() => setSfxOn(engineRef.current?.sound.toggleSFX() ?? true)}
          onRestart={() => engineRef.current?.sendWS({ type: 'play_again' })}
          onAddBot={() => engineRef.current?.sendWS({ type: 'add_bot', count: 1 })}
          onBackLobby={() => engineRef.current?.sendWS({ type: 'back_to_lobby' })}
          onEmote={(k) => engineRef.current?.sendEmote(k)}
          onJoystick={(dx, dy) => engineRef.current?.setJoystick(dx, dy)}
          onBomb={() => engineRef.current?.triggerBomb()}
          onSecondary={() => engineRef.current?.triggerSecondary()}
        />
      )}

      {/* Animated Center Arcade Popup */}
      <AnimatePresence>
        {popup && (
          <motion.div
            key={popup.id}
            initial={{ opacity: 0, scale: 0.65, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: -10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="fixed top-[42%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none"
          >
            <div className={`font-display text-xl sm:text-3xl font-bold tracking-wide text-white px-5 py-2.5 rounded-xl border backdrop-blur-xl shadow-2xl max-w-[90vw] text-center ${
              popup.variant === 'go'
                ? 'bg-slate-950/85 border-emerald-400/50 text-emerald-300'
                : popup.variant === 'danger'
                  ? 'bg-red-950/90 border-red-400/60 text-red-200'
                  : 'bg-slate-950/85 border-orange-400/50 text-orange-300'
            }`}>
              {popup.text}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {hud.phase === 'lobby' && (
          <LobbyModal
            roomId={hud.roomId}
            myId={hud.myId}
            members={hud.members}
            name={name}
            setName={setName}
            petIdx={petIdx}
            setPetIdx={handlePetChange}
            hatIdx={wallet.equippedHat}
            cycleHat={handleCycleHat}
            mode={mode}
            setMode={handleModeChange}
            mapId={mapId}
            setMapId={handleMapChange}
            bots={bots}
            setBots={setBots}
            coins={wallet.coins}
            equippedBomb={wallet.equippedBomb}
            onOpenShop={() => setShopOpen(true)}
            onEmote={(k) => engineRef.current?.sendEmote(k)}
            onToggleHubRoam={(v) => engineRef.current?.setHubFreeRoam(v)}
            onCopyLink={() => {
              if (navigator.clipboard) navigator.clipboard.writeText(window.location.href).catch(() => {});
              engineRef.current?.emitPopup(`📋 Đã copy link phòng ${hud.roomId}!`, 'go', 1500);
            }}
            onNewRoom={() => {
              engineRef.current?.connectWS('NEW', name);
              engineRef.current?.emitPopup('✨ Đã tạo phòng riêng mới!', 'go', 1200);
            }}
            onJoinRoom={(code) => {
              engineRef.current?.connectWS(code, name);
              engineRef.current?.emitPopup(`🚪 Đang vào phòng ${code}...`, 'go', 1200);
            }}
            onStart={() => engineRef.current?.startMatch({
              name, mode, mapId, bots, colorIdx: petIdx,
              hatIdx: wallet.equippedHat, bombSkin: wallet.equippedBomb, fireSkin: wallet.equippedFire,
            })}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {shopOpen && (
          <ShopModal
            wallet={wallet}
            onBuyOrEquip={handleBuyOrEquip}
            onClose={() => setShopOpen(false)}
          />
        )}
      </AnimatePresence>

      {hud.phase === 'round_over' && (
        <Top3Modal
          mode={hud.mode}
          winnerTeam={hud.winnerTeam}
          myId={hud.myId}
          top3={hud.top3}
          earnedCoins={earnedCoins}
          onPlayAgain={() => engineRef.current?.sendWS({ type: 'play_again' })}
          onBackLobby={() => engineRef.current?.sendWS({ type: 'back_to_lobby' })}
        />
      )}
    </>
  );
}
