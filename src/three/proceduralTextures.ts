import * as THREE from 'three';

function applyTextureConfig(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createStudioFloorTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182235';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural studio grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(244, 180, 0, 0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 508, 508);

  return applyTextureConfig(canvas, true, anisotropy, 6, 6);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(3, 7, 18, 0.72)');
  grad.addColorStop(0.55, 'rgba(3, 7, 18, 0.28)');
  grad.addColorStop(1, 'rgba(3, 7, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createKnurledGripBumpTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = (x + y) % 16 === 0 ? '#a8a8a8' : '#585858';
      ctx.fillRect(x, y, 5, 5);
    }
  }
  return applyTextureConfig(canvas, false, anisotropy, 4, 2);
}

export function createBrushedMetalRoughnessTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7a7a7a';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const shade = 95 + ((y * 37) % 50);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }
  return applyTextureConfig(canvas, false, anisotropy, 2, 2);
}

export function createDefaultPortraitTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Studio blue passport backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 640);
  bg.addColorStop(0, '#0F4C81');
  bg.addColorStop(1, '#1d6fb8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 640);

  // Subtle studio radial vignette
  const glow = ctx.createRadialGradient(256, 250, 30, 256, 260, 280);
  glow.addColorStop(0, 'rgba(255,255,255,0.22)');
  glow.addColorStop(1, 'rgba(15,76,129,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 640);

  // Tailored formal suit silhouette
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(76, 640);
  ctx.quadraticCurveTo(96, 440, 256, 425);
  ctx.quadraticCurveTo(416, 440, 436, 640);
  ctx.closePath();
  ctx.fill();

  // Crisp white collar + tie
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(208, 425);
  ctx.lineTo(256, 520);
  ctx.lineTo(304, 425);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(246, 455);
  ctx.lineTo(266, 455);
  ctx.lineTo(272, 590);
  ctx.lineTo(256, 620);
  ctx.lineTo(240, 590);
  ctx.closePath();
  ctx.fill();

  // Neck & Portrait Head
  ctx.fillStyle = '#d99b78';
  ctx.fillRect(224, 355, 64, 80);
  ctx.beginPath();
  ctx.ellipse(256, 262, 86, 106, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.ellipse(256, 200, 88, 66, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Studio caption footer
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ABIRSTUDIO 300 DPI', 256, 616);

  return applyTextureConfig(canvas, true, anisotropy, 1, 1);
}

export function createSmartNidTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 404;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 640, 404);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 404);

  // Header stripe
  ctx.fillStyle = '#006a4e';
  ctx.fillRect(0, 0, 640, 62);
  ctx.fillStyle = '#f42a41';
  ctx.beginPath();
  ctx.arc(54, 31, 17, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('NATIONAL IDENTITY CARD · BANGLADESH', 90, 37);

  // Portrait placeholder box
  ctx.fillStyle = '#0F4C81';
  ctx.fillRect(28, 92, 134, 168);
  ctx.fillStyle = '#dbeafe';
  ctx.beginPath();
  ctx.arc(95, 152, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(58, 192, 74, 68);

  // Gold smart chip outline
  ctx.fillStyle = '#eab308';
  ctx.fillRect(190, 96, 56, 42);
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 2;
  ctx.strokeRect(190, 96, 56, 42);

  // Card text lines
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('MD. ABIR HOSSAIN', 190, 174);
  ctx.fillStyle = '#334155';
  ctx.font = '15px monospace';
  ctx.fillText('DOB: 15 AUG 1998', 190, 206);
  ctx.fillText('ID NO: 1998 2614 58901', 190, 236);

  // Barcode footer strip
  ctx.fillStyle = '#0f172a';
  for (let x = 28; x < 608; x += 7) {
    const w = (x % 14 === 0 ? 4 : 2);
    ctx.fillRect(x, 318, w, 54);
  }

  return applyTextureConfig(canvas, true, anisotropy, 1, 1);
}
