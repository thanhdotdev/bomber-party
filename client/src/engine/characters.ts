import * as THREE from 'three';
import { texBlobShadow } from './textures';

export const PET_ICONS = ['🐶', '🐱', '🐸', '🐼', '🐥', '🐰'];
const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.35 });
goldMat.userData.shared = true;
const shadowMat = new THREE.MeshBasicMaterial({ map: texBlobShadow, transparent: true, depthWrite: false });
shadowMat.userData.shared = true;
const shadowGeo = new THREE.PlaneGeometry(1.0, 1.0);
shadowGeo.userData.shared = true;

export interface PetView {
  root: THREE.Group;
  bodyGrp: THREE.Group;
  headGrp: THREE.Group;
  eyesGrp: THREE.Group;
  earGrp: THREE.Group;
  tailGrp: THREE.Group;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  footL: THREE.Mesh;
  footR: THREE.Mesh;
  marker: THREE.Mesh | null;
  shieldDome: THREE.Mesh;
  bubbleMesh: THREE.Group;
  mountGrp: THREE.Group;
  mountKind: string;
  spawnDropY: number;
  wasTrapped: boolean;
  dustT: number;
  tagEl: HTMLDivElement;
  emEl: HTMLSpanElement;
  nameEl: HTMLSpanElement;
  species: number;
  accIdx: number;
  team: number;
  seed: number;
}

// Lightweight Fall Guys Soft-Satin Silicone material (smooth, non-plastic, fast 60FPS!)
function satinMat(hex: number) {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness: 0.5,
    metalness: 0.0,
  });
}

