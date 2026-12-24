import * as THREE from 'three';

export function makeCanvasTex(size: number, drawFn: (ctx: CanvasRenderingContext2D, s: number) => void, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d')!;
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

export const texCrate = makeCanvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#c97a2b';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#9a5418';
    ctx.fillRect(0, i * 64, s, 4);
    ctx.fillStyle = i % 2 === 0 ? '#d28434' : '#be6f25';
    ctx.fillRect(0, i * 64 + 4, s, 60);
  }
  ctx.strokeStyle = 'rgba(92,45,10,0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 28; i++) {
    const y = (i * 9.3) % s;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(80, y + 4, 170, y - 4, s, y); ctx.stroke();
  }
  ctx.strokeStyle = '#8b4513'; ctx.lineWidth = 22;
  ctx.beginPath(); ctx.moveTo(22, 22); ctx.lineTo(s - 22, s - 22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s - 22, 22); ctx.lineTo(22, s - 22); ctx.stroke();
  ctx.strokeStyle = '#78350f'; ctx.lineWidth = 28;
  ctx.strokeRect(14, 14, s - 28, s - 28);
  ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, s - 56, s - 56);
  [[18, 18], [s - 18, 18], [18, s - 18], [s - 18, s - 18]].forEach(([rx, ry]) => {
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(rx, ry, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath(); ctx.arc(rx - 2, ry - 2, 2.5, 0, Math.PI * 2); ctx.fill();
  });
});

export const texStone = makeCanvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, s, s);
  const rows = 4, cols = 2, rh = s / rows, cw = s / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw / 2);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off + 4, y = r * rh + 4;
      const shade = 112 + ((r * 17 + c * 29) & 15);
      ctx.fillStyle = `rgb(${shade}, ${shade + 12}, ${shade + 26})`;
      ctx.fillRect(x, y, cw - 8, rh - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(x, y, cw - 8, 5);
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.fillRect(x, y + rh - 13, cw - 8, 5);
    }
  }
  const grad = ctx.createLinearGradient(0, s - 46, 0, s);
  grad.addColorStop(0, 'rgba(34,197,94,0)');
  grad.addColorStop(1, 'rgba(22,163,74,0.38)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, s - 46, s, 46);
});

export const texSteel = makeCanvasTex(256, (ctx, s) => {
  ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 18; ctx.strokeRect(9, 9, s - 18, s - 18);
  ctx.save(); ctx.beginPath(); ctx.rect(18, s - 64, s - 36, 42); ctx.clip();
  ctx.fillStyle = '#facc15'; ctx.fillRect(18, s - 64, s - 36, 42);
  ctx.fillStyle = '#0f172a';
  for (let i = -s; i < s * 2; i += 36) {
    ctx.beginPath(); ctx.moveTo(i, s - 64); ctx.lineTo(i + 18, s - 64); ctx.lineTo(i - 6, s - 22); ctx.lineTo(i - 24, s - 22); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#94a3b8';
  [[26, 26], [s - 26, 26], [26, s - 82], [s - 26, s - 82]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
  });
});

export const texConveyor = makeCanvasTex(128, (ctx, s) => {
  ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#334155'; ctx.fillRect(10, 0, s - 20, s);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4;
  for (let y = 0; y < s; y += 32) { ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(s - 10, y); ctx.stroke(); }
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(28, 36); ctx.lineTo(s / 2, 74); ctx.lineTo(s - 28, 36); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(28, 84); ctx.lineTo(s / 2, 122); ctx.lineTo(s - 28, 84); ctx.stroke();
});

export const texBlobShadow = makeCanvasTex(64, (ctx, s) => {
  const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  g.addColorStop(0.65, 'rgba(15, 23, 42, 0.16)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
});

// Crisp 4-tone Nintendo / Brawl Stars Cel-Shading Gradient Map (zero plastic glare, zero muddy matte!)
export const toonGradientMap = (() => {
  const data = new Uint8Array([105, 168, 224, 255]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

const itemTexCache: Record<string, THREE.CanvasTexture> = {};
export function getItemTexture(type: string) {
  if (itemTexCache[type]) return itemTexCache[type];
  const meta: Record<string, { ic: string; bg: string; bd: string }> = {
    BOMB:   { ic: '💣', bg: '#0284c7', bd: '#7dd3fc' },
    FIRE:   { ic: '🔥', bg: '#ea580c', bd: '#fdba74' },
    SPEED:  { ic: '⚡', bg: '#ca8a04', bd: '#fef08a' },
    KICK:   { ic: '🥾', bg: '#16a34a', bd: '#86efac' },
    SHIELD: { ic: '🛡️', bg: '#0891b2', bd: '#67e8f9' },
    THROW:  { ic: '🥊', bg: '#db2777', bd: '#f9a8d4' },
    PIERCE: { ic: '💥', bg: '#7e22ce', bd: '#d8b4fe' },
    NEEDLE: { ic: '📌', bg: '#b45309', bd: '#fde047' },
    MOUNT_TURTLE: { ic: '🐢', bg: '#15803d', bd: '#86efac' },
    MOUNT_UFO:    { ic: '🛸', bg: '#0284c7', bd: '#67e8f9' },
    MOUNT_OWL:    { ic: '🦉', bg: '#a16207', bd: '#fef08a' },
  };
  const m = meta[type] || { ic: '⭐', bg: '#475569', bd: '#cbd5e1' };
  const tex = makeCanvasTex(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s * 0.7);
    g.addColorStop(0, m.bd); g.addColorStop(1, m.bg);
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, s - 12, s - 12);
    ctx.font = 'bold 64px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(m.ic, s / 2, s / 2 + 4);
  });
  itemTexCache[type] = tex;
  return tex;
}
