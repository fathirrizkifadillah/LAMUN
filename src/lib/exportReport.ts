import type { ReportRecord, VillageConfig } from '../types/lamun';
import { buildGoogleMapsUrl, formatIndoTime } from './reportStore';

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getChannelLabel(report: ReportRecord): string {
  const isPrivate = report.privacy === 'private_restricted' || report.mode === 'privat';
  if (isPrivate) return 'Laporan Rahasia (Privat)';
  return report.isUrgent ? 'Laporan Umum · Mendesak' : 'Laporan Umum';
}

function getStatusColors(status: ReportRecord['status']): { bg: string; fg: string; border: string } {
  switch (status) {
    case 'Selesai':
      return { bg: '#DCFCE7', fg: '#166534', border: '#86EFAC' };
    case 'Ditangani':
      return { bg: '#DBEAFE', fg: '#1E40AF', border: '#93C5FD' };
    case 'Tidak Valid':
    case 'Tertunda (Offline)':
      return { bg: '#FEE2E2', fg: '#991B1B', border: '#FCA5A5' };
    default:
      return { bg: '#FEF3C7', fg: '#92400E', border: '#FCD34D' };
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = String(text || '-').split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Potong kata super panjang (seperti URL) agar tidak keluar bingkai
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : ['-'];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Mengunduh bukti laporan dalam bentuk file gambar PNG beresolusi tinggi (1080px).
 * Bekerja 100% di HP pelapor tanpa perlu koneksi internet agar aman jika riwayat browser terhapus.
 */
export async function downloadReportAsImage(
  village: VillageConfig,
  report: ReportRecord
): Promise<void> {
  const width = 1080;
  const outerPad = 48;
  const cardX = outerPad;
  const cardW = width - outerPad * 2;
  const innerPad = 44;
  const contentW = cardW - innerPad * 2;

  const isPrivate = report.privacy === 'private_restricted' || report.mode === 'privat';
  const mapsUrl = buildGoogleMapsUrl(report.location.lat, report.location.lng);
  const reporterText = report.isAnonymous
    ? 'Anonim (Dirahasiakan)'
    : `${report.reporterName || 'Warga'}${
        report.reporterPhone && report.reporterPhone !== '-' ? ` (${report.reporterPhone})` : ''
      }`;
  const statusColors = getStatusColors(report.status);
  const photoImg = await loadImageElement(report.photo.dataUrl);

  // Measure pass using scratch canvas
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('Browser tidak mendukung pembuatan gambar bukti.');
  }

  const fontSans = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const fontMono = '"JetBrains Mono", ui-monospace, Consolas, monospace';

  const rows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: 'Jalur Laporan', value: getChannelLabel(report) },
    { label: 'Jenis Kejadian', value: report.categoryLabel },
    { label: 'Wilayah / Dusun', value: report.hamlet },
    { label: 'Pihak Tujuan', value: report.recipients.join(', ') || '-' },
    { label: 'Pelapor', value: reporterText },
    {
      label: 'Titik GPS',
      value: `${report.location.lat.toFixed(6)}, ${report.location.lng.toFixed(6)}`,
      mono: true,
    },
    { label: 'Tautan Peta', value: mapsUrl, mono: true },
  ];

  const labelColW = 240;
  const valColW = contentW - labelColW - 24;

  const measuredRows = rows.map((row) => {
    mctx.font = row.mono ? `600 22px ${fontMono}` : `600 24px ${fontSans}`;
    const lines = wrapCanvasText(mctx, row.value, valColW);
    const height = Math.max(54, lines.length * 32 + 24);
    return { ...row, lines, height };
  });

  mctx.font = `400 24px ${fontSans}`;
  const descLines = wrapCanvasText(mctx, report.description, contentW - 44);
  const descBoxH = 56 + descLines.length * 34 + 26;

  let noteLines: string[] = [];
  let noteBoxH = 0;
  if (report.officerNote) {
    mctx.font = `500 23px ${fontSans}`;
    noteLines = wrapCanvasText(mctx, report.officerNote, contentW - 44);
    noteBoxH = 54 + noteLines.length * 32 + 24;
  }

  let photoDrawH = 0;
  if (photoImg) {
    const ratio = photoImg.naturalHeight / photoImg.naturalWidth;
    photoDrawH = Math.min(440, Math.max(220, Math.round(contentW * ratio)));
  }

  const headerH = 152;
  const idStripH = 110;
  const rowsTotalH = measuredRows.reduce((sum, r) => sum + r.height, 0);
  const footerH = 114;

  const cardH =
    headerH +
    idStripH +
    (photoDrawH > 0 ? photoDrawH + 34 : 0) +
    rowsTotalH +
    28 +
    descBoxH +
    (noteBoxH > 0 ? 22 + noteBoxH : 0) +
    36 +
    footerH;

  const totalH = cardH + outerPad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Gagal menyiapkan kanvas gambar.');
  }

  // Background
  ctx.fillStyle = '#F7F6F3';
  ctx.fillRect(0, 0, width, totalH);

  // Main Card
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#DFDDD6';
  ctx.stroke();

  // Header band
  ctx.save();
  drawRoundedRect(ctx, cardX, outerPad, cardW, headerH, 16);
  ctx.clip();
  ctx.fillStyle = isPrivate ? '#B91C1C' : '#111111';
  ctx.fillRect(cardX, outerPad, cardW, headerH);
  // Square bottom corners of header
  ctx.fillRect(cardX, outerPad + headerH - 20, cardW, 20);
  ctx.restore();

  // Header text
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = `700 20px ${fontMono}`;
  ctx.fillText(
    `${village.appShortName} · ${village.villageName.toUpperCase()}`,
    cardX + innerPad,
    outerPad + 54
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 38px ${fontSans}`;
  ctx.fillText(
    isPrivate ? 'BUKTI LAPORAN RAHASIA' : 'BUKTI LAPORAN WARGA',
    cardX + innerPad,
    outerPad + 104
  );

  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = `500 20px ${fontSans}`;
  ctx.fillText(village.districtInfo, cardX + innerPad, outerPad + 134);

  // ID + Status strip
  let cursorY = outerPad + headerH;
  ctx.fillStyle = '#F7F6F3';
  ctx.fillRect(cardX + 1, cursorY, cardW - 2, idStripH);
  ctx.strokeStyle = '#DFDDD6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX, cursorY + idStripH);
  ctx.lineTo(cardX + cardW, cursorY + idStripH);
  ctx.stroke();

  ctx.fillStyle = '#5C5B57';
  ctx.font = `700 18px ${fontMono}`;
  ctx.fillText('NOMOR ID LAPORAN', cardX + innerPad, cursorY + 38);

  ctx.fillStyle = '#111111';
  ctx.font = `700 30px ${fontMono}`;
  ctx.fillText(report.id, cardX + innerPad, cursorY + 76);

  ctx.fillStyle = '#5C5B57';
  ctx.font = `500 19px ${fontSans}`;
  ctx.fillText(formatIndoTime(report.createdAt), cardX + innerPad, cursorY + 101);

  // Status badge on right
  ctx.font = `700 22px ${fontSans}`;
  const statusText = report.status;
  const statusW = ctx.measureText(statusText).width + 38;
  const statusX = cardX + cardW - innerPad - statusW;
  const statusY = cursorY + 32;
  drawRoundedRect(ctx, statusX, statusY, statusW, 46, 8);
  ctx.fillStyle = statusColors.bg;
  ctx.fill();
  ctx.strokeStyle = statusColors.border;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = statusColors.fg;
  ctx.fillText(statusText, statusX + 19, statusY + 30);

  cursorY += idStripH;

  // Embedded Photo (if present)
  if (photoImg && photoDrawH > 0) {
    cursorY += 28;
    ctx.save();
    drawRoundedRect(ctx, cardX + innerPad, cursorY, contentW, photoDrawH, 10);
    ctx.clip();

    // Cover-fit photo neatly
    const imgRatio = photoImg.naturalWidth / photoImg.naturalHeight;
    const boxRatio = contentW / photoDrawH;
    let sx = 0;
    let sy = 0;
    let sw = photoImg.naturalWidth;
    let sh = photoImg.naturalHeight;
    if (imgRatio > boxRatio) {
      sw = photoImg.naturalHeight * boxRatio;
      sx = (photoImg.naturalWidth - sw) / 2;
    } else {
      sh = photoImg.naturalWidth / boxRatio;
      sy = (photoImg.naturalHeight - sh) / 2;
    }
    ctx.drawImage(photoImg, sx, sy, sw, sh, cardX + innerPad, cursorY, contentW, photoDrawH);
    ctx.restore();

    drawRoundedRect(ctx, cardX + innerPad, cursorY, contentW, photoDrawH, 10);
    ctx.strokeStyle = '#DFDDD6';
    ctx.lineWidth = 2;
    ctx.stroke();

    cursorY += photoDrawH + 6;
  }

  // Structured Detail Rows
  for (const row of measuredRows) {
    ctx.strokeStyle = '#EFEEE9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cardX + innerPad, cursorY + row.height);
    ctx.lineTo(cardX + cardW - innerPad, cursorY + row.height);
    ctx.stroke();

    ctx.fillStyle = '#5C5B57';
    ctx.font = `600 22px ${fontSans}`;
    ctx.fillText(row.label, cardX + innerPad, cursorY + 38);

    ctx.fillStyle = '#111111';
    ctx.font = row.mono ? `600 22px ${fontMono}` : `600 24px ${fontSans}`;
    row.lines.forEach((line, idx) => {
      ctx.fillText(line, cardX + innerPad + labelColW + 24, cursorY + 38 + idx * 32);
    });

    cursorY += row.height;
  }

  // Description Box
  cursorY += 28;
  drawRoundedRect(ctx, cardX + innerPad, cursorY, contentW, descBoxH, 10);
  ctx.fillStyle = '#F7F6F3';
  ctx.fill();
  ctx.strokeStyle = '#DFDDD6';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#5C5B57';
  ctx.font = `700 18px ${fontMono}`;
  ctx.fillText('KETERANGAN LAPORAN', cardX + innerPad + 22, cursorY + 34);

  ctx.fillStyle = '#111111';
  ctx.font = `400 24px ${fontSans}`;
  descLines.forEach((line, idx) => {
    ctx.fillText(line, cardX + innerPad + 22, cursorY + 70 + idx * 34);
  });
  cursorY += descBoxH;

  // Officer Note Box (if any)
  if (noteBoxH > 0) {
    cursorY += 22;
    drawRoundedRect(ctx, cardX + innerPad, cursorY, contentW, noteBoxH, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#111111';
    ctx.font = `700 18px ${fontMono}`;
    ctx.fillText('CATATAN PETUGAS DESA', cardX + innerPad + 22, cursorY + 34);

    ctx.fillStyle = '#2F3437';
    ctx.font = `500 23px ${fontSans}`;
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, cardX + innerPad + 22, cursorY + 68 + idx * 32);
    });
    cursorY += noteBoxH;
  }

  // Footer
  cursorY += 36;
  ctx.strokeStyle = '#DFDDD6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX, cursorY);
  ctx.lineTo(cardX + cardW, cursorY);
  ctx.stroke();

  ctx.fillStyle = '#111111';
  ctx.font = `700 21px ${fontSans}`;
  ctx.fillText(
    'Simpan gambar ini di galeri HP sebagai bukti laporan.',
    cardX + innerPad,
    cursorY + 46
  );
  ctx.fillStyle = '#5C5B57';
  ctx.font = `500 19px ${fontSans}`;
  ctx.fillText(
    'Cek status penanganan kapan saja di lamun.vedora.my.id menggunakan Nomor ID di atas.',
    cardX + innerPad,
    cursorY + 80
  );

  // Export PNG Blob
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) {
    throw new Error('Gagal membuat file gambar bukti.');
  }

  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `Bukti-${report.id}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
}

