import * as THREE from 'three';
import { SoundEngine } from './sound';
import { texCrate, texStone, texSteel, texConveyor, texBlobShadow, getItemTexture } from './textures';
import { createPetCharacter3D, PetView, setPetMount3D } from './characters';
import { MapEnvironment3D } from './environment';
import { modelLib } from './models';
import {
  BombView,
  createDirectionalBlastMesh,
  createElementalBomb3D,
  ELEMENT_STYLES,
  ElementalKind,
  normalizeElement,
  updateElementalBlastTextures,
} from './elementalVfx';
import {
  createThemedBlockGroup,
  getDebrisMaterial,
  isFloorAccentTile,
  MAP_THEMES,
  MapThemeId,
  normalizeMapTheme,
} from './mapThemes';

const GRID_SIZE = 19;
const HALF_GRID = GRID_SIZE / 2;
const tileToWorldX = (tx: number) => tx - HALF_GRID;
const tileToWorldZ = (ty: number) => ty - HALF_GRID;

function getOrCreatePlayerToken(): string {
  const KEY = 'bomber_party_3d_token_v1';
  try {
    let tok = localStorage.getItem(KEY);
    if (tok && tok.length >= 8) return tok;
    tok = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(KEY, tok);
    return tok;
  } catch (_) {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (_) {
    return false;
  }
}

function disposeObject3D(obj: THREE.Object3D, skipSharedGeos?: Set<THREE.BufferGeometry>, skipSharedMats?: Set<THREE.Material>) {
  obj.traverse((child: any) => {
    if (child.geometry && !child.geometry.userData?.shared && (!skipSharedGeos || !skipSharedGeos.has(child.geometry))) {
      child.geometry.dispose?.();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m && !m.userData?.shared && (!skipSharedMats || !skipSharedMats.has(m))) {
          m.dispose?.();
        }
      }
    }
  });
}

export interface LobbyMember {
  id: string;
  name: string;
  isBot: boolean;
  color: number;
  hat: number;
}

export interface KillFeedItem {
  id: number;
  k?: string;
  v?: string;
  tx?: string;
  self?: boolean;
}

export interface Top3Entry {
  r: number;
  i: string;
  n: string;
  c: number;
  a: boolean;
  ko: number;
  w: number;
  st: number;
}

export interface BossHud {
  alive: boolean;
  hp: number;
  maxHP: number;
  enraged: boolean;
}

export interface HudSnapshot {
  connected: boolean;
  reconnecting: boolean;
  myId: string | null;
  hostId: string;
  roomId: string;
  phase: 'lobby' | 'countdown' | 'playing' | 'round_over';
  mode: 'solo' | 'team' | 'boss';
  selectedMap: string;
  mapName: string;
  timeLeft: number;
  suddenDeath: boolean;
  suddenIn: number;
  aliveCount: number;
  totalPlayers: number;
  blueAlive: number;
  redAlive: number;
  winnerTeam: number;
  champName: string;
  boss: BossHud | null;
  members: LobbyMember[];
  killFeed: KillFeedItem[];
  top3: Top3Entry[];
  me: {
    alive: boolean;
    trapped: number;
    needles: number;
    ko: number;
    maxBombs: number;
    activeBombs: number;
    fire: number;
    speedLv: number;
    canKick: boolean;
    canThrow: boolean;
    shield: boolean;
    pierce: boolean;
    mount: string;
  } | null;
}

export interface PopupEvent {
  id: number;
  text: string;
  variant: 'default' | 'go' | 'danger';
  durationMs: number;
}

export class BomberEngine {
  sound = new SoundEngine();
  private container: HTMLElement;
  private labelsLayer: HTMLElement;
  private onHud: (snap: HudSnapshot) => void;
  private onPopup: (ev: PopupEvent) => void;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private env3D: MapEnvironment3D;
  private bomberGroup = new THREE.Group();
  private featureGroup = new THREE.Group();
  private lobbyShowcase = new THREE.Group();
  private showcasePet: PetView | null = null;
  private showcaseBomb: BombView | null = null;
  private showcaseSig = '';
  private waitingMemberViews = new Map<string, { pv: PetView; ped: THREE.Mesh; sig: string }>();
  private knownMemberIds = new Set<string>();
  private boomLight: THREE.PointLight;

