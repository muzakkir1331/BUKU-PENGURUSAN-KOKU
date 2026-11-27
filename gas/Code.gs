/**
 * Google Apps Script Cloud Backend API
 * Sistem Buku Pelaporan Kokurikulum Digital — SABK SMA Al-Hasanah (2026)
 *
 * Cara deploy:
 * 1. Buka Google Sheet -> Extensions -> Apps Script, tampal kod ini ke Code.gs.
 * 2. Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone).
 * 3. Salin URL /exec dan tetapkan sebagai VITE_GAS_URL di Vercel.
 */

const SPREADSHEET_ID = '1K9Qkq6cc4CYt9Sxvawu8Bc9al59gXN3UH-UHUN6KI0Y';
const DRIVE_PHOTOS_FOLDER_ID = '11jW_ADry2VImcwvlCZiY3JXDf-enz2Lm'; // GAMBAR_LAPORAN_2026
const ROOT_FOLDER_ID = '1p55HbOJCiQKKZezv8njQFB2f_ho6yIN8';         // LAPORAN KOKURIKULUM
const BG_FOLDER_ID = '1A30VthSI4jOfaBkB5FZvBnFRqApMcMiH';           // GAMBAR BACKGROUND

const COVERS_JSON_NAME = 'koku_book_covers.json';
const MEDIA_JSON_NAME = 'koku_report_media.json';

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function parseDriveFilename(name) {
  const m = /^([A-Z0-9]+)_M(\d+)_(\d+)_(.+)$/i.exec(name || '');
  if (!m) {
    return { code: null, minggu: null, timestamp: null, originalName: name };
  }
  return {
    code: m[1].toUpperCase(),
    minggu: parseInt(m[2], 10),
    timestamp: Number(m[3]) || null,
    originalName: m[4],
  };
}

function readDriveJson(filename, fallbackObj) {
  const folder = DriveApp.getFolderById(ROOT_FOLDER_ID);
  const files = folder.getFilesByName(filename);
  if (!files.hasNext()) return fallbackObj;
  try {
    const raw = files.next().getBlob().getDataAsString('UTF-8');
    return JSON.parse(raw || '{}');
  } catch (err) {
    return fallbackObj;
  }
}

function writeDriveJson(filename, dataObj) {
  const folder = DriveApp.getFolderById(ROOT_FOLDER_ID);
  const files = folder.getFilesByName(filename);
  const content = JSON.stringify(dataObj, null, 2);
  if (files.hasNext()) {
    files.next().setContent(content);
  } else {
    folder.createFile(filename, content, MimeType.PLAIN_TEXT);
  }
}

function listFolderImages(folderId, withParsedMeta) {
  const folder = DriveApp.getFolderById(folderId);
  const files = folder.getFiles();
  const list = [];
  while (files.hasNext()) {
    const f = files.next();
    const mime = f.getMimeType() || '';
    if (mime.indexOf('image/') !== 0) continue;
    const id = f.getId();
    const name = f.getName();
    const base = {
      id: id,
      name: name,
      mimeType: mime,
      size: f.getSize(),
      modifiedTime: f.getLastUpdated().toISOString(),
      url: 'https://lh3.googleusercontent.com/d/' + id,
      downloadUrl: 'https://drive.google.com/uc?export=view&id=' + id,
      driveUrl: 'https://drive.google.com/file/d/' + id + '/view',
    };
    if (withParsedMeta) {
      const parsed = parseDriveFilename(name);
      base.code = parsed.code;
      base.minggu = parsed.minggu;
      base.timestamp = parsed.timestamp;
      base.originalName = parsed.originalName;
    }
    list.push(base);
  }
  list.sort((a, b) => (b.modifiedTime > a.modifiedTime ? 1 : -1));
  return list;
}

function readAllSheets() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const data = {};
  ss.getSheets().forEach((sh) => {
    data[sh.getName()] = sh.getDataRange().getDisplayValues();
  });
  return data;
}

function saveBase64FileToFolder(folderId, filename, base64Data, mimeType) {
  const cleanB64 = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
  const bytes = Utilities.base64Decode(cleanB64);
  const blob = Utilities.newBlob(bytes, mimeType || 'image/jpeg', filename);
  const folder = DriveApp.getFolderById(folderId);
  const file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    // Abaikan jika dasar organisasi menyekat perkongsian umum
  }
  return file;
}

