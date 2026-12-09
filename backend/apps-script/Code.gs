/**
 * LAMUN — Backend Serverless Rp0 (Google Apps Script)
 *
 * Fitur:
 * 1. Simpan foto bukti (JPEG terkompresi) ke Google Drive Resmi Desa (/YYYY-MM/Kategori)
 * 2. Pisahkan izin file & tab log untuk kasus sensitif (Kriminal / KDRT -> Log_Privat)
 * 3. Catat log ke Google Sheets Resmi Desa (Log_Umum & Log_Privat)
 * 4. Kirim Foto + Caption + Pin Peta Lokasi ke Telegram Bot (Grup Siaga vs Jalur Privat)
 * 5. Slot opsional WA Gateway (Fonnte) via Script Properties tanpa ubah kode frontend
 *
 * Cara konfigurasi: Project Settings -> Script Properties (lihat docs/SETUP_PRODUKSI.md)
 */

function doGet() {
  var props = PropertiesService.getScriptProperties();
  return jsonOutput_({
    ok: true,
    service: 'LAMUN Serverless Backend',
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
    var isPrivate = body.privacy === 'private_restricted';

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
        body.categoryLabel,
        isPrivate
      );
    }

    // 2. Catat baris log ke Google Sheets Desa (tab dipisah antara umum & privat)
    appendToSheet_(props, isPrivate ? 'Log_Privat' : 'Log_Umum', [
      waktuStr,
      reportId,
      body.categoryLabel,
      isPrivate ? 'PRIVAT' : 'UMUM',
      body.isAnonymous ? 'Anonim' : body.reporterName || 'Warga',
      body.isAnonymous ? '-' : body.reporterPhone || '-',
      body.description,
      Number(body.lat).toFixed(6) + ', ' + Number(body.lng).toFixed(6),
      mapsUrl,
      driveResult.url || driveResult.path,
      'Menunggu',
    ]);

    // 3. Kirim notifikasi real-time ke Telegram Bot (Foto + Pin Peta)
    var telegramSent = sendTelegramAlert_(props, {
      appShort: appShort,
      villageName: villageName,
      reportId: reportId,
      waktuStr: waktuStr,
      categoryLabel: body.categoryLabel,
      isPrivate: isPrivate,
      recipients: body.recipients || [],
      reporterName: body.isAnonymous ? 'Anonim (Dirahasiakan)' : body.reporterName || 'Warga',
      reporterPhone: body.isAnonymous ? '-' : body.reporterPhone || '-',
      description: body.description,
      lat: Number(body.lat),
      lng: Number(body.lng),
      mapsUrl: mapsUrl,
      driveUrl: driveResult.url,
      photoBlob: photoBlob,
    });

    // 4. Opsional: Kirim otomatis via WA Gateway (Fonnte) jika diaktifkan di Script Properties
    var waGatewaySent = sendWaGatewayIfEnabled_(props, {
      appShort: appShort,
      villageName: villageName,
      reportId: reportId,
      waktuStr: waktuStr,
      categoryLabel: body.categoryLabel,
      isPrivate: isPrivate,
      reporterName: body.isAnonymous ? 'Anonim' : body.reporterName || 'Warga',
      description: body.description,
      mapsUrl: mapsUrl,
      driveUrl: driveResult.url,
    });

    return jsonOutput_({
      ok: true,
      reportId: reportId,
      drivePath: driveResult.path,
      drivePhotoUrl: driveResult.url,
      telegramSent: telegramSent,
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
 * Jalankan fungsi ini 1 kali di editor Apps Script untuk mengecek izin Drive, Sheets, dan Telegram.
 */
function testSetup() {
  var props = PropertiesService.getScriptProperties();
  var ss = getSpreadsheet_(props);
  ensureTabWithHeader_(ss, 'Log_Umum');
  ensureTabWithHeader_(ss, 'Log_Privat');
  var root = getOrCreateRootFolder_(props, props.getProperty('APP_SHORT_NAME') || 'LAMUN');
  Logger.log('Spreadsheet OK: ' + ss.getUrl());
  Logger.log('Drive Folder OK: ' + root.getUrl());

  var token = props.getProperty('TELEGRAM_BOT_TOKEN');
  var pubChat = props.getProperty('TELEGRAM_CHAT_ID_PUBLIC');
  if (token && pubChat) {
    var resp = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        chat_id: pubChat,
        text: 'Tes koneksi LAMUN berhasil. Bot siap menerima laporan siaga desa.',
      }),
      muteHttpExceptions: true,
    });
    Logger.log('Telegram test response: ' + resp.getContentText());
  } else {
    Logger.log('TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID_PUBLIC belum diisi di Script Properties.');
  }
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