// 🐾 6 Fall Guys Soft-Satin Chibi Pets (zero BackSide outline overhead, fast 60FPS!)
export function createPetCharacter3D(p: any, isMe: boolean, scene: THREE.Scene, labelsLayer: HTMLElement): PetView {
  const species = Math.abs(p.c || 0) % 6;
  const accIdx = Math.abs(p.ht ?? 0) % 6;
  const root = new THREE.Group();

  const blobShadow = new THREE.Mesh(shadowGeo, shadowMat);
  blobShadow.rotation.x = -Math.PI / 2;
  blobShadow.position.y = 0.018;
  root.add(blobShadow);

  const furColors   = [0xfb923c, 0xfde08d, 0x4ade80, 0xf8fafc, 0xfde047, 0xffd6e0];
  const bellyColors = [0xfffbeb, 0xffffff, 0xd9f99d, 0x1e293b, 0xfef9c3, 0xffffff];
  const matFur   = satinMat(furColors[species]);
  const matBelly = satinMat(bellyColors[species]);
  const matWhite = satinMat(0xffffff);
  const matDark  = new THREE.MeshBasicMaterial({ color: 0x18181b });
  const matPink  = satinMat(0xf472b6);
  const matBlush = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.72 });
  const matBeak  = satinMat(0xf97316);

  const bodyGrp = new THREE.Group();

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), matFur);
  torso.scale.set(1.06, 0.92, 0.98); torso.position.y = 0.42; torso.castShadow = true;
  bodyGrp.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), species === 3 ? matWhite : matBelly);
  belly.scale.set(0.95, 0.88, 0.5); belly.position.set(0, 0.4, 0.24);
  bodyGrp.add(belly);

  const headGrp = new THREE.Group();
  headGrp.position.y = 0.94;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), matFur);
  head.scale.set(1.14, 0.94, 1.04); head.castShadow = true;
  headGrp.add(head);

  // Soft glowing oval rosy cheeks
  const cheekGeo = new THREE.SphereGeometry(0.078, 10, 8);
  const ckL = new THREE.Mesh(cheekGeo, matBlush); ckL.scale.set(1.3, 0.72, 0.35); ckL.position.set(-0.27, -0.08, 0.36);
  const ckR = ckL.clone(); ckR.position.x = 0.27;
  headGrp.add(ckL, ckR);

  // HUGE sparkling anime/kawaii eyes with DUAL white catchlights!
  const eyesGrp = new THREE.Group();
  const eyeGeo = new THREE.SphereGeometry(0.086, 14, 12);
  const shineBigGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const shineSmallGeo = new THREE.SphereGeometry(0.016, 6, 6);
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const makeKawaiiEye = (ex: number, ey: number, ez: number) => {
    const eg = new THREE.Group();
    const pupil = new THREE.Mesh(eyeGeo, matDark);
    pupil.scale.set(0.92, 1.08, 0.72);
    const s1 = new THREE.Mesh(shineBigGeo, shineMat); s1.position.set(-0.025, 0.034, 0.058);
    const s2 = new THREE.Mesh(shineSmallGeo, shineMat); s2.position.set(0.028, -0.026, 0.056);
    eg.add(pupil, s1, s2);
    eg.position.set(ex, ey, ez);
    return eg;
  };

  // Cute tiny "w" smile helper
  const makeCuteMouth = (my: number, mz: number) => {
    const mg = new THREE.Group();
    const arcGeo = new THREE.TorusGeometry(0.042, 0.014, 6, 10, Math.PI);
    const mL = new THREE.Mesh(arcGeo, matDark); mL.rotation.z = Math.PI; mL.position.set(-0.04, my, mz);
    const mR = new THREE.Mesh(arcGeo, matDark); mR.rotation.z = Math.PI; mR.position.set(0.04, my, mz);
    mg.add(mL, mR);
    return mg;
  };

  const earGrp = new THREE.Group();
  const tailGrp = new THREE.Group();
  tailGrp.position.set(0, 0.35, -0.34);

  if (species === 0) {
    // 🐶 CORGI: fluffy cream snout, big pink-lined ears, happy smile, cotton tail
    eyesGrp.add(makeKawaiiEye(-0.17, 0.04, 0.39), makeKawaiiEye(0.17, 0.04, 0.39));
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), matWhite); snout.scale.set(1.25, 0.82, 0.9); snout.position.set(0, -0.08, 0.37);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), matDark); nose.scale.set(1.2, 0.85, 0.8); nose.position.set(0, -0.03, 0.49);
    headGrp.add(snout, nose, makeCuteMouth(-0.1, 0.48));
    [-1, 1].forEach((s) => {
      const eg = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.38, 8), matFur); outer.castShadow = true;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), matPink); inner.position.set(0, -0.02, 0.055);
      eg.add(outer, inner); eg.position.set(s * 0.28, 0.36, 0); eg.rotation.z = -s * 0.34;
      earGrp.add(eg);
    });
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), matWhite); tailGrp.add(tail);
  } else if (species === 1) {
    // 🐱 CAT: creamy peach kitty, forehead stripes, pink nose, w-smile, curved tail
    eyesGrp.add(makeKawaiiEye(-0.17, 0.04, 0.39), makeKawaiiEye(0.17, 0.04, 0.39));
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), matPink); nose.scale.set(1.2, 0.8, 0.8); nose.position.set(0, -0.04, 0.43);
    headGrp.add(nose, makeCuteMouth(-0.09, 0.42));
    // Cute forehead tabby stripes
    const stMat = satinMat(0xd97706);
    [-0.08, 0, 0.08].forEach((sx) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.04), stMat);
      st.position.set(sx, 0.28, 0.32); st.rotation.x = -0.5; headGrp.add(st);
    });
    [-1, 1].forEach((s) => {
      const eg = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 6), matFur); outer.castShadow = true;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 6), matPink); inner.position.set(0, -0.02, 0.05);
      eg.add(outer, inner); eg.position.set(s * 0.27, 0.34, 0.02); eg.rotation.z = -s * 0.28;
      earGrp.add(eg);
    });
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.36, 6, 10), matFur); tail.position.set(0, 0.16, -0.1); tail.rotation.x = -0.65; tailGrp.add(tail);
  } else if (species === 2) {
    // 🐸 FROG: giant cute top-mounted glossy frog eyes + happy wide grin!
    [-1, 1].forEach((s) => {
      const bump = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), matFur);
      bump.position.set(s * 0.23, 0.34, 0.1); bump.castShadow = true;
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), matWhite);
      sclera.position.set(s * 0.23, 0.36, 0.2);
      headGrp.add(bump, sclera);
    });
    eyesGrp.add(makeKawaiiEye(-0.23, 0.36, 0.28), makeKawaiiEye(0.23, 0.36, 0.28));
    headGrp.add(makeCuteMouth(-0.07, 0.42));
  } else if (species === 3) {
    // 🐼 PANDA: tilted glossy black eye patches + sparkling giant eyes + chubby black ears!
    const patchGeo = new THREE.SphereGeometry(0.135, 14, 12);
    const pL = new THREE.Mesh(patchGeo, matDark); pL.scale.set(1.05, 1.25, 0.42); pL.position.set(-0.18, 0.04, 0.37); pL.rotation.z = 0.22;
    const pR = new THREE.Mesh(patchGeo, matDark); pR.scale.set(1.05, 1.25, 0.42); pR.position.set(0.18, 0.04, 0.37); pR.rotation.z = -0.22;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), matDark); nose.scale.set(1.2, 0.85, 0.8); nose.position.set(0, -0.05, 0.43);
    headGrp.add(pL, pR, nose, makeCuteMouth(-0.1, 0.42));
    eyesGrp.add(makeKawaiiEye(-0.18, 0.05, 0.41), makeKawaiiEye(0.18, 0.05, 0.41));
    const earGeo = new THREE.SphereGeometry(0.145, 14, 12);
    const eL = new THREE.Mesh(earGeo, matDark); eL.position.set(-0.32, 0.34, 0); eL.castShadow = true;
    const eR = new THREE.Mesh(earGeo, matDark); eR.position.set(0.32, 0.34, 0); eR.castShadow = true;
    earGrp.add(eL, eR);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), matDark); tailGrp.add(tail);
  } else if (species === 4) {
    // 🐥 DUCK: plump glossy orange bill + cute twin hair tufts!
    eyesGrp.add(makeKawaiiEye(-0.19, 0.07, 0.39), makeKawaiiEye(0.19, 0.07, 0.39));
    const bill = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), matBeak);
    bill.scale.set(1.3, 0.55, 1.0); bill.position.set(0, -0.05, 0.43); bill.castShadow = true;
    headGrp.add(bill);
    const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.14, 6, 8), matFur); t1.position.set(-0.04, 0.44, 0); t1.rotation.z = 0.25;
    const t2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.11, 6, 8), matFur); t2.position.set(0.06, 0.42, 0); t2.rotation.z = -0.35;
    earGrp.add(t1, t2);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 8), matFur); tail.rotation.x = -Math.PI / 2; tailGrp.add(tail);
  } else {
    // 🐰 BUNNY: strawberry-cream bunny with extra-tall glossy pink-lined ears!
    eyesGrp.add(makeKawaiiEye(-0.17, 0.04, 0.39), makeKawaiiEye(0.17, 0.04, 0.39));
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), matPink); nose.position.set(0, -0.04, 0.43);
    headGrp.add(nose, makeCuteMouth(-0.09, 0.42));
    const earGeo = new THREE.CapsuleGeometry(0.095, 0.38, 8, 10);
    const inGeo = new THREE.CapsuleGeometry(0.05, 0.26, 6, 8);
    [-1, 1].forEach((s) => {
      const eg = new THREE.Group();
      const outer = new THREE.Mesh(earGeo, matFur); outer.castShadow = true;
      const inner = new THREE.Mesh(inGeo, matPink); inner.position.z = 0.055;
      eg.add(outer, inner); eg.position.set(s * 0.18, 0.5, 0); eg.rotation.z = -s * 0.18;
      earGrp.add(eg);
    });
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), matWhite); tailGrp.add(tail);
  }

  headGrp.add(eyesGrp, earGrp);

  if (accIdx === 1) {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.19, 6), goldMat);
    crown.position.set(0, 0.43, 0); crown.castShadow = true; headGrp.add(crown);
  } else if (accIdx === 2) {
    const glassMat = satinMat(0x1e293b);
    const gL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.06), glassMat); gL.position.set(-0.16, 0.05, 0.43);
    const gR = gL.clone(); gR.position.x = 0.16;
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.05), glassMat); br.position.set(0, 0.07, 0.43);
    headGrp.add(gL, gR, br);
  } else if (accIdx === 3) {
    const scarfMat = satinMat(0xef4444);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.08, 10, 18), scarfMat);
    collar.rotation.x = Math.PI / 2; collar.position.y = 0.64;
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.36), scarfMat);
    flap.position.set(0.08, 0.6, -0.34); flap.rotation.x = -0.3;
    bodyGrp.add(collar, flap);
  } else if (accIdx === 4) {
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbae6fd, emissiveIntensity: 0.2, roughness: 0.45 });
    const wingGeo = new THREE.BoxGeometry(0.48, 0.24, 0.07);
    const wL = new THREE.Mesh(wingGeo, wingMat); wL.position.set(-0.42, 0.65, -0.28); wL.rotation.set(0.2, -0.45, 0.25);
    const wR = new THREE.Mesh(wingGeo, wingMat); wR.position.set(0.42, 0.65, -0.28); wR.rotation.set(0.2, 0.45, -0.25);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.042, 8, 20), goldMat);
    halo.rotation.x = Math.PI / 2; halo.position.y = 0.55;
    bodyGrp.add(wL, wR); headGrp.add(halo);
  } else if (accIdx === 5) {
    const hatMat = satinMat(0x1e293b);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.07, 16), hatMat); brim.position.y = 0.38;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.34), hatMat); top.position.y = 0.54;
    const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), goldMat); emblem.position.set(0, 0.54, 0.19);
    headGrp.add(brim, top, emblem);
  }

  const limbMat = species === 3 ? matDark : (species === 4 ? matBeak : matFur);
  const armGeo = new THREE.SphereGeometry(0.115, 12, 10);
  const armL = new THREE.Mesh(armGeo, limbMat); armL.scale.set(0.85, 1.2, 0.85); armL.position.set(-0.37, 0.46, 0.05); armL.castShadow = true;
  const armR = armL.clone(); armR.position.x = 0.37;

  const footGeo = new THREE.SphereGeometry(0.135, 12, 10);
  const footL = new THREE.Mesh(footGeo, limbMat); footL.scale.set(1.0, 0.72, 1.25); footL.position.set(-0.16, 0.11, 0.04); footL.castShadow = true;
  const footR = footL.clone(); footR.position.x = 0.16;

  bodyGrp.add(headGrp, tailGrp, armL, armR, footL, footR);
  root.add(bodyGrp);

  if (p.tm === 0 || p.tm === 1) {
    const teamRing = new THREE.Mesh(
      new THREE.RingGeometry(0.44, 0.56, 24),
      new THREE.MeshBasicMaterial({ color: p.tm === 0 ? 0x3b82f6 : 0xef4444, side: THREE.DoubleSide })
    );
    teamRing.rotation.x = -Math.PI / 2; teamRing.position.y = 0.03;
    root.add(teamRing);
  }

  let marker: THREE.Mesh | null = null;
  if (isMe) {
    marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    marker.position.y = 1.96;
    root.add(marker);
  }

  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.74, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.3 })
  );
  shieldDome.position.y = 0.68; shieldDome.visible = false;
  root.add(shieldDome);

  const bubbleGrp = new THREE.Group();
  const bubbleMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.88, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25,
      transparent: true, opacity: 0.45, roughness: 0.15, metalness: 0.05,
    })
  );
  const specDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
  );
  specDot.scale.set(1.4, 0.7, 0.5); specDot.position.set(-0.34, 0.44, 0.58);
  bubbleGrp.add(bubbleMesh, specDot);
  for (let d = 0; d < 3; d++) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 }));
    const a = (d / 3) * Math.PI * 2;
    drop.position.set(Math.cos(a) * 0.96, Math.sin(a * 2) * 0.25, Math.sin(a) * 0.96);
    bubbleGrp.add(drop);
  }
  bubbleGrp.position.y = 0.78; bubbleGrp.visible = false;
  root.add(bubbleGrp);

  const mountGrp = new THREE.Group();
  root.add(mountGrp);
  scene.add(root);

  const tagEl = document.createElement('div');
  tagEl.className = 'p-tag' + (isMe ? ' me' : '');
  if (p.tm === 0) tagEl.style.borderColor = '#3b82f6';
  else if (p.tm === 1) tagEl.style.borderColor = '#ef4444';
  const emEl = document.createElement('span'); emEl.className = 'p-emote hidden';
  const nameEl = document.createElement('span');
  nameEl.textContent = isMe ? `${PET_ICONS[species]} BẠN` : `${PET_ICONS[species]} ${p.n}`;
  tagEl.append(emEl, nameEl);
  labelsLayer.appendChild(tagEl);

  return {
    root, bodyGrp, headGrp, eyesGrp, earGrp, tailGrp, armL, armR, footL, footR,
    marker, shieldDome, bubbleMesh: bubbleGrp, mountGrp, mountKind: '', spawnDropY: 0,
    wasTrapped: false, dustT: 0, tagEl, emEl, nameEl,
    species, accIdx, team: p.tm, seed: Math.random() * 10,
  };
}

