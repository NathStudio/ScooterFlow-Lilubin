import * as THREE from 'three';

export interface ParkTextures {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  fenceMap: THREE.CanvasTexture;
  signMap: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  gripMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createParkTextures(maxAnisotropy: number): ParkTextures {
  // 1. Realistic Troweled Skatepark Concrete with Aggregate Grain, Wear & Expansion Joints
  const concCanvas = document.createElement('canvas');
  concCanvas.width = 512;
  concCanvas.height = 512;
  const ctx = concCanvas.getContext('2d')!;
  ctx.fillStyle = '#aba79f';
  ctx.fillRect(0, 0, 512, 512);

  // Trowel variations & subtle tire/shoe wear streaks
  for (let i = 0; i < 60; i++) {
    const wx = Math.abs((Math.sin(i * 19.7) * 4321.1) % 1) * 512;
    const wy = Math.abs((Math.sin(i * 41.3) * 9123.7) % 1) * 512;
    const wlen = 28 + (i % 50);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(82, 78, 72, 0.09)' : 'rgba(218, 214, 208, 0.08)';
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + wlen, wy + ((i % 9) - 4) * 3);
    ctx.stroke();
  }

  // Fine mineral aggregate speckles
  for (let i = 0; i < 7200; i++) {
    const rx = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
    const ry = Math.abs((Math.sin(i * 78.233) * 19341.123) % 1);
    const px = rx * 512;
    const py = ry * 512;
    const size = i % 9 === 0 ? 3 : 1 + (i % 2);
    const lum = 148 + ((i * 17) % 36) - 18;
    ctx.fillStyle = `rgba(${lum}, ${lum - 2}, ${lum - 5}, 0.25)`;
    ctx.fillRect(px, py, size, size);
  }

  // Crisp 2x2 concrete expansion joints + chamfer highlights
  ctx.strokeStyle = 'rgba(55, 52, 46, 0.54)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(222, 219, 212, 0.30)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(258, 0);
  ctx.lineTo(258, 512);
  ctx.moveTo(0, 258);
  ctx.lineTo(512, 258);
  ctx.stroke();

  const concreteMap = new THREE.CanvasTexture(concCanvas);
  concreteMap.colorSpace = THREE.SRGBColorSpace;
  concreteMap.wrapS = THREE.RepeatWrapping;
  concreteMap.wrapT = THREE.RepeatWrapping;
  concreteMap.repeat.set(18, 18);
  concreteMap.anisotropy = maxAnisotropy;

