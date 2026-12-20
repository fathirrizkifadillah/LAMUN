/**
 * LAMUN v2 — Backend Serverless Rp0 (Google Apps Script)
 *
 * Fitur:
 * 1. Simpan foto bukti ke Google Drive Resmi Desa (/YYYY-MM/Kategori)
 * 2. Pisahkan log ke 3 tab Google Sheets (dengan dropdown & warna Status otomatis):
 *    - Log_Umum   (Darurat: Bencana, Kebakaran, Hewan Buas, Lainnya)
 *    - Log_Privat (Sensitif: Kriminal, KDRT, atau laporan ditandai privat — foto Drive terkunci)
 *    - Log_Aduan  (Aduan Warga non-darurat: Jalan, PJU, Saluran, Fasilitas)
 * 3. Catat Wilayah/Dusun, Tujuan Multi-Pihak, Status, dan Catatan Petugas
 * 4. Routing Telegram Bot per-pihak sesuai struktur Desa Muncang:
 *    - Publik: TG_CHAT_DESA, TG_CHAT_RPB, TG_CHAT_KADUS, TG_CHAT_KESRA, TG_CHAT_SEKDES
 *    - Privat: TG_CHAT_KESRA_PRIVAT, TG_CHAT_KADUS_PRIVAT
 *    (tetap mendukung kunci desa mitra: TG_CHAT_DUSUN, TG_CHAT_BPBD, TG_CHAT_DAMKAR, TG_CHAT_POLSEK, dll.)
 *    dengan fallback otomatis ke TELEGRAM_CHAT_ID_PUBLIC / ADUAN / PRIVATE
 * 5. Tombol inline di Telegram ([Tangani] [Selesai] [Tidak Valid]) & perintah /catatan + /id
 *    yang langsung memperbarui Status & Catatan Petugas di Google Sheets secara otomatis
 * 6. Endpoint GET ?id=LAMUN-... untuk warga melacak status terbaru tanpa bocor data pelapor
 * 7. Slot opsional WA Gateway (Wablas v2 kirim foto langsung + grup, atau Fonnte) via Script Properties
 */

var STATUS_OPTIONS_ = ['Menunggu', 'Ditangani', 'Selesai', 'Tidak Valid'];

var KNOWN_TG_KEYS_ = [
  'TELEGRAM_CHAT_ID_PUBLIC',
  'TELEGRAM_CHAT_ID_ADUAN',
  'TELEGRAM_CHAT_ID_PRIVATE',
  // Struktur Desa Muncang (Publik)
  'TG_CHAT_DESA',
  'TG_CHAT_RPB',
  'TG_CHAT_KADUS',
  'TG_CHAT_KESRA',
  'TG_CHAT_SEKDES',
  // Struktur Desa Muncang (Privat)
  'TG_CHAT_KESRA_PRIVAT',
  'TG_CHAT_KADUS_PRIVAT',
  // Kunci kompatibel untuk desa mitra / pengujian lama
  'TG_CHAT_DUSUN',
  'TG_CHAT_BPBD',
  'TG_CHAT_DAMKAR',
  'TG_CHAT_POLSEK',
  'TG_CHAT_POLSEK_PRIVAT',
  'TG_CHAT_BIDAN',
  'TG_CHAT_KADES_PRIVAT',
  'TG_CHAT_SATGAS_PPA',
];

