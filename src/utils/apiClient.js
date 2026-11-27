import { parseAllSheets } from './sheetsParser';

const DEFAULT_SPREADSHEET_ID = '1K9Qkq6cc4CYt9Sxvawu8Bc9al59gXN3UH-UHUN6KI0Y';
const DEFAULT_DRIVE_FOLDER_ID = '11jW_ADry2VImcwvlCZiY3JXDf-enz2Lm';
const GAS_STORAGE_KEY = 'koku_gas_url';

const DEFAULT_UNIT_STYLES = {
  KRS: { spineColor: '#064e3b', accentColor: '#34d399', icon: 'shield-check' },
  PPIM: { spineColor: '#831843', accentColor: '#f472b6', icon: 'heart-handshake' },
  PKP: { spineColor: '#78350f', accentColor: '#fbbf24', icon: 'compass' },
  KASPA: { spineColor: '#1e3a8a', accentColor: '#fb923c', icon: 'flame' },
  BHS: { spineColor: '#312e81', accentColor: '#60a5fa', icon: 'book-open' },
  STEM: { spineColor: '#164e63', accentColor: '#22d3ee', icon: 'cpu' },
  KRN: { spineColor: '#7f1d1d', accentColor: '#f87171', icon: 'scale' },
  KPS: { spineColor: '#365314', accentColor: '#a3e635', icon: 'shopping-bag' },
  KRJ: { spineColor: '#4c1d95', accentColor: '#c084fc', icon: 'briefcase' },
  KPJ: { spineColor: '#0f172a', accentColor: '#38bdf8', icon: 'siren' },
  MMF: { spineColor: '#701a75', accentColor: '#e879f9', icon: 'camera' },
  BSPK: { spineColor: '#14532d', accentColor: '#4ade80', icon: 'trophy' },
  BTMP: { spineColor: '#7c2d12', accentColor: '#fb923c', icon: 'trophy' },
  BJRG: { spineColor: '#881337', accentColor: '#fb7185', icon: 'trophy' },
  BDMN: { spineColor: '#0c4a6e', accentColor: '#38bdf8', icon: 'award' },
  STKR: { spineColor: '#713f12', accentColor: '#facc15', icon: 'award' },
  PPNG: { spineColor: '#134e4a', accentColor: '#2dd4bf', icon: 'award' },
  PTNQ: { spineColor: '#27272a', accentColor: '#a1a1aa', icon: 'target' },
  MMNH: { spineColor: '#065f46', accentColor: '#6ee7b7', icon: 'target' },
  BBLG: { spineColor: '#9a3412', accentColor: '#fdba74', icon: 'trophy' },
  CATR: { spineColor: '#3730a3', accentColor: '#a5b4fc', icon: 'crown' },
  SLTK: { spineColor: '#450a0a', accentColor: '#fca5a5', icon: 'swords' },
};

let cachedCloudBackgrounds = [];