/**
 * Membuka tampilan cetak A4 rapi untuk disimpan sebagai PDF langsung dari browser HP/laptop.
 * Memakai hidden iframe agar tidak terblokir pop-up blocker dan tetap bisa jalan saat offline.
 */
export function downloadReportAsPdf(village: VillageConfig, report: ReportRecord): void {
  const isPrivate = report.privacy === 'private_restricted' || report.mode === 'privat';
  const mapsUrl = buildGoogleMapsUrl(report.location.lat, report.location.lng);
  const statusColors = getStatusColors(report.status);
  const reporterText = report.isAnonymous
    ? 'Anonim (Dirahasiakan)'
    : `${report.reporterName || 'Warga'}${
        report.reporterPhone && report.reporterPhone !== '-' ? ` (${report.reporterPhone})` : ''
      }`;

  const photoHtml = report.photo.dataUrl
    ? `<div class="photo-box"><img src="${report.photo.dataUrl}" alt="Foto bukti laporan" /></div>`
    : '';

  const officerNoteHtml = report.officerNote
    ? `<div class="note-box"><div class="box-kicker">CATATAN PETUGAS DESA</div><p>${escapeHtml(
        report.officerNote
      )}</p></div>`
    : '';

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Bukti-${escapeHtml(report.id)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #111111;
      background: #ffffff;
      font-size: 11pt;
      line-height: 1.55;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .card {
      border: 1px solid #dfddd6;
      border-radius: 6px;
      overflow: hidden;
    }
    .head {
      background: ${isPrivate ? '#b91c1c' : '#111111'};
      color: #ffffff;
      padding: 18px 22px;
    }
    .head-kicker {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 9pt;
      letter-spacing: 0.08em;
      opacity: 0.85;
      text-transform: uppercase;
    }
    .head h1 {
      margin: 4px 0 2px;
      font-size: 16pt;
      letter-spacing: -0.02em;
    }
    .head-sub { font-size: 9.5pt; opacity: 0.85; }
    .id-bar {
      background: #f7f6f3;
      border-bottom: 1px solid #dfddd6;
      padding: 14px 22px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .id-val {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 13pt;
      font-weight: 700;
    }
    .time { font-size: 9.5pt; color: #555450; margin-top: 2px; }
    .status {
      padding: 5px 12px;
      border-radius: 5px;
      font-size: 10pt;
      font-weight: 700;
      background: ${statusColors.bg};
      color: ${statusColors.fg};
      border: 1px solid ${statusColors.border};
      white-space: nowrap;
    }
    .body { padding: 18px 22px; }
    .photo-box {
      margin-bottom: 16px;
      border: 1px solid #dfddd6;
      border-radius: 6px;
      overflow: hidden;
      text-align: center;
      background: #f7f6f3;
    }
    .photo-box img {
      display: block;
      width: 100%;
      max-height: 270px;
      object-fit: cover;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10pt;
    }
    td {
      padding: 8px 4px;
      border-bottom: 1px solid #efeee9;
      vertical-align: top;
    }
    td.lbl {
      width: 30%;
      color: #555450;
      font-weight: 600;
    }
    td.val { font-weight: 600; color: #111111; word-break: break-word; }
    .mono { font-family: ui-monospace, Consolas, monospace; font-size: 9.5pt; }
    .desc-box {
      margin-top: 14px;
      padding: 12px 14px;
      border-radius: 6px;
      background: #f7f6f3;
      border: 1px solid #dfddd6;
    }
    .note-box {
      margin-top: 12px;
      padding: 12px 14px;
      border-radius: 6px;
      background: #ffffff;
      border: 1.5px solid #111111;
    }
    .box-kicker {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 8.5pt;
      font-weight: 700;
      color: #555450;
      margin-bottom: 5px;
    }
    .desc-box p, .note-box p { margin: 0; white-space: pre-wrap; }
    .foot {
      border-top: 1px solid #dfddd6;
      padding: 12px 22px;
      font-size: 9pt;
      color: #555450;
      background: #f7f6f3;
    }
    .foot strong { color: #111111; }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <div class="head-kicker">${escapeHtml(village.appShortName)} · ${escapeHtml(village.villageName)}</div>
      <h1>${isPrivate ? 'Bukti Laporan Rahasia' : 'Bukti Laporan Warga'}</h1>
      <div class="head-sub">${escapeHtml(village.districtInfo)}</div>
    </div>
    <div class="id-bar">
      <div>
        <div class="id-val">${escapeHtml(report.id)}</div>
        <div class="time">${escapeHtml(formatIndoTime(report.createdAt))}</div>
      </div>
      <div class="status">${escapeHtml(report.status)}</div>
    </div>
    <div class="body">
      ${photoHtml}
      <table>
        <tr><td class="lbl">Jalur Laporan</td><td class="val">${escapeHtml(getChannelLabel(report))}</td></tr>
        <tr><td class="lbl">Jenis Kejadian</td><td class="val">${escapeHtml(report.categoryLabel)}</td></tr>
        <tr><td class="lbl">Wilayah / Dusun</td><td class="val">${escapeHtml(report.hamlet)}</td></tr>
        <tr><td class="lbl">Pihak Tujuan</td><td class="val">${escapeHtml(report.recipients.join(', ') || '-')}</td></tr>
        <tr><td class="lbl">Pelapor</td><td class="val">${escapeHtml(reporterText)}</td></tr>
        <tr><td class="lbl">Titik GPS</td><td class="val mono">${report.location.lat.toFixed(6)}, ${report.location.lng.toFixed(6)}</td></tr>
        <tr><td class="lbl">Tautan Peta</td><td class="val mono">${escapeHtml(mapsUrl)}</td></tr>
      </table>
      <div class="desc-box">
        <div class="box-kicker">KETERANGAN LAPORAN</div>
        <p>${escapeHtml(report.description)}</p>
      </div>
      ${officerNoteHtml}
    </div>
    <div class="foot">
      <strong>Simpan dokumen PDF ini sebagai arsip pribadi.</strong>
      Cek status penanganan kapan saja di <span class="mono">lamun.vedora.my.id</span> menggunakan Nomor ID <strong>${escapeHtml(report.id)}</strong>.
    </div>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    const triggerPrint = () => {
      try {
        win.focus();
        win.print();
      } finally {
        window.setTimeout(cleanup, 1500);
      }
    };
    window.setTimeout(triggerPrint, 180);
  };

  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
  } else {
    cleanup();
  }
}