function doGet(e) {
  var props = PropertiesService.getScriptProperties();
  var lookupId = e && e.parameter && e.parameter.id ? String(e.parameter.id).trim().toUpperCase() : '';

  if (lookupId) {
    return jsonOutput_(findReportStatusById_(props, lookupId));
  }

  return jsonOutput_({
    ok: true,
    service: 'LAMUN Serverless Backend v2',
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
    var props = PropertiesService.getScriptProperties();

    // Tangani callback tombol & perintah Telegram Webhook (/catatan, /id)
    if (body && (body.callback_query || body.message)) {
      handleTelegramWebhook_(props, body);
      return jsonOutput_({ ok: true });
    }

    if (!body.categoryLabel || !body.description || body.lat === undefined || body.lng === undefined) {
      return jsonOutput_({ ok: false, error: 'Data laporan tidak lengkap.' });
    }

    var appShort = body.appShortName || props.getProperty('APP_SHORT_NAME') || 'LAMUN';
    var villageName = body.villageName || props.getProperty('VILLAGE_NAME') || 'Desa Muncang';
    var mode = body.mode === 'aduan' ? 'aduan' : 'darurat';
    var isPrivate = body.privacy === 'private_restricted';
    var hamlet = body.hamlet || 'Tidak disebutkan';
    var recipientIds = Array.isArray(body.recipientIds) ? body.recipientIds : [];
    var recipients = Array.isArray(body.recipients) ? body.recipients : [];

    var now = new Date();
    var reportId = buildReportId_(appShort, now);
    var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    var waktuStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm:ss');
    var yyyyMm = Utilities.formatDate(now, tz, 'yyyy-MM');
    var mapsUrl =
      body.mapsUrl ||
      'https://maps.google.com/?q=' + Number(body.lat).toFixed(6) + ',' + Number(body.lng).toFixed(6);

    // 1. Decode foto & simpan ke Google Drive Desa
    var photoBlob = null;
    var driveResult = { url: '', directImageUrl: '', path: '' };
    if (body.photoBase64) {
      photoBlob = decodeBase64Photo_(body.photoBase64, reportId + '.jpg');
      driveResult = savePhotoToDrive_(
        props,
        photoBlob,
        appShort,
        yyyyMm,
        mode,
        body.categoryLabel,
        isPrivate
      );
    }

    // 2. Pilih tab Google Sheets (Log_Privat / Log_Aduan / Log_Umum)
    var tabName = isPrivate ? 'Log_Privat' : mode === 'aduan' ? 'Log_Aduan' : 'Log_Umum';
    appendToSheet_(props, tabName, [
      waktuStr,
      reportId,
      mode === 'aduan' ? 'ADUAN' : 'DARURAT',
      hamlet,
      body.categoryLabel,
      isPrivate ? 'PRIVAT' : 'UMUM',
      recipients.join(', ') || '-',
      body.isAnonymous ? 'Anonim' : body.reporterName || 'Warga',
      body.isAnonymous ? '-' : body.reporterPhone || '-',
      body.description,
      Number(body.lat).toFixed(6) + ', ' + Number(body.lng).toFixed(6),
      mapsUrl,
      driveResult.url || driveResult.path,
      'Menunggu',
      '',
    ]);

    // 3. Kirim notifikasi ke Telegram Bot sesuai mode, privasi, dan pihak yang dicentang
    var telegramResult = sendTelegramAlert_(props, {
      appShort: appShort,
      villageName: villageName,
      mode: mode,
      hamlet: hamlet,
      reportId: reportId,
      waktuStr: waktuStr,
      categoryLabel: body.categoryLabel,
      isPrivate: isPrivate,
      recipientIds: recipientIds,
      recipients: recipients,
      reporterName: body.isAnonymous ? 'Anonim (Dirahasiakan)' : body.reporterName || 'Warga',
      reporterPhone: body.isAnonymous ? '-' : body.reporterPhone || '-',
      description: body.description,
      lat: Number(body.lat),
      lng: Number(body.lng),
      mapsUrl: mapsUrl,
      driveUrl: driveResult.url,
      photoBlob: photoBlob,
    });

    // 4. Opsional: WA Gateway (Wablas v2 dengan foto langsung, atau Fonnte) jika diatur di Script Properties
    var skipWaAduan = trimProp_(props, 'WA_SKIP_ADUAN') === 'true';
    var waGatewaySent =
      mode === 'darurat' || !skipWaAduan
        ? sendWaGatewayIfEnabled_(props, {
            appShort: appShort,
            villageName: villageName,
            mode: mode,
            hamlet: hamlet,
            recipientIds: recipientIds,
            recipients: recipients,
            reportId: reportId,
            waktuStr: waktuStr,
            categoryLabel: body.categoryLabel,
            isPrivate: isPrivate,
            reporterName: body.isAnonymous ? 'Anonim (Dirahasiakan)' : body.reporterName || 'Warga',
            reporterPhone: body.isAnonymous ? '-' : body.reporterPhone || '-',
            description: body.description,
            mapsUrl: mapsUrl,
            driveUrl: driveResult.url,
            directImageUrl: driveResult.directImageUrl,
          })
        : false;

    return jsonOutput_({
      ok: true,
      reportId: reportId,
      drivePath: driveResult.path,
      drivePhotoUrl: driveResult.url,
      telegramSent: telegramResult.sent,
      telegramTargetsCount: telegramResult.count,
      waGatewaySent: waGatewaySent,
    });
  } catch (err) {
    return jsonOutput_({
      ok: false,
      error: err && err.message ? err.message : 'Terjadi kesalahan pada server.',
    });
  }
}

/**
 * Jalankan fungsi ini 1 kali di editor Apps Script untuk:
 * 1. Memastikan tab Log_Umum, Log_Aduan, Log_Privat + dropdown & warna Status terpasang
 * 2. Mengecek folder Google Drive
 * 3. Mengirim pesan tes ke semua grup Telegram yang terdaftar di Script Properties
 */
function testSetup() {
  var props = PropertiesService.getScriptProperties();
  var ss = getSpreadsheet_(props);
  applyStatusFormatting_(ensureTabWithHeader_(ss, 'Log_Umum'));
  applyStatusFormatting_(ensureTabWithHeader_(ss, 'Log_Aduan'));
  applyStatusFormatting_(ensureTabWithHeader_(ss, 'Log_Privat'));
  var root = getOrCreateRootFolder_(props, props.getProperty('APP_SHORT_NAME') || 'LAMUN');
  Logger.log('Spreadsheet OK (dropdown & warna Status aktif): ' + ss.getUrl());
  Logger.log('Drive Folder OK: ' + root.getUrl());

  var token = trimProp_(props, 'TELEGRAM_BOT_TOKEN');
  if (!token) {
    Logger.log('TELEGRAM_BOT_TOKEN belum diisi.');
    return;
  }

  // Kelompokkan label properti berdasarkan Chat ID agar tidak spam 2x ke grup yang sama
  var labelsByChatId = {};
  var orderedChatIds = [];

  for (var i = 0; i < KNOWN_TG_KEYS_.length; i++) {
    var key = KNOWN_TG_KEYS_[i];
    var rawVal = trimProp_(props, key);
    if (!rawVal) continue;
    var parts = rawVal.split(',');
    for (var p = 0; p < parts.length; p++) {
      var id = parts[p].trim();
      if (!id) continue;
      if (!labelsByChatId[id]) {
        labelsByChatId[id] = [];
        orderedChatIds.push(id);
      }
      labelsByChatId[id].push(key);
    }
  }

  if (orderedChatIds.length === 0) {
    Logger.log('Belum ada TELEGRAM_CHAT_ID_* atau TG_CHAT_* yang diisi.');
    return;
  }

  for (var c = 0; c < orderedChatIds.length; c++) {
    var chatId = orderedChatIds[c];
    var roles = labelsByChatId[chatId].join(', ');
    var resp = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        chat_id: chatId,
        text:
          'Tes koneksi LAMUN v2 berhasil.\n' +
          'Terhubung ke jalur: ' +
          roles +
          '\nTab Sheets Log_Umum, Log_Aduan, dan Log_Privat (dropdown Status) siap digunakan.',
      }),
      muteHttpExceptions: true,
    });
    Logger.log('Telegram test [' + roles + '] (' + chatId + '): ' + resp.getContentText());
  }
}