export function getGasUrl() {
  const envUrl = (import.meta.env.VITE_GAS_URL || '').trim();
  if (envUrl) return envUrl;
  try {
    return (localStorage.getItem(GAS_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredGasUrl(url) {
  try {
    const clean = String(url || '').trim();
    if (clean) {
      localStorage.setItem(GAS_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(GAS_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function isCloudMode() {
  return Boolean(getGasUrl());
}

async function parseJsonSafe(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    const preview = text.slice(0, 80).replace(/\s+/g, ' ');
    const err = new Error(
      `Pelayan memulangkan respons bukan JSON (HTTP ${res.status}): "${preview}"`
    );
    err.isNonJson = true;
    err.status = res.status;
    throw err;
  }
}

async function gasGet(action, params = {}) {
  const base = getGasUrl();
  if (!base) throw new Error('VITE_GAS_URL belum ditetapkan.');
  const url = new URL(base);
  url.searchParams.set('action', action);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  });
  const res = await fetch(url.toString(), { method: 'GET' });
  const data = await parseJsonSafe(res);
  if (data.ok === false) throw new Error(data.error || 'Ralat Google Apps Script.');
  return data;
}

async function gasPost(payload) {
  const base = getGasUrl();
  if (!base) throw new Error('VITE_GAS_URL belum ditetapkan.');
  const res = await fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (data.ok === false) throw new Error(data.error || 'Ralat Google Apps Script.');
  return data;
}

function mergeCloudBooks(cloudPayload) {
  const parsed = parseAllSheets(cloudPayload.sheets || {});
  const covers = cloudPayload.covers || {};
  const media = cloudPayload.media || {};
  const drivePhotos = cloudPayload.photos || [];

  if (Array.isArray(cloudPayload.backgrounds)) {
    cachedCloudBackgrounds = cloudPayload.backgrounds;
  }

  const books = (parsed.units || []).map((unit) => {
    const def = DEFAULT_UNIT_STYLES[unit.code] || {
      spineColor: '#064e3b',
      accentColor: '#d4af37',
      icon: 'book-open',
    };
    const cover = covers[unit.code] || {
      id: unit.id,
      code: unit.code,
      title: unit.title,
      subtitle: 'Buku Pelaporan Kokurikulum Digital 2026',
      schoolName: 'SABK SMA AL-HASANAH',
      year: '2026',
      category: unit.category,
      motoUnit: unit.motoUnit,
      spineColor: def.spineColor,
      accentColor: def.accentColor,
      textColor: '#ffffff',
      icon: def.icon,
      layoutStyle: 'klasik-emas',
      backgroundImage: '',
    };

    const unitMedia = media[unit.code] || {};
    const weeklyReports = (unit.weeklyReports || []).map((rep) => {
      const key = String(rep.minggu);
      let photos = Array.isArray(unitMedia[key]) ? unitMedia[key] : null;
      if (!photos) {
        photos = drivePhotos
          .filter((d) => d.code === unit.code && d.minggu === rep.minggu)
          .map((d) => ({
            fileId: d.id,
            name: d.name,
            caption: `Aktiviti ${unit.title} — Minggu ${rep.minggu}`,
            url: d.url,
            driveUrl: d.driveUrl,
          }));
      }
      return { ...rep, photos };
    });

    return { ...unit, cover, weeklyReports };
  });

  return {
    books,
    rekodInduk: parsed.rekodInduk || [],
    syncedAt: cloudPayload.syncedAt || parsed.syncedAt,
    spreadsheetId: cloudPayload.spreadsheetId || DEFAULT_SPREADSHEET_ID,
    driveFolderId: cloudPayload.driveFolderId || DEFAULT_DRIVE_FOLDER_ID,
  };
}

export async function fileToCompressedBase64(file, maxDim = 1600, quality = 0.84) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca fail gambar.'));
    reader.readAsDataURL(file);
  });

  if (file.size <= 1.2 * 1024 * 1024) {
    return {
      base64: dataUrl.split(',')[1] || '',
      mimeType: file.type || 'image/jpeg',
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const out = canvas.toDataURL('image/jpeg', quality);
      resolve({
        base64: out.split(',')[1] || '',
        mimeType: 'image/jpeg',
      });
    };
    img.onerror = () =>
      resolve({
        base64: dataUrl.split(',')[1] || '',
        mimeType: file.type || 'image/jpeg',
      });
    img.src = dataUrl;
  });
}

export async function fetchBooksData() {
  if (isCloudMode()) {
    const payload = await gasGet('all');
    return mergeCloudBooks(payload);
  }
  const res = await fetch('/api/books');
  return parseJsonSafe(res);
}

export async function syncSheetsData() {
  if (isCloudMode()) {
    const payload = await gasGet('all');
    return { ok: true, ...mergeCloudBooks(payload) };
  }
  const res = await fetch('/api/sync-sheets', { method: 'POST' });
  const data = await parseJsonSafe(res);
  if (!data.ok) throw new Error(data.error || 'Gagal menyegerak Google Sheet.');
  return data;
}

export async function saveBookCover(code, cover) {
  if (isCloudMode()) {
    return gasPost({ action: 'saveCover', code, cover });
  }
  const res = await fetch(`/api/books/${code}/cover`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cover),
  });
  const data = await parseJsonSafe(res);
  if (!data.ok) throw new Error(data.error || 'Gagal menyimpan kulit buku.');
  return data;
}

