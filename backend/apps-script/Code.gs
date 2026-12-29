/**
 * LAMUN v2 — Backend Serverless (Google Apps Script + WhatsApp Wablas v2)
 *
 * Fitur:
 * 1. Simpan foto bukti ke Google Drive Resmi Desa (/YYYY-MM/Kategori)
 * 2. Pisahkan log ke 2 tab Google Sheets (dengan dropdown & warna Status otomatis):
 *    - Log_Umum   (Laporan Umum: bencana mendesak, keluhan jalan/PJU/saluran/fasilitas, lainnya)
 *    - Log_Privat (Laporan Rahasia: Kriminal, KDRT, Masalah Sosial — foto Drive terkunci)
 * 3. Routing WhatsApp otomatis via Wablas v2 (kirim FOTO langsung + support nomor pribadi & grup WA):
 *    - Umum: WA_TARGET_DESA, WA_TARGET_RPB, WA_TARGET_KADUS, WA_TARGET_KESRA, WA_TARGET_SEKDES
 *    - Privat: WA_TARGET_KESRA_PRIVAT, WA_TARGET_KADUS_PRIVAT
 *    - Fallback: WA_TARGETS_PUBLIC / WA_TARGETS_PRIVATE
 * 4. Endpoint GET ?id=LAMUN-... untuk warga melacak status terbaru & catatan petugas dari Sheets
 */

var STATUS_OPTIONS_ = ['Menunggu', 'Ditangani', 'Selesai', 'Tidak Valid'];

var KNOWN_WA_KEYS_ = [
  'WA_TARGETS_PUBLIC',
  'WA_TARGETS_ADUAN',
  'WA_TARGETS_PRIVATE',
  // Struktur resmi Desa Muncang (Publik)
  'WA_TARGET_DESA',
  'WA_TARGET_KADES',
  'WA_TARGET_TIM_IT',
  'WA_TARGET_RPB',
  'WA_TARGET_KADUS',
  'WA_TARGET_KESRA',
  'WA_TARGET_SEKDES',
  'WA_TARGET_BIDAN',
  // Routing otomatis 9 Kepala Dusun Desa Muncang (sesuai pilihan dusun di formulir)
  'WA_TARGET_KADUS_CIPENDE',
  'WA_TARGET_KADUS_MUNCANG',
  'WA_TARGET_KADUS_SINDANGJAYA',
  'WA_TARGET_KADUS_CIROYOM',
  'WA_TARGET_KADUS_PARAKANTILU',
  'WA_TARGET_KADUS_CININDA',
  'WA_TARGET_KADUS_CIPICUNG',
  'WA_TARGET_KADUS_NAGROG',
  'WA_TARGET_KADUS_CIHASEUM',
  // Struktur resmi Desa Muncang (Privat)
  'WA_TARGET_KESRA_PRIVAT',
  'WA_TARGET_KADUS_PRIVAT',
  'WA_TARGET_BIDAN_PRIVAT',
  'WA_TARGET_KADES_PRIVAT',
  // Kunci kompatibel desa mitra
  'WA_TARGET_DUSUN',
  'WA_TARGET_BPBD',
  'WA_TARGET_DAMKAR',
  'WA_TARGET_POLSEK',
  'WA_TARGET_POLSEK_PRIVAT',
  'WA_TARGET_SATGAS_PPA',
];