/**
 * Jalankan fungsi ini 1 kali SETELAH deployment selesai agar tombol [Tangani] [Selesai] [Tidak Valid]
 * serta perintah /catatan dan /id di Telegram aktif otomatis memperbarui Google Sheets.
 *
 * Pastikan properti skrip WEB_APP_URL sudah diisi dengan URL Aplikasi web (/exec).
 */
function setupTelegramWebhook() {
  var props = PropertiesService.getScriptProperties();
  var token = trimProp_(props, 'TELEGRAM_BOT_TOKEN');
  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN belum diisi pada Properti Skrip.');
  }

  var webAppUrl = trimProp_(props, 'WEB_APP_URL');
  if (!webAppUrl) {
    var detected = '';
    try {
      detected = ScriptApp.getService().getUrl() || '';
    } catch (err) {
      detected = '';
    }
    if (detected && detected.slice(-5) === '/exec') {
      webAppUrl = detected;
    }
  }

  if (!webAppUrl || webAppUrl.slice(-5) !== '/exec') {
    throw new Error(
      'Isi properti skrip WEB_APP_URL dengan URL Aplikasi web (berakhiran /exec) lalu jalankan setupTelegramWebhook lagi.'
    );
  }

  var resp = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/setWebhook', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      url: webAppUrl,
      allowed_updates: ['message', 'callback_query'],
    }),
    muteHttpExceptions: true,
  });

  Logger.log('setWebhook (' + webAppUrl + '): ' + resp.getContentText());

  var pubChat = trimProp_(props, 'TELEGRAM_CHAT_ID_PUBLIC');
  if (pubChat) {
    sendTelegramText_(
      token,
      pubChat,
      'Webhook tombol status LAMUN aktif.\nPetugas kini bisa klik tombol [Tangani] / [Selesai] / [Tidak Valid] langsung di Telegram atau ketik /catatan ID_LAPORAN isi catatan.',
      null
    );
  }
}

/**
 * Jalankan hanya jika ingin menonaktifkan webhook Telegram (misalnya ingin memakai getUpdates manual lagi).
 */
