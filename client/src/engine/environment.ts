import * as THREE from 'three';

export class MapEnvironment3D {
  scene: THREE.Scene;
  root: THREE.Group;
  currentMap = '';
  gears: { mesh: THREE.Group; dir: number }[] = [];
  weatherDrops: { mesh: THREE.Mesh; spd: number; drift: number }[] = [];
  weatherMode: 'none' | 'snow' | 'leaves' = 'none';
  waterMat: THREE.MeshStandardMaterial;
  water: THREE.Mesh;
  clouds: THREE.Group[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.waterMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9, roughness: 0.22, metalness: 0.18, transparent: true, opacity: 0.88,
    });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), this.waterMat);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = -2.2;
    this.scene.add(this.water);

    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    for (let i = 0; i < 10; i++) {
      const cg = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.4 + (j === 1 ? 0.6 : 0), 10, 8), cloudMat);
        puff.position.set((j - 1) * 1.35, j === 1 ? 0.35 : 0, 0);
        cg.add(puff);
      }
      cg.position.set((i % 2 === 0 ? -1 : 1) * (15 + (i % 3) * 4), -1.2 + (i % 4) * 1.4, -18 + i * 4.5);
      this.scene.add(cg);
      this.clouds.push(cg);
    }
  }

  setVisible(v: boolean) {
    this.root.visible = v;
    this.water.visible = v;
    for (const cg of this.clouds) cg.visible = v;
  }

  setMap(mapId: string) {
    if (!mapId || mapId === this.currentMap) return;
    this.currentMap = mapId;
    while (this.root.children.length > 0) this.root.remove(this.root.children[0]);
    this.gears = [];
    this.weatherDrops = [];
    this.weatherMode = 'none';

    const corners = [[-12.2, -12.2], [12.2, -12.2], [-12.2, 12.2], [12.2, 12.2]];

    if (mapId === 'classic') {
      this.waterMat.color.setHex(0x0ea5e9);
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
      const roofMatA = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.42 });
      const roofMatB = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.42 });
      const winMat   = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const pineMat  = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });

      for (let i = 0; i < corners.length; i++) {
        const [cx, cz] = corners[i];
        const tw = new THREE.Group();
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 4.2, 8), stoneMat);
        base.position.y = 0.9; base.castShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.48, 2.05, 8), i % 2 === 0 ? roofMatA : roofMatB);
        roof.position.y = 4.0; roof.castShadow = true;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.25), winMat);
        win.position.set(cx > 0 ? -1.02 : 1.02, 1.7, cz > 0 ? -0.35 : 0.35);
        tw.add(base, roof, win); tw.position.set(cx, 0, cz);
        this.root.add(tw);
      }
      const treeSpots = [[-13.4, -4], [-13.4, 4], [13.4, -4], [13.4, 4], [-4, -13.4], [4, -13.4]];
      for (const [tx, tz] of treeSpots) {
        const tg = new THREE.Group();
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.2, 6), trunkMat); tr.position.y = -0.2;
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.9, 7), pineMat); c1.position.y = 1.0; c1.castShadow = true;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.5, 7), pineMat); c2.position.y = 2.0; c2.castShadow = true;
        tg.add(tr, c1, c2); tg.position.set(tx, 0, tz);
        this.root.add(tg);
      }
    } else if (mapId === 'factory') {
      this.waterMat.color.setHex(0x475569);
      const gearMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.7 });
      const goldRim = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.6 });
      for (let i = 0; i < corners.length; i++) {
        const [cx, cz] = corners[i];
        const gear = new THREE.Group();
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.35, 16), gearMat);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.5, 12), goldRim);
        gear.add(wheel, hub);
        for (let t = 0; t < 8; t++) {
          const ang = (t / 8) * Math.PI * 2;
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.55), goldRim);
          tooth.position.set(Math.cos(ang) * 2.15, 0, Math.sin(ang) * 2.15);
          tooth.rotation.y = -ang;
          gear.add(tooth);
        }
        gear.position.set(cx, -0.6, cz);
        this.root.add(gear);
        this.gears.push({ mesh: gear, dir: i % 2 === 0 ? 1 : -1 });
      }
    } else if (mapId === 'jungle') {
      this.waterMat.color.setHex(0x0d9488);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
      const leaf1 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
      const leaf2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65 });
      const flowerMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      const spots = [[-12.4, -11.6], [12.4, -11.6], [-12.4, 11.6], [12.4, 11.6], [-13.4, 0], [13.4, 0], [0, -13.4], [0, 13.4]];
      for (const [x, z] of spots) {
        const tg = new THREE.Group();
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 2.2, 7), trunkMat); tr.position.y = 0.2;
        const f1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 0), leaf1); f1.position.y = 1.9; f1.castShadow = true;
        const f2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), leaf2); f2.position.set(0.7, 2.4, 0.4);
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), flowerMat); fl.position.set(-0.6, 2.5, 0.7);
        tg.add(tr, f1, f2, fl); tg.position.set(x, 0, z);
        this.root.add(tg);
      }
      this._spawnWeather('leaves', 45, 0x4ade80);
    } else if (mapId === 'ice') {
      this.waterMat.color.setHex(0x38bdf8);
      const iceMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.9 });
      const crystalMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.1, metalness: 0.3 });
      const spots = [[-12.5, -11.8], [12.5, -11.8], [-12.5, 11.8], [12.5, 11.8], [-13.5, -3], [13.5, 3], [-3, -13.5], [3, -13.5]];
      for (const [x, z] of spots) {
        const ig = new THREE.Group();
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.2, 5), iceMat); c1.position.y = 0.5; c1.castShadow = true;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.1, 5), crystalMat); c2.position.set(0.8, 0.1, 0.5); c2.rotation.z = -0.2;
        ig.add(c1, c2); ig.position.set(x, 0, z);
        this.root.add(ig);
      }
      this._spawnWeather('snow', 75, 0xffffff);
    } else if (mapId === 'pirate') {
      this.waterMat.color.setHex(0x0284c7);
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x9a5b2c, roughness: 0.72 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.7 });
      const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.6 });
      for (const [cx, cz] of corners) {
        const g = new THREE.Group();
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 12), woodMat); barrel.position.y = 0.2; barrel.castShadow = true;
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 2.2, 10), ironMat);
        cannon.rotation.z = Math.PI / 2; cannon.position.set(cx > 0 ? -0.4 : 0.4, 1.35, 0);
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 12), goldMat); coin.position.set(0.6, -0.5, 0.9);
        g.add(barrel, cannon, coin); g.position.set(cx, 0, cz);
        this.root.add(g);
      }
    } else if (mapId === 'desert') {
      this.waterMat.color.setHex(0xeab308);
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.78 });
      for (const [cx, cz] of corners) {
        const pyr = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.6, 4), sandMat);
        pyr.position.set(cx, 0.6, cz); pyr.rotation.y = Math.PI / 4; pyr.castShadow = true;
        this.root.add(pyr);
      }
    } else if (mapId === 'lego') {
      this.waterMat.color.setHex(0x4ade80);
      const cols = [0xef4444, 0x38bdf8, 0xfacc15, 0xa855f7];
      for (let i = 0; i < corners.length; i++) {
        const [cx, cz] = corners[i];
        const m = new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.22 });
        const blk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.6), m);
        blk.position.set(cx, 0.1, cz); blk.castShadow = true;
        this.root.add(blk);
      }
    }
  }

  private _spawnWeather(mode: 'snow' | 'leaves', count: number, colorHex: number) {
    this.weatherMode = mode;
    const geo = mode === 'snow' ? new THREE.SphereGeometry(0.08, 6, 6) : new THREE.BoxGeometry(0.18, 0.04, 0.12);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set((Math.random() - 0.5) * 24, 1 + Math.random() * 12, (Math.random() - 0.5) * 24);
      this.root.add(m);
      this.weatherDrops.push({ mesh: m, spd: 1.4 + Math.random() * 1.4, drift: Math.random() * Math.PI * 2 });
    }
  }

  update(dt: number, now: number) {
    this.water.position.y = -2.2 + Math.sin(now * 0.0015) * 0.08;
    for (const g of this.gears) g.mesh.rotation.y += g.dir * 0.75 * dt;
    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].position.x += Math.sin(now * 0.0003 + i) * 0.004;
    }
    for (const d of this.weatherDrops) {
      d.mesh.position.y -= d.spd * dt;
      d.mesh.position.x += Math.sin(now * 0.002 + d.drift) * 0.6 * dt;
      if (this.weatherMode === 'leaves') d.mesh.rotation.z += 2.2 * dt;
      if (d.mesh.position.y < 0.1) {
        d.mesh.position.y = 12.5;
        d.mesh.position.x = (Math.random() - 0.5) * 24;
        d.mesh.position.z = (Math.random() - 0.5) * 24;
      }
    }
  }
}