function doGet(e) {
  var props = PropertiesService.getScriptProperties();
  var lookupId =
    e && e.parameter && e.parameter.id ? String(e.parameter.id).trim().toUpperCase() : '';

  if (lookupId) {
    return jsonOutput_(findReportStatusById_(props, lookupId));
  }

  return jsonOutput_({
    ok: true,
    service: 'LAMUN Serverless Backend v2 (WhatsApp Wablas)',
    village: props.getProperty('VILLAGE_NAME') || 'Desa Muncang',
    timestamp: new Date().toISOString(),
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonOutput_({ ok: false, error: 'Payload kosong.' });
    }

    var body = JSON.parse(e.postData.contents);
    var lat = Number(body.lat);
    var lng = Number(body.lng);
    if (
      !body.categoryLabel ||
      !body.description ||
      !isFinite(lat) ||
      !isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return jsonOutput_({ ok: false, error: 'Data laporan atau koordinat GPS tidak valid.' });
    }

    var rawCategory = clampText_(body.categoryLabel, 120);
    var rawDesc = clampText_(body.description, 2000);
    if (rawCategory.length < 2 || rawDesc.length < 3) {
      return jsonOutput_({ ok: false, error: 'Kategori atau keterangan terlalu singkat.' });
    }

    var props = PropertiesService.getScriptProperties();
    var appShort = clampText_(
      body.appShortName || props.getProperty('APP_SHORT_NAME') || 'LAMUN',
      20
    );
    var villageName = clampText_(
      body.villageName || props.getProperty('VILLAGE_NAME') || 'Desa Muncang',
      80
    );
    var isPrivate = body.privacy === 'private_restricted' || body.mode === 'privat';
    var isUrgent = body.isUrgent === true || body.mode === 'darurat';
    var mode = isPrivate ? 'privat' : 'umum';
    var hamlet = clampText_(body.hamlet || 'Tidak disebutkan', 80);
    var reporterName = body.isAnonymous
      ? 'Anonim'
      : clampText_(body.reporterName || 'Warga', 100);
    var reporterPhone = body.isAnonymous ? '-' : clampText_(body.reporterPhone || '-', 30);
    var recipientIds = Array.isArray(body.recipientIds) ? body.recipientIds.slice(0, 12) : [];
    var recipients = Array.isArray(body.recipients)
      ? body.recipients.slice(0, 12).map(function (r) {
          return clampText_(r, 80);
        })
      : [];

    var now = new Date();
    var reportId = buildReportId_(appShort, now);
    var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    var waktuStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm:ss');
    var yyyyMm = Utilities.formatDate(now, tz, 'yyyy-MM');
    var mapsUrl = 'https://maps.google.com/?q=' + lat.toFixed(6) + ',' + lng.toFixed(6);

    // 1. Decode foto & simpan ke Google Drive Desa (dibungkus try/catch agar laporan teks tetap masuk bila Drive gangguan)
    var photoBlob = null;
    var driveResult = { url: '', directImageUrl: '', path: '' };
    if (body.photoBase64 && String(body.photoBase64).length <= 3500000) {
      try {
        photoBlob = decodeBase64Photo_(body.photoBase64, reportId + '.jpg');
        driveResult = savePhotoToDrive_(
          props,
          photoBlob,
          appShort,
          yyyyMm,
          mode,
          rawCategory,
          isPrivate
        );
      } catch (photoErr) {
        Logger.log('Gagal simpan foto ke Drive (lanjut simpan teks & WA): ' + photoErr);
      }
    }

    // 2. Simpan ke 2 tab Google Sheets (Log_Umum / Log_Privat) dengan sanitasi anti Formula Injection + LockService
    var tabName = isPrivate ? 'Log_Privat' : 'Log_Umum';
    var modeLabel = isPrivate ? 'PRIVAT' : isUrgent ? 'UMUM (DARURAT)' : 'UMUM';
    appendToSheet_(props, tabName, [
      waktuStr,
      reportId,
      modeLabel,
      sanitizeSheetCell_(hamlet),
      sanitizeSheetCell_(rawCategory),
      isPrivate ? 'PRIVAT' : 'UMUM',
      sanitizeSheetCell_(recipients.join(', ') || '-'),
      sanitizeSheetCell_(reporterName),
      sanitizeSheetCell_(reporterPhone),
      sanitizeSheetCell_(rawDesc),
      lat.toFixed(6) + ', ' + lng.toFixed(6),
      mapsUrl,
      driveResult.url || driveResult.path,
      'Menunggu',
      '',
    ]);

    // 3. Kirim notifikasi WhatsApp otomatis via Wablas v2 (atau Fonnte bila diatur)
    var waResult = sendWaNotification_(props, {
      appShort: appShort,
      villageName: villageName,
      mode: mode,
      isUrgent: isUrgent,
      hamlet: hamlet,
      recipientIds: recipientIds,
      recipients: recipients,
      reportId: reportId,
      waktuStr: waktuStr,
      categoryLabel: rawCategory,
      isPrivate: isPrivate,
      reporterName: body.isAnonymous ? 'Anonim (Dirahasiakan)' : reporterName,
      reporterPhone: reporterPhone,
      description: rawDesc,
      mapsUrl: mapsUrl,
      driveUrl: driveResult.url,
      directImageUrl: driveResult.directImageUrl,
    });

    return jsonOutput_({
      ok: true,
      reportId: reportId,
      drivePath: driveResult.path,
      drivePhotoUrl: driveResult.url,
      waGatewaySent: waResult.sent,
      waTargetsCount: waResult.count,
    });
  } catch (err) {
    return jsonOutput_({
      ok: false,
      error: err && err.message ? err.message : 'Terjadi kesalahan pada server.',
    });
  }
}

