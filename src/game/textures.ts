import * as THREE from 'three';

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface StoreTexturePack {
  floorTile: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  signboard: THREE.CanvasTexture;
  cigaretteWall: THREE.CanvasTexture;
  promoBanner: THREE.CanvasTexture;
  welcomeMat: THREE.CanvasTexture;
  gondolaBack: THREE.CanvasTexture;
  dispose: () => void;
}

export function createStoreTextures(maxAnisotropy: number): StoreTexturePack {
  // 1. Warm sandstone & terracotta-cream ceramic floor tiles (contrasts walls & dark racks)
  const floor = makeCanvas(512, 512);
  floor.ctx.fillStyle = '#d8c7ad';
  floor.ctx.fillRect(0, 0, 512, 512);
  const step = 128;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const checker = ((x / step) + (y / step)) % 2 === 0;
      floor.ctx.fillStyle = checker ? '#e5d6be' : '#cbb799';
      floor.ctx.fillRect(x + 3, y + 3, step - 6, step - 6);

      // Subtle inner tile bevel & stone speckle
      floor.ctx.fillStyle = checker ? '#efe2cd' : '#d5c2a6';
      floor.ctx.fillRect(x + 6, y + 6, step - 12, 4);
      floor.ctx.fillStyle = 'rgba(120, 95, 65, 0.14)';
      floor.ctx.fillRect(x + 28, y + 36, 4, 4);
      floor.ctx.fillRect(x + 84, y + 72, 3, 3);
      floor.ctx.fillRect(x + 52, y + 98, 4, 3);
    }
  }
  floor.ctx.strokeStyle = '#9c8669';
  floor.ctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += step) {
    floor.ctx.beginPath();
    floor.ctx.moveTo(i, 0);
    floor.ctx.lineTo(i, 512);
    floor.ctx.stroke();
    floor.ctx.beginPath();
    floor.ctx.moveTo(0, i);
    floor.ctx.lineTo(512, i);
    floor.ctx.stroke();
  }
  const floorTile = finalizeTexture(floor.canvas, maxAnisotropy, 6, 6);

  // 2. Exterior paving & curb
  const side = makeCanvas(512, 512);
  side.ctx.fillStyle = '#334155';
  side.ctx.fillRect(0, 0, 512, 512);
  side.ctx.fillStyle = '#475569';
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      if ((x + y) % 128 === 0) {
        side.ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
  }
  side.ctx.strokeStyle = '#1e293b';
  side.ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    side.ctx.beginPath();
    side.ctx.moveTo(i, 0);
    side.ctx.lineTo(i, 512);
    side.ctx.stroke();
  }
  const sidewalk = finalizeTexture(side.canvas, maxAnisotropy, 4, 2);

  // 3. Modern Indonesian Minimarket Signboard
  const sign = makeCanvas(1024, 256);
  sign.ctx.fillStyle = '#ffffff';
  sign.ctx.fillRect(0, 0, 1024, 256);
  // Iconic tri-stripe top & bottom
  sign.ctx.fillStyle = '#e11d48'; // red
  sign.ctx.fillRect(0, 0, 1024, 42);
  sign.ctx.fillStyle = '#1d4ed8'; // blue
  sign.ctx.fillRect(0, 42, 1024, 28);
  sign.ctx.fillStyle = '#facc15'; // yellow
  sign.ctx.fillRect(0, 70, 1024, 14);
  sign.ctx.fillStyle = '#1d4ed8';
  sign.ctx.fillRect(0, 224, 1024, 32);

  sign.ctx.fillStyle = '#0f172a';
  sign.ctx.font = '800 94px "Space Grotesk", sans-serif';
  sign.ctx.textAlign = 'center';
  sign.ctx.textBaseline = 'middle';
  sign.ctx.fillText('TOKO LIVE 24', 475, 154);

  // 24h badge
  sign.ctx.fillStyle = '#e11d48';
  sign.ctx.beginPath();
  sign.ctx.roundRect(825, 106, 150, 92, 18);
  sign.ctx.fill();
  sign.ctx.fillStyle = '#ffffff';
  sign.ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  sign.ctx.fillText('LIVE', 900, 153);
  const signboard = finalizeTexture(sign.canvas, maxAnisotropy);

  // 4. Cigarette display rack behind cashier (@rokok)
  const cig = makeCanvas(512, 512);
  cig.ctx.fillStyle = '#1e293b';
  cig.ctx.fillRect(0, 0, 512, 512);
  const packColors = ['#dc2626', '#f59e0b', '#2563eb', '#16a34a', '#ffffff', '#b91c1c', '#0284c7'];
  for (let row = 0; row < 5; row++) {
    const ry = 24 + row * 94;
    cig.ctx.fillStyle = '#334155';
    cig.ctx.fillRect(16, ry + 68, 480, 10);
    for (let col = 0; col < 11; col++) {
      const rx = 24 + col * 43;
      const color = packColors[(row * 5 + col) % packColors.length];
      cig.ctx.fillStyle = color;
      cig.ctx.fillRect(rx, ry + 10, 34, 54);
      cig.ctx.fillStyle = '#f8fafc';
      cig.ctx.fillRect(rx + 4, ry + 16, 26, 12);
      cig.ctx.fillStyle = '#0f172a';
      cig.ctx.fillRect(rx + 6, ry + 48, 22, 8);
    }
  }
  cig.ctx.fillStyle = '#facc15';
  cig.ctx.fillRect(16, 6, 480, 22);
  cig.ctx.fillStyle = '#0f172a';
  cig.ctx.font = '800 15px sans-serif';
  cig.ctx.textAlign = 'center';
  cig.ctx.fillText('ETALASE @ROKOK', 256, 22);
  const cigaretteWall = finalizeTexture(cig.canvas, maxAnisotropy);

  // 5. Promo Banner
  const promo = makeCanvas(512, 256);
  promo.ctx.fillStyle = '#fef08a';
  promo.ctx.fillRect(0, 0, 512, 256);
  promo.ctx.fillStyle = '#e11d48';
  promo.ctx.fillRect(0, 0, 512, 76);
  promo.ctx.fillStyle = '#ffffff';
  promo.ctx.font = '800 40px sans-serif';
  promo.ctx.textAlign = 'center';
  promo.ctx.fillText('PESAN LEWAT CHAT!', 256, 52);
  promo.ctx.fillStyle = '#0f172a';
  promo.ctx.font = '800 32px sans-serif';
  promo.ctx.fillText('@ROKOK  @KOPI  @MIE', 256, 140);
  promo.ctx.fillStyle = '#1d4ed8';
  promo.ctx.font = '700 28px sans-serif';
  promo.ctx.fillText('@MINUMAN  @SNACK  @ES', 256, 198);
  const promoBanner = finalizeTexture(promo.canvas, maxAnisotropy);

  // 6. Welcome Mat
  const mat = makeCanvas(256, 128);
  mat.ctx.fillStyle = '#1e3a8a';
  mat.ctx.fillRect(0, 0, 256, 128);
  mat.ctx.strokeStyle = '#facc15';
  mat.ctx.lineWidth = 8;
  mat.ctx.strokeRect(8, 8, 240, 112);
  mat.ctx.fillStyle = '#ffffff';
  mat.ctx.font = '800 24px sans-serif';
  mat.ctx.textAlign = 'center';
  mat.ctx.fillText('SELAMAT DATANG', 128, 72);
  const welcomeMat = finalizeTexture(mat.canvas, maxAnisotropy);

  // 7. Gondola back pegboard (deep charcoal-slate so bright snacks & noodles pop)
  const peg = makeCanvas(256, 256);
  peg.ctx.fillStyle = '#1e293b';
  peg.ctx.fillRect(0, 0, 256, 256);
  peg.ctx.strokeStyle = '#334155';
  peg.ctx.lineWidth = 6;
  peg.ctx.strokeRect(3, 3, 250, 250);
  peg.ctx.fillStyle = '#475569';
  for (let y = 20; y < 256; y += 24) {
    for (let x = 20; x < 256; x += 24) {
      peg.ctx.beginPath();
      peg.ctx.arc(x, y, 3, 0, Math.PI * 2);
      peg.ctx.fill();
    }
  }
  const gondolaBack = finalizeTexture(peg.canvas, maxAnisotropy, 2, 2);

  return {
    floorTile,
    sidewalk,
    signboard,
    cigaretteWall,
    promoBanner,
    welcomeMat,
    gondolaBack,
    dispose: () => {
      floorTile.dispose();
      sidewalk.dispose();
      signboard.dispose();
      cigaretteWall.dispose();
      promoBanner.dispose();
      welcomeMat.dispose();
      gondolaBack.dispose();
    },
  };
}