function removeTelegramWebhook() {
  var props = PropertiesService.getScriptProperties();
  var token = trimProp_(props, 'TELEGRAM_BOT_TOKEN');
  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN belum diisi.');
  }
  var resp = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/deleteWebhook', {
    method: 'post',
    muteHttpExceptions: true,
  });
  Logger.log('deleteWebhook: ' + resp.getContentText());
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
          mode: modeCol !== -1 ? String(values[r][modeCol]) : tabs[t] === 'Log_Aduan' ? 'ADUAN' : 'DARURAT',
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
  return prefix + '-' + Utilities.formatDate(date, tz, 'yyMMdd-HHmmss');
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
  if (!isPrivate) {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  }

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
  throw new Error('SPREADSHEET_ID belum diisi pada Script Properties.');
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
  var ss = getSpreadsheet_(props);
  var sheet = ensureTabWithHeader_(ss, tabName);
  var headerCount = sheet.getLastColumn();

  // Kompatibel otomatis jika tab v1 masih memakai 11 kolom lama
  if (headerCount === 11) {
    sheet.appendRow([
      row[0], // Waktu
      row[1], // ID Laporan
      row[4], // Kategori
      row[5], // Privasi
      row[7], // Pelapor
      row[8], // No HP
      '[' + row[3] + ' -> ' + row[6] + '] ' + row[9], // Keterangan + Dusun & Tujuan
      row[10], // Koordinat
      row[11], // Link Google Maps
      row[12], // Link Foto Drive
      row[13], // Status
    ]);
    return;
  }

  sheet.appendRow(row);
}

function trimProp_(props, key) {
  var value = props.getProperty(key);
  return value ? String(value).trim() : '';
}

function addChatIds_(targetList, rawValue) {
  if (!rawValue) return;
  var parts = String(rawValue).split(',');
  for (var i = 0; i < parts.length; i++) {
    var id = parts[i].trim();
    if (id && targetList.indexOf(id) === -1) {
      targetList.push(id);
    }
  }
}

/**
 * Menentukan daftar Chat ID Telegram tujuan berdasarkan pilihan instansi (recipientIds).
 * - Jika TG_CHAT_* untuk instansi yang dipilih sudah diisi, kirim langsung ke grup instansi tsb.
 * - Jika ada instansi yang belum punya TG_CHAT_* sendiri, otomatis fallback ke grup default
 *   (TELEGRAM_CHAT_ID_PUBLIC / TELEGRAM_CHAT_ID_ADUAN / TELEGRAM_CHAT_ID_PRIVATE).
 * - Laporan privat TIDAK PERNAH fallback ke grup publik.
 */
function resolveTelegramTargets_(props, data) {
  var recipientIds = Array.isArray(data.recipientIds) ? data.recipientIds : [];
  var defaultPublic = trimProp_(props, 'TELEGRAM_CHAT_ID_PUBLIC');
  var defaultAduan = trimProp_(props, 'TELEGRAM_CHAT_ID_ADUAN') || defaultPublic;
  var defaultPrivate = trimProp_(props, 'TELEGRAM_CHAT_ID_PRIVATE');

  var publicMap = {
    // Struktur resmi Desa Muncang
    desa: ['TG_CHAT_DESA'],
    rpb: ['TG_CHAT_RPB', 'TG_CHAT_BPBD'],
    kadus: ['TG_CHAT_KADUS', 'TG_CHAT_DUSUN'],
    kesra: ['TG_CHAT_KESRA'],
    sekdes: ['TG_CHAT_SEKDES'],
    // Kunci kompatibel desa mitra
    dusun: ['TG_CHAT_DUSUN', 'TG_CHAT_KADUS'],
    bpbd: ['TG_CHAT_BPBD', 'TG_CHAT_RPB'],
    damkar: ['TG_CHAT_DAMKAR'],
    polsek: ['TG_CHAT_POLSEK'],
    bidan: ['TG_CHAT_BIDAN'],
  };

  var privateMap = {
    // Struktur resmi Desa Muncang (ketat terpisah dari publik)
    kesra_privat: ['TG_CHAT_KESRA_PRIVAT'],
    kadus_privat: ['TG_CHAT_KADUS_PRIVAT'],
    // Kunci kompatibel desa mitra
    kades_privat: ['TG_CHAT_KADES_PRIVAT'],
    polsek: ['TG_CHAT_POLSEK_PRIVAT', 'TG_CHAT_POLSEK'],
    satgas_ppa: ['TG_CHAT_SATGAS_PPA'],
  };

  var chatIds = [];
  var needsFallback = false;

  if (data.isPrivate) {
    if (recipientIds.length === 0) {
      needsFallback = true;
    } else {
      for (var i = 0; i < recipientIds.length; i++) {
        var keys = privateMap[recipientIds[i]];
        var foundForId = '';
        if (keys) {
          for (var k = 0; k < keys.length; k++) {
            var val = trimProp_(props, keys[k]);
            if (val) {
              foundForId = val;
              break;
            }
          }
        }
        if (foundForId) {
          addChatIds_(chatIds, foundForId);
        } else {
          needsFallback = true;
        }
      }
    }
    if (needsFallback && defaultPrivate) {
      addChatIds_(chatIds, defaultPrivate);
    }
  } else {
    var fallbackChat = data.mode === 'aduan' ? defaultAduan : defaultPublic;
    if (recipientIds.length === 0) {
      needsFallback = true;
    } else {
      for (var j = 0; j < recipientIds.length; j++) {
        var pubKeys = publicMap[recipientIds[j]];
        var targetChat = '';
        if (pubKeys) {
          for (var m = 0; m < pubKeys.length; m++) {
            var pubVal = trimProp_(props, pubKeys[m]);
            if (pubVal) {
              targetChat = pubVal;
              break;
            }
          }
        }
        if (targetChat) {
          addChatIds_(chatIds, targetChat);
        } else {
          needsFallback = true;
        }
      }
    }
    if (needsFallback && fallbackChat) {
      addChatIds_(chatIds, fallbackChat);
    }
  }

  return chatIds;
}