export async function uploadBookCoverImage(code, file) {
  if (isCloudMode()) {
    const { base64, mimeType } = await fileToCompressedBase64(file);
    return gasPost({
      action: 'uploadCoverImage',
      code,
      filename: file.name,
      mimeType,
      base64,
    });
  }
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch(`/api/books/${code}/cover-image`, {
    method: 'POST',
    body: fd,
  });
  const data = await parseJsonSafe(res);
  if (!data.ok) throw new Error(data.error || 'Gagal memuat naik gambar kulit.');
  return data;
}

export async function fetchCoverBackgrounds() {
  if (isCloudMode()) {
    if (cachedCloudBackgrounds.length > 0) {
      return { ok: true, files: cachedCloudBackgrounds };
    }
    const data = await gasGet('backgrounds');
    cachedCloudBackgrounds = data.files || [];
    return data;
  }
  const res = await fetch('/api/cover-backgrounds');
  return parseJsonSafe(res);
}

export async function saveWeeklyReport(code, minggu, payload) {
  if (isCloudMode()) {
    const data = await gasPost({
      action: 'updateReport',
      code,
      minggu,
      ...payload,
    });
    const jumlahAhli = Number(payload.jumlahAhli) || 0;
    const jumlahHadir = Number(payload.jumlahHadir) || 0;
    const guruBertugas = Array.isArray(payload.guruBertugas) ? payload.guruBertugas : [];
    const laporanKegiatan = String(payload.laporanKegiatanText || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      ok: true,
      sheetSynced: true,
      row: data.row,
      report: {
        minggu,
        sheetRow: data.row || payload.sheetRow,
        namaAktiviti: payload.namaAktiviti,
        tarikh: payload.tarikh,
        hari: payload.hari,
        masa: payload.masa,
        tempat: payload.tempat,
        jumlahAhli,
        jumlahHadir,
        peratusKehadiran:
          jumlahAhli > 0 ? ((jumlahHadir / jumlahAhli) * 100).toFixed(1) : '0.0',
        guruBertugas,
        laporanKegiatan,
        masalah: payload.masalah,
        ulasan: payload.ulasan,
        tarikhSign: payload.tarikhSign,
        namaGuruSign: payload.namaGuruSign,
        namaSuSign: payload.namaSuSign,
      },
    };
  }
  const res = await fetch(`/api/books/${code}/reports/${minggu}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!data.ok) throw new Error(data.error || 'Gagal menyimpan laporan.');
  return data;
}

export async function fetchDrivePhotos(refresh = false) {
  if (isCloudMode()) {
    return gasGet('photos');
  }
  const res = await fetch(`/api/drive/photos${refresh ? '?refresh=1' : ''}`);
  return parseJsonSafe(res);
}

export async function uploadDrivePhoto({ file, code, minggu, caption, attach = true }) {
  if (isCloudMode()) {
    const { base64, mimeType } = await fileToCompressedBase64(file);
    return gasPost({
      action: 'uploadPhoto',
      code,
      minggu,
      caption,
      attach,
      filename: file.name,
      mimeType,
      base64,
    });
  }
  const fd = new FormData();
  fd.append('file', file);
  fd.append('code', code);
  fd.append('minggu', String(minggu));
  fd.append('caption', caption || '');
  fd.append('attach', attach ? 'true' : 'false');
  const res = await fetch('/api/drive/upload', { method: 'POST', body: fd });
  const data = await parseJsonSafe(res);
  if (!data.ok) throw new Error(data.error || 'Gagal muat naik gambar.');
  return data;
}

export async function saveReportPhotos(code, minggu, photos) {
  if (isCloudMode()) {
    return gasPost({ action: 'saveReportPhotos', code, minggu, photos });
  }
  const res = await fetch(`/api/books/${code}/reports/${minggu}/photos`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ photos }),
  });
  return parseJsonSafe(res);
}

export async function fetchDriveImageDataUri(fileId) {
  if (!fileId) return null;
  if (isCloudMode()) {
    const data = await gasGet('photoData', { fileId });
    return data.dataUri || null;
  }
  const res = await fetch(`/api/drive/photo/${fileId}`);
  if (!res.ok) return null;
  const blob = await res.blob();
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

export async function fetchUrlAsDataUri(url) {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