/**
 * Inisialisasi Spreadsheet (Log_Umum & Log_Privat + dropdown warna Status) & Drive arsip
 * TANPA mengirim pesan tes WA massal ke seluruh perangkat desa (aman dijalankan kapan saja).
 */
function initSheetAndDrive() {
  var props = PropertiesService.getScriptProperties();
  var ss = getSpreadsheet_(props);
  applyStatusFormatting_(ensureTabWithHeader_(ss, 'Log_Umum'));
  applyStatusFormatting_(ensureTabWithHeader_(ss, 'Log_Privat'));
  var root = getOrCreateRootFolder_(props, props.getProperty('APP_SHORT_NAME') || 'LAMUN');
  Logger.log('Spreadsheet OK (Log_Umum & Log_Privat + dropdown Status aktif): ' + ss.getUrl());
  Logger.log('Drive Folder OK: ' + root.getUrl());
  testRoutingPerDusun();
}

/**
 * Simulasi (dry-run, TIDAK kirim WA) untuk mengecek nomor tujuan yang akan menerima
 * laporan di tiap dusun (9 Dusun + Pendatang) untuk jalur Umum & Privat.
 */
function testRoutingPerDusun() {
  var props = PropertiesService.getScriptProperties();
  var dusuns = [
    'Dusun Cipende',
    'Dusun Muncang',
    'Dusun Sindangjaya',
    'Dusun Ciroyom',
    'Dusun Parakantilu',
    'Dusun Cininda',
    'Dusun Cipicung',
    'Dusun Nagrog',
    'Dusun Cihaseum',
    'Tidak tahu / Pendatang',
  ];
  for (var i = 0; i < dusuns.length; i++) {
    var pubTargets = resolveWaTargets_(props, {
      isPrivate: false,
      mode: 'umum',
      hamlet: dusuns[i],
      recipientIds: ['desa', 'sekdes', 'kadus', 'bidan'],
    });
    var privTargets = resolveWaTargets_(props, {
      isPrivate: true,
      mode: 'privat',
      hamlet: dusuns[i],
      recipientIds: ['kesra_privat', 'bidan_privat', 'kadus_privat'],
    });
    Logger.log(
      dusuns[i] +
        ' | UMUM -> [' +
        pubTargets.join(', ') +
        '] | PRIVAT -> [' +
        privTargets.join(', ') +
        ']'
    );
  }
}

/**
 * Mengetes koneksi Wablas HANYA ke Tim IT / Sekdes (tidak spam ke Kepala Desa & 9 Kadus).
 */
function testWaAdminOnly() {
  var props = PropertiesService.getScriptProperties();
  var targets = [];
  addUniqueItems_(targets, trimProp_(props, 'WA_TARGET_TIM_IT'));
  if (targets.length === 0) {
    addUniqueItems_(targets, trimProp_(props, 'WA_TARGET_SEKDES'));
  }
  if (targets.length === 0) {
    throw new Error('Isi WA_TARGET_TIM_IT atau WA_TARGET_SEKDES di Properti Skrip terlebih dahulu.');
  }
  var villageName = trimProp_(props, 'VILLAGE_NAME') || 'Desa Muncang';
  var text =
    '*[TES KONEKSI ADMIN LAMUN]*\n' +
    'Sistem LAMUN ' +
    villageName +
    ' (routing 9 Kepala Dusun aktif) berhasil terhubung ke WhatsApp Gateway.';
  var ok = sendViaWablasV2_(props, targets, text, '');
  Logger.log('Hasil testWaAdminOnly ke ' + targets.join(', ') + ': ' + ok);
}

/**
 * Jalankan fungsi ini 1 kali di editor Apps Script untuk:
 * 1. Memastikan tab Log_Umum, Log_Privat + dropdown & warna Status terpasang
 * 2. Memastikan folder Google Drive arsip siap
 * 3. Mengirim pesan tes WhatsApp (Wablas v2) ke semua nomor/grup tujuan yang terdaftar
 */
function testSetup() {
  initSheetAndDrive();
  testWaSetup();
}

/**
 * Mengetes koneksi WhatsApp Gateway (Wablas v2 / Fonnte) ke semua target WA yang terdaftar.
 */