function sendTelegramAlert_(props, data) {
  var token = trimProp_(props, 'TELEGRAM_BOT_TOKEN');
  if (!token) return { sent: false, count: 0 };

  var targetChatIds = resolveTelegramTargets_(props, data);
  if (targetChatIds.length === 0) return { sent: false, count: 0 };

  var header = data.isPrivate
    ? '[PRIVAT ' + data.appShort + '] ' + data.categoryLabel.toUpperCase()
    : data.mode === 'aduan'
    ? '[ADUAN WARGA ' + data.appShort + '] ' + data.categoryLabel.toUpperCase()
    : '[' + data.appShort + ' DARURAT] ' + data.categoryLabel.toUpperCase();

  var captionLines = [
    header,
    'ID: ' + data.reportId,
    'Desa: ' + data.villageName + ' (' + data.hamlet + ')',
    'Tujuan: ' + (data.recipients.length ? data.recipients.join(', ') : '-'),
    'Waktu: ' + data.waktuStr,
    'Pelapor: ' +
      data.reporterName +
      (data.reporterPhone !== '-' ? ' (' + data.reporterPhone + ')' : ''),
    '',
    'Keterangan:',
    data.description,
    '',
    'Peta: ' + data.mapsUrl,
  ];

  if (!data.isPrivate && data.driveUrl) {
    captionLines.push('Arsip Drive: ' + data.driveUrl);
  }

  var caption = captionLines.join('\n');
  if (caption.length > 1000) {
    caption = caption.slice(0, 997) + '...';
  }

  var successCount = 0;
  var replyMarkup = buildTelegramStatusKeyboard_(data.reportId, 'Menunggu');

  for (var idx = 0; idx < targetChatIds.length; idx++) {
    var chatId = targetChatIds[idx];
    try {
      var msgResp;
      if (data.photoBlob) {
        msgResp = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendPhoto', {
          method: 'post',
          payload: {
            chat_id: String(chatId),
            caption: caption,
            photo: data.photoBlob.copyBlob(),
            reply_markup: JSON.stringify(replyMarkup),
          },
          muteHttpExceptions: true,
        });
      } else {
        msgResp = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
          method: 'post',
          contentType: 'application/json',
          payload: JSON.stringify({
            chat_id: String(chatId),
            text: caption,
            reply_markup: replyMarkup,
          }),
          muteHttpExceptions: true,
        });
      }

      if (msgResp.getResponseCode() >= 200 && msgResp.getResponseCode() < 300) {
        successCount++;
      } else {
        Logger.log('Telegram gagal ke ' + chatId + ': ' + msgResp.getContentText());
      }

      UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendLocation', {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          chat_id: String(chatId),
          latitude: data.lat,
          longitude: data.lng,
        }),
        muteHttpExceptions: true,
      });
    } catch (err) {
      Logger.log('Telegram error ke ' + chatId + ': ' + (err && err.message ? err.message : err));
    }
  }

  return { sent: successCount > 0, count: successCount };
}

function buildTelegramStatusKeyboard_(reportId, activeStatus) {
  return {
    inline_keyboard: [
      [
        {
          text: activeStatus === 'Ditangani' ? '✓ Ditangani' : 'Tangani',
          callback_data: 'st|Ditangani|' + reportId,
        },
        {
          text: activeStatus === 'Selesai' ? '✓ Selesai' : 'Selesai',
          callback_data: 'st|Selesai|' + reportId,
        },
        {
          text: activeStatus === 'Tidak Valid' ? '✓ Tidak Valid' : 'Tidak Valid',
          callback_data: 'st|Tidak Valid|' + reportId,
        },
      ],
    ],
  };
}

