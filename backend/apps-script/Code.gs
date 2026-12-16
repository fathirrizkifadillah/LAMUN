/**
 * LAMUN v2 — Backend Serverless Rp0 (Google Apps Script)
 *
 * Fitur:
 * 1. Simpan foto bukti ke Google Drive Resmi Desa (/YYYY-MM/Kategori)
 * 2. Pisahkan log ke 3 tab Google Sheets:
 *    - Log_Umum   (Darurat: Bencana, Kebakaran, Hewan Buas, Lainnya)
 *    - Log_Privat (Sensitif: Kriminal, KDRT, atau laporan ditandai privat — foto Drive terkunci)
 *    - Log_Aduan  (Aduan Warga non-darurat: Jalan, PJU, Saluran, Fasilitas)
 * 3. Catat Wilayah/Dusun, Tujuan Multi-Pihak, Status, dan Catatan Petugas
 * 4. Routing Telegram Bot per-instansi (TG_CHAT_DUSUN, TG_CHAT_DESA, TG_CHAT_BPBD,
 *    TG_CHAT_DAMKAR, TG_CHAT_POLSEK, TG_CHAT_BIDAN, TG_CHAT_KADES_PRIVAT, TG_CHAT_SATGAS_PPA)
 *    dengan fallback otomatis ke TELEGRAM_CHAT_ID_PUBLIC / ADUAN / PRIVATE
 * 5. Endpoint GET ?id=LAMUN-... untuk warga melacak status terbaru tanpa bocor data pelapor
 * 6. Slot opsional WA Gateway (Fonnte) via Script Properties
 */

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
    if (!body.categoryLabel || !body.description || body.lat === undefined || body.lng === undefined) {
      return jsonOutput_({ ok: false, error: 'Data laporan tidak lengkap.' });
    }

    var props = PropertiesService.getScriptProperties();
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
    var driveResult = { url: '', path: '' };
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

    // 4. Opsional: WA Gateway (Fonnte) khusus darurat jika token diisi di Script Properties
    var waGatewaySent =
      mode === 'darurat'
        ? sendWaGatewayIfEnabled_(props, {
            appShort: appShort,
            villageName: villageName,
            hamlet: hamlet,
            recipients: recipients,
            reportId: reportId,
            waktuStr: waktuStr,
            categoryLabel: body.categoryLabel,
            isPrivate: isPrivate,
            reporterName: body.isAnonymous ? 'Anonim' : body.reporterName || 'Warga',
            description: body.description,
            mapsUrl: mapsUrl,
            driveUrl: driveResult.url,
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
 * Jalankan fungsi ini 1 kali di editor Apps Script untuk mengecek tab Sheets, Drive,
 * dan mengirim pesan tes ke semua grup Telegram yang terdaftar di Script Properties.
 */
function testSetup() {
  var props = PropertiesService.getScriptProperties();
  var ss = getSpreadsheet_(props);
  ensureTabWithHeader_(ss, 'Log_Umum');
  ensureTabWithHeader_(ss, 'Log_Aduan');
  ensureTabWithHeader_(ss, 'Log_Privat');
  var root = getOrCreateRootFolder_(props, props.getProperty('APP_SHORT_NAME') || 'LAMUN');
  Logger.log('Spreadsheet OK: ' + ss.getUrl());
  Logger.log('Drive Folder OK: ' + root.getUrl());

  var token = trimProp_(props, 'TELEGRAM_BOT_TOKEN');
  if (!token) {
    Logger.log('TELEGRAM_BOT_TOKEN belum diisi.');
    return;
  }

  var knownKeys = [
    'TELEGRAM_CHAT_ID_PUBLIC',
    'TELEGRAM_CHAT_ID_ADUAN',
    'TELEGRAM_CHAT_ID_PRIVATE',
    'TG_CHAT_DUSUN',
    'TG_CHAT_DESA',
    'TG_CHAT_BPBD',
    'TG_CHAT_DAMKAR',
    'TG_CHAT_POLSEK',
    'TG_CHAT_POLSEK_PRIVAT',
    'TG_CHAT_BIDAN',
    'TG_CHAT_KADES_PRIVAT',
    'TG_CHAT_SATGAS_PPA',
  ];

  // Kelompokkan label properti berdasarkan Chat ID agar tidak spam 2x ke grup yang sama
  var labelsByChatId = {};
  var orderedChatIds = [];

  for (var i = 0; i < knownKeys.length; i++) {
    var key = knownKeys[i];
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
          '\nTab Sheets Log_Umum, Log_Aduan, dan Log_Privat siap digunakan.',
      }),
      muteHttpExceptions: true,
    });
    Logger.log('Telegram test [' + roles + '] (' + chatId + '): ' + resp.getContentText());
  }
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
  }
  return sheet;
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
    dusun: 'TG_CHAT_DUSUN',
    desa: 'TG_CHAT_DESA',
    bpbd: 'TG_CHAT_BPBD',
    damkar: 'TG_CHAT_DAMKAR',
    polsek: 'TG_CHAT_POLSEK',
    bidan: 'TG_CHAT_BIDAN',
  };

  var privateMap = {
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
        var propKey = publicMap[recipientIds[j]];
        var targetChat = propKey ? trimProp_(props, propKey) : '';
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

function sendWaGatewayIfEnabled_(props, data) {
  var token = props.getProperty('WA_GATEWAY_TOKEN');
  var targets = data.isPrivate
    ? props.getProperty('WA_TARGETS_PRIVATE')
    : props.getProperty('WA_TARGETS_PUBLIC');

  if (!token || !targets) return false;

  var lines = [
    '*[' +
      (data.isPrivate ? 'PRIVAT ' : 'DARURAT ') +
      data.appShort +
      ' · ' +
      data.villageName.toUpperCase() +
      ']*',
    'ID: ' + data.reportId,
    'Kategori: ' + data.categoryLabel,
    'Wilayah: ' + data.hamlet,
    'Tujuan: ' + (data.recipients.length ? data.recipients.join(', ') : '-'),
    'Waktu: ' + data.waktuStr,
    'Pelapor: ' + data.reporterName,
    'Keterangan: ' + data.description,
    'Lokasi: ' + data.mapsUrl,
  ];
  if (!data.isPrivate && data.driveUrl) {
    lines.push('Foto Drive: ' + data.driveUrl);
  }

  var resp = UrlFetchApp.fetch('https://api.fonnte.com/send', {
    method: 'post',
    headers: {
      Authorization: token,
    },
    payload: {
      target: targets,
      message: lines.join('\n'),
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
