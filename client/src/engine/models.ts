import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { toonGradientMap } from './textures';

export interface LoadedGLB {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  box: THREE.Box3;
  size: THREE.Vector3;
  center: THREE.Vector3;
}

function computeSafeBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((obj: any) => {
    if (obj.isMesh && obj.geometry) {
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox) {
        const gBox = obj.geometry.boundingBox.clone();
        gBox.applyMatrix4(obj.matrixWorld);
        box.union(gBox);
      }
    }
  });
  if (box.isEmpty()) {
    box.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
  }
  return box;
}

class ModelLibrary {
  private loader = new GLTFLoader();
  private cache = new Map<string, LoadedGLB>();
  private loading = new Map<string, Promise<LoadedGLB | null>>();
  ready = false;

  async load(key: string, url: string): Promise<LoadedGLB | null> {
    if (this.cache.has(key)) return this.cache.get(key)!;
    if (this.loading.has(key)) return this.loading.get(key)!;

    const p = new Promise<LoadedGLB | null>((resolve) => {
      this.loader.load(
        url,
        (gltf: GLTF) => {
          const root = gltf.scene;
          root.traverse((obj: any) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              obj.frustumCulled = false;
              // Lightweight Fall Guys Soft-Satin material (fast GPU shader, zero plastic glare!)
              if (obj.material && (obj.material.isMeshStandardMaterial || obj.material.isMeshPhysicalMaterial || obj.material.isMeshToonMaterial)) {
                const old = obj.material;
                const col = old.color ? old.color.clone() : new THREE.Color(0xffffff);
                const hsl = { h: 0, s: 0, l: 0 };
                col.getHSL(hsl);
                col.setHSL(hsl.h, Math.min(1, hsl.s * 1.12), Math.min(0.9, hsl.l * 1.05));
                obj.material = new THREE.MeshStandardMaterial({
                  color: col,
                  map: old.map || null,
                  roughness: 0.54,
                  metalness: 0.0,
                });
              }
            }
          });
          const box = computeSafeBounds(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const entry: LoadedGLB = { scene: root, animations: gltf.animations || [], box, size, center };
          this.cache.set(key, entry);
          resolve(entry);
        },
        undefined,
        (err) => {
          console.warn(`[ModelLibrary] failed to load ${url}:`, err);
          resolve(null);
        }
      );
    });
    this.loading.set(key, p);
    return p;
  }

  async preloadAll(): Promise<void> {
    const manifest: [string, string][] = [
      ['boss_trex', '/models/boss_trex.glb'],
      ['bomb', '/models/bomb.glb'],
      ['crate', '/models/crate.glb'],
      ['wall', '/models/wall.glb'],
      ['bush', '/models/bush.glb'],
    ];
    await Promise.all(manifest.map(([k, u]) => this.load(k, u)));
    this.ready = true;
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  cloneNormalized(key: string, targetMaxDim: number, isRigged = false): {
    wrapper: THREE.Group;
    mixer: THREE.AnimationMixer | null;
    idleAction: THREE.AnimationAction | null;
    runAction: THREE.AnimationAction | null;
  } | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    const cloned = isRigged ? SkeletonUtils.clone(entry.scene) : entry.scene.clone(true);
    cloned.traverse((obj: any) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    const maxDim = Math.max(entry.size.x, entry.size.y, entry.size.z, 0.001);
    const scale = targetMaxDim / maxDim;
    cloned.scale.setScalar(scale);
    cloned.position.set(
      -entry.center.x * scale,
      -entry.box.min.y * scale,
      -entry.center.z * scale
    );
    cloned.updateMatrixWorld(true);

    const wrapper = new THREE.Group();
    wrapper.add(cloned);

    let mixer: THREE.AnimationMixer | null = null;
    let idleAction: THREE.AnimationAction | null = null;
    let runAction: THREE.AnimationAction | null = null;

    if (isRigged && entry.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      const clips = entry.animations;
      const idleClip =
        clips.find((c) => /idle/i.test(c.name)) ||
        clips[0];
      const runClip =
        clips.find((c) => /gallop|run|walk|jump/i.test(c.name)) ||
        clips[1] ||
        clips[0];
      if (idleClip) {
        idleAction = mixer.clipAction(idleClip);
        idleAction.play();
      }
      if (runClip && runClip !== idleClip) {
        runAction = mixer.clipAction(runClip);
      }
    }

    return { wrapper, mixer, idleAction, runAction };
  }
}

export const modelLib = new ModelLibrary();