function findWeeklyReportRow(sheet, minggu, hintRow) {
  const values = sheet.getDataRange().getDisplayValues();
  if (hintRow && hintRow >= 1 && hintRow <= values.length) {
    if (String(values[hintRow - 1][0]).trim() === String(minggu)) {
      return hintRow;
    }
  }
  let inWeeklySection = false;
  for (let i = 0; i < values.length; i++) {
    const first = String(values[i][0] || '').trim();
    if (first === '[LAPORAN_MINGGUAN]') {
      inWeeklySection = true;
      continue;
    }
    if (inWeeklySection && first === String(minggu)) {
      return i + 1;
    }
  }
  return -1;
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || 'all';

    if (action === 'health') {
      return jsonResponse({ ok: true, time: new Date().toISOString() });
    }

    if (action === 'sheets') {
      return jsonResponse({
        ok: true,
        sheets: readAllSheets(),
        syncedAt: new Date().toISOString(),
      });
    }

    if (action === 'photos') {
      return jsonResponse({
        ok: true,
        photos: listFolderImages(DRIVE_PHOTOS_FOLDER_ID, true),
      });
    }

    if (action === 'backgrounds') {
      return jsonResponse({
        ok: true,
        files: listFolderImages(BG_FOLDER_ID, false).map((f) => ({
          id: f.id,
          name: f.name,
          url: f.url,
          isPreset: /^IMG_/i.test(f.name) || /^bg_/i.test(f.name),
        })),
      });
    }

    if (action === 'covers') {
      return jsonResponse({
        ok: true,
        covers: readDriveJson(COVERS_JSON_NAME, {}),
      });
    }

    if (action === 'media') {
      return jsonResponse({
        ok: true,
        media: readDriveJson(MEDIA_JSON_NAME, {}),
      });
    }

    if (action === 'photoData') {
      const fileId = String(params.fileId || '').trim();
      if (!fileId) return jsonResponse({ ok: false, error: 'fileId diperlukan.' });
      const file = DriveApp.getFileById(fileId);
      const blob = file.getBlob();
      const b64 = Utilities.base64Encode(blob.getBytes());
      return jsonResponse({
        ok: true,
        fileId: fileId,
        mimeType: blob.getContentType(),
        dataUri: 'data:' + blob.getContentType() + ';base64,' + b64,
      });
    }

    return jsonResponse({
      ok: true,
      spreadsheetId: SPREADSHEET_ID,
      driveFolderId: DRIVE_PHOTOS_FOLDER_ID,
      syncedAt: new Date().toISOString(),
      sheets: readAllSheets(),
      photos: listFolderImages(DRIVE_PHOTOS_FOLDER_ID, true),
      covers: readDriveJson(COVERS_JSON_NAME, {}),
      media: readDriveJson(MEDIA_JSON_NAME, {}),
      backgrounds: listFolderImages(BG_FOLDER_ID, false).map((f) => ({
        id: f.id,
        name: f.name,
        url: f.url,
        isPreset: /^IMG_/i.test(f.name) || /^bg_/i.test(f.name),
      })),
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = body.action || '';

    if (action === 'updateReport') {
      const code = String(body.code || '').toUpperCase().trim();
      const minggu = parseInt(body.minggu, 10);
      if (!code || !minggu) {
        return jsonResponse({ ok: false, error: 'Kod unit dan minggu diperlukan.' });
      }

      const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
      const sheet = ss.getSheetByName(code);
      if (!sheet) {
        return jsonResponse({ ok: false, error: 'Tab Sheet ' + code + ' tidak ditemui.' });
      }

      const targetRow = findWeeklyReportRow(sheet, minggu, Number(body.sheetRow));
      if (targetRow === -1) {
        return jsonResponse({ ok: false, error: 'Baris Minggu ' + minggu + ' tidak ditemui.' });
      }

      const guruList = Array.isArray(body.guruBertugas)
        ? body.guruBertugas.map((s) => String(s).trim()).filter(Boolean)
        : [];
      const lapLines = Array.isArray(body.laporanKegiatan)
        ? body.laporanKegiatan.map((s) => String(s).trim()).filter(Boolean)
        : String(body.laporanKegiatanText || '')
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);

      const rowValues = [
        String(minggu),
        String(body.namaAktiviti || ''),
        String(body.tarikh || ''),
        String(body.hari || ''),
        String(body.masa || ''),
        String(body.tempat || ''),
        String(Number(body.jumlahAhli) || 0),
        String(Number(body.jumlahHadir) || 0),
        guruList.join(' ; '),
        lapLines.join('\n'),
        String(body.masalah || ''),
        String(body.ulasan || ''),
        String(body.tarikhSign || ''),
        String(body.namaGuruSign || ''),
        String(body.namaSuSign || ''),
      ];

      sheet.getRange(targetRow, 1, 1, 15).setValues([rowValues]);
      return jsonResponse({ ok: true, sheetSynced: true, row: targetRow });
    }

    if (action === 'saveCover') {
      const code = String(body.code || '').toUpperCase().trim();
      if (!code) return jsonResponse({ ok: false, error: 'Kod unit diperlukan.' });

      const covers = readDriveJson(COVERS_JSON_NAME, {});
      covers[code] = Object.assign({}, covers[code] || {}, body.cover || {}, {
        code: code,
        updatedAt: new Date().toISOString(),
      });
      writeDriveJson(COVERS_JSON_NAME, covers);
      return jsonResponse({ ok: true, cover: covers[code] });
    }

    if (action === 'uploadCoverImage') {
      const code = String(body.code || 'UMUM').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const orig = String(body.filename || 'cover.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
      const filename = 'cover_' + code + '_' + Date.now() + '_' + orig;

      const file = saveBase64FileToFolder(
        BG_FOLDER_ID,
        filename,
        body.base64,
        body.mimeType
      );
      const imageUrl = 'https://lh3.googleusercontent.com/d/' + file.getId();

      const covers = readDriveJson(COVERS_JSON_NAME, {});
      covers[code] = Object.assign({}, covers[code] || { code: code }, {
        backgroundImage: imageUrl,
        updatedAt: new Date().toISOString(),
      });
      writeDriveJson(COVERS_JSON_NAME, covers);

      return jsonResponse({ ok: true, imageUrl: imageUrl, cover: covers[code] });
    }

    if (action === 'uploadPhoto') {
      const code = String(body.code || 'UMUM').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const minggu = parseInt(body.minggu || '1', 10) || 1;
      const caption = String(body.caption || '').trim();
      const attach = body.attach !== false;
      const orig = String(body.filename || 'foto.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
      const standardizedName = code + '_M' + minggu + '_' + Date.now() + '_' + orig;

      const file = saveBase64FileToFolder(
        DRIVE_PHOTOS_FOLDER_ID,
        standardizedName,
        body.base64,
        body.mimeType
      );
      const fileId = file.getId();
      const photoEntry = {
        id: fileId,
        fileId: fileId,
        name: standardizedName,
        mimeType: file.getMimeType(),
        size: file.getSize(),
        modifiedTime: new Date().toISOString(),
        code: code,
        minggu: minggu,
        originalName: orig,
        url: 'https://lh3.googleusercontent.com/d/' + fileId,
        downloadUrl: 'https://drive.google.com/uc?export=view&id=' + fileId,
        driveUrl: 'https://drive.google.com/file/d/' + fileId + '/view',
      };

      if (attach) {
        const media = readDriveJson(MEDIA_JSON_NAME, {});
        if (!media[code]) media[code] = {};
        const key = String(minggu);
        const list = Array.isArray(media[code][key]) ? media[code][key] : [];
        list.push({
          fileId: fileId,
          name: standardizedName,
          caption: caption || ('Aktiviti ' + code + ' — Minggu ' + minggu),
          url: photoEntry.url,
          driveUrl: photoEntry.driveUrl,
        });
        media[code][key] = list;
        writeDriveJson(MEDIA_JSON_NAME, media);
      }

      return jsonResponse({ ok: true, photo: photoEntry });
    }

    if (action === 'saveReportPhotos') {
      const code = String(body.code || '').toUpperCase().trim();
      const minggu = String(parseInt(body.minggu, 10));
      if (!code || !minggu) {
        return jsonResponse({ ok: false, error: 'Kod unit dan minggu diperlukan.' });
      }

      const media = readDriveJson(MEDIA_JSON_NAME, {});
      if (!media[code]) media[code] = {};
      media[code][minggu] = (Array.isArray(body.photos) ? body.photos : []).map((p) => ({
        fileId: p.fileId,
        name: p.name || '',
        caption: p.caption || '',
        url: p.url || ('https://lh3.googleusercontent.com/d/' + p.fileId),
        driveUrl: p.driveUrl || ('https://drive.google.com/file/d/' + p.fileId + '/view'),
      }));
      writeDriveJson(MEDIA_JSON_NAME, media);
      return jsonResponse({ ok: true, photos: media[code][minggu] });
    }

    return jsonResponse({ ok: false, error: 'Tindakan tidak sah: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}
