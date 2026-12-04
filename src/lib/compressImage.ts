import type { CompressionStats } from '../types/lamun';

const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.72;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function estimateBase64Bytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? '';
  return Math.round((base64.length * 3) / 4);
}

/**
 * Mengompres foto kamera HP (~4–8 MB) menjadi JPEG ringan (~120–250 KB)
 * di browser warga sebelum dikirim, agar tembus sinyal lemah di pelosok.
 */
export async function compressImageFile(file: File): Promise<CompressionStats> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await loadImage(objectUrl);
    const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, MAX_DIMENSION);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Perangkat tidak mendukung pemrosesan kanvas.');
    }

    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    const compressedBytes = estimateBase64Bytes(dataUrl);
    const originalBytes = Math.max(file.size, compressedBytes);
    const savingsPercent = Math.max(
      0,
      Math.round(((originalBytes - compressedBytes) / originalBytes) * 100)
    );

    return {
      dataUrl,
      fileName: file.name.replace(/\.[^.]+$/, '') + '.jpg',
      originalBytes,
      compressedBytes,
      width,
      height,
      savingsPercent,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Membuat foto uji lapangan sintetis resolusi tinggi di kanvas lalu mengompresnya
 * secara nyata — berguna saat demo di laptop tanpa kamera atau saat uji coba offline.
 */
export async function generateDemoFieldPhoto(
  categoryLabel: string,
  villageName: string
): Promise<CompressionStats> {
  const srcWidth = 1920;
  const srcHeight = 1440;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcWidth;
  srcCanvas.height = srcHeight;
  const ctx = srcCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Kanvas tidak tersedia.');
  }

  // Gambar ilustrasi foto lapangan realistis (awan mendung, bukit tanah, jalan desa, watermarks)
  const sky = ctx.createLinearGradient(0, 0, 0, srcHeight * 0.55);
  sky.addColorStop(0, '#52606D');
  sky.addColorStop(1, '#9AA5B1');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, srcWidth, srcHeight);

  // Bukit hijau gelap di latar belakang
  ctx.fillStyle = '#3B5249';
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.quadraticCurveTo(480, 430, 980, 580);
  ctx.quadraticCurveTo(1480, 480, 1920, 640);
  ctx.lineTo(1920, 1440);
  ctx.lineTo(0, 1440);
  ctx.closePath();
  ctx.fill();

  // Jalan aspal desa
  ctx.fillStyle = '#3E4348';
  ctx.beginPath();
  ctx.moveTo(0, 1080);
  ctx.lineTo(1920, 920);
  ctx.lineTo(1920, 1440);
  ctx.lineTo(0, 1440);
  ctx.closePath();
  ctx.fill();

  // Material longsoran / genangan tanah merah
  ctx.fillStyle = '#7C4D34';
  ctx.beginPath();
  ctx.moveTo(160, 740);
  ctx.quadraticCurveTo(640, 820, 1140, 1140);
  ctx.quadraticCurveTo(720, 1280, 120, 1220);
  ctx.closePath();
  ctx.fill();

  // Garis tekstur tanah & batu
  ctx.fillStyle = '#5C3A28';
  for (let i = 0; i < 45; i++) {
    const x = 180 + ((i * 197) % 860);
    const y = 840 + ((i * 89) % 340);
    ctx.beginPath();
    ctx.arc(x, y, 10 + (i % 18), 0, Math.PI * 2);
    ctx.fill();
  }

  // Pita penanda darurat oranye di lapangan
  ctx.fillStyle = '#EA580C';
  ctx.fillRect(1080, 960, 460, 26);

  // Stempel waktu & lokasi (seperti kamera open-camera lapangan)
  ctx.fillStyle = 'rgba(17, 19, 21, 0.72)';
  ctx.fillRect(48, srcHeight - 168, 920, 120);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(`BUKTI UJI LAPANGAN · ${categoryLabel.toUpperCase()}`, 74, srcHeight - 114);
  ctx.fillStyle = '#FDBA74';
  ctx.font = '26px monospace';
  ctx.fillText(`${villageName} · Terkompresi Client-Side`, 74, srcHeight - 70);

  // Simulasikan ukuran mentah kamera HP (~2.9 MB) lalu kompres nyata ke JPEG
  const simulatedRawBytes = 2_940_000;
  const { width, height } = fitWithin(srcWidth, srcHeight, MAX_DIMENSION);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('Gagal membuat kanvas kompresi.');
  outCtx.drawImage(srcCanvas, 0, 0, width, height);

  const compressedUrl = outCanvas.toDataURL('image/jpeg', JPEG_QUALITY);
  const compressedBytes = estimateBase64Bytes(compressedUrl);
  const savingsPercent = Math.round(
    ((simulatedRawBytes - compressedBytes) / simulatedRawBytes) * 100
  );

  return {
    dataUrl: compressedUrl,
    fileName: `foto-uji-${Date.now()}.jpg`,
    originalBytes: simulatedRawBytes,
    compressedBytes,
    width,
    height,
    savingsPercent,
  };
}

function fitWithin(w: number, h: number, maxDim: number): { width: number; height: number } {
  if (w <= maxDim && h <= maxDim) return { width: w, height: h };
  const ratio = Math.min(maxDim / w, maxDim / h);
  return {
    width: Math.round(w * ratio),
    height: Math.round(h * ratio),
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    img.src = src;
  });
}