function isAuthorizedTelegramChat_(props, chatId) {
  var target = String(chatId || '').trim();
  if (!target) return false;
  for (var i = 0; i < KNOWN_TG_KEYS_.length; i++) {
    var rawVal = trimProp_(props, KNOWN_TG_KEYS_[i]);
    if (!rawVal) continue;
    var parts = rawVal.split(',');
    for (var p = 0; p < parts.length; p++) {
      if (parts[p].trim() === target) return true;
    }
  }
  return false;
}

function handleTelegramWebhook_(props, update) {
  var token = trimProp_(props, 'TELEGRAM_BOT_TOKEN');
  if (!token) return;

  // 1. Klik tombol inline [Tangani] / [Selesai] / [Tidak Valid]
  if (update.callback_query) {
    var cb = update.callback_query;
    var chatId = cb.message && cb.message.chat ? String(cb.message.chat.id) : '';
    var messageId = cb.message ? cb.message.message_id : null;
    var dataStr = String(cb.data || '');

    if (!isAuthorizedTelegramChat_(props, chatId)) {
      answerCallbackQuery_(token, cb.id, 'Grup ini belum terdaftar di Properti Skrip LAMUN.');
      return;
    }

    var parts = dataStr.split('|');
    if (parts.length !== 3 || parts[0] !== 'st') {
      answerCallbackQuery_(token, cb.id, 'Perintah tombol tidak dikenali.');
      return;
    }

    var nextStatus = parts[1];
    var reportId = parts[2].trim().toUpperCase();
    if (STATUS_OPTIONS_.indexOf(nextStatus) === -1) {
      answerCallbackQuery_(token, cb.id, 'Status tidak valid.');
      return;
    }

    var actor = buildTelegramActorName_(cb.from);
    var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    var timeLabel = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm');
    var autoNote = nextStatus + ' oleh ' + actor + ' via Telegram (' + timeLabel + ')';

    var result = updateReportStatusById_(props, reportId, nextStatus, autoNote, false);
    if (!result.found) {
      answerCallbackQuery_(token, cb.id, 'ID ' + reportId + ' tidak ditemukan di Sheets.');
      return;
    }

    answerCallbackQuery_(token, cb.id, 'Status ' + reportId + ' -> ' + nextStatus);

    if (messageId) {
      UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/editMessageReplyMarkup', {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          chat_id: chatId,
          message_id: messageId,
          reply_markup: buildTelegramStatusKeyboard_(reportId, nextStatus),
        }),
        muteHttpExceptions: true,
      });
    }

    if (result.previousStatus !== nextStatus) {
      sendTelegramText_(
        token,
        chatId,
        '[UPDATE STATUS] ' +
          reportId +
          '\nStatus: ' +
          nextStatus +
          '\nPetugas: ' +
          actor +
          ' (' +
          timeLabel +
          ')',
        messageId
      );
    }
    return;
  }

  // 2. Perintah teks di grup Telegram (/id dan /catatan)
  if (update.message && update.message.text && update.message.chat) {
    var msg = update.message;
    var msgChatId = String(msg.chat.id);
    var text = String(msg.text).trim();

    if (/^\/id(@[A-Za-z0-9_]+)?(\s|$)/i.test(text)) {
      sendTelegramText_(
        token,
        msgChatId,
        'Chat ID grup ini: ' + msgChatId + (msg.chat.title ? '\nNama grup: ' + msg.chat.title : ''),
        msg.message_id
      );
      return;
    }

    var noteMatch = text.match(/^\/catatan(?:@[A-Za-z0-9_]+)?\s+([A-Za-z0-9_-]+)\s+([\s\S]+)$/i);
    if (noteMatch) {
      if (!isAuthorizedTelegramChat_(props, msgChatId)) {
        sendTelegramText_(token, msgChatId, 'Grup ini belum terdaftar di Properti Skrip LAMUN.', msg.message_id);
        return;
      }
      var targetId = noteMatch[1].trim().toUpperCase();
      var noteBody = noteMatch[2].trim();
      var noteActor = buildTelegramActorName_(msg.from);
      var noteTz = Session.getScriptTimeZone() || 'Asia/Jakarta';
      var noteTime = Utilities.formatDate(new Date(), noteTz, 'dd/MM/yyyy HH:mm');
      var formattedNote = noteBody + ' (' + noteActor + ', ' + noteTime + ')';

      var upd = updateReportStatusById_(props, targetId, null, formattedNote, true);
      if (!upd.found) {
        sendTelegramText_(
          token,
          msgChatId,
          'Laporan ' + targetId + ' tidak ditemukan di Sheets.',
          msg.message_id
        );
      } else {
        sendTelegramText_(
          token,
          msgChatId,
          'Catatan petugas untuk ' + targetId + ' tersimpan di Sheets (Status: ' + upd.currentStatus + ').',
          msg.message_id
        );
      }
    }
  }
}