  // Concrete micro-relief bump map (linear)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3800; i++) {
    const px = Math.abs((Math.sin(i * 45.164) * 32145.7) % 1) * 256;
    const py = Math.abs((Math.sin(i * 91.721) * 18234.3) % 1) * 256;
    const v = 104 + (i % 50);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(px, py, 2, 2);
  }
  bctx.strokeStyle = '#2d2d2d';
  bctx.lineWidth = 2;
  bctx.beginPath();
  bctx.moveTo(128, 0);
  bctx.lineTo(128, 256);
  bctx.moveTo(0, 128);
  bctx.lineTo(256, 128);
  bctx.stroke();

  const concreteBump = new THREE.CanvasTexture(bumpCanvas);
  concreteBump.wrapS = THREE.RepeatWrapping;
  concreteBump.wrapT = THREE.RepeatWrapping;
  concreteBump.repeat.set(18, 18);
  concreteBump.anisotropy = maxAnisotropy;

  // 2. Light Birch / Maple Skatepark Ramp Wood Texture
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wctx = woodCanvas.getContext('2d')!;
  wctx.fillStyle = '#d7b88c';
  wctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.14) * 8 + Math.cos(y * 0.035) * 6;
    const lum = Math.round(205 + wave);
    wctx.fillStyle = `rgba(${lum}, ${lum - 28}, ${lum - 68}, 0.25)`;
    wctx.fillRect(0, y, 512, 2);
  }
  // Plywood panel seams (2x4 sheets)
  wctx.strokeStyle = 'rgba(110, 82, 48, 0.42)';
  wctx.lineWidth = 2;
  for (const xLine of [128, 256, 384]) {
    wctx.beginPath();
    wctx.moveTo(xLine, 0);
    wctx.lineTo(xLine, 512);
    wctx.stroke();
  }
  wctx.beginPath();
  wctx.moveTo(0, 256);
  wctx.lineTo(512, 256);
  wctx.stroke();

  const woodMap = new THREE.CanvasTexture(woodCanvas);
  woodMap.colorSpace = THREE.SRGBColorSpace;
  woodMap.wrapS = THREE.RepeatWrapping;
  woodMap.wrapT = THREE.RepeatWrapping;
  woodMap.repeat.set(4, 4);
  woodMap.anisotropy = maxAnisotropy;

  // 3. Chain-link Diamond Fence Mesh (transparent alpha)
  const fenceCanvas = document.createElement('canvas');
  fenceCanvas.width = 128;
  fenceCanvas.height = 128;
  const fctx = fenceCanvas.getContext('2d')!;
  fctx.clearRect(0, 0, 128, 128);
  fctx.strokeStyle = 'rgba(195, 205, 215, 0.72)';
  fctx.lineWidth = 3;
  for (let o = -128; o <= 256; o += 16) {
    fctx.beginPath();
    fctx.moveTo(o, 0);
    fctx.lineTo(o + 128, 128);
    fctx.stroke();

    fctx.beginPath();
    fctx.moveTo(o, 128);
    fctx.lineTo(o + 128, 0);
    fctx.stroke();
  }
  const fenceMap = new THREE.CanvasTexture(fenceCanvas);
  fenceMap.colorSpace = THREE.SRGBColorSpace;
  fenceMap.wrapS = THREE.RepeatWrapping;
  fenceMap.wrapT = THREE.RepeatWrapping;
  fenceMap.repeat.set(16, 2);
  fenceMap.anisotropy = maxAnisotropy;

  // 4. Skatepark Signboard Texture
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 256;
  const sgCtx = signCanvas.getContext('2d')!;
  sgCtx.fillStyle = '#18202c';
  sgCtx.fillRect(0, 0, 512, 256);
  sgCtx.strokeStyle = '#ea580c';
  sgCtx.lineWidth = 10;
  sgCtx.strokeRect(10, 10, 492, 236);
  sgCtx.fillStyle = '#ea580c';
  sgCtx.fillRect(24, 24, 464, 54);
  sgCtx.fillStyle = '#ffffff';
  sgCtx.font = 'bold 34px sans-serif';
  sgCtx.textAlign = 'center';
  sgCtx.fillText('SCOOTERFLOW PARK', 256, 62);
  sgCtx.fillStyle = '#e2e8f0';
  sgCtx.font = 'bold 24px sans-serif';
  sgCtx.fillText('FREESTYLE · BOWL · STREET', 256, 128);
  sgCtx.fillStyle = '#38bdf8';
  sgCtx.font = '20px sans-serif';
  sgCtx.fillText('CASQUE RECOMMANDÉ · RESPECTEZ LES LIGNES', 256, 178);
  sgCtx.fillStyle = '#94a3b8';
  sgCtx.font = '16px sans-serif';
  sgCtx.fillText('OUVERT TOUS LES JOURS · MANETTE SWITCH PRO', 256, 218);

  const signMap = new THREE.CanvasTexture(signCanvas);
  signMap.colorSpace = THREE.SRGBColorSpace;
  signMap.anisotropy = maxAnisotropy;

  // 5. Surrounding Asphalt Apron
  const aspCanvas = document.createElement('canvas');
  aspCanvas.width = 256;
  aspCanvas.height = 256;
  const actx = aspCanvas.getContext('2d')!;
  actx.fillStyle = '#363b42';
  actx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const px = Math.abs((Math.sin(i * 19.3) * 41234.1) % 1) * 256;
    const py = Math.abs((Math.sin(i * 63.7) * 29312.9) % 1) * 256;
    const v = 42 + (i % 34);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    actx.fillRect(px, py, 2, 2);
  }
  const asphaltMap = new THREE.CanvasTexture(aspCanvas);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(24, 24);
  asphaltMap.anisotropy = maxAnisotropy;

  // 6. Scooter Deck Grip Tape
  const gripCanvas = document.createElement('canvas');
  gripCanvas.width = 256;
  gripCanvas.height = 512;
  const gctx = gripCanvas.getContext('2d')!;
  gctx.fillStyle = '#171a20';
  gctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 3000; i++) {
    const px = Math.abs((Math.sin(i * 27.1) * 19283.4) % 1) * 256;
    const py = Math.abs((Math.sin(i * 83.9) * 38471.2) % 1) * 512;
    const v = 18 + (i % 34);
    gctx.fillStyle = `rgb(${v},${v},${v + 4})`;
    gctx.fillRect(px, py, 2, 2);
  }
  gctx.fillStyle = '#ea580c';
  gctx.fillRect(20, 220, 216, 18);
  gctx.fillStyle = '#f8fafc';
  gctx.fillRect(20, 244, 216, 6);

  const gripMap = new THREE.CanvasTexture(gripCanvas);
  gripMap.colorSpace = THREE.SRGBColorSpace;
  gripMap.anisotropy = maxAnisotropy;

  // 7. Soft Radial Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sctx = shCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 14, 20, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 14, 20, 0.30)');
  grad.addColorStop(1, 'rgba(10, 14, 20, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shCanvas);

  return {
    concreteMap,
    concreteBump,
    woodMap,
    fenceMap,
    signMap,
    asphaltMap,
    gripMap,
    contactShadowMap,
    dispose: () => {
      concreteMap.dispose();
      concreteBump.dispose();
      woodMap.dispose();
      fenceMap.dispose();
      signMap.dispose();
      asphaltMap.dispose();
      gripMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