  private matFloorA = new THREE.MeshStandardMaterial({ color: 0xf2e2c4, roughness: 0.62, metalness: 0 });
  private matFloorB = new THREE.MeshStandardMaterial({ color: 0xe4cfa8, roughness: 0.62, metalness: 0 });
  private matFloorAccent = new THREE.MeshStandardMaterial({ color: 0xd9c29c, roughness: 0.52, metalness: 0.04 });
  private matPlatform = new THREE.MeshStandardMaterial({ color: 0x6b5b4d, roughness: 0.78 });
  private matWall = new THREE.MeshStandardMaterial({ map: texStone, roughness: 0.58, metalness: 0 });
  private matWallCap = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5, metalness: 0 });
  private matCrate = new THREE.MeshStandardMaterial({ map: texCrate, roughness: 0.6, metalness: 0 });
  private matCrateTrim = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65, metalness: 0 });
  private matSudden = new THREE.MeshStandardMaterial({ map: texSteel, roughness: 0.45, metalness: 0.35 });
  private matBomb = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.15 });
  private matFireOuter = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.82 });
  private matFireInner = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.96 });
  private matDangerPad = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.34, side: THREE.DoubleSide });
  private matBombShadow = new THREE.MeshBasicMaterial({ map: texBlobShadow, transparent: true, depthWrite: false });

  private floorGeo = new THREE.BoxGeometry(1, 0.1, 1);
  private floorInstA: THREE.InstancedMesh;
  private floorInstB: THREE.InstancedMesh;
  private floorInstAccent: THREE.InstancedMesh;
  private dangerGeo = new THREE.PlaneGeometry(0.92, 0.92);
  private itemBoxGeo = new THREE.BoxGeometry(0.56, 0.56, 0.56);
  private itemRingGeo = new THREE.RingGeometry(0.3, 0.44, 20);
  private itemBeamGeo = new THREE.CylinderGeometry(0.28, 0.38, 0.9, 14, 1, true);
  private sharedGeos: Set<THREE.BufferGeometry>;
  private sharedMats: Set<THREE.Material>;
  private blockMeshes: (THREE.Group | null)[] = new Array(GRID_SIZE * GRID_SIZE).fill(null);
  private prevGrid: number[] = new Array(GRID_SIZE * GRID_SIZE).fill(0);
  private fireMeshes = new Map<number, { grp: THREE.Group; el: ElementalKind; mask: number; age: number }>();
  private dangerMeshes = new Map<number, THREE.Mesh>();
  private bombViews = new Map<number, BombView>();
  private itemViews = new Map<number, { grp: THREE.Group; mesh: THREE.Mesh }>();
  private playerViews = new Map<string, PetView>();
  private bossMesh: { root: THREE.Group; mixer: THREE.AnimationMixer | null; mats: THREE.MeshStandardMaterial[] } | null = null;
  private particleMatCache = new Map<number, THREE.MeshBasicMaterial>();
  private modelsLoaded = false;
  private animatedPortals: { outer: THREE.Mesh; orb: THREE.Mesh }[] = [];
  private vfxParticles: any[] = [];
  private floorDecals: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; maxLife: number; baseOpacity: number }[] = [];
  private debrisList: any[] = [];

  private sparkGeo = new THREE.SphereGeometry(0.08, 6, 6);
  private ringGeoVFX = new THREE.RingGeometry(0.18, 0.36, 20);
  private decalGeo = new THREE.CircleGeometry(0.46, 14);
  private debrisGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  private wallGeo = new THREE.BoxGeometry(0.94, 1.05, 0.94);
  private wallCapGeo = new THREE.BoxGeometry(1.0, 0.16, 1.0);
  private crateGeo = new THREE.BoxGeometry(0.88, 0.88, 0.88);
  private crateTrimGeo = new THREE.BoxGeometry(0.92, 0.14, 0.92);
  private suddenGeo = new THREE.BoxGeometry(0.96, 1.1, 0.96);

  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private reconnecting = false;
  private fatalError = false;
  private playerToken = getOrCreatePlayerToken();
  private playerName = 'PixelHero';
  private myId: string | null = null;
  private hostId = '';
  private selectedMap = 'random';
  private roomId = '';
  private phase: HudSnapshot['phase'] = 'lobby';
  private countdown = 0;
  private state: any = null;
  private members: LobbyMember[] = [];
  private connected = false;
  private currentThemeMapId = '';
  private activeThemeId: MapThemeId = 'classic';
  private myTrail: string = 'none';
  private hubFreeRoam = false;
  private lastFeatureSig = '';
  private popupSeq = 0;
  private wasWaitingStage: boolean | null = null;

  private keys: Record<string, boolean> = {};
  private joy = { dx: 0, dy: 0 };
  private primaryQueued = false;
  private throwQueued = false;
  private needleQueued = false;
  private lastDX = 0;
  private lastDY = 0;
  private lastInputSend = 0;

  private seq = { pl: 0, bm: 0, pu: 0, kks: 0, shs: 0 };
  private prevCountdown = 0;
  private prevMyAlive = true;
  private prevMyTrapped = false;
  private prevSudden = false;
  private lastMyPickMsg = '';

  private rafId = 0;
  private lastTime = performance.now();
  private camTarget = new THREE.Vector3(0, 0, 0);
  private camGoalPos = new THREE.Vector3(0, 15.5, 12.5);
  private projVec = new THREE.Vector3();
  private disposed = false;

  constructor(
    container: HTMLElement,
    labelsLayer: HTMLElement,
    onHud: (snap: HudSnapshot) => void,
    onPopup: (ev: PopupEvent) => void
  ) {
    this.container = container;
    this.labelsLayer = labelsLayer;
    this.onHud = onHud;
    this.onPopup = onPopup;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7dd3fc);
    this.scene.fog = new THREE.Fog(0xbae6fd, 44, 120);

    this.camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 180);
    this.camera.position.set(0, 22, 11);
    this.camera.lookAt(0, 0, 0);

    const isMobile = window.innerWidth < 768;
    this.renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.25 : 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.container.appendChild(this.renderer.domElement);

    // Subtle sky/ground environment reflection (low intensity so colors stay rich & saturated!)
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x94b8d8);
      envScene.add(new THREE.HemisphereLight(0xfff8eb, 0x475569, 0.8));
      this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
      (this.scene as any).environmentIntensity = 0.28;
      pmrem.dispose();
    } catch (_) {}

    // Preload studio .glb props & Boss asynchronously
    modelLib.preloadAll().then(() => {
      if (this.disposed) return;
      this.modelsLoaded = true;
      this.prevGrid.fill(-1);
      this.lastFeatureSig = '';
      if (this.bossMesh) { this.bomberGroup.remove(this.bossMesh.root); this.bossMesh = null; }
    });

    // Balanced, rich Bomber VNG Daylight Lighting (crisp saturation & soft readable shadows)
    this.scene.add(new THREE.HemisphereLight(0xfff7ed, 0x64748b, 0.58));
    const sun = new THREE.DirectionalLight(0xfff7ed, 0.95);
    sun.position.set(14, 24, 16);
    sun.castShadow = true;
    const shadowRes = isMobile ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowRes, shadowRes);
    sun.shadow.camera.near = 2; sun.shadow.camera.far = 75;
    sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
    sun.shadow.bias = -0.0006;
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.32);
    rimLight.position.set(-14, 12, -16);
    this.scene.add(rimLight);

    this.env3D = new MapEnvironment3D(this.scene);
    this.scene.add(this.bomberGroup);
    this.bomberGroup.add(this.featureGroup);
    this.buildLobbyShowcasePodium();
    this.scene.add(this.lobbyShowcase);

    const platformBase = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_SIZE + 0.6, 1.4, GRID_SIZE + 0.6),
      this.matPlatform
    );
    platformBase.position.set(0, -0.75, 0); platformBase.receiveShadow = true;
    this.bomberGroup.add(platformBase);

    this.sharedGeos = new Set<THREE.BufferGeometry>([
      this.floorGeo, this.dangerGeo, this.itemBoxGeo, this.itemRingGeo, this.itemBeamGeo,
      this.sparkGeo, this.ringGeoVFX, this.decalGeo, this.debrisGeo,
      this.wallGeo, this.wallCapGeo, this.crateGeo, this.crateTrimGeo, this.suddenGeo,
    ]);
    this.sharedMats = new Set<THREE.Material>([
      this.matFloorA, this.matFloorB, this.matFloorAccent, this.matPlatform,
      this.matWall, this.matWallCap, this.matCrate, this.matCrateTrim,
      this.matSudden, this.matBomb, this.matFireOuter, this.matFireInner,
      this.matDangerPad, this.matBombShadow,
    ]);

    const maxTiles = GRID_SIZE * GRID_SIZE;
    this.floorInstA = new THREE.InstancedMesh(this.floorGeo, this.matFloorA, maxTiles);
    this.floorInstB = new THREE.InstancedMesh(this.floorGeo, this.matFloorB, maxTiles);
    this.floorInstAccent = new THREE.InstancedMesh(this.floorGeo, this.matFloorAccent, maxTiles);
    this.floorInstA.receiveShadow = true;
    this.floorInstB.receiveShadow = true;
    this.floorInstAccent.receiveShadow = true;
    this.bomberGroup.add(this.floorInstA, this.floorInstB, this.floorInstAccent);
    this.rebuildFloorInstances('classic');

    this.boomLight = new THREE.PointLight(0xff7a18, 0, 12, 2);
    this.boomLight.position.set(0, 2.2, 0);
    this.bomberGroup.add(this.boomLight);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    let initialName = 'PixelHero';
    try {
      const savedName = localStorage.getItem('bomber_party_3d_name_v1');
      if (savedName && savedName.trim()) initialName = savedName.trim();
    } catch (_) {}
    this.playerName = initialName;

    const params = new URLSearchParams(window.location.search);
    this.connectWS((params.get('room') || '').toUpperCase().trim(), this.playerName);
    this.rafId = requestAnimationFrame(this.animate);
  }

  private rebuildFloorInstances(themeId: MapThemeId) {
    const dummy = new THREE.Object3D();
    let countA = 0, countB = 0, countAcc = 0;
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        dummy.position.set(tileToWorldX(x + 0.5), -0.05, tileToWorldZ(y + 0.5));
        dummy.updateMatrix();
        if (isFloorAccentTile(themeId, x, y, GRID_SIZE)) {
          this.floorInstAccent.setMatrixAt(countAcc++, dummy.matrix);
        } else if ((x + y) % 2 === 0) {
          this.floorInstA.setMatrixAt(countA++, dummy.matrix);
        } else {
          this.floorInstB.setMatrixAt(countB++, dummy.matrix);
        }
      }
    }
    this.floorInstA.count = countA;
    this.floorInstB.count = countB;
    this.floorInstAccent.count = countAcc;
    this.floorInstA.instanceMatrix.needsUpdate = true;
    this.floorInstB.instanceMatrix.needsUpdate = true;
    this.floorInstAccent.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.sound.dispose();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    if (this.ws) { this.ws.onclose = null; this.ws.close(); }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
    this.labelsLayer.innerHTML = '';
  }

  private handleResize = () => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    this.keys[e.code] = true;
    if (e.code === 'Space') { e.preventDefault(); this.sound.unlock(); this.primaryQueued = true; }
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { e.preventDefault(); this.sound.unlock(); this.throwQueued = true; }
    if (e.code === 'KeyQ') { e.preventDefault(); this.sound.unlock(); this.needleQueued = true; }
    if (['1', '2', '3', '4'].includes(e.key)) this.sendWS({ type: 'input', action: `emote:${e.key}` });
    if (['5', '6', '7', '8'].includes(e.key)) {
      const idx = Number(e.key) - 4;
      this.sendEmote(`c${idx}`);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  setJoystick(dx: number, dy: number) { this.joy.dx = dx; this.joy.dy = dy; }
  triggerBomb() { this.sound.unlock(); this.primaryQueued = true; }
  triggerSecondary() {
    this.sound.unlock();
    const me = (this.state?.players || []).find((p: any) => p.i === this.myId);
    if (me && me.tr > 0) {
      this.needleQueued = true;
    } else {
      this.throwQueued = true;
    }
  }
  setPlayerName(name: string) {
    const clean = name.trim() || 'PixelHero';
    this.playerName = clean;
    this.sendWS({ type: 'set_name', name: clean });
  }
  sendEmote(k: string) {
    if (k.startsWith('c')) this.sound.callout();
    this.sendWS({ type: 'input', action: `emote:${k}` });
  }
  setMyTrail(trail: string) { this.myTrail = trail || 'none'; }
  setHubFreeRoam(v: boolean) { this.hubFreeRoam = v; }

  emitPopup(text: string, variant: PopupEvent['variant'] = 'default', durationMs = 1100) {
    this.popupSeq++;
    this.onPopup({ id: this.popupSeq, text, variant, durationMs });
  }

  private spawnFloatingText(text: string, worldX: number, worldZ: number) {
    if (this.disposed) return;
    this.projVec.set(worldX, 1.9, worldZ).project(this.camera);
    if (this.projVec.z >= 1) return;
    const x = (this.projVec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-this.projVec.y * 0.5 + 0.5) * window.innerHeight;
    const el = document.createElement('div');
    el.textContent = text;
    el.className = 'fixed pointer-events-none font-display font-bold text-sm sm:text-base text-amber-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] whitespace-nowrap z-20';
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    el.style.transition = 'transform 850ms cubic-bezier(0.22, 1, 0.36, 1), opacity 850ms ease-out';
    el.style.opacity = '1';
    this.labelsLayer.appendChild(el);
    requestAnimationFrame(() => {
      el.style.transform = `translate3d(${x}px, ${y - 44}px, 0) translate(-50%, -50%) scale(1.08)`;
      el.style.opacity = '0';
    });
    window.setTimeout(() => el.remove(), 900);
  }

  connectWS(roomCode: string, name?: string) {
    if (name && name.trim()) this.playerName = name.trim();
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.fatalError = false;
    if (this.ws) { try { this.ws.onclose = null; this.ws.close(); } catch (_) {} }
    const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    const host = location.host || 'localhost:8080';
    const url = `${proto}${host}/ws?name=${encodeURIComponent(this.playerName || 'PixelHero')}&room=${encodeURIComponent(roomCode)}&token=${encodeURIComponent(this.playerToken)}`;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.addEventListener('open', () => {
      if (this.ws !== ws) return;
      this.connected = true;
      this.reconnecting = false;
      this.pushHud();
    });
    ws.addEventListener('message', (ev) => {
      if (this.ws !== ws) return;
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'welcome') {
          this.myId = msg.playerId;
          this.phase = msg.phase || 'lobby';
          if (msg.hostId) this.hostId = msg.hostId;
          if (msg.selectedMap) this.selectedMap = msg.selectedMap;
          if (msg.roomId) this.setRoomId(msg.roomId);
          if (msg.members) {
            this.members = msg.members;
            this.knownMemberIds = new Set(this.members.filter((m) => !m.isBot).map((m) => m.id));
            this.syncWaitingRoomMembers();
          }
          this.pushHud();
        } else if (msg.type === 'state') {
          const prevPhase = this.phase;
          this.phase = msg.phase || 'lobby';
          this.countdown = msg.countdown || 0;
          this.state = msg.state;
          if (msg.hostId !== undefined) this.hostId = msg.hostId;
          if (msg.selectedMap) this.selectedMap = msg.selectedMap;
          if (msg.roomId) this.setRoomId(msg.roomId);
          if (msg.members) {
            this.members = msg.members;
            this.syncWaitingRoomMembers();
          }
          this.processStateEvents(prevPhase);
          this.pushHud();
        } else if (msg.type === 'notice') {
          this.emitPopup(msg.message, 'default', 2200);
        } else if (msg.type === 'error') {
          this.fatalError = true;
          this.emitPopup(msg.message, 'danger', 2400);
        }
      } catch (err) { console.error('WS parse error:', err); }
    });
    ws.addEventListener('close', () => {
      if (this.ws !== ws) return;
      this.connected = false;
      this.reconnecting = !this.fatalError && !this.disposed;
      this.pushHud();
      if (!this.disposed && !this.fatalError) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.connectWS(this.roomId, this.playerName);
        }, 1500);
      }
    });
  }

  private setRoomId(id: string) {
    if (id === this.roomId) return;
    this.roomId = id;
    const u = new URL(window.location.href);
    u.searchParams.set('room', id);
    window.history.replaceState({}, '', u.toString());
  }

  sendWS(obj: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj));
  }

  private buildLobbyShowcasePodium() {
    // Dedicated 3D Battle Royale Studio Stage (replaces the game map background while in Lobby!)
    const stageDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(11.2, 12.0, 0.55, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.28 }),
    );
    stageDeck.position.set(0, 0.58, -0.5);
    stageDeck.receiveShadow = true;

    const stageOuterRim = new THREE.Mesh(
      new THREE.TorusGeometry(11.25, 0.09, 10, 64),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85, roughness: 0.2 }),
    );
    stageOuterRim.rotation.x = Math.PI / 2;
    stageOuterRim.position.set(0, 0.87, -0.5);

    const stageMidRing = new THREE.Mesh(
      new THREE.RingGeometry(5.55, 5.75, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    );
    stageMidRing.rotation.x = -Math.PI / 2;
    stageMidRing.position.set(0, 0.87, -0.5);

    // Curved Stage Backdrop Truss Arch & Vertical Light Pillars
    const archMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.55 });
    const stageArch = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.16, 10, 48, Math.PI), archMat);
    stageArch.position.set(0, 0.85, -5.2);

    const archGlow = new THREE.Mesh(
      new THREE.TorusGeometry(6.95, 0.05, 8, 48, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 }),
    );
    archGlow.position.set(0, 0.85, -5.12);

    const pillarGeo = new THREE.BoxGeometry(0.42, 6.2, 0.42);
    const stripGeo = new THREE.BoxGeometry(0.12, 5.4, 0.08);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.4 });
    const stripCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const stripAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const pillarPositions = [
      [-6.6, -4.4, false],
      [-4.2, -5.3, true],
      [-1.8, -5.8, false],
      [1.8, -5.8, false],
      [4.2, -5.3, true],
      [6.6, -4.4, false],
    ] as const;
    for (const [px, pz, isAmber] of pillarPositions) {
      const pil = new THREE.Mesh(pillarGeo, pillarMat);
      pil.position.set(px, 3.95, pz);
      const strip = new THREE.Mesh(stripGeo, isAmber ? stripAmber : stripCyan);
      strip.position.set(px, 3.95, pz + 0.22);
      this.lobbyShowcase.add(pil, strip);
    }

    // Center Battle Royale Hero Podium!
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.05, 0.42, 36),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.35 }),
    );
    base.position.set(0, 1.05, 0.7);
    base.receiveShadow = true;
    base.castShadow = true;

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.82, 0.08, 10, 40),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8, roughness: 0.2 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 1.26, 0.7);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.32, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.set(0, 1.27, 0.7);

    // Stage Studio Accent Lights
    const keyLeft = new THREE.PointLight(0x38bdf8, 3.2, 20);
    keyLeft.position.set(-5.0, 5.2, 3.5);
    const keyRight = new THREE.PointLight(0xf59e0b, 2.4, 20);
    keyRight.position.set(5.0, 4.8, 3.0);

    this.lobbyShowcase.add(stageDeck, stageOuterRim, stageMidRing, stageArch, archGlow, base, rim, innerRing, keyLeft, keyRight);
  }

  setLobbyPreview(cfg: { petIdx: number; hatIdx: number; bombSkin: string; mapId: string }) {
    if (cfg.mapId && cfg.mapId !== 'random') {
      this.applyMapTheme(cfg.mapId);
    }
    const sig = `${cfg.petIdx}|${cfg.hatIdx}|${cfg.bombSkin}`;
    if (sig === this.showcaseSig) return;
    this.showcaseSig = sig;

    if (this.showcasePet) {
      this.lobbyShowcase.remove(this.showcasePet.root);
      disposeObject3D(this.showcasePet.root, this.sharedGeos, this.sharedMats);
      this.showcasePet.tagEl.remove();
      this.showcasePet = null;
    }
    if (this.showcaseBomb) {
      this.lobbyShowcase.remove(this.showcaseBomb.grp);
      disposeObject3D(this.showcaseBomb.grp, this.sharedGeos, this.sharedMats);
      this.showcaseBomb = null;
    }

    // Spawn center Battle Royale hero pet on the main podium!
    const pv = createPetCharacter3D(
      { i: 'preview', n: this.playerName || 'Bạn', c: cfg.petIdx, ht: cfg.hatIdx, tm: -1 },
      true,
      this.lobbyShowcase as unknown as THREE.Scene,
      this.labelsLayer,
    );
    pv.root.position.set(0, 1.26, 0.7);
    pv.root.scale.setScalar(1.75);
    this.showcasePet = pv;

    // Spawn equipped 3D elemental bomb beside the hero's right foot!
    const bv = createElementalBomb3D(
      { sk: cfg.bombSkin, pr: false, x: 0, y: 0 },
      1.18,
      0.95,
      this.matWallCap,
      this.matBombShadow,
    );
    bv.grp.position.set(1.18, 1.26, 0.95);
    bv.grp.scale.setScalar(1.25);
    this.lobbyShowcase.add(bv.grp);
    this.showcaseBomb = bv;
    this.syncWaitingRoomMembers();
  }

  private syncWaitingRoomMembers() {
    const humans = this.members.filter((m) => !m.isBot);
    // Emit join notification for newly arrived members in Lobby
    if (this.phase === 'lobby' && this.knownMemberIds.size > 0) {
      for (const m of humans) {
        if (m.id !== this.myId && !this.knownMemberIds.has(m.id)) {
          this.emitPopup(`👋 ${m.name} đã vào phòng chờ!`, 'go', 1800);
        }
      }
    }
    this.knownMemberIds = new Set(humans.map((m) => m.id));

    // Update own showcase nametag if name changed
    if (this.showcasePet) {
      const meMem = humans.find((m) => m.id === this.myId);
      const displayName = meMem?.name || this.playerName || 'Bạn';
      const crown = this.hostId && this.hostId === this.myId ? '👑 ' : '';
      this.showcasePet.nameEl.textContent = `${crown}${displayName} (Bạn)`;
    }

    const others = humans.filter((m) => m.id !== this.myId);
    const activeIds = new Set(others.map((m) => m.id));

    // Remove members who left
    for (const [id, entry] of this.waitingMemberViews.entries()) {
      if (!activeIds.has(id)) {
        this.lobbyShowcase.remove(entry.pv.root);
        this.lobbyShowcase.remove(entry.ped);
        disposeObject3D(entry.pv.root, this.sharedGeos, this.sharedMats);
        disposeObject3D(entry.ped, this.sharedGeos, this.sharedMats);
        entry.pv.tagEl.remove();
        this.waitingMemberViews.delete(id);
      }
    }

    // Arrange other waiting room members in a classic Battle Royale V-Formation!
    others.forEach((m, idx) => {
      let px = 0;
      let pz = -0.35;
      if (idx < 4) {
        const pair = Math.floor(idx / 2) + 1; // 1 = inner wing, 2 = outer wing
        const side = idx % 2 === 0 ? -1 : 1;  // left first, then right
        px = side * (pair === 1 ? 2.35 : 4.35);
        pz = pair === 1 ? -0.25 : -1.15;
      } else {
        const backIdx = idx - 4;
        const row = Math.floor(backIdx / 5);
        const col = backIdx % 5;
        px = (col - 2) * 2.15;
        pz = -2.25 - row * 1.45;
      }
      const isMemberHost = this.hostId === m.id;
      const label = `${isMemberHost ? '👑 ' : ''}${m.name}`;
      const sig = `${m.color}|${m.hat}`;

      let entry = this.waitingMemberViews.get(m.id);
      if (!entry || entry.sig !== sig) {
        if (entry) {
          this.lobbyShowcase.remove(entry.pv.root);
          this.lobbyShowcase.remove(entry.ped);
          disposeObject3D(entry.pv.root, this.sharedGeos, this.sharedMats);
          disposeObject3D(entry.ped, this.sharedGeos, this.sharedMats);
          entry.pv.tagEl.remove();
        }
        const ped = new THREE.Mesh(
          new THREE.CylinderGeometry(1.0, 1.18, 0.34, 28),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.32 }),
        );
        const pedRim = new THREE.Mesh(
          new THREE.TorusGeometry(1.04, 0.055, 8, 28),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5, roughness: 0.25 }),
        );
        pedRim.rotation.x = Math.PI / 2;
        pedRim.position.y = 0.17;
        ped.add(pedRim);
        ped.position.set(px, 0.98, pz);
        ped.receiveShadow = true;
        ped.castShadow = true;
        this.lobbyShowcase.add(ped);

        const pv = createPetCharacter3D(
          { i: m.id, n: label, c: m.color, ht: m.hat, tm: -1 },
          false,
          this.lobbyShowcase as unknown as THREE.Scene,
          this.labelsLayer,
        );
        pv.root.position.set(px, 1.15, pz);
        pv.root.scale.setScalar(1.42);
        entry = { pv, ped, sig };
        this.waitingMemberViews.set(m.id, entry);
      } else {
        entry.ped.position.set(px, 0.98, pz);
        entry.pv.root.position.set(px, 1.15, pz);
        entry.pv.nameEl.textContent = label;
      }
    });
  }

  startMatch(cfg: { name: string; mode: string; mapId: string; bots: number; colorIdx: number; hatIdx: number; bombSkin: string; fireSkin: string }) {
    this.playerName = cfg.name.trim() || 'PixelHero';
    this.sound.unlock();
    this.sound.startBGM();
    this.sendWS({
      type: 'configure_and_start',
      name: this.playerName,
      mode: cfg.mode,
      mapId: cfg.mapId,
      count: cfg.bots,
      color: cfg.colorIdx,
      hat: cfg.hatIdx,
      bombSkin: cfg.bombSkin,
      fireSkin: cfg.fireSkin,
    });
  }

  private processStateEvents(prevPhase: HudSnapshot['phase']) {
    const st = this.state;
    if (!st) return;
    const me = (st.players || []).find((p: any) => p.i === this.myId);
    if (me) {
      if (me.tr > 0 && !this.prevMyTrapped && this.phase === 'playing') this.sound.bubble();
      if (this.prevMyTrapped && !(me.tr > 0) && me.a && this.phase === 'playing') this.sound.rescue();
      this.prevMyTrapped = me.tr > 0;

      if (me.pm && me.pm !== this.lastMyPickMsg && this.phase === 'playing') {
        this.lastMyPickMsg = me.pm;
        this.emitPopup(me.pm, 'go', 1100);
        const myView = this.playerViews.get(this.myId || '');
        if (myView) {
          this.spawnFloatingText(me.pm, myView.root.position.x, myView.root.position.z);
        }
      } else if (!me.pm) this.lastMyPickMsg = '';

      if (this.phase === 'playing' && this.prevMyAlive && !me.a) {
        this.sound.pop();
        this.emitPopup('BÙM! BẠN BỊ NỔ RỒI!', 'danger', 1600);
      }
      this.prevMyAlive = me.a;
    }

    this.sound.setSuddenTempo(!!st.sd && this.phase === 'playing');
    if (st.sd && !this.prevSudden && this.phase === 'playing') this.emitPopup('🔥 SUDDEN DEATH!', 'danger', 1300);
    this.prevSudden = !!st.sd;

    if (this.phase === 'countdown') { this.seq = { pl: 0, bm: 0, pu: 0, kks: 0, shs: 0 }; }
    if (st.pl && st.pl !== this.seq.pl) { if (this.seq.pl > 0) this.sound.place(); this.seq.pl = st.pl; }
    if (st.bm && st.bm !== this.seq.bm) {
      if (this.seq.bm > 0) {
        const fskList: { i: number; s: string }[] = st.fsk || [];
        const domEl = fskList.length > 0 ? normalizeElement(fskList[fskList.length - 1].s) : 'water';
        this.sound.boom(domEl);
      }
      this.seq.bm = st.bm;
    }
    if (st.pu && st.pu !== this.seq.pu) { if (this.seq.pu > 0) this.sound.powerup(); this.seq.pu = st.pu; }
    if (st.kks && st.kks !== this.seq.kks) { if (this.seq.kks > 0) this.sound.kick(); this.seq.kks = st.kks; }
    if (st.shs && st.shs !== this.seq.shs) { if (this.seq.shs > 0) this.sound.rescue(); this.seq.shs = st.shs; }

    if (this.phase === 'countdown' && this.countdown !== this.prevCountdown && this.countdown > 0) {
      this.sound.countdownBeep(this.countdown);
      this.emitPopup(String(this.countdown), 'default', 850);
      this.prevCountdown = this.countdown;
    } else if (this.phase === 'playing' && prevPhase === 'countdown') {
      this.sound.countdownGo();
      this.emitPopup('CHIẾN!', 'go', 900);
      this.prevCountdown = 0;
    }
    if (this.phase === 'round_over' && prevPhase !== 'round_over') {
      this.sound.fanfare();
    }
  }

  private pushHud() {
    const st = this.state;
    const players = st?.players || [];
    const meRaw = players.find((p: any) => p.i === this.myId);
    this.onHud({
      connected: this.connected,
      reconnecting: this.reconnecting,
      myId: this.myId,
      hostId: this.hostId,
      roomId: this.roomId,
      phase: this.phase,
      mode: st?.mode === 'team' ? 'team' : (st?.mode === 'boss' ? 'boss' : 'solo'),
      selectedMap: this.selectedMap,
      mapName: st?.mapName || '🌀 Thành Cổ Portal',
      timeLeft: Math.floor(st?.t ?? 0),
      suddenDeath: !!st?.sd,
      suddenIn: Math.ceil(st?.sdIn ?? 45),
      aliveCount: players.filter((p: any) => p.a).length,
      totalPlayers: players.length,
      blueAlive: st?.ba ?? 0,
      redAlive: st?.ra ?? 0,
      winnerTeam: st?.wt ?? -1,
      champName: st?.champName || '',
      boss: st?.boss ? { alive: !!st.boss.a, hp: st.boss.hp, maxHP: st.boss.mhp, enraged: !!st.boss.en } : null,
      members: this.members,
      killFeed: (st?.kf || []).slice(-3),
      top3: st?.top3 || [],
      me: meRaw ? {
        alive: !!meRaw.a,
        trapped: meRaw.tr || 0,
        needles: meRaw.nd || 0,
        ko: meRaw.ko || 0,
        maxBombs: meRaw.mb || 1,
        activeBombs: meRaw.ab || 0,
        fire: meRaw.fr || 2,
        speedLv: meRaw.sp || 1,
        canKick: !!meRaw.kk,
        canThrow: !!meRaw.th,
        shield: !!meRaw.sh,
        pierce: !!meRaw.pr,
        mount: meRaw.mt || '',
      } : null,
    });
  }

  private applyMapTheme(mapId: string) {
    if (!mapId || mapId === this.currentThemeMapId) return;
    this.currentThemeMapId = mapId;
    const themeId = normalizeMapTheme(mapId);
    this.activeThemeId = themeId;
    const cfg = MAP_THEMES[themeId];
    this.env3D.setMap(themeId);
    this.sound.setMapTheme(themeId);

    this.matFloorA.color.setHex(cfg.floorA);
    this.matFloorB.color.setHex(cfg.floorB);
    this.matFloorAccent.color.setHex(cfg.floorAccent);
    this.matFloorA.roughness = cfg.floorRoughness;
    this.matFloorB.roughness = cfg.floorRoughness;
    this.matFloorAccent.roughness = themeId === 'ice' ? 0.14 : cfg.floorRoughness;
    this.matFloorA.metalness = cfg.floorMetalness;
    this.matFloorB.metalness = cfg.floorMetalness;
    this.matFloorAccent.metalness = themeId === 'ice' ? 0.12 : cfg.floorMetalness;
    this.matPlatform.color.setHex(cfg.platformColor);
    if (!(this.phase === 'lobby' && !this.hubFreeRoam)) {
      (this.scene.background as THREE.Color).setHex(cfg.skyColor);
      (this.scene.fog as THREE.Fog).color.setHex(cfg.fogColor);
    }

    // Paint architectural floor zones using 3 InstancedMeshes (saves ~358 draw calls!)
    this.rebuildFloorInstances(themeId);

    // Force-rebuild all existing walls & crates with the new map's 3D theme!
    this.prevGrid.fill(-1);
  }

  private getParticleMat(colorHex: number): THREE.MeshBasicMaterial {
    let m = this.particleMatCache.get(colorHex);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color: colorHex });
      this.particleMatCache.set(colorHex, m);
    }
    return m;
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count = 6, speed = 3.5, life = 0.42, gravity = 8, size = 1.0) {
    if (this.vfxParticles.length > 90) return; // Cap active particles for rock-solid 60FPS!
    const sharedMat = this.getParticleMat(colorHex);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, sharedMat);
      m.position.set(x, y, z);
      const baseScale = size * (0.65 + Math.random() * 0.65);
      m.scale.setScalar(baseScale);
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.bomberGroup.add(m);
      this.vfxParticles.push({
        mesh: m, mat: null, baseScale,
        vx: Math.cos(ang) * spd, vy: speed * (0.45 + Math.random() * 0.7), vz: Math.sin(ang) * spd,
        gravity, life, maxLife: life, isRing: false,
      });
    }
  }

  private spawnShockwave(x: number, z: number, colorHex = 0x38bdf8, maxScale = 3.0) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const m = new THREE.Mesh(this.ringGeoVFX, mat);
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.08, z);
    this.bomberGroup.add(m);
    this.vfxParticles.push({ mesh: m, mat, vx: 0, vy: 0, vz: 0, gravity: 0, life: 0.36, maxLife: 0.36, isRing: true, maxScale });
  }

  private spawnFloorDecal(x: number, z: number, el: ElementalKind) {
    if (this.floorDecals.length > 48) {
      const oldest = this.floorDecals.shift()!;
      this.bomberGroup.remove(oldest.mesh);
      oldest.mat.dispose();
    }
    const st = ELEMENT_STYLES[el];
    const mat = new THREE.MeshBasicMaterial({
      color: st.decalHex,
      transparent: true,
      opacity: st.decalOpacity,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.decalGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.018, z);
    const s = 0.82 + Math.random() * 0.32;
    m.scale.set(s, s, 1);
    this.bomberGroup.add(m);
    this.floorDecals.push({ mesh: m, mat, life: 1.5, maxLife: 1.5, baseOpacity: st.decalOpacity });
  }

  private spawnDebris(x: number, y: number, z: number) {
    const cfg = MAP_THEMES[this.activeThemeId];
    const matA = getDebrisMaterial(cfg.debrisColors[0]);
    const matB = getDebrisMaterial(cfg.debrisColors[1]);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(this.debrisGeo, i % 2 === 0 ? matA : matB);
      m.position.set(x, y, z);
      this.bomberGroup.add(m);
      this.debrisList.push({
        mesh: m, vx: (Math.random() - 0.5) * 5.2, vy: 2.5 + Math.random() * 3.5, vz: (Math.random() - 0.5) * 5.2, life: 0.7,
      });
    }
    this.spawnParticles(x, y + 0.15, z, cfg.debrisSparkHex, 5, 3.8, 0.45, 7.5, 0.85);
  }

  private createBlockMesh(type: number, gx: number, gy: number) {
    let grp: THREE.Group;
    if (type === 1 || type === 2) {
      grp = createThemedBlockGroup(this.activeThemeId, type, gx, gy, GRID_SIZE);
    } else {
      grp = new THREE.Group();
      if (type === 3) {
        const blk = new THREE.Mesh(this.suddenGeo, this.matSudden); blk.position.y = 0.55; blk.castShadow = true;
        grp.add(blk); grp.userData.dropY = 8.0;
      }
    }
    grp.position.set(tileToWorldX(gx + 0.5), grp.userData.dropY || 0, tileToWorldZ(gy + 0.5));
    this.bomberGroup.add(grp);
    return grp;
  }

  private syncMapFeatures(features: any[]) {
    const list = features || [];
    const sig = list.map((f) => `${f.x},${f.y},${f.k}`).join('|');
    if (sig === this.lastFeatureSig) return;
    this.lastFeatureSig = sig;
    while (this.featureGroup.children.length > 0) {
      const ch = this.featureGroup.children[0];
      this.featureGroup.remove(ch);
      disposeObject3D(ch, this.sharedGeos, this.sharedMats);
    }
    this.animatedPortals = [];

    const matConv = new THREE.MeshStandardMaterial({ map: texConveyor, roughness: 0.42, metalness: 0.25 });
    const matBush = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65, transparent: true, opacity: 0.85 });
    const matBoost = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7, side: THREE.DoubleSide });

    for (const f of list) {
      const wx = tileToWorldX(f.x + 0.5), wz = tileToWorldZ(f.y + 0.5);
      if (f.k === 'portalA' || f.k === 'portalB') {
        const col = f.k === 'portalA' ? 0x38bdf8 : 0xf97316;
        const grp = new THREE.Group();
        const outer = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.46, 20), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
        outer.rotation.x = -Math.PI / 2; outer.position.y = 0.04;
        const inner = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
        inner.rotation.x = -Math.PI / 2; inner.position.y = 0.03;
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: col }));
        orb.position.y = 0.35;
        grp.add(outer, inner, orb); grp.position.set(wx, 0, wz);
        this.featureGroup.add(grp); this.animatedPortals.push({ outer, orb });
      } else if (f.k.startsWith('conv')) {
        const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), matConv);
        pad.rotation.x = -Math.PI / 2;
        if (f.k === 'convR') pad.rotation.z = Math.PI / 2;
        else if (f.k === 'convL') pad.rotation.z = -Math.PI / 2;
        else if (f.k === 'convU') pad.rotation.z = Math.PI;
        pad.position.set(wx, 0.035, wz);
        this.featureGroup.add(pad);
      } else if (f.k === 'bush') {
        const glb = modelLib.cloneNormalized('bush', 1.05, false);
        if (glb) {
          glb.wrapper.position.set(wx, 0, wz);
          this.featureGroup.add(glb.wrapper);
        } else {
          const grp = new THREE.Group();
          const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), matBush); b1.position.set(0, 0.45, 0);
          grp.add(b1); grp.position.set(wx, 0, wz);
          this.featureGroup.add(grp);
        }
      } else if (f.k === 'boost') {
        const pad = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.44, 16), matBoost);
        pad.rotation.x = -Math.PI / 2; pad.position.set(wx, 0.035, wz);
        this.featureGroup.add(pad);
      }
    }
  }

  private createBoss3D() {
    const root = new THREE.Group();
    const mats: THREE.MeshStandardMaterial[] = [];
    let mixer: THREE.AnimationMixer | null = null;

    const glb = modelLib.cloneNormalized('boss_trex', 3.4, true);
    if (glb) {
      glb.wrapper.traverse((obj: any) => {
        if (obj.isMesh && obj.material) {
          obj.material = obj.material.clone();
          if (obj.material.isMeshStandardMaterial) mats.push(obj.material);
        }
      });
      root.add(glb.wrapper);
      mixer = glb.mixer;
      if (glb.runAction) { glb.idleAction?.stop(); glb.runAction.play(); }
    } else {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
      mats.push(bodyMat);
      const torso = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 14), bodyMat);
      torso.position.y = 1.25; torso.castShadow = true;
      root.add(torso);
    }

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), this.matBombShadow);
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03;
    root.add(shadow);
    this.bomberGroup.add(root);
    return { root, mixer, mats };
  }

  private createBomb3D(b: any): BombView {
    const wx = tileToWorldX(b.x / 100);
    const wz = tileToWorldZ(b.y / 100);
    const bv = createElementalBomb3D(b, wx, wz, this.matWallCap, this.matBombShadow);
    this.bomberGroup.add(bv.grp);
    return bv;
  }

  private createItem3D(it: any) {
    const grp = new THREE.Group();
    const colors: Record<string, number> = {
      BOMB: 0x38bdf8, FIRE: 0xf97316, SPEED: 0xfacc15, KICK: 0x22c55e,
      SHIELD: 0x06b6d4, THROW: 0xec4899, PIERCE: 0xa855f7, NEEDLE: 0xfde047,
      MOUNT_TURTLE: 0x22c55e, MOUNT_UFO: 0x38bdf8, MOUNT_OWL: 0xf59e0b,
    };
    const col = colors[it.t] || 0xffffff;
    const mat = new THREE.MeshStandardMaterial({ map: getItemTexture(it.t), emissive: col, emissiveIntensity: 0.22, roughness: 0.2, metalness: 0.1 });
    const mesh = new THREE.Mesh(this.itemBoxGeo, mat);
    mesh.position.y = 0.55; mesh.castShadow = true;
    const ring = new THREE.Mesh(this.itemRingGeo, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    const beam = new THREE.Mesh(this.itemBeamGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, side: THREE.DoubleSide }));
    beam.position.y = 0.45;
    grp.add(mesh, ring, beam);
    grp.position.set(tileToWorldX(it.x + 0.5), 0, tileToWorldZ(it.y + 0.5));
    this.bomberGroup.add(grp);
    return { grp, mesh };
  }

  private pumpInput(now: number) {
    if (!this.connected || (this.phase !== 'playing' && !(this.phase === 'lobby' && this.hubFreeRoam))) return;
    let dx = 0, dy = 0;
    if (this.keys.KeyA || this.keys.ArrowLeft)  dx -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) dx += 1;
    if (this.keys.KeyW || this.keys.ArrowUp)    dy -= 1;
    if (this.keys.KeyS || this.keys.ArrowDown)  dy += 1;
    if (dx === 0 && dy === 0 && (this.joy.dx !== 0 || this.joy.dy !== 0)) { dx = this.joy.dx; dy = this.joy.dy; }

    let action = '';
    if (this.phase === 'playing') {
      if (this.needleQueued) { action = 'needle'; this.needleQueued = false; }
      else if (this.primaryQueued) { action = 'bomb'; this.primaryQueued = false; }
      else if (this.throwQueued) { action = 'throw'; this.throwQueued = false; }
    } else {
      this.needleQueued = false; this.primaryQueued = false; this.throwQueued = false;
    }

    const changed = Math.abs(dx - this.lastDX) > 0.05 || Math.abs(dy - this.lastDY) > 0.05 || action !== '';
    if (changed || ((dx !== 0 || dy !== 0) && now - this.lastInputSend >= 33)) {
      this.lastDX = dx; this.lastDY = dy; this.lastInputSend = now;
      this.sendWS({ type: 'input', dirX: Math.round(dx * 100) / 100, dirY: Math.round(dy * 100) / 100, action });
    }
  }

  private animate = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.pumpInput(now);
    this.env3D.update(dt, now);
    updateElementalBlastTextures(now, dt);
    texConveyor.offset.y -= 1.35 * dt;

    for (let i = this.vfxParticles.length - 1; i >= 0; i--) {
      const pt = this.vfxParticles[i];
      pt.life -= dt;
      const prog = 1 - Math.max(0, pt.life / pt.maxLife);
      if (pt.isRing) {
        pt.mesh.scale.setScalar(0.5 + prog * pt.maxScale);
        pt.mat.opacity = Math.max(0, (1 - prog) * 0.85);
      } else {
        pt.vy -= pt.gravity * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
        pt.mesh.position.z += pt.vz * dt;
        pt.mesh.scale.setScalar(Math.max(0.01, (pt.baseScale || 1) * (1 - prog)));
      }
      if (pt.life <= 0) {
        this.bomberGroup.remove(pt.mesh);
        if (pt.isRing && pt.mat) pt.mat.dispose();
        this.vfxParticles.splice(i, 1);
      }
    }
    if (this.boomLight.intensity > 0) this.boomLight.intensity = Math.max(0, this.boomLight.intensity - 28 * dt);

    for (let i = this.floorDecals.length - 1; i >= 0; i--) {
      const fd = this.floorDecals[i];
      fd.life -= dt;
      fd.mat.opacity = Math.max(0, (fd.life / fd.maxLife) * fd.baseOpacity);
      if (fd.life <= 0) {
        this.bomberGroup.remove(fd.mesh);
        fd.mat.dispose();
        this.floorDecals.splice(i, 1);
      }
    }

    for (let i = this.debrisList.length - 1; i >= 0; i--) {
      const d = this.debrisList[i];
      d.life -= dt; d.vy -= 14 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y = Math.max(0.1, d.mesh.position.y + d.vy * dt);
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += 6 * dt; d.mesh.rotation.z += 5 * dt;
      d.mesh.scale.setScalar(Math.max(0.01, d.life / 0.7));
      if (d.life <= 0) { this.bomberGroup.remove(d.mesh); this.debrisList.splice(i, 1); }
    }

    const st = this.state;
    if (st) {
      this.applyMapTheme(st.mapId);
      this.syncMapFeatures(st.feat);
      for (const ap of this.animatedPortals) {
        ap.outer.rotation.z += 2.2 * dt;
        ap.orb.rotation.y += 3.0 * dt;
        ap.orb.position.y = 0.35 + Math.sin(now * 0.006) * 0.1;
      }

      const grid = st.grid || [];
      for (let i = 0; i < grid.length; i++) {
        const val = grid[i], prev = this.prevGrid[i];
        const gx = i % GRID_SIZE, gy = Math.floor(i / GRID_SIZE);
        if (val !== prev) {
          if (this.blockMeshes[i]) {
            this.bomberGroup.remove(this.blockMeshes[i]!); this.blockMeshes[i] = null;
            if (prev === 2 && val === 0 && this.phase === 'playing') {
              this.spawnDebris(tileToWorldX(gx + 0.5), 0.45, tileToWorldZ(gy + 0.5));
            }
          }
          if (val !== 0) this.blockMeshes[i] = this.createBlockMesh(val, gx, gy);
          this.prevGrid[i] = val;
        }
        const bm = this.blockMeshes[i];
        if (bm && bm.position.y > 0.01) bm.position.y = Math.max(0, bm.position.y - 26 * dt);
      }

      const fireSkinMap = new Map<number, string>();
      for (const fs of st.fsk || []) fireSkinMap.set(fs.i, fs.s);

      const activeFireSet = new Set<number>(st.fires || []);
      for (const idx of activeFireSet) {
        const gx = idx % GRID_SIZE;
        const gy = Math.floor(idx / GRID_SIZE);
        const wx = tileToWorldX(gx + 0.5);
        const wz = tileToWorldZ(gy + 0.5);
        const el = normalizeElement(fireSkinMap.get(idx) || 'water');

        // 4-bit cardinal neighbor mask for directional '+' blast beam
        let mask = 0;
        if (gx > 0 && activeFireSet.has(idx - 1)) mask |= 1;
        if (gx < GRID_SIZE - 1 && activeFireSet.has(idx + 1)) mask |= 2;
        if (gy > 0 && activeFireSet.has(idx - GRID_SIZE)) mask |= 4;
        if (gy < GRID_SIZE - 1 && activeFireSet.has(idx + GRID_SIZE)) mask |= 8;

        let entry = this.fireMeshes.get(idx);
        const isNew = !entry;
        if (!entry || entry.el !== el || entry.mask !== mask) {
          const prevAge = entry ? entry.age : 0;
          if (entry) this.bomberGroup.remove(entry.grp);
          const grp = createDirectionalBlastMesh(el, mask);
          grp.position.set(wx, 0, wz);
          this.bomberGroup.add(grp);
          entry = { grp, el, mask, age: prevAge };
          this.fireMeshes.set(idx, entry);

          if (isNew) {
            const est = ELEMENT_STYLES[el];
            if (el === 'water') {
              this.spawnParticles(wx, 0.45, wz, est.sparkHex, 5, 4.6, 0.42, 9.5, 0.95);
              this.spawnParticles(wx, 0.55, wz, 0xffffff, 3, 2.5, 0.5, -2.6, 0.9);
            } else if (el === 'fire' || el === 'boss') {
              this.spawnParticles(wx, 0.48, wz, est.sparkHex, 5, 4.4, 0.44, 4.2, 0.95);
              this.spawnParticles(wx, 0.62, wz, est.secondarySparkHex || 0x334155, 2, 1.9, 0.56, -2.8, 1.45);
            } else if (el === 'ice') {
              this.spawnParticles(wx, 0.5, wz, est.sparkHex, 5, 4.2, 0.48, 5.5, 0.85);
              this.spawnParticles(wx, 0.55, wz, 0xffffff, 3, 3.0, 0.52, 2.0, 0.78);
            } else if (el === 'lightning') {
              this.spawnParticles(wx, 0.52, wz, est.sparkHex, 5, 6.8, 0.26, 2.5, 0.75);
              this.spawnParticles(wx, 0.52, wz, 0xc084fc, 3, 5.8, 0.28, 1.8, 0.7);
            } else if (el === 'rainbow') {
              const colors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xc084fc];
              this.spawnParticles(wx, 0.5, wz, colors[idx % colors.length], 5, 4.8, 0.48, 6.5, 0.9);
            } else {
              this.spawnParticles(wx, 0.5, wz, est.sparkHex, 5, 4.6, 0.45, 3.8, 0.9);
            }

            if (Math.random() < 0.7) this.spawnFloorDecal(wx, wz, el);
            if (Math.random() < 0.35) this.spawnShockwave(wx, wz, est.outerHex, 2.6);
            // Directional outward splash spray when a wave/flame reaches an End Tip!
            const tdx = entry.grp.userData.tipDirX || 0;
            const tdz = entry.grp.userData.tipDirZ || 0;
            if (tdx !== 0 || tdz !== 0) {
              const sharedMat = this.getParticleMat(el === 'water' ? 0xffffff : est.sparkHex);
              for (let k = 0; k < 5; k++) {
                if (this.vfxParticles.length > 110) break;
                const m = new THREE.Mesh(this.sparkGeo, sharedMat);
                m.position.set(wx + tdx * 0.25, 0.32, wz + tdz * 0.25);
                const bs = 0.85 + Math.random() * 0.55;
                m.scale.setScalar(bs);
                this.bomberGroup.add(m);
                const fwd = 3.6 + Math.random() * 2.8;
                const spread = (Math.random() - 0.5) * 2.4;
                this.vfxParticles.push({
                  mesh: m, mat: null, baseScale: bs,
                  vx: tdx * fwd + tdz * spread,
                  vy: 2.2 + Math.random() * 2.2,
                  vz: tdz * fwd + tdx * spread,
                  gravity: 9.0, life: 0.44, maxLife: 0.44, isRing: false,
                });
              }
            }
            this.boomLight.color.setHex(est.lightHex);
            this.boomLight.position.set(wx, 2.2, wz);
            this.boomLight.intensity = 8.2;
          }
        }

        // Brawl Stars / 3D Toy springy pop-in -> organic billow & outward tip surge -> smooth shrink!
        entry.age += dt;
        const lifeT = Math.min(1, entry.age / 0.55);
        // Elastic pop-in (0..0.14s overshoots to 1.18x) -> smooth shrink-out (0.36..0.55s)
        const popScale = entry.age < 0.12
          ? 0.25 + Math.sin((entry.age / 0.12) * Math.PI * 0.68) * 0.96
          : (entry.age > 0.36 ? Math.max(0.04, 1 - (entry.age - 0.36) / 0.21) : 1.0);
        const easeSurge = 1 - Math.pow(1 - Math.min(1, entry.age / 0.34), 2);
        entry.grp.scale.setScalar(1);

        for (const ch of entry.grp.children) {
          const ud = ch.userData;
          if (ud.isPuff) {
            const bob = Math.sin(entry.age * 16 + ud.phase) * 0.1;
            const s = Math.max(0.01, ud.bs * popScale * (1 + bob));
            ch.scale.setScalar(s);
            ch.position.set(
              ud.bx + ud.sx * easeSurge,
              ud.by + ud.rise * lifeT,
              ud.bz + ud.sz * easeSurge,
            );
          }
          if (ud.isSpin) {
            ch.rotation.y += 6.0 * dt;
            ch.rotation.z += 4.0 * dt;
          }
          if (ud.isBolt) {
            ch.position.y = 0.42 + Math.random() * 0.22;
            ch.rotation.y += (Math.random() - 0.5) * 2.5;
            ch.scale.setScalar(Math.max(0.01, popScale));
          }
        }
      }

      // Sync Giant Sculpted 3D T-Rex Boss!
      if (st.boss && st.boss.a) {
        if (!this.bossMesh) this.bossMesh = this.createBoss3D();
        this.bossMesh.root.visible = true;
        const bx = tileToWorldX(st.boss.x / 100), bz = tileToWorldZ(st.boss.y / 100);
        const prevBX = this.bossMesh.root.position.x, prevBZ = this.bossMesh.root.position.z;
        this.bossMesh.root.position.x = THREE.MathUtils.lerp(prevBX, bx, Math.min(1, dt * 10));
        this.bossMesh.root.position.z = THREE.MathUtils.lerp(prevBZ, bz, Math.min(1, dt * 10));
        const bdx = this.bossMesh.root.position.x - prevBX, bdz = this.bossMesh.root.position.z - prevBZ;
        if (Math.hypot(bdx, bdz) > 0.005) {
          this.bossMesh.root.rotation.y = Math.atan2(bdx, bdz);
        }
        if (this.bossMesh.mixer) this.bossMesh.mixer.update(dt * (st.boss.en ? 1.5 : 1.0));
        const emHex = st.boss.hit ? 0xffffff : (st.boss.en ? 0x991b1b : 0x000000);
        for (const m of this.bossMesh.mats) m.emissive.setHex(emHex);
      } else if (this.bossMesh) {
        this.bossMesh.root.visible = false;
      }
      for (const [idx, entry] of this.fireMeshes.entries()) {
        if (!activeFireSet.has(idx)) { this.bomberGroup.remove(entry.grp); this.fireMeshes.delete(idx); }
      }

      const activeDangerSet = new Set<number>(st.dangers || []);
      for (const idx of activeDangerSet) {
        if (!this.dangerMeshes.has(idx)) {
          const dm = new THREE.Mesh(this.dangerGeo, this.matDangerPad);
          dm.rotation.x = -Math.PI / 2;
          dm.position.set(tileToWorldX((idx % GRID_SIZE) + 0.5), 0.025, tileToWorldZ(Math.floor(idx / GRID_SIZE) + 0.5));
          this.bomberGroup.add(dm); this.dangerMeshes.set(idx, dm);
        }
      }
      for (const [idx, dm] of this.dangerMeshes.entries()) {
        if (!activeDangerSet.has(idx)) { this.bomberGroup.remove(dm); this.dangerMeshes.delete(idx); }
      }
      this.matDangerPad.opacity = 0.25 + 0.25 * Math.abs(Math.sin(now * 0.02));

      const seenBombs = new Set<number>();
      for (const b of st.bombs || []) {
        seenBombs.add(b.id);
        let bv = this.bombViews.get(b.id);
        if (!bv) { bv = this.createBomb3D(b); this.bombViews.set(b.id, bv); }
        bv.grp.position.x = THREE.MathUtils.lerp(bv.grp.position.x, tileToWorldX(b.x / 100), Math.min(1, dt * 18));
        bv.grp.position.z = THREE.MathUtils.lerp(bv.grp.position.z, tileToWorldZ(b.y / 100), Math.min(1, dt * 18));
        bv.body.position.y = THREE.MathUtils.lerp(bv.body.position.y, (b.z || 0) / 100, Math.min(1, dt * 24));

        // Keep bombs steady (no bouncy squash-and-stretch); flash emissive when urgent
        const isUrgent = b.f < 0.75;
        bv.sphere.scale.set(1, 1, 1);

        // Rotate orbiting rings on ice / lightning / gold bombs
        for (let r = 0; r < bv.rings.length; r++) {
          bv.rings[r].rotation.z += (r % 2 === 0 ? 3.2 : -3.6) * dt;
          bv.rings[r].rotation.y += (r % 2 === 0 ? 2.1 : -2.4) * dt;
        }

        // Element-appropriate idle particles (no yellow fire sparks on water/ice bombs!)
        bv.sparkT -= dt;
        if (bv.sparkT <= 0) {
          const est = ELEMENT_STYLES[bv.skin];
          bv.sparkT = bv.skin === 'fire' || bv.skin === 'boss' ? 0.08 : 0.16;
          const py = (bv.skin === 'fire' || bv.skin === 'boss') ? 0.94 : 0.55;
          const ox = (bv.skin === 'fire' || bv.skin === 'boss') ? 0.08 : (Math.random() - 0.5) * 0.4;
          const oz = (bv.skin === 'fire' || bv.skin === 'boss') ? 0 : (Math.random() - 0.5) * 0.4;
          this.spawnParticles(
            bv.grp.position.x + ox,
            bv.body.position.y + py,
            bv.grp.position.z + oz,
            est.idleParticleHex,
            1,
            bv.skin === 'lightning' ? 3.4 : 1.8,
            0.28,
            est.idleParticleGravity,
            0.62,
          );
        }

        if (bv.mat) {
          if (bv.skin === 'rainbow') {
            bv.mat.color.setHSL((now * 0.0008 + b.id * 0.1) % 1, 0.9, 0.55);
          }
          const flashOn = isUrgent && Math.sin(now * 0.032) > 0;
          if (b.pr) {
            bv.mat.emissive.setHex(flashOn ? 0xf43f5e : 0x7e22ce);
          } else if (flashOn) {
            bv.mat.emissive.setHex(bv.skin === 'water' ? 0x38bdf8 : (bv.skin === 'ice' ? 0xe0f2fe : (bv.skin === 'lightning' ? 0x67e8f9 : 0xef4444)));
          } else {
            bv.mat.emissive.setHex(bv.skin === 'boss' ? 0x991b1b : (bv.skin === 'lightning' ? 0x3730a3 : (bv.skin === 'gold' ? 0x854d0e : 0x000000)));
          }
        }
      }
      for (const [id, bv] of this.bombViews.entries()) {
        if (!seenBombs.has(id)) {
          this.bomberGroup.remove(bv.grp);
          disposeObject3D(bv.grp, this.sharedGeos, this.sharedMats);
          this.bombViews.delete(id);
        }
      }

      const seenItems = new Set<number>();
      for (const it of st.items || []) {
        seenItems.add(it.id);
        let iv = this.itemViews.get(it.id);
        if (!iv) { iv = this.createItem3D(it); this.itemViews.set(it.id, iv); }
        iv.mesh.rotation.y += 2.2 * dt;
        iv.mesh.position.y = 0.52 + Math.sin(now * 0.005 + it.id) * 0.12;
      }
      for (const [id, iv] of this.itemViews.entries()) {
        if (!seenItems.has(id)) {
          this.spawnParticles(iv.grp.position.x, 0.55, iv.grp.position.z, 0xfef08a, 10, 3.8, 0.45, 5, 0.95);
          this.spawnShockwave(iv.grp.position.x, iv.grp.position.z, 0x38bdf8, 2.2);
          this.bomberGroup.remove(iv.grp);
          disposeObject3D(iv.grp, this.sharedGeos, this.sharedMats);
          this.itemViews.delete(id);
        }
      }

      const seenPlayers = new Set<string>();
      const lerpA = Math.min(1, dt * 16);
      let mePos: THREE.Vector3 | null = null;
      for (const p of st.players || []) {
        seenPlayers.add(p.i);
        let pv = this.playerViews.get(p.i);
        const sp = Math.abs(p.c || 0) % 6, ac = Math.abs(p.ht ?? 0) % 6;
        if (!pv || pv.species !== sp || pv.accIdx !== ac || pv.team !== p.tm) {
          if (pv) { this.scene.remove(pv.root); pv.tagEl.remove(); }
          pv = createPetCharacter3D(p, p.i === this.myId, this.scene, this.labelsLayer);
          this.playerViews.set(p.i, pv);
        }
        const tx = tileToWorldX(p.x / 100), tz = tileToWorldZ(p.y / 100);
        const prevX = pv.root.position.x, prevZ = pv.root.position.z;
        const jumpDist = Math.hypot(tx - prevX, tz - prevZ);
        if (jumpDist > 4.0) {
          pv.root.position.set(tx, 0, tz);
          this.spawnShockwave(tx, tz, 0x38bdf8, 2.5);
          if (p.i === this.myId) this.sound.portal();
        } else {
          pv.root.position.x = THREE.MathUtils.lerp(prevX, tx, lerpA);
          pv.root.position.z = THREE.MathUtils.lerp(prevZ, tz, lerpA);
        }
        const hideLobbyTag = this.phase === 'lobby' && !this.hubFreeRoam;
        pv.root.visible = !!p.a && !hideLobbyTag;
        pv.tagEl.style.display = (p.a && !hideLobbyTag) ? 'flex' : 'none';

        if (p.a) {
          if (p.i === this.myId) mePos = pv.root.position;
          const spd = Math.hypot(pv.root.position.x - prevX, pv.root.position.z - prevZ) / Math.max(0.001, dt);
          const moving = spd > 0.35 && jumpDist < 4.0;
          const targetYaw = Math.atan2(p.fx || 0, p.fy || 1);
          let diff = targetYaw - pv.bodyGrp.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          pv.bodyGrp.rotation.y += diff * Math.min(1, dt * 14);

          const stride = now * 0.019 + pv.seed;
          // 🐢/🛸/🦉 Sync 3D Mount & Mount Animations!
          setPetMount3D(pv, p.mt || '');
          const mountLift = p.mt === 'ufo'
            ? 0.48 + Math.sin(now * 0.008 + pv.seed) * 0.08
            : (p.mt === 'owl' ? 0.44 + Math.sin(now * 0.014 + pv.seed) * 0.07 : (p.mt === 'turtle' ? 0.36 : 0));
          if (p.mt) {
            pv.mountGrp.rotation.y = pv.bodyGrp.rotation.y;
            pv.mountGrp.position.y = p.mt === 'ufo' ? Math.sin(now * 0.008 + pv.seed) * 0.08 : 0;
            for (const mc of pv.mountGrp.children) {
              if (mc.userData.wing) mc.rotation.z = mc.userData.wing * Math.sin(now * 0.024 + pv.seed) * 0.45;
            }
          }

          // Victory Celebration Dance!
          const isWinnerDance = this.phase === 'round_over' && p.a;
          const danceJump = isWinnerDance ? Math.abs(Math.sin(now * 0.012 + pv.seed)) * 0.55 : 0;
          if (isWinnerDance) {
            pv.bodyGrp.rotation.y += 4.2 * dt;
            if (Math.random() < 0.08) {
              const cc = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xc084fc][Math.floor(Math.random() * 5)];
              this.spawnParticles(pv.root.position.x, 1.3, pv.root.position.z, cc, 2, 3.6, 0.55, 6, 0.85);
            }
          }

          pv.bodyGrp.position.y = mountLift + danceJump;
          pv.bodyGrp.rotation.z = 0;
          pv.bodyGrp.rotation.x = moving ? 0.04 : 0;
          pv.footL.position.z = moving ? Math.sin(stride) * 0.15 : 0.04;
          pv.footR.position.z = moving ? -Math.sin(stride) * 0.15 : 0.04;
          pv.armL.rotation.x = isWinnerDance ? -2.2 : (moving ? -Math.sin(stride) * 0.55 : 0);
          pv.armR.rotation.x = isWinnerDance ? -2.2 : (moving ? Math.sin(stride) * 0.55 : 0);
          pv.earGrp.rotation.x = moving ? -0.15 - Math.abs(Math.sin(stride)) * 0.22 : Math.sin(now * 0.003 + pv.seed) * 0.05;
          pv.tailGrp.rotation.y = Math.sin(now * (moving ? 0.024 : 0.01) + pv.seed) * 0.45;
          const blinkCycle = (now * 0.001 + pv.seed) % 3.8;
          pv.eyesGrp.scale.y = blinkCycle > 3.68 ? 0.12 : 1.0;

          if (pv.marker) { pv.marker.rotation.y += 3 * dt; pv.marker.position.y = 1.92 + mountLift + Math.sin(now * 0.007) * 0.12; }
          pv.shieldDome.visible = !!p.sh && !(p.tr > 0);
          if (p.sh) pv.shieldDome.rotation.y += 2.2 * dt;

          const trapped = p.tr > 0;
          if (pv.wasTrapped && !trapped) {
            this.spawnParticles(pv.root.position.x, 0.8, pv.root.position.z, 0x38bdf8, 12, 4.5, 0.5, 9, 1.0);
            this.spawnShockwave(pv.root.position.x, pv.root.position.z, 0x38bdf8, 2.6);
          }
          pv.wasTrapped = trapped;
          pv.bubbleMesh.visible = trapped;
          if (trapped) {
            const wob = 1 + 0.08 * Math.sin(now * 0.015 + pv.seed);
            pv.bubbleMesh.scale.set(wob, 1 / Math.sqrt(wob), wob);
            pv.bubbleMesh.rotation.y += 1.6 * dt;
            pv.bodyGrp.position.y = 0.25 + Math.sin(now * 0.008 + pv.seed) * 0.08;
          }
          pv.bodyGrp.visible = p.iv ? (Math.floor(now / 80) % 2 === 0) : true;

          // ✨ Equipped Footstep Trails!
          if (moving) {
            pv.dustT -= dt;
            if (pv.dustT <= 0) {
              const tr = p.i === this.myId ? this.myTrail : 'none';
              pv.dustT = tr === 'none' ? 0.16 : 0.075;
              let col = 0xffffff;
              let grav = -1.2;
              if (tr === 'sparkle') { col = 0xfde047; grav = -2.0; }
              else if (tr === 'fire') { col = 0xf97316; grav = -2.4; }
              else if (tr === 'frost') { col = 0x7dd3fc; grav = 1.5; }
              else if (tr === 'rainbow') {
                const rc = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xc084fc];
                col = rc[Math.floor(now / 120) % rc.length];
                grav = -1.8;
              }
              this.spawnParticles(pv.root.position.x, 0.14, pv.root.position.z, col, tr === 'none' ? 1 : 2, 1.2, 0.38, grav, tr === 'none' ? 0.8 : 0.95);
            }
          }
          if (p.em) { pv.emEl.textContent = p.em; pv.emEl.classList.remove('hidden'); }
          else pv.emEl.classList.add('hidden');

          if (!hideLobbyTag) {
            this.projVec.set(pv.root.position.x, 1.65, pv.root.position.z).project(this.camera);
            if (this.projVec.z < 1) {
              const sx = (this.projVec.x * 0.5 + 0.5) * window.innerWidth;
              const sy = (-this.projVec.y * 0.5 + 0.5) * window.innerHeight;
              pv.tagEl.style.left = '0px';
              pv.tagEl.style.top = '0px';
              pv.tagEl.style.willChange = 'transform';
              pv.tagEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
            } else pv.tagEl.style.display = 'none';
          }
        }
      }
      for (const [id, pv] of this.playerViews.entries()) {
        if (!seenPlayers.has(id)) {
          this.scene.remove(pv.root);
          disposeObject3D(pv.root, this.sharedGeos, this.sharedMats);
          pv.tagEl.remove();
          this.playerViews.delete(id);
        }
      }

      const inLobby = this.phase === 'lobby';
      const showWaitingStage = inLobby && !this.hubFreeRoam;
      this.lobbyShowcase.visible = showWaitingStage;
      this.bomberGroup.visible = !showWaitingStage;
      this.env3D.setVisible(!showWaitingStage);
      if (this.wasWaitingStage !== showWaitingStage) {
        this.wasWaitingStage = showWaitingStage;
        if (showWaitingStage) {
          (this.scene.background as THREE.Color).setHex(0x0b1120);
          (this.scene.fog as THREE.Fog).color.setHex(0x0b1120);
        } else {
          const cfg = MAP_THEMES[this.activeThemeId];
          (this.scene.background as THREE.Color).setHex(cfg.skyColor);
          (this.scene.fog as THREE.Fog).color.setHex(cfg.fogColor);
        }
      }
      const reducedMotion = prefersReducedMotion();
      if (showWaitingStage) {
        const emoteById = new Map<string, string>();
        for (const p of st.players || []) {
          if (p.em) emoteById.set(p.i, p.em);
        }

        if (this.showcasePet) {
          this.showcasePet.bodyGrp.position.y = 0;
          this.showcasePet.bodyGrp.rotation.y = reducedMotion ? 0 : Math.sin(now * 0.0007) * 0.12;
          this.showcasePet.armL.rotation.x = 0;
          this.showcasePet.armR.rotation.x = 0;
          this.showcasePet.tailGrp.rotation.y = reducedMotion ? 0 : Math.sin(now * 0.005) * 0.2;
          const myEm = this.myId ? emoteById.get(this.myId) : '';
          if (myEm) { this.showcasePet.emEl.textContent = myEm; this.showcasePet.emEl.classList.remove('hidden'); }
          else this.showcasePet.emEl.classList.add('hidden');

          this.projVec.set(this.showcasePet.root.position.x, this.showcasePet.root.position.y + 2.7, this.showcasePet.root.position.z).project(this.camera);
          if (this.projVec.z < 1) {
            const sx = (this.projVec.x * 0.5 + 0.5) * window.innerWidth;
            const sy = (-this.projVec.y * 0.5 + 0.5) * window.innerHeight;
            this.showcasePet.tagEl.style.display = 'flex';
            this.showcasePet.tagEl.style.left = '0px';
            this.showcasePet.tagEl.style.top = '0px';
            this.showcasePet.tagEl.style.willChange = 'transform';
            this.showcasePet.tagEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
          } else {
            this.showcasePet.tagEl.style.display = 'none';
          }
        }
        // Steady grounded stance + live emotes for all squadmates on the Battle Royale stage!
        for (const [memberId, { pv }] of this.waitingMemberViews.entries()) {
          pv.bodyGrp.position.y = 0;
          pv.bodyGrp.rotation.y = reducedMotion ? 0 : Math.sin(now * 0.0007 + pv.seed) * 0.12;
          pv.armL.rotation.x = 0;
          pv.armR.rotation.x = 0;
          pv.tailGrp.rotation.y = reducedMotion ? 0 : Math.sin(now * 0.005 + pv.seed) * 0.18;
          const mEm = emoteById.get(memberId);
          if (mEm) { pv.emEl.textContent = mEm; pv.emEl.classList.remove('hidden'); }
          else pv.emEl.classList.add('hidden');

          this.projVec.set(pv.root.position.x, pv.root.position.y + 2.3, pv.root.position.z).project(this.camera);
          if (this.projVec.z < 1) {
            const sx = (this.projVec.x * 0.5 + 0.5) * window.innerWidth;
            const sy = (-this.projVec.y * 0.5 + 0.5) * window.innerHeight;
            pv.tagEl.style.display = 'flex';
            pv.tagEl.style.left = '0px';
            pv.tagEl.style.top = '0px';
            pv.tagEl.style.willChange = 'transform';
            pv.tagEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
          } else {
            pv.tagEl.style.display = 'none';
          }
        }
        if (this.showcaseBomb) {
          this.showcaseBomb.sphere.scale.set(1, 1, 1);
          if (!reducedMotion) this.showcaseBomb.body.rotation.y += 0.65 * dt;
          for (let r = 0; r < this.showcaseBomb.rings.length; r++) {
            if (!reducedMotion) {
              this.showcaseBomb.rings[r].rotation.z += (r % 2 === 0 ? 1.8 : -2.1) * dt;
            }
          }
          if (this.showcaseBomb.skin === 'rainbow' && this.showcaseBomb.mat) {
            this.showcaseBomb.mat.color.setHSL((now * 0.0008) % 1, 0.9, 0.55);
          }
        }
        // Steady centered Battle Royale Stage Camera — pulls back smoothly as more squadmates join!
        const squadCount = this.waitingMemberViews.size;
        const zoomOut = squadCount === 0 ? 0 : Math.min(5.2, 1.4 + squadCount * 0.55);
        this.camGoalPos.set(0, 5.4 + zoomOut * 0.38, 11.2 + zoomOut);
        this.camTarget.lerp(new THREE.Vector3(0, 1.85, -0.4), dt * 4);
      } else {
        if (this.showcasePet) this.showcasePet.tagEl.style.display = 'none';
        for (const { pv } of this.waitingMemberViews.values()) pv.tagEl.style.display = 'none';

        if (mePos) {
          // Clamp camera follow to keep the arena nicely framed even at corner spawns
          const cx = THREE.MathUtils.clamp(mePos.x * 0.48, -4.2, 4.2);
          const cz = THREE.MathUtils.clamp(mePos.z * 0.48, -4.2, 4.2);
          this.camGoalPos.set(cx, 19.8, cz + 9.4);
          this.camTarget.lerp(new THREE.Vector3(cx * 0.92, 0.2, cz * 0.92), dt * 5);
        } else {
          this.camGoalPos.set(0, 26.5, 13.0);
          this.camTarget.lerp(new THREE.Vector3(0, 0, 0), dt * 3);
        }
      }
      this.camera.position.lerp(this.camGoalPos, Math.min(1, dt * 5));
      this.camera.lookAt(this.camTarget);
    }

    this.renderer.render(this.scene, this.camera);
  };
}