function buildTelegramActorName_(fromObj) {
  if (!fromObj) return 'Petugas';
  var full = [fromObj.first_name || '', fromObj.last_name || ''].join(' ').trim();
  if (full) return full;
  if (fromObj.username) return '@' + fromObj.username;
  return 'Petugas';
}

function updateReportStatusById_(props, lookupId, nextStatus, officerNote, noteOnly) {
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
    if (idCol === -1 || statusCol === -1) continue;

    for (var r = values.length - 1; r >= 1; r--) {
      if (String(values[r][idCol]).trim().toUpperCase() === lookupId) {
        var rowIndex = r + 1;
        var prevStatus = String(values[r][statusCol] || 'Menunggu');
        var finalStatus = noteOnly || !nextStatus ? prevStatus : nextStatus;

        if (!noteOnly && nextStatus) {
          sheet.getRange(rowIndex, statusCol + 1).setValue(nextStatus);
        }
        if (noteCol !== -1 && officerNote) {
          sheet.getRange(rowIndex, noteCol + 1).setValue(officerNote);
        }

        return {
          found: true,
          tab: tabs[t],
          previousStatus: prevStatus,
          currentStatus: finalStatus,
        };
      }
    }
  }

  return { found: false };
}

function answerCallbackQuery_(token, callbackQueryId, text) {
  UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/answerCallbackQuery', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      callback_query_id: callbackQueryId,
      text: text,
      show_alert: false,
    }),
    muteHttpExceptions: true,
  });
}

function sendTelegramText_(token, chatId, text, replyToMessageId) {
  var body = {
    chat_id: String(chatId),
    text: text,
  };
  if (replyToMessageId) {
    body.reply_to_message_id = replyToMessageId;
  }
  UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(body),
    muteHttpExceptions: true,
  });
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
  var d = String(rawDomain || '').trim().replace(/\/+$/, '');
  if (!d) return '';
  if (!/^https?:\/\//i.test(d)) {
    d = 'https://' + d;
  }
  return d;
}

function resolveWaTargets_(props, data) {
  var recipientIds = Array.isArray(data.recipientIds) ? data.recipientIds : [];
  var defaultPublic = trimProp_(props, 'WA_TARGETS_PUBLIC');
  var defaultAduan = trimProp_(props, 'WA_TARGETS_ADUAN') || defaultPublic;
  var defaultPrivate = trimProp_(props, 'WA_TARGETS_PRIVATE');

  var publicMap = {
    desa: ['WA_TARGET_DESA'],
    rpb: ['WA_TARGET_RPB', 'WA_TARGET_BPBD'],
    kadus: ['WA_TARGET_KADUS', 'WA_TARGET_DUSUN'],
    kesra: ['WA_TARGET_KESRA'],
    sekdes: ['WA_TARGET_SEKDES'],
    dusun: ['WA_TARGET_DUSUN', 'WA_TARGET_KADUS'],
    bpbd: ['WA_TARGET_BPBD', 'WA_TARGET_RPB'],
    damkar: ['WA_TARGET_DAMKAR'],
    polsek: ['WA_TARGET_POLSEK'],
    bidan: ['WA_TARGET_BIDAN'],
  };

  var privateMap = {
    kesra_privat: ['WA_TARGET_KESRA_PRIVAT'],
    kadus_privat: ['WA_TARGET_KADUS_PRIVAT'],
    kades_privat: ['WA_TARGET_KADES_PRIVAT'],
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
        var privKeys = privateMap[recipientIds[i]];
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
          addChatIds_(targets, foundPriv);
        } else {
          needsFallback = true;
        }
      }
    }
    if (needsFallback && defaultPrivate) {
      addChatIds_(targets, defaultPrivate);
    }
  } else {
    var fallbackWa = data.mode === 'aduan' ? defaultAduan : defaultPublic;
    if (recipientIds.length === 0) {
      needsFallback = true;
    } else {
      for (var j = 0; j < recipientIds.length; j++) {
        var pubKeys = publicMap[recipientIds[j]];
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
          addChatIds_(targets, foundPub);
        } else {
          needsFallback = true;
        }
      }
    }
    if (needsFallback && fallbackWa) {
      addChatIds_(targets, fallbackWa);
    }
  }

  return targets;
}

