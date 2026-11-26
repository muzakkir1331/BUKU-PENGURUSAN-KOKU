import React, { useEffect, useState } from 'react';
import {
  X,
  Upload,
  RefreshCw,
  ExternalLink,
  Camera,
  CheckCircle2,
  FolderOpen,
} from 'lucide-react';

export default function DriveGalleryModal({
  books,
  driveFolderId,
  onClose,
  onAttached,
}) {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [filterCode, setFilterCode] = useState('ALL');
  const [uploadCode, setUploadCode] = useState(books[0]?.code || 'KRS');
  const [uploadMinggu, setUploadMinggu] = useState(1);
  const [uploadCaption, setUploadCaption] = useState('');
  const [notice, setNotice] = useState('');

  const loadPhotos = async (refresh = false) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/drive/photos${refresh ? '?refresh=1' : ''}`);
      const data = await res.json();
      if (data.ok) setPhotos(data.photos || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPhotos(true);
  }, []);

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setNotice('');
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('code', uploadCode);
        fd.append('minggu', String(uploadMinggu));
        fd.append('caption', uploadCaption.trim());
        fd.append('attach', 'true');
        const res = await fetch('/api/drive/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || 'Gagal muat naik gambar.');
      }
      setNotice(
        `${files.length} gambar berjaya dimuat naik ke GAMBAR_LAPORAN_2026 dan dilampirkan ke ${uploadCode} Minggu ${uploadMinggu}.`
      );
      setUploadCaption('');
      await loadPhotos(true);
      onAttached();
    } catch (err) {
      setNotice(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const filtered = photos.filter((p) =>
    filterCode === 'ALL' ? true : p.code === filterCode
  );

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#FAF7F0] border border-stone-300 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-stone-900 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-400/20 text-amber-300">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg">
                Galeri Gambar Google Drive — GAMBAR_LAPORAN_2026
              </h2>
              <p className="text-xs text-stone-300">
                Muat naik gambar aktiviti ke Google Drive untuk digunakan dalam Buku Pelaporan
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`https://drive.google.com/drive/folders/${driveFolderId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-amber-200"
            >
              <FolderOpen className="w-3.5 h-3.5" /> Buka Drive
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-stone-800 text-stone-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Upload Bar */}
          <div className="bg-white rounded-xl p-4 border border-stone-200 space-y-3">
            <div className="text-sm font-bold text-stone-900">
              Muat Naik Gambar Aktiviti Baru ke Google Drive
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <select
                value={uploadCode}
                onChange={(e) => setUploadCode(e.target.value)}
                className="sm:col-span-4 px-3 py-2 text-xs rounded-lg border border-stone-300 bg-white font-semibold"
              >
                {books.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code} — {b.title}
                  </option>
                ))}
              </select>
              <select
                value={uploadMinggu}
                onChange={(e) => setUploadMinggu(Number(e.target.value))}
                className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-stone-300 bg-white font-semibold"
              >
                {Array.from({ length: 12 }).map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    Minggu {i + 1}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Kapsyen gambar..."
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                className="sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-stone-300"
              />
              <label className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Memuat naik...' : 'Muat Naik ke Drive'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
            {notice && (
              <div className="text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> {notice}
              </div>
            )}
          </div>

          {/* Filter & Grid */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-stone-700">Tapis Unit:</span>
              <select
                value={filterCode}
                onChange={(e) => setFilterCode(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-stone-300 bg-white font-semibold"
              >
                <option value="ALL">Semua Unit ({photos.length})</option>
                {books.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code} — {b.title}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => loadPhotos(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Segar Semula Drive
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white rounded-xl p-10 text-center border border-stone-200 text-xs text-stone-500">
              {loading ? 'Memuatkan senarai gambar daripada Google Drive...' : 'Tiada gambar ditemui.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filtered.map((ph) => (
                <div
                  key={ph.id}
                  className="bg-white rounded-xl border border-stone-200 overflow-hidden shadow-sm flex flex-col"
                >
                  <img
                    src={ph.url}
                    alt={ph.name}
                    className="h-36 w-full object-cover bg-stone-100"
                  />
                  <div className="p-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                        {ph.code || 'UMUM'} {ph.minggu ? `M${ph.minggu}` : ''}
                      </span>
                      <a
                        href={ph.driveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-stone-600 hover:text-emerald-800 inline-flex items-center gap-0.5 font-semibold"
                      >
                        Drive <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                    <div className="text-[11px] font-medium text-stone-700 truncate" title={ph.name}>
                      {ph.name}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