function savePhotoToDrive_(props, blob, appShort, yyyyMm, categoryLabel, isPrivate) {
  var root = getOrCreateRootFolder_(props, appShort);
  var monthFolder = getOrCreateSubFolder_(root, yyyyMm);
  var safeCat = String(categoryLabel).replace(/[^a-zA-Z0-9_-]/g, '_');
  var catFolderName = isPrivate ? '_PRIVAT_' + safeCat : safeCat;
  var catFolder = getOrCreateSubFolder_(monthFolder, catFolderName);

  var file = catFolder.createFile(blob);
  if (!isPrivate) {
    // Laporan umum: bisa dibuka langsung oleh Damkar/Relawan lewat tautan
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  }
  // Laporan privat (KDRT/Kriminal): tetap terkunci (hanya akun resmi desa)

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
      'Kategori',
      'Privasi',
      'Pelapor',
      'No HP',
      'Keterangan',
      'Koordinat',
      'Link Google Maps',
      'Link Foto Drive',
      'Status',
    ]);
    sheet.getRange(1, 1, 1, 11).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function appendToSheet_(props, tabName, row) {
  var ss = getSpreadsheet_(props);
  var sheet = ensureTabWithHeader_(ss, tabName);
  sheet.appendRow(row);
}

function sendTelegramAlert_(props, data) {
  var token = props.getProperty('TELEGRAM_BOT_TOKEN');
  var chatId = data.isPrivate
    ? props.getProperty('TELEGRAM_CHAT_ID_PRIVATE') || props.getProperty('TELEGRAM_CHAT_ID_PUBLIC')
    : props.getProperty('TELEGRAM_CHAT_ID_PUBLIC');

  if (!token || !chatId) return false;

  var header = data.isPrivate
    ? '[PRIVAT ' + data.appShort + '] ' + data.categoryLabel.toUpperCase()
    : '[' + data.appShort + ' SIAGA] ' + data.categoryLabel.toUpperCase();

  var captionLines = [
    header,
    'ID: ' + data.reportId,
    'Desa: ' + data.villageName,
    'Waktu: ' + data.waktuStr,
    'Pelapor: ' + data.reporterName + (data.reporterPhone !== '-' ? ' (' + data.reporterPhone + ')' : ''),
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

  if (data.photoBlob) {
    UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendPhoto', {
      method: 'post',
      payload: {
        chat_id: String(chatId),
        caption: caption,
        photo: data.photoBlob,
      },
      muteHttpExceptions: true,
    });
  } else {
    UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        chat_id: String(chatId),
        text: caption,
      }),
      muteHttpExceptions: true,
    });
  }

  // Kirim pin peta interaktif Telegram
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

  return true;
}

function sendWaGatewayIfEnabled_(props, data) {
  var token = props.getProperty('WA_GATEWAY_TOKEN');
  var targets = data.isPrivate
    ? props.getProperty('WA_TARGETS_PRIVATE')
    : props.getProperty('WA_TARGETS_PUBLIC');

  if (!token || !targets) return false;

  var lines = [
    '*[' + (data.isPrivate ? 'PRIVAT ' : 'DARURAT ') + data.appShort + ' · ' + data.villageName.toUpperCase() + ']*',
    'ID: ' + data.reportId,
    'Kategori: ' + data.categoryLabel,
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