/** Builds adorable 3D Boom Online Mounts (🐢 Turtle, 🛸 UFO, 🦉 Owl) under a Pet! */
export function setPetMount3D(pv: PetView, kind: string) {
  if (pv.mountKind === kind) return;
  pv.mountKind = kind;
  while (pv.mountGrp.children.length > 0) pv.mountGrp.remove(pv.mountGrp.children[0]);
  if (!kind) return;

  if (kind === 'turtle') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45 }),
    );
    shell.position.y = 0.14; shell.scale.set(1.05, 0.82, 1.2); shell.castShadow = true;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.06, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.5 }),
    );
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.16; rim.scale.set(1.02, 1.15, 1);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.5 }),
    );
    head.position.set(0, 0.24, 0.54);
    pv.mountGrp.add(shell, rim, head);
  } else if (kind === 'ufo') {
    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.48, 0.18, 20),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.65 }),
    );
    saucer.position.y = 0.34; saucer.castShadow = true;
    const neon = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.05, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    neon.rotation.x = Math.PI / 2; neon.position.y = 0.34;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.45, 0.32, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    );
    beam.position.y = 0.16;
    pv.mountGrp.add(saucer, neon, beam);
  } else if (kind === 'owl') {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 }),
    );
    body.position.y = 0.34; body.scale.set(1.05, 0.85, 1.25); body.castShadow = true;
    const wingGeo = new THREE.BoxGeometry(0.55, 0.08, 0.34);
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
    const wL = new THREE.Mesh(wingGeo, wingMat); wL.position.set(-0.48, 0.38, 0); wL.userData.wing = -1;
    const wR = new THREE.Mesh(wingGeo, wingMat); wR.position.set(0.48, 0.38, 0); wR.userData.wing = 1;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 6), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
    beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.36, 0.48);
    pv.mountGrp.add(body, wL, wR, beak);
  }
}
