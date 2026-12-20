import type { CompressionStats } from '../types/lamun';

const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.72;
const MAX_INPUT_BYTES = 25 * 1024 * 1024;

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
 * Kompres foto kamera HP (umumnya 3–8 MB) menjadi JPEG ringan (~120–240 KB)
 * langsung di perangkat pelapor sebelum dikirim ke backend.
 */
export async function compressImageFile(file: File): Promise<CompressionStats> {
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Ukuran berkas foto terlalu besar (maksimal 25 MB).');
  }
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await loadImage(objectUrl);
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error('Berkas gambar rusak atau tidak didukung. Coba potret ulang.');
    }
    const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, MAX_DIMENSION);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }

    // Isi latar putih agar PNG transparan tidak berubah menjadi hitam saat dikonversi ke JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    const compressedBytes = estimateBase64Bytes(dataUrl);
    const originalBytes = Math.max(file.size, compressedBytes);
    const savingsPercent = Math.max(
      0,
      Math.round(((originalBytes - compressedBytes) / originalBytes) * 100)
    );

    const safeBase = file.name.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+$/, '') || 'bukti';
    return {
      dataUrl,
      fileName: `${safeBase}.jpg`,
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
 * Kartu uji teknis monokrom untuk pengujian alur di perangkat tanpa kamera.
 * Hanya dipicu dari Panel Penguji (tidak ditampilkan sebagai gambar kartun ke warga).
 */
export async function createDiagnosticTestPhoto(
  villageName: string,
  categoryLabel: string
): Promise<CompressionStats> {
  const width = 1200;
  const height = 800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak tersedia.');

  ctx.fillStyle = '#18181B';
  ctx.fillRect(0, 0, width, height);

  // Clean technical registration grid
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Corner viewfinder marks
  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 3;
  const m = 48;
  const s = 32;
  const corners = [
    [m, m, 1, 1],
    [width - m, m, -1, 1],
    [m, height - m, 1, -1],
    [width - m, height - m, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * s);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * s, cy);
    ctx.stroke();
  }

  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(88, 286, 10, 128);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`LAMPIRAN UJI · ${categoryLabel.toUpperCase()}`, 122, 336);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '26px monospace';
  ctx.fillText(`${villageName} · ${new Date().toLocaleString('id-ID')}`, 122, 392);

  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  const compressedBytes = estimateBase64Bytes(dataUrl);
  const simulatedRaw = 2_450_000;

  return {
    dataUrl,
    fileName: `uji-${Date.now()}.jpg`,
    originalBytes: simulatedRaw,
    compressedBytes,
    width,
    height,
    savingsPercent: Math.round(((simulatedRaw - compressedBytes) / simulatedRaw) * 100),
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