function testWaSetup() {
  var props = PropertiesService.getScriptProperties();
  var targets = [];
  for (var i = 0; i < KNOWN_WA_KEYS_.length; i++) {
    addUniqueItems_(targets, trimProp_(props, KNOWN_WA_KEYS_[i]));
  }

  if (targets.length === 0) {
    throw new Error(
      'Belum ada nomor/grup tujuan WA. Isi WA_TARGETS_PUBLIC atau WA_TARGET_* di Properti Skrip.'
    );
  }

  var villageName = trimProp_(props, 'VILLAGE_NAME') || 'Desa Muncang';
  var text =
    '*[TES KONEKSI WA LAMUN]*\n' +
    'WhatsApp Siaga ' +
    villageName +
    ' berhasil terhubung dan siap menerima laporan darurat beserta foto & lokasi.';

  if (trimProp_(props, 'WABLAS_DOMAIN') && trimProp_(props, 'WABLAS_TOKEN')) {
    try {
      CacheService.getScriptCache().remove('WABLAS_IMAGE_UNSUPPORTED');
    } catch (e) {}
    var ok = sendViaWablasV2_(props, targets, text, '');
    Logger.log('Hasil testWaSetup (Wablas v2) ke ' + targets.join(', ') + ': ' + ok);
    return;
  }

  var fonnteToken = trimProp_(props, 'WA_GATEWAY_TOKEN');
  if (fonnteToken) {
    var resp = UrlFetchApp.fetch('https://api.fonnte.com/send', {
      method: 'post',
      headers: { Authorization: fonnteToken },
      payload: { target: targets.join(','), message: text },
      muteHttpExceptions: true,
    });
    Logger.log('Hasil testWaSetup (Fonnte): ' + resp.getContentText());
    return;
  }

  throw new Error(
    'Isi WABLAS_DOMAIN, WABLAS_TOKEN, dan WABLAS_SECRET_KEY (atau WA_GATEWAY_TOKEN untuk Fonnte) di Properti Skrip.'
  );
}

function findReportStatusById_(props, lookupId) {
  var ss = getSpreadsheet_(props);
  var tabs = ['Log_Umum', 'Log_Aduan', 'Log_Privat'];

  for (var t = 0; t < tabs.length; t++) {
    var sheet = ss.getSheetByName(tabs[t]);
    if (!sheet || sheet.getLastRow() < 2) continue;

    var values = sheet.getDataRange().getValues();
    var headers = values[0].map(function (h) {
      return String(h).trim().toLowerCase();
    });

    var idCol = headers.indexOf('id laporan');
    var statusCol = headers.indexOf('status');
    var noteCol = headers.indexOf('catatan petugas');
    var catCol = headers.indexOf('kategori');
    var modeCol = headers.indexOf('mode');
    var timeCol = headers.indexOf('waktu');

    if (idCol === -1) continue;

    for (var r = values.length - 1; r >= 1; r--) {
      if (String(values[r][idCol]).trim().toUpperCase() === lookupId) {
        return {
          ok: true,
          found: true,
          reportId: String(values[r][idCol]),
          mode:
            modeCol !== -1
              ? String(values[r][modeCol])
              : tabs[t] === 'Log_Aduan'
              ? 'ADUAN'
              : 'DARURAT',
          category: catCol !== -1 ? String(values[r][catCol]) : '',
          status: statusCol !== -1 ? String(values[r][statusCol]) || 'Menunggu' : 'Menunggu',
          note: noteCol !== -1 ? String(values[r][noteCol]) || '' : '',
          createdAt: timeCol !== -1 ? String(values[r][timeCol]) : '',
        };
      }
    }
  }

  return { ok: true, found: false, reportId: lookupId };
}

function buildReportId_(prefix, date) {
  var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var suffix =
    chars.charAt(Math.floor(Math.random() * chars.length)) +
    chars.charAt(Math.floor(Math.random() * chars.length));
  return prefix + '-' + Utilities.formatDate(date, tz, 'yyMMdd-HHmmss') + '-' + suffix;
}