function sendViaWablasV2_(props, targets, messageText, directImageUrl) {
  var domain = normalizeWablasDomain_(trimProp_(props, 'WABLAS_DOMAIN'));
  var token = trimProp_(props, 'WABLAS_TOKEN');
  var secretKey = trimProp_(props, 'WABLAS_SECRET_KEY');
  if (!domain || !token || targets.length === 0) return false;

  var authHeader = secretKey ? token + '.' + secretKey : token;

  // Jika ada URL foto publik, kirim langsung sebagai pesan gambar (send-image)
  if (directImageUrl) {
    var imgData = [];
    for (var i = 0; i < targets.length; i++) {
      var item = {
        phone: targets[i],
        image: directImageUrl,
        caption: messageText,
      };
      if (isWaGroupId_(targets[i])) {
        item.isGroup = 'true';
      }
      imgData.push(item);
    }

    try {
      var imgResp = UrlFetchApp.fetch(domain + '/api/v2/send-image', {
        method: 'post',
        contentType: 'application/json',
        headers: {
          Authorization: authHeader,
        },
        payload: JSON.stringify({ data: imgData }),
        muteHttpExceptions: true,
      });
      var imgText = imgResp.getContentText();
      Logger.log('Wablas send-image (' + imgResp.getResponseCode() + '): ' + imgText);
      if (imgResp.getResponseCode() >= 200 && imgResp.getResponseCode() < 300) {
        try {
          var parsed = JSON.parse(imgText);
          if (parsed && parsed.status !== false) {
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
  for (var j = 0; j < targets.length; j++) {
    var textItem = {
      phone: targets[j],
      message: messageText,
    };
    if (isWaGroupId_(targets[j])) {
      textItem.isGroup = 'true';
    }
    msgData.push(textItem);
  }

  var msgResp = UrlFetchApp.fetch(domain + '/api/v2/send-message', {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: authHeader,
    },
    payload: JSON.stringify({ data: msgData }),
    muteHttpExceptions: true,
  });
  Logger.log('Wablas send-message (' + msgResp.getResponseCode() + '): ' + msgResp.getContentText());
  return msgResp.getResponseCode() >= 200 && msgResp.getResponseCode() < 300;
}

/**
 * Jalankan fungsi ini 1 kali di editor Apps Script untuk mengetes koneksi WhatsApp Gateway (Wablas / Fonnte).
 */
function testWaSetup() {
  var props = PropertiesService.getScriptProperties();
  var targets = [];
  var waKeys = [
    'WA_TARGETS_PUBLIC',
    'WA_TARGETS_PRIVATE',
    'WA_TARGET_DESA',
    'WA_TARGET_RPB',
    'WA_TARGET_KADUS',
    'WA_TARGET_KESRA',
    'WA_TARGET_SEKDES',
    'WA_TARGET_KESRA_PRIVAT',
    'WA_TARGET_KADUS_PRIVAT',
  ];
  for (var i = 0; i < waKeys.length; i++) {
    addChatIds_(targets, trimProp_(props, waKeys[i]));
  }
  if (targets.length === 0) {
    throw new Error('Belum ada nomor/grup tujuan WA (isi WA_TARGETS_PUBLIC atau WA_TARGET_* di Properti Skrip).');
  }

  var text =
    '*[TES KONEKSI WA LAMUN]*\nWhatsApp Gateway Desa Muncang berhasil terhubung dan siap menerima laporan darurat + foto.';

  if (trimProp_(props, 'WABLAS_DOMAIN') && trimProp_(props, 'WABLAS_TOKEN')) {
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

  throw new Error('Isi WABLAS_DOMAIN + WABLAS_TOKEN (atau WA_GATEWAY_TOKEN untuk Fonnte) di Properti Skrip.');
}

function sendWaGatewayIfEnabled_(props, data) {
  var targets = resolveWaTargets_(props, data);
  if (targets.length === 0) return false;

  var headerTag = data.isPrivate
    ? 'PRIVAT '
    : data.mode === 'aduan'
    ? 'ADUAN WARGA '
    : 'DARURAT ';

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
  if (!data.isPrivate && data.driveUrl) {
    lines.push('Arsip Foto: ' + data.driveUrl);
  }
  var messageText = lines.join('\n');

  // Prioritas 1: Wablas v2 (mendukung kirim gambar langsung + grup WA)
  if (trimProp_(props, 'WABLAS_DOMAIN') && trimProp_(props, 'WABLAS_TOKEN')) {
    return sendViaWablasV2_(
      props,
      targets,
      messageText,
      data.isPrivate ? '' : data.directImageUrl || ''
    );
  }

  // Prioritas 2: Fonnte (teks + link foto Drive)
  var token = trimProp_(props, 'WA_GATEWAY_TOKEN');
  if (!token) return false;

  var resp = UrlFetchApp.fetch('https://api.fonnte.com/send', {
    method: 'post',
    headers: {
      Authorization: token,
    },
    payload: {
      target: targets.join(','),
      message: messageText,
    },
    muteHttpExceptions: true,
  });

  return resp.getResponseCode() >= 200 && resp.getResponseCode() < 300;
}

function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
