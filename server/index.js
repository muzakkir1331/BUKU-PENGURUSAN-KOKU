const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { parseReadAllOutput, parseAllSheets } = require('./sheetsParser');
const { generateBookEpub } = require('./epubGenerator');
const { generateBookPdf } = require('./pdfGenerator');

const execFileAsync = promisify(execFile);

const SPREADSHEET_ID = '1K9Qkq6cc4CYt9Sxvawu8Bc9al59gXN3UH-UHUN6KI0Y';
const DRIVE_PHOTOS_FOLDER_ID = '11jW_ADry2VImcwvlCZiY3JXDf-enz2Lm';
const PORT = process.env.PORT || 3001;

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DRIVE_PHOTOS_DIR = path.join(DATA_DIR, 'drive_photos');
const COVER_IMAGES_DIR = path.join(DATA_DIR, 'cover_images');
const CACHE_FILE = path.join(DATA_DIR, 'kokurikulum_cache.json');
const COVERS_FILE = path.join(DATA_DIR, 'book_covers.json');
const MEDIA_FILE = path.join(DATA_DIR, 'report_media.json');
const DRIVE_INDEX_FILE = path.join(DATA_DIR, 'drive_photos_index.json');

for (const dir of [DATA_DIR, DRIVE_PHOTOS_DIR, COVER_IMAGES_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

const upload = multer({
  dest: path.join(os.tmpdir(), 'koku_uploads'),
  limits: { fileSize: 20 * 1024 * 1024 },
});

function readJsonSafe(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch {
    // ignore
  }
  return fallback;
}

function writeJsonSafe(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

async function runCli(cmd, args, timeoutMs = 60000) {
  const { stdout, stderr } = await execFileAsync(cmd, args, {
    shell: process.platform === 'win32',
    timeout: timeoutMs,
    maxBuffer: 25 * 1024 * 1024,
  });
  return { stdout, stderr };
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

function buildMergedBooks() {
  const cache = readJsonSafe(CACHE_FILE, { rekodInduk: [], units: [], syncedAt: null });
  const covers = readJsonSafe(COVERS_FILE, {});
  const media = readJsonSafe(MEDIA_FILE, {});
  const driveIndex = readJsonSafe(DRIVE_INDEX_FILE, []);

  const books = (cache.units || []).map((unit) => {
    const cover = covers[unit.code] || {
      id: unit.id,
      code: unit.code,
      title: unit.title,
      subtitle: 'Buku Pelaporan Kokurikulum Digital 2026',
      schoolName: 'SABK SMA AL-HASANAH',
      year: '2026',
      category: unit.category,
      motoUnit: unit.motoUnit,
      coverGradient: 'from-emerald-900 via-teal-800 to-emerald-950',
      spineColor: '#064e3b',
      accentColor: '#d4af37',
      textColor: '#ffffff',
      icon: 'book-open',
      layoutStyle: 'klasik-emas',
      backgroundImage: '',
    };

    const unitMedia = media[unit.code] || {};
    const weeklyReports = (unit.weeklyReports || []).map((rep) => {
      const key = String(rep.minggu);
      let photos = Array.isArray(unitMedia[key]) ? unitMedia[key] : null;
      if (!photos) {
        photos = driveIndex
          .filter((d) => d.code === unit.code && d.minggu === rep.minggu)
          .map((d) => ({
            fileId: d.id,
            name: d.name,
            caption: `Aktiviti ${unit.title} — Minggu ${rep.minggu}`,
            url: `/api/drive/photo/${d.id}`,
            driveUrl: `https://drive.google.com/file/d/${d.id}/view`,
          }));
      } else {
        photos = photos.map((p) => ({
          ...p,
          url: p.url || `/api/drive/photo/${p.fileId}`,
          driveUrl: p.driveUrl || `https://drive.google.com/file/d/${p.fileId}/view`,
        }));
      }
      return {
        ...rep,
        photos,
      };
    });

    return {
      ...unit,
      cover,
      weeklyReports,
    };
  });

  return {
    books,
    rekodInduk: cache.rekodInduk || [],
    syncedAt: cache.syncedAt,
    spreadsheetId: SPREADSHEET_ID,
    driveFolderId: DRIVE_PHOTOS_FOLDER_ID,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/books', (_req, res) => {
  res.json(buildMergedBooks());
});

app.post('/api/sync-sheets', async (_req, res) => {
  try {
    const { stdout } = await runCli(
      'gsheets',
      ['readonly', 'read-all', SPREADSHEET_ID, '--json'],
      90000
    );
    const sections = parseReadAllOutput(stdout);
    if (!sections || Object.keys(sections).length === 0) {
      throw new Error('Tiada tab berjaya dibaca daripada Google Sheet.');
    }
    const parsed = parseAllSheets(sections);
    writeJsonSafe(CACHE_FILE, parsed);
    res.json({ ok: true, ...buildMergedBooks() });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err.message || 'Gagal menyegerak Google Sheet.',
    });
  }
});

app.put('/api/books/:code/cover', (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const covers = readJsonSafe(COVERS_FILE, {});
  const existing = covers[code] || { code };
  covers[code] = {
    ...existing,
    ...req.body,
    code,
    updatedAt: new Date().toISOString(),
  };
  writeJsonSafe(COVERS_FILE, covers);
  res.json({ ok: true, cover: covers[code] });
});

app.post('/api/books/:code/cover-image', upload.single('file'), (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  if (!req.file) {
    return res.status(400).json({ ok: false, error: 'Tiada fail gambar dimuat naik.' });
  }
  try {
    const ext = path.extname(req.file.originalname || '.jpg') || '.jpg';
    const filename = `cover_${code}_${Date.now()}${ext}`;
    const dest = path.join(COVER_IMAGES_DIR, filename);
    fs.copyFileSync(req.file.path, dest);
    fs.unlinkSync(req.file.path);

    const imageUrl = `/api/cover-images/${filename}`;
    const covers = readJsonSafe(COVERS_FILE, {});
    covers[code] = {
      ...(covers[code] || { code }),
      backgroundImage: imageUrl,
      updatedAt: new Date().toISOString(),
    };
    writeJsonSafe(COVERS_FILE, covers);
    res.json({ ok: true, imageUrl, cover: covers[code] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/cover-backgrounds', (_req, res) => {
  const files = fs.existsSync(COVER_IMAGES_DIR)
    ? fs
        .readdirSync(COVER_IMAGES_DIR)
        .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
        .map((f) => ({
          name: f,
          url: `/api/cover-images/${f}`,
          isPreset: /^bg_\d+\./i.test(f),
        }))
    : [];
  res.json({ ok: true, files });
});

app.use('/api/cover-images', express.static(COVER_IMAGES_DIR));

app.put('/api/books/:code/reports/:minggu', async (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const minggu = parseInt(req.params.minggu, 10);
  const cache = readJsonSafe(CACHE_FILE, { rekodInduk: [], units: [] });
  const unit = (cache.units || []).find((u) => u.code === code);
  if (!unit) {
    return res.status(404).json({ ok: false, error: `Unit ${code} tidak ditemui.` });
  }
  const repIndex = (unit.weeklyReports || []).findIndex((r) => r.minggu === minggu);
  if (repIndex === -1) {
    return res.status(404).json({ ok: false, error: `Laporan Minggu ${minggu} tidak ditemui.` });
  }

  const prev = unit.weeklyReports[repIndex];
  const body = req.body || {};
  const guruBertugas = Array.isArray(body.guruBertugas)
    ? body.guruBertugas.map((s) => String(s).trim()).filter(Boolean)
    : prev.guruBertugas;
  const laporanKegiatan = Array.isArray(body.laporanKegiatan)
    ? body.laporanKegiatan.map((s) => String(s).trim()).filter(Boolean)
    : String(body.laporanKegiatanText ?? prev.laporanKegiatan.join('\n'))
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);

  const jumlahAhli = Number(body.jumlahAhli ?? prev.jumlahAhli) || 0;
  const jumlahHadir = Number(body.jumlahHadir ?? prev.jumlahHadir) || 0;

  const updated = {
    ...prev,
    namaAktiviti: String(body.namaAktiviti ?? prev.namaAktiviti),
    tarikh: String(body.tarikh ?? prev.tarikh),
    hari: String(body.hari ?? prev.hari),
    masa: String(body.masa ?? prev.masa),
    tempat: String(body.tempat ?? prev.tempat),
    jumlahAhli,
    jumlahHadir,
    peratusKehadiran:
      jumlahAhli > 0 ? ((jumlahHadir / jumlahAhli) * 100).toFixed(1) : '0.0',
    guruBertugas,
    laporanKegiatan,
    masalah: String(body.masalah ?? prev.masalah),
    ulasan: String(body.ulasan ?? prev.ulasan),
    tarikhSign: String(body.tarikhSign ?? prev.tarikhSign),
    namaGuruSign: String(body.namaGuruSign ?? prev.namaGuruSign),
    namaSuSign: String(body.namaSuSign ?? prev.namaSuSign),
  };

  unit.weeklyReports[repIndex] = updated;
  unit.avgAttendance =
    unit.weeklyReports.length > 0
      ? (
          unit.weeklyReports.reduce(
            (acc, r) => acc + (parseFloat(r.peratusKehadiran) || 0),
            0
          ) / unit.weeklyReports.length
        ).toFixed(1)
      : '0.0';
  unit.completedWeeks = unit.weeklyReports.filter(
    (r) => r.namaAktiviti && r.laporanKegiatan.length > 0
  ).length;

  writeJsonSafe(CACHE_FILE, cache);

  let sheetSynced = false;
  let sheetWarning = null;
  if (updated.sheetRow) {
    const tmpBatch = path.join(os.tmpdir(), `koku_batch_${code}_M${minggu}_${Date.now()}.json`);
    try {
      const rowValues = [
        String(updated.minggu),
        updated.namaAktiviti,
        updated.tarikh,
        updated.hari,
        updated.masa,
        updated.tempat,
        String(updated.jumlahAhli),
        String(updated.jumlahHadir),
        guruBertugas.join(' ; '),
        laporanKegiatan.join('\n'),
        updated.masalah,
        updated.ulasan,
        updated.tarikhSign,
        updated.namaGuruSign,
        updated.namaSuSign,
      ];
      fs.writeFileSync(
        tmpBatch,
        JSON.stringify([
          {
            op: 'write',
            range: `'${code}'!A${updated.sheetRow}:O${updated.sheetRow}`,
            data: [rowValues],
          },
        ]),
        'utf8'
      );
      await runCli('gsheets', ['mutate', 'batch', SPREADSHEET_ID, '-f', tmpBatch], 30000);
      sheetSynced = true;
    } catch (err) {
      sheetWarning = `Disimpan setempat, tetapi gagal tulis ke Google Sheet: ${err.message}`;
    } finally {
      if (fs.existsSync(tmpBatch)) fs.unlinkSync(tmpBatch);
    }
  }

  res.json({
    ok: true,
    report: updated,
    sheetSynced,
    sheetWarning,
  });
});

app.get('/api/drive/photos', async (req, res) => {
  const refresh = req.query.refresh === '1' || req.query.refresh === 'true';
  let driveIndex = readJsonSafe(DRIVE_INDEX_FILE, []);

  if (refresh || driveIndex.length === 0) {
    try {
      const { stdout } = await runCli(
        'gdrive',
        ['readonly', 'ls', DRIVE_PHOTOS_FOLDER_ID, '--max', '200', '--json'],
        30000
      );
      const list = JSON.parse(stdout || '[]');
      driveIndex = list
        .filter((f) => String(f.mimeType || '').startsWith('image/'))
        .map((f) => {
          const parsed = parseDriveFilename(f.name);
          return {
            id: f.id,
            name: f.name,
            mimeType: f.mimeType,
            size: f.size,
            modifiedTime: f.modifiedTime,
            ...parsed,
            url: `/api/drive/photo/${f.id}`,
            driveUrl: `https://drive.google.com/file/d/${f.id}/view`,
          };
        });
      writeJsonSafe(DRIVE_INDEX_FILE, driveIndex);
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err.message,
        photos: driveIndex,
      });
    }
  }

  res.json({ ok: true, photos: driveIndex });
});

app.get('/api/drive/photo/:fileId', async (req, res) => {
  const fileId = String(req.params.fileId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!fileId) return res.status(400).send('Invalid fileId');

  const existing = fs.existsSync(DRIVE_PHOTOS_DIR)
    ? fs.readdirSync(DRIVE_PHOTOS_DIR).find((f) => f.startsWith(fileId))
    : null;
  if (existing) {
    return res.sendFile(path.join(DRIVE_PHOTOS_DIR, existing));
  }

  try {
    const driveIndex = readJsonSafe(DRIVE_INDEX_FILE, []);
    const meta = driveIndex.find((d) => d.id === fileId);
    const ext = meta?.name ? path.extname(meta.name) || '.jpg' : '.jpg';
    const dest = path.join(DRIVE_PHOTOS_DIR, `${fileId}${ext}`);
    await runCli('gdrive', ['readonly', 'download', fileId, '--out', dest], 45000);
    if (fs.existsSync(dest)) {
      return res.sendFile(dest);
    }
    res.status(404).send('Gambar tidak ditemui.');
  } catch (err) {
    res.status(500).send(`Gagal memuat turun gambar: ${err.message}`);
  }
});

app.post('/api/drive/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ ok: false, error: 'Tiada fail gambar dipilih.' });
  }
  const code = String(req.body.code || 'UMUM').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const minggu = parseInt(req.body.minggu || '1', 10) || 1;
  const caption = String(req.body.caption || '').trim();
  const attach = req.body.attach !== 'false';

  const safeOrig = (req.file.originalname || 'foto.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
  const standardizedName = `${code}_M${minggu}_${Date.now()}_${safeOrig}`;
  const stagedPath = path.join(os.tmpdir(), standardizedName);

  try {
    fs.copyFileSync(req.file.path, stagedPath);
    fs.unlinkSync(req.file.path);

    const { stdout } = await runCli(
      'gdrive',
      [
        'mutate',
        'upload',
        stagedPath,
        '--parent',
        DRIVE_PHOTOS_FOLDER_ID,
        '--json',
      ],
      60000
    );
    let uploaded;
    try {
      uploaded = JSON.parse(stdout);
    } catch {
      // Fallback: refresh listing to find uploaded file by name
      const { stdout: lsOut } = await runCli(
        'gdrive',
        ['readonly', 'ls', DRIVE_PHOTOS_FOLDER_ID, '--max', '50', '--json'],
        30000
      );
      const list = JSON.parse(lsOut || '[]');
      uploaded = list.find((f) => f.name === standardizedName);
    }

    if (!uploaded || !uploaded.id) {
      throw new Error('Muat naik berjaya tetapi ID fail Drive tidak dapat dikesan.');
    }

    const ext = path.extname(standardizedName) || '.jpg';
    const localCachePath = path.join(DRIVE_PHOTOS_DIR, `${uploaded.id}${ext}`);
    fs.copyFileSync(stagedPath, localCachePath);

    const photoEntry = {
      id: uploaded.id,
      name: uploaded.name || standardizedName,
      mimeType: uploaded.mimeType || req.file.mimetype || 'image/jpeg',
      size: uploaded.size || req.file.size,
      modifiedTime: uploaded.modifiedTime || new Date().toISOString(),
      code,
      minggu,
      timestamp: Date.now(),
      originalName: safeOrig,
      url: `/api/drive/photo/${uploaded.id}`,
      driveUrl: `https://drive.google.com/file/d/${uploaded.id}/view`,
    };

    const driveIndex = readJsonSafe(DRIVE_INDEX_FILE, []);
    driveIndex.unshift(photoEntry);
    writeJsonSafe(DRIVE_INDEX_FILE, driveIndex);

    if (attach) {
      const media = readJsonSafe(MEDIA_FILE, {});
      if (!media[code]) media[code] = {};
      const key = String(minggu);
      const existingList = Array.isArray(media[code][key])
        ? media[code][key]
        : driveIndex
            .filter((d) => d.code === code && d.minggu === minggu && d.id !== uploaded.id)
            .map((d) => ({
              fileId: d.id,
              name: d.name,
              caption: `Aktiviti ${code} — Minggu ${minggu}`,
              url: d.url,
              driveUrl: d.driveUrl,
            }));
      existingList.push({
        fileId: uploaded.id,
        name: photoEntry.name,
        caption: caption || `Aktiviti ${code} — Minggu ${minggu}`,
        url: photoEntry.url,
        driveUrl: photoEntry.driveUrl,
      });
      media[code][key] = existingList;
      writeJsonSafe(MEDIA_FILE, media);
    }

    res.json({ ok: true, photo: photoEntry });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    if (fs.existsSync(stagedPath)) fs.unlinkSync(stagedPath);
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
  }
});

app.put('/api/books/:code/reports/:minggu/photos', (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const minggu = String(req.params.minggu);
  const photos = Array.isArray(req.body?.photos) ? req.body.photos : [];
  const media = readJsonSafe(MEDIA_FILE, {});
  if (!media[code]) media[code] = {};
  media[code][minggu] = photos.map((p) => ({
    fileId: p.fileId,
    name: p.name || '',
    caption: p.caption || '',
    url: `/api/drive/photo/${p.fileId}`,
    driveUrl: `https://drive.google.com/file/d/${p.fileId}/view`,
  }));
  writeJsonSafe(MEDIA_FILE, media);
  res.json({ ok: true, photos: media[code][minggu] });
});

async function ensureBookPhotosCached(book) {
  for (const rep of book.weeklyReports || []) {
    for (const ph of rep.photos || []) {
      if (!ph.fileId) continue;
      const exists = fs.readdirSync(DRIVE_PHOTOS_DIR).some((f) => f.startsWith(ph.fileId));
      if (!exists) {
        try {
          const ext = ph.name ? path.extname(ph.name) || '.jpg' : '.jpg';
          await runCli(
            'gdrive',
            ['readonly', 'download', ph.fileId, '--out', path.join(DRIVE_PHOTOS_DIR, `${ph.fileId}${ext}`)],
            30000
          );
        } catch {
          // Skip unreachable image
        }
      }
    }
  }
}

async function handleBookExport(req, res, format) {
  const code = String(req.params.code || '').toUpperCase();
  const { books } = buildMergedBooks();
  const book = books.find((b) => b.code === code);
  if (!book) {
    return res.status(404).send(`Buku ${code} tidak ditemui.`);
  }
  try {
    await ensureBookPhotosCached(book);
    if (format === 'pdf') {
      const buffer = await generateBookPdf(book, DRIVE_PHOTOS_DIR, COVER_IMAGES_DIR);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${code}_Buku_Pelaporan_Kokurikulum_2026.pdf"`
      );
      return res.send(buffer);
    }
    const buffer = await generateBookEpub(book, DRIVE_PHOTOS_DIR, COVER_IMAGES_DIR);
    res.setHeader('Content-Type', 'application/epub+zip');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${code}_Buku_Pelaporan_Kokurikulum_2026.epub"`
    );
    return res.send(buffer);
  } catch (err) {
    return res.status(500).send(`Gagal menjana ${format.toUpperCase()}: ${err.message}`);
  }
}

app.get('/api/books/:code/epub', (req, res) => handleBookExport(req, res, 'epub'));
app.get('/api/books/:code/pdf', (req, res) => handleBookExport(req, res, 'pdf'));

// Serve built frontend in production if dist/ exists
const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Pelayan Kokurikulum Digital berjalan di http://localhost:${PORT}`);
});
