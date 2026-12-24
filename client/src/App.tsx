import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BomberEngine, HudSnapshot, PopupEvent } from './engine/BomberEngine';
import { LobbyModal } from './components/LobbyModal';
import { GameHUD } from './components/GameHUD';
import { Top3Modal } from './components/Top3Modal';
import { ShopModal } from './components/ShopModal';
import {
  loadWallet,
  saveWallet,
  loadPrefs,
  savePrefs,
  PlayerWallet,
  ShopItem,
  BombElement,
  TrailKind,
} from './store/shop';

const INITIAL_HUD: HudSnapshot = {
  connected: false,
  reconnecting: false,
  myId: null,
  hostId: '',
  roomId: '',
  phase: 'lobby',
  mode: 'solo',
  selectedMap: 'random',
  mapName: '🌀 Thành Cổ Portal',
  timeLeft: 120,
  suddenDeath: false,
  suddenIn: 45,
  aliveCount: 0,
  totalPlayers: 0,
  blueAlive: 0,
  redAlive: 0,
  winnerTeam: -1,
  champName: '',
  boss: null,
  members: [],
  killFeed: [],
  top3: [],
  me: null,
};

export default function App() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<BomberEngine | null>(null);

  const initialPrefs = useRef(loadPrefs());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [popup, setPopup] = useState<PopupEvent | null>(null);
  const [wallet, setWallet] = useState<PlayerWallet>(() => loadWallet());
  const [shopOpen, setShopOpen] = useState(false);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const prevPhaseRef = useRef<HudSnapshot['phase']>('lobby');
  const participatedRef = useRef(false);

  const [name, setName] = useState(initialPrefs.current.name);
  const [petIdx, setPetIdx] = useState(initialPrefs.current.petIdx);
  const [mode, setMode] = useState<'solo' | 'team' | 'boss'>('solo');
  const [mapId, setMapId] = useState('random');
  const [bots, setBots] = useState(11);
  const [bgmOn, setBgmOn] = useState(initialPrefs.current.bgmOn);
  const [sfxOn, setSfxOn] = useState(initialPrefs.current.sfxOn);

  const isHost = !hud.hostId || hud.hostId === hud.myId;

  // Persist user preferences (name, pet, audio)
  useEffect(() => {
    savePrefs({ name, petIdx, bgmOn, sfxOn });
  }, [name, petIdx, bgmOn, sfxOn]);

  // Debounced sync of player name to server while in Lobby so friends & 3D Hub see it immediately
  useEffect(() => {
    if (!hud.connected || hud.phase !== 'lobby') return;
    const t = window.setTimeout(() => {
      engineRef.current?.setPlayerName(name);
    }, 260);
    return () => clearTimeout(t);
  }, [name, hud.connected, hud.phase]);

  // Sync mode & selectedMap from server (important for non-host clients)
  useEffect(() => {
    if (!hud.connected) return;
    if (hud.mode && hud.mode !== mode) setMode(hud.mode);
    if (hud.selectedMap && hud.selectedMap !== mapId) setMapId(hud.selectedMap);
  }, [hud.connected, hud.mode, hud.selectedMap]);

  // Award Coins ONLY when the player actually participated in the finished round!
  useEffect(() => {
    if (hud.phase === 'lobby') {
      participatedRef.current = false;
      setEarnedCoins(0);
    } else if (hud.phase === 'playing' && hud.me !== null) {
      participatedRef.current = true;
    }

    if (hud.phase === 'round_over' && prevPhaseRef.current === 'playing' && participatedRef.current) {
      const base = hud.mode === 'boss' && hud.winnerTeam === 0 ? 220 : 80;
      const bonus = Math.min(180, (hud.me?.ko || 0) * (hud.mode === 'boss' ? 1 : 30));
      const gain = base + bonus;
      setEarnedCoins(gain);
      setWallet((w) => {
        const next = { ...w, coins: w.coins + gain };
        saveWallet(next);
        return next;
      });
    } else if (hud.phase === 'round_over' && prevPhaseRef.current !== 'round_over') {
      setEarnedCoins(0);
    }
    prevPhaseRef.current = hud.phase;
  }, [hud.phase, hud.mode, hud.winnerTeam, hud.me]);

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
    eng.sound.setBGM(initialPrefs.current.bgmOn);
    eng.sound.setSFX(initialPrefs.current.sfxOn);
    engineRef.current = eng;
    return () => {
      if (popTimer) clearTimeout(popTimer);
      eng.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync saved cosmetic when first connecting to a room
  useEffect(() => {
    if (!hud.connected) return;
    engineRef.current?.sendWS({
      type: 'set_cosmetic',
      color: petIdx,
      hat: wallet.equippedHat,
      bombSkin: wallet.equippedBomb,
      fireSkin: wallet.equippedFire,
    });
  }, [hud.connected, hud.roomId]);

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
    setWallet(nextW);
    saveWallet(nextW);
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
    if (!isHost) return;
    setMode(m);
    engineRef.current?.sendWS({ type: 'set_mode', mode: m });
  };
  const handleMapChange = (m: string) => {
    if (!isHost) return;
    setMapId(m);
    engineRef.current?.sendWS({ type: 'set_map', mapId: m });
  };
  const handleToggleBGM = () => setBgmOn(engineRef.current?.sound.toggleBGM() ?? true);
  const handleToggleSFX = () => setSfxOn(engineRef.current?.sound.toggleSFX() ?? true);

  return (
    <>
      <div id="game-canvas-host" ref={sceneRef} className="fixed inset-0 w-screen h-screen" />
      <div ref={labelsRef} className="fixed inset-0 pointer-events-none z-10 overflow-hidden" />

      {/* Reconnecting Network Banner */}
      <AnimatePresence>
        {!hud.connected && hud.reconnecting && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-2 left-1/2 -translate-x-1/2 z-[70] pointer-events-none rounded-xl border border-red-400/50 bg-red-950/92 backdrop-blur-md px-4 py-1.5 text-xs font-extrabold text-red-100 shadow-2xl"
          >
            ⚠️ Mất kết nối — Đang thử kết nối lại...
          </motion.div>
        )}
      </AnimatePresence>

      {hud.phase !== 'lobby' && (
        <GameHUD
          hud={hud}
          isHost={isHost}
          equippedBomb={wallet.equippedBomb}
          bgmOn={bgmOn}
          sfxOn={sfxOn}
          onToggleBGM={handleToggleBGM}
          onToggleSFX={handleToggleSFX}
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
            className="fixed top-[38%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-[60] pointer-events-none"
          >
            <div className={`font-display text-2xl sm:text-4xl font-bold tracking-wide text-white px-5 py-2.5 rounded-2xl border backdrop-blur-xl shadow-2xl max-w-[90vw] text-center ${
              popup.variant === 'go'
                ? 'bg-slate-950/90 border-emerald-400/60 text-emerald-300'
                : popup.variant === 'danger'
                  ? 'bg-red-950/92 border-red-400/60 text-red-200'
                  : 'bg-slate-950/90 border-orange-400/60 text-orange-300'
            }`}>
              {popup.text}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {hud.phase === 'lobby' && (
          <LobbyModal
            connected={hud.connected}
            roomId={hud.roomId}
            myId={hud.myId}
            hostId={hud.hostId}
            isHost={isHost}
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
            bgmOn={bgmOn}
            sfxOn={sfxOn}
            onToggleBGM={handleToggleBGM}
            onToggleSFX={handleToggleSFX}
            onOpenShop={() => setShopOpen(true)}
            onEmote={(k) => engineRef.current?.sendEmote(k)}
            onJoystick={(dx, dy) => engineRef.current?.setJoystick(dx, dy)}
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
          isHost={isHost}
          top3={hud.top3}
          earnedCoins={earnedCoins}
          onPlayAgain={() => engineRef.current?.sendWS({ type: 'play_again' })}
          onBackLobby={() => engineRef.current?.sendWS({ type: 'back_to_lobby' })}
          onOpenShop={() => setShopOpen(true)}
        />
      )}
    </>
  );
}