function clampText_(value, maxLen) {
  return String(value || '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Mencegah Google Sheets Formula Injection (=, +, -, @, tab, CR)
 * serta menjaga nomor HP seperti +628... tetap tersimpan sebagai teks murni.
 */
function sanitizeSheetCell_(value) {
  var str = String(value === undefined || value === null ? '' : value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function decodeBase64Photo_(dataUrl, fileName) {
  var parts = String(dataUrl).split(',');
  var rawBase64 = parts.length > 1 ? parts[1] : parts[0];
  var bytes = Utilities.base64Decode(rawBase64);
  return Utilities.newBlob(bytes, 'image/jpeg', fileName);
}

function getOrCreateRootFolder_(props, appShort) {
  var folderId = props.getProperty('DRIVE_ROOT_FOLDER_ID');
  if (folderId) {
    return DriveApp.getFolderById(folderId);
  }
  var rootName = appShort + '_ARSIP';
  var iter = DriveApp.getFoldersByName(rootName);
  if (iter.hasNext()) return iter.next();
  return DriveApp.createFolder(rootName);
}

function getOrCreateSubFolder_(parent, name) {
  var iter = parent.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent.createFolder(name);
}

function savePhotoToDrive_(props, blob, appShort, yyyyMm, mode, categoryLabel, isPrivate) {
  var root = getOrCreateRootFolder_(props, appShort);
  var monthFolder = getOrCreateSubFolder_(root, yyyyMm);
  var safeCat = String(categoryLabel).replace(/[^a-zA-Z0-9_-]/g, '_');
  var catFolderName = isPrivate
    ? '_PRIVAT_' + safeCat
    : mode === 'aduan'
    ? 'Aduan_' + safeCat
    : safeCat;
  var catFolder = getOrCreateSubFolder_(monthFolder, catFolderName);

  var file = catFolder.createFile(blob);
  // Izin view via link acak Google Drive agar Kesra/Kadus bisa langsung membuka foto bukti
  // tanpa terhalang layar "Minta Akses" (folder & log privat tetap terpisah di _PRIVAT_*).
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return {
    url: file.getUrl(),
    directImageUrl: isPrivate
      ? ''
      : 'https://lh3.googleusercontent.com/d/' + file.getId() + '=w1200',
    path: '/' + root.getName() + '/' + yyyyMm + '/' + catFolderName,
  };
}

function getSpreadsheet_(props) {
  var sheetId = props.getProperty('SPREADSHEET_ID');
  if (sheetId) {
    return SpreadsheetApp.openById(sheetId);
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  throw new Error('SPREADSHEET_ID belum diisi pada Properti Skrip.');
}

function ensureTabWithHeader_(ss, tabName) {
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      'Waktu',
      'ID Laporan',
      'Mode',
      'Dusun',
      'Kategori',
      'Privasi',
      'Tujuan',
      'Pelapor',
      'No HP',
      'Keterangan',
      'Koordinat',
      'Link Google Maps',
      'Link Foto Drive',
      'Status',
      'Catatan Petugas',
    ]);
    sheet.getRange(1, 1, 1, 15).setFontWeight('bold');
    sheet.setFrozenRows(1);
    applyStatusFormatting_(sheet);
  }
  return sheet;
}

/**
 * Pasang dropdown pilihan status (kolom N / Status) dan warna otomatis yang kalem
 * agar perangkat desa tidak perlu mengetik manual dan laporan mudah dibedakan sekilas.
 */
function applyStatusFormatting_(sheet) {
  if (!sheet || sheet.getLastColumn() < 14) return;
  var rowCount = Math.max(sheet.getMaxRows() - 1, 200);
  var statusRange = sheet.getRange(2, 14, rowCount, 1);

  var validation = SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUS_OPTIONS_, true)
    .setAllowInvalid(true)
    .build();
  statusRange.setDataValidation(validation);

  var rules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Menunggu')
      .setBackground('#FEF3C7')
      .setFontColor('#92400E')
      .setRanges([statusRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Ditangani')
      .setBackground('#DBEAFE')
      .setFontColor('#1E40AF')
      .setRanges([statusRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Selesai')
      .setBackground('#DCFCE7')
      .setFontColor('#166534')
      .setRanges([statusRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Tidak Valid')
      .setBackground('#FEE2E2')
      .setFontColor('#991B1B')
      .setRanges([statusRange])
      .build(),
  ];
  sheet.setConditionalFormatRules(rules);
}

function appendToSheet_(props, tabName, row) {
  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    locked = lock.tryLock(10000);
    var ss = getSpreadsheet_(props);
    var sheet = ensureTabWithHeader_(ss, tabName);
    sheet.appendRow(row);
    SpreadsheetApp.flush();
  } finally {
    if (locked) {
      lock.releaseLock();
    }
  }
}

function trimProp_(props, key) {
  var value = props.getProperty(key);
  return value ? String(value).trim() : '';
}

function addUniqueItems_(targetList, rawValue) {
  if (!rawValue) return;
  var parts = String(rawValue).split(',');
  for (var i = 0; i < parts.length; i++) {
    var id = parts[i].trim();
    if (id && targetList.indexOf(id) === -1) {
      targetList.push(id);
    }
  }
}

function isWaGroupId_(rawTarget) {
  var target = String(rawTarget || '').trim();
  return (
    target.indexOf('@g.us') !== -1 ||
    /^\d{8,15}-\d{8,12}$/.test(target) ||
    /^120363\d{10,}$/.test(target)
  );
}

function normalizeWablasDomain_(rawDomain) {
  var d = String(rawDomain || '')
    .trim()
    .replace(/\/+$/, '');
  if (!d) return '';
  if (!/^https?:\/\//i.test(d)) {
    d = 'https://' + d;
  }
  return d;
}

/**
 * Mengubah nama dusun dari formulir (misal "Dusun Ciroyom") menjadi suffix kunci Properti Skrip ("CIROYOM").
 * Mengembalikan "" bila warga memilih "Tidak tahu / Pendatang" atau kosong.
 */
function hamletToKeySuffix_(rawHamlet) {
  var s = String(rawHamlet || '').trim().toLowerCase();
  if (!s || s.indexOf('tidak tahu') !== -1 || s.indexOf('pendatang') !== -1 || s.indexOf('tidak disebutkan') !== -1) {
    return '';
  }
  s = s.replace(/^dusun\s+/i, '').trim();
  s = s.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase();
  return s;
}

/**
 * Mencari nomor WA Kepala Dusun spesifik sesuai dusun yang dipilih pelapor:
 * - Contoh: "Dusun Ciroyom" -> WA_TARGET_KADUS_CIROYOM (hanya Kadus Ciroyom, bukan 8 Kadus lain!)
 * - Untuk jalur privat: cek WA_TARGET_KADUS_PRIVAT_<DUSUN> dulu, lalu WA_TARGET_KADUS_<DUSUN>.
 * - Bila pelapor memilih "Tidak tahu / Pendatang" atau dusun belum disetel -> fallback ke WA_TARGET_KADUS / WA_TARGET_KADUS_PRIVAT.
 */
function resolveKadusTarget_(props, hamlet, isPrivate) {
  var suffix = hamletToKeySuffix_(hamlet);
  if (suffix) {
    if (isPrivate) {
      var privSpecific = trimProp_(props, 'WA_TARGET_KADUS_PRIVAT_' + suffix);
      if (privSpecific) return privSpecific;
    }
    var dusunSpecific = trimProp_(props, 'WA_TARGET_KADUS_' + suffix);
    if (dusunSpecific) return dusunSpecific;
  }
  if (isPrivate) {
    return trimProp_(props, 'WA_TARGET_KADUS_PRIVAT') || trimProp_(props, 'WA_TARGET_KADUS');
  }
  return trimProp_(props, 'WA_TARGET_KADUS') || trimProp_(props, 'WA_TARGET_DUSUN');
}

/**
 * Menentukan daftar nomor/grup WA tujuan berdasarkan pilihan pihak (recipientIds) & dusun kejadian (hamlet).
 * - Kepala Dusun otomatis diarahkan ke nomor Kadus sesuai dusun yang dipilih (WA_TARGET_KADUS_<NAMA_DUSUN>).
 * - Laporan privat HANYA dikirim ke WA_TARGET_*_PRIVAT / Kadus dusun terkait / WA_TARGETS_PRIVATE.
 */
function resolveWaTargets_(props, data) {
  var recipientIds = Array.isArray(data.recipientIds) ? data.recipientIds : [];
  var hamlet = data.hamlet || '';
  var defaultPublic = trimProp_(props, 'WA_TARGETS_PUBLIC');
  var defaultAduan = trimProp_(props, 'WA_TARGETS_ADUAN') || defaultPublic;
  var defaultPrivate = trimProp_(props, 'WA_TARGETS_PRIVATE');

  var publicMap = {
    desa: ['WA_TARGET_DESA'],
    kades: ['WA_TARGET_KADES'],
    tim_it: ['WA_TARGET_TIM_IT'],
    rpb: ['WA_TARGET_RPB', 'WA_TARGET_BPBD'],
    kesra: ['WA_TARGET_KESRA'],
    sekdes: ['WA_TARGET_SEKDES'],
    bpbd: ['WA_TARGET_BPBD', 'WA_TARGET_RPB'],
    damkar: ['WA_TARGET_DAMKAR'],
    polsek: ['WA_TARGET_POLSEK'],
    bidan: ['WA_TARGET_BIDAN'],
  };

  var privateMap = {
    kesra_privat: ['WA_TARGET_KESRA_PRIVAT'],
    bidan_privat: ['WA_TARGET_BIDAN_PRIVAT', 'WA_TARGET_BIDAN'],
    bidan: ['WA_TARGET_BIDAN_PRIVAT', 'WA_TARGET_BIDAN'],
    kades_privat: ['WA_TARGET_KADES_PRIVAT', 'WA_TARGET_KADES'],
    polsek: ['WA_TARGET_POLSEK_PRIVAT', 'WA_TARGET_POLSEK'],
    satgas_ppa: ['WA_TARGET_SATGAS_PPA'],
  };

  var targets = [];
  var needsFallback = false;

  if (data.isPrivate) {
    if (recipientIds.length === 0) {
      needsFallback = true;
    } else {
      for (var i = 0; i < recipientIds.length; i++) {
        var ridPriv = recipientIds[i];
        if (ridPriv === 'kadus_privat' || ridPriv === 'kadus' || ridPriv === 'dusun') {
          var kp = resolveKadusTarget_(props, hamlet, true);
          if (kp) {
            addUniqueItems_(targets, kp);
          } else {
            needsFallback = true;
          }
          continue;
        }
        var privKeys = privateMap[ridPriv];
        var foundPriv = '';
        if (privKeys) {
          for (var k = 0; k < privKeys.length; k++) {
            var v = trimProp_(props, privKeys[k]);
            if (v) {
              foundPriv = v;
              break;
            }
          }
        }
        if (foundPriv) {
          addUniqueItems_(targets, foundPriv);
        } else {
          needsFallback = true;
        }
      }
    }
    if (needsFallback && defaultPrivate) {
      addUniqueItems_(targets, defaultPrivate);
    }
  } else {
    var fallbackWa = data.mode === 'aduan' ? defaultAduan : defaultPublic;
    if (recipientIds.length === 0) {
      needsFallback = true;
    } else {
      for (var j = 0; j < recipientIds.length; j++) {
        var ridPub = recipientIds[j];
        if (ridPub === 'kadus' || ridPub === 'dusun') {
          var kpub = resolveKadusTarget_(props, hamlet, false);
          if (kpub) {
            addUniqueItems_(targets, kpub);
          } else {
            needsFallback = true;
          }
          continue;
        }
        var pubKeys = publicMap[ridPub];
        var foundPub = '';
        if (pubKeys) {
          for (var m = 0; m < pubKeys.length; m++) {
            var pv = trimProp_(props, pubKeys[m]);
            if (pv) {
              foundPub = pv;
              break;
            }
          }
        }
        if (foundPub) {
          addUniqueItems_(targets, foundPub);
        } else {
          needsFallback = true;
        }
      }
    }
    if (needsFallback && fallbackWa) {
      addUniqueItems_(targets, fallbackWa);
    }
  }

  return targets;
}

function sendWablasBatch_(domain, authHeader, batchTargets, isGroupBatch, messageText, directImageUrl) {
  if (!batchTargets || batchTargets.length === 0) return false;

  var skipImage = false;
  try {
    skipImage = CacheService.getScriptCache().get('WABLAS_IMAGE_UNSUPPORTED') === '1';
  } catch (e) {}

  // Prioritas 1: kirim gambar + caption bila paket Wablas mendukung & ada directImageUrl (laporan umum)
  if (directImageUrl && !skipImage) {
    var imgData = [];
    for (var i = 0; i < batchTargets.length; i++) {
      var item = {
        phone: batchTargets[i],
        image: directImageUrl,
        caption: messageText,
      };
      if (isGroupBatch) {
        item.isGroup = 'true';
      }
      imgData.push(item);
    }

    try {
      var imgResp = UrlFetchApp.fetch(domain + '/api/v2/send-image', {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: authHeader },
        payload: JSON.stringify({ data: imgData }),
        muteHttpExceptions: true,
      });
      var imgText = imgResp.getContentText();
      Logger.log(
        'Wablas send-image [' +
          (isGroupBatch ? 'group' : 'personal') +
          '] (' +
          imgResp.getResponseCode() +
          '): ' +
          imgText
      );
      if (imgText.toLowerCase().indexOf('package not support') !== -1) {
        try {
          CacheService.getScriptCache().put('WABLAS_IMAGE_UNSUPPORTED', '1', 900);
        } catch (eCache) {}
      }
      if (imgResp.getResponseCode() >= 200 && imgResp.getResponseCode() < 300) {
        try {
          var parsedImg = JSON.parse(imgText);
          if (parsedImg && parsedImg.status !== false) {
            return true;
          }
        } catch (e) {
          return true;
        }
      }
    } catch (err) {
      Logger.log('Wablas send-image error, fallback ke teks: ' + err);
    }
  }

  // Fallback teks murni (juga dipakai untuk laporan privat agar foto Drive tetap terkunci)
  var msgData = [];
  for (var j = 0; j < batchTargets.length; j++) {
    var textItem = {
      phone: batchTargets[j],
      message: messageText,
    };
    if (isGroupBatch) {
      textItem.isGroup = 'true';
    }
    msgData.push(textItem);
  }

  try {
    var msgResp = UrlFetchApp.fetch(domain + '/api/v2/send-message', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: authHeader },
      payload: JSON.stringify({ data: msgData }),
      muteHttpExceptions: true,
    });
    var msgText = msgResp.getContentText();
    Logger.log(
      'Wablas send-message [' +
        (isGroupBatch ? 'group' : 'personal') +
        '] (' +
        msgResp.getResponseCode() +
        '): ' +
        msgText
    );
    if (msgResp.getResponseCode() >= 200 && msgResp.getResponseCode() < 300) {
      try {
        var parsedMsg = JSON.parse(msgText);
        return !(parsedMsg && parsedMsg.status === false);
      } catch (e2) {
        return true;
      }
    }
  } catch (err2) {
    Logger.log('Wablas send-message error: ' + err2);
  }
  return false;
}

/**
 * Mengirim notifikasi Wablas v2 dengan memisahkan batch nomor pribadi dan batch grup WA
 * agar kendala pada satu grup tidak menggagalkan pengiriman ke nomor perangkat desa.
 */
function sendViaWablasV2_(props, targets, messageText, directImageUrl) {
  var domain = normalizeWablasDomain_(trimProp_(props, 'WABLAS_DOMAIN'));
  var token = trimProp_(props, 'WABLAS_TOKEN');
  var secretKey = trimProp_(props, 'WABLAS_SECRET_KEY');
  if (!domain || !token || targets.length === 0) return false;

  var authHeader = secretKey ? token + '.' + secretKey : token;
  var personalTargets = [];
  var groupTargets = [];

  for (var i = 0; i < targets.length; i++) {
    if (isWaGroupId_(targets[i])) {
      groupTargets.push(targets[i]);
    } else {
      personalTargets.push(targets[i]);
    }
  }

  var personalOk = sendWablasBatch_(
    domain,
    authHeader,
    personalTargets,
    false,
    messageText,
    directImageUrl
  );
  var groupOk = sendWablasBatch_(
    domain,
    authHeader,
    groupTargets,
    true,
    messageText,
    directImageUrl
  );

  return personalOk || groupOk;
}

function sendWaNotification_(props, data) {
  var targets = resolveWaTargets_(props, data);
  if (targets.length === 0) return { sent: false, count: 0 };

  var headerTag = data.isPrivate
    ? 'PRIVAT '
    : data.isUrgent
    ? 'DARURAT '
    : 'LAPORAN UMUM ';

  var lines = [
    '*[' + headerTag + data.appShort + ' · ' + data.villageName.toUpperCase() + ']*',
    'ID: ' + data.reportId,
    'Kategori: ' + data.categoryLabel,
    'Wilayah: ' + data.hamlet,
    'Tujuan: ' + (data.recipients.length ? data.recipients.join(', ') : '-'),
    'Waktu: ' + data.waktuStr,
    'Pelapor: ' +
      data.reporterName +
      (data.reporterPhone && data.reporterPhone !== '-' ? ' (' + data.reporterPhone + ')' : ''),
    '',
    'Keterangan:',
    data.description,
    '',
    'Lokasi: ' + data.mapsUrl,
  ];
  if (data.driveUrl) {
    lines.push(
      data.isPrivate
        ? 'Arsip Foto (Khusus Penerima Privat): ' + data.driveUrl
        : 'Arsip Foto: ' + data.driveUrl
    );
  }
  var messageText = lines.join('\n');

  // Prioritas 1: Wablas v2 (kirim foto langsung + grup/nomor WA)
  if (trimProp_(props, 'WABLAS_DOMAIN') && trimProp_(props, 'WABLAS_TOKEN')) {
    var wablasOk = sendViaWablasV2_(
      props,
      targets,
      messageText,
      data.isPrivate ? '' : data.directImageUrl || ''
    );
    return { sent: wablasOk, count: wablasOk ? targets.length : 0 };
  }

  // Prioritas 2: Fonnte (alternatif bila Wablas tidak diisi)
  var fonnteToken = trimProp_(props, 'WA_GATEWAY_TOKEN');
  if (!fonnteToken) return { sent: false, count: 0 };

  var resp = UrlFetchApp.fetch('https://api.fonnte.com/send', {
    method: 'post',
    headers: {
      Authorization: fonnteToken,
    },
    payload: {
      target: targets.join(','),
      message: messageText,
    },
    muteHttpExceptions: true,
  });
  var fonnteOk = resp.getResponseCode() >= 200 && resp.getResponseCode() < 300;
  return { sent: fonnteOk, count: fonnteOk ? targets.length : 0 };
}

function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
