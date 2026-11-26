import React, { useEffect, useState } from 'react';
import {
  X,
  Save,
  Upload,
  Camera,
  Trash2,
  Plus,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';

export default function ReportEditorModal({
  book,
  initialMinggu = 1,
  initialTab = 'details',
  onClose,
  onReportSaved,
  onPhotosUpdated,
}) {
  const [selectedMinggu, setSelectedMinggu] = useState(initialMinggu);
  const [activeTab, setActiveTab] = useState(initialTab);

  const currentReport =
    (book.weeklyReports || []).find((r) => r.minggu === selectedMinggu) ||
    book.weeklyReports?.[0];

  const [form, setForm] = useState(() => makeForm(currentReport));
  const [attachedPhotos, setAttachedPhotos] = useState(
    () => currentReport?.photos || []
  );
  const [drivePhotos, setDrivePhotos] = useState([]);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadCaption, setUploadCaption] = useState('');
  const [status, setStatus] = useState(null);
  const [driveFilter, setDriveFilter] = useState('UNIT'); // 'UNIT' | 'ALL'

  function makeForm(rep) {
    if (!rep) return {};
    return {
      namaAktiviti: rep.namaAktiviti || '',
      tarikh: rep.tarikh || '',
      hari: rep.hari || '',
      masa: rep.masa || '',
      tempat: rep.tempat || '',
      jumlahAhli: rep.jumlahAhli ?? 0,
      jumlahHadir: rep.jumlahHadir ?? 0,
      guru1: rep.guruBertugas?.[0] || '',
      guru2: rep.guruBertugas?.[1] || '',
      guru3: rep.guruBertugas?.[2] || '',
      laporanKegiatanText: (rep.laporanKegiatan || []).join('\n'),
      masalah: rep.masalah || '',
      ulasan: rep.ulasan || '',
      tarikhSign: rep.tarikhSign || '',
      namaGuruSign: rep.namaGuruSign || '',
      namaSuSign: rep.namaSuSign || '',
    };
  }

  useEffect(() => {
    const rep = (book.weeklyReports || []).find((r) => r.minggu === selectedMinggu);
    if (rep) {
      setForm(makeForm(rep));
      setAttachedPhotos(rep.photos || []);
    }
  }, [selectedMinggu, book]);

  const fetchDrivePhotos = async (refresh = false) => {
    setLoadingDrive(true);
    try {
      const res = await fetch(`/api/drive/photos${refresh ? '?refresh=1' : ''}`);
      const data = await res.json();
      if (data.ok) setDrivePhotos(data.photos || []);
    } catch {
      // ignore
    } finally {
      setLoadingDrive(false);
    }
  };

  useEffect(() => {
    fetchDrivePhotos(false);
  }, []);

  const pct =
    Number(form.jumlahAhli) > 0
      ? ((Number(form.jumlahHadir) / Number(form.jumlahAhli)) * 100).toFixed(1)
      : '0.0';

  const handleSaveDetails = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const guruBertugas = [form.guru1, form.guru2, form.guru3]
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(`/api/books/${book.code}/reports/${selectedMinggu}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          namaAktiviti: form.namaAktiviti,
          tarikh: form.tarikh,
          hari: form.hari,
          masa: form.masa,
          tempat: form.tempat,
          jumlahAhli: Number(form.jumlahAhli) || 0,
          jumlahHadir: Number(form.jumlahHadir) || 0,
          guruBertugas,
          laporanKegiatanText: form.laporanKegiatanText,
          masalah: form.masalah,
          ulasan: form.ulasan,
          tarikhSign: form.tarikhSign,
          namaGuruSign: form.namaGuruSign,
          namaSuSign: form.namaSuSign,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Gagal menyimpan laporan.');
      onReportSaved(book.code, selectedMinggu, data.report);
      setStatus({
        type: data.sheetSynced ? 'success' : 'warn',
        text: data.sheetSynced
          ? 'Laporan berjaya disimpan dan disegerakkan terus ke Google Sheet.'
          : data.sheetWarning || 'Laporan disimpan secara setempat.',
      });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const persistAttachedPhotos = async (nextList) => {
    setAttachedPhotos(nextList);
    try {
      const res = await fetch(
        `/api/books/${book.code}/reports/${selectedMinggu}/photos`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photos: nextList }),
        }
      );
      const data = await res.json();
      if (data.ok) {
        onPhotosUpdated(book.code, selectedMinggu, data.photos);
      }
    } catch {
      // ignore
    }
  };

  const handleUploadToDrive = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    setStatus(null);
    try {
      let currentList = [...attachedPhotos];
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('code', book.code);
        fd.append('minggu', String(selectedMinggu));
        fd.append(
          'caption',
          uploadCaption.trim() ||
            `${form.namaAktiviti || `Minggu ${selectedMinggu}`} — ${book.title}`
        );
        fd.append('attach', 'true');

        const res = await fetch('/api/drive/upload', {
          method: 'POST',
          body: fd,
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || 'Gagal muat naik ke Google Drive.');

        const ph = data.photo;
        currentList.push({
          fileId: ph.id,
          name: ph.name,
          caption:
            uploadCaption.trim() ||
            `${form.namaAktiviti || `Minggu ${selectedMinggu}`} — ${book.title}`,
          url: ph.url,
          driveUrl: ph.driveUrl,
        });
        setDrivePhotos((prev) => [ph, ...prev]);
      }
      setAttachedPhotos(currentList);
      onPhotosUpdated(book.code, selectedMinggu, currentList);
      setUploadCaption('');
      setStatus({
        type: 'success',
        text: `${files.length} gambar berjaya dimuat naik ke Google Drive GAMBAR_LAPORAN_2026 dan ditambah ke laporan.`,
      });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const attachExistingPhoto = (ph) => {
    if (attachedPhotos.some((a) => a.fileId === ph.id)) return;
    const next = [
      ...attachedPhotos,
      {
        fileId: ph.id,
        name: ph.name,
        caption: `${form.namaAktiviti || `Minggu ${selectedMinggu}`} — ${book.title}`,
        url: ph.url,
        driveUrl: ph.driveUrl,
      },
    ];
    persistAttachedPhotos(next);
  };

  const removeAttachedPhoto = (fileId) => {
    const next = attachedPhotos.filter((p) => p.fileId !== fileId);
    persistAttachedPhotos(next);
  };

  const updateCaption = (fileId, caption) => {
    const next = attachedPhotos.map((p) =>
      p.fileId === fileId ? { ...p, caption } : p
    );
    setAttachedPhotos(next);
  };

  const visibleDrivePhotos = drivePhotos.filter((p) =>
    driveFilter === 'UNIT' ? p.code === book.code || !p.code : true
  );

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#FAF7F0] border border-stone-300 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-[#0b3b2e] text-white border-b border-emerald-950">
          <div>
            <h2 className="font-bold text-base sm:text-lg">
              Penyunting Laporan &amp; Gambar — {book.title} ({book.code})
            </h2>
            <p className="text-xs text-emerald-200">
              Kemaskini laporan mingguan terus ke Google Sheet &amp; lampirkan gambar daripada Google Drive
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedMinggu}
              onChange={(e) => setSelectedMinggu(Number(e.target.value))}
              className="bg-emerald-950 text-amber-200 border border-emerald-700 rounded-lg px-3 py-1.5 text-xs font-bold focus:outline-none"
            >
              {(book.weeklyReports || []).map((r) => (
                <option key={r.minggu} value={r.minggu}>
                  Minggu {r.minggu} — {r.tarikh}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-emerald-900 text-emerald-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-2 px-6 pt-3 bg-white border-b border-stone-200">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
              activeTab === 'details'
                ? 'border-emerald-800 text-emerald-900'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" /> Butiran Laporan Kegiatan
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('photos')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
              activeTab === 'photos'
                ? 'border-emerald-800 text-emerald-900'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Camera className="w-4 h-4" /> Gambar Aktiviti Drive ({attachedPhotos.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {status && (
            <div
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                status.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : status.type === 'warn'
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-red-50 border-red-300 text-red-900'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {status.text}
            </div>
          )}

          {activeTab === 'details' ? (
            <div className="bg-white rounded-xl p-5 border border-stone-200 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Nama Aktiviti
                  </label>
                  <input
                    type="text"
                    value={form.namaAktiviti || ''}
                    onChange={(e) => setForm({ ...form, namaAktiviti: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Tarikh</label>
                  <input
                    type="text"
                    value={form.tarikh || ''}
                    onChange={(e) => setForm({ ...form, tarikh: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Hari</label>
                  <input
                    type="text"
                    value={form.hari || ''}
                    onChange={(e) => setForm({ ...form, hari: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Masa</label>
                  <input
                    type="text"
                    value={form.masa || ''}
                    onChange={(e) => setForm({ ...form, masa: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Tempat</label>
                  <input
                    type="text"
                    value={form.tempat || ''}
                    onChange={(e) => setForm({ ...form, tempat: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-stone-100">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Jumlah Ahli Terlibat
                  </label>
                  <input
                    type="number"
                    value={form.jumlahAhli ?? 0}
                    onChange={(e) => setForm({ ...form, jumlahAhli: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Jumlah Hadir
                  </label>
                  <input
                    type="number"
                    value={form.jumlahHadir ?? 0}
                    onChange={(e) => setForm({ ...form, jumlahHadir: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    % Kehadiran (Automatik)
                  </label>
                  <div className="px-3 py-2 text-sm font-bold rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                    {pct}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-stone-100">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Guru Bertugas 1
                  </label>
                  <input
                    type="text"
                    value={form.guru1 || ''}
                    onChange={(e) => setForm({ ...form, guru1: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Guru Bertugas 2
                  </label>
                  <input
                    type="text"
                    value={form.guru2 || ''}
                    onChange={(e) => setForm({ ...form, guru2: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Guru Bertugas 3
                  </label>
                  <input
                    type="text"
                    value={form.guru3 || ''}
                    onChange={(e) => setForm({ ...form, guru3: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Laporan Kegiatan (Satu perkara per baris)
                </label>
                <textarea
                  rows={5}
                  value={form.laporanKegiatanText || ''}
                  onChange={(e) => setForm({ ...form, laporanKegiatanText: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Masalah-Masalah
                  </label>
                  <textarea
                    rows={3}
                    value={form.masalah || ''}
                    onChange={(e) => setForm({ ...form, masalah: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Ulasan Guru Pembimbing
                  </label>
                  <textarea
                    rows={3}
                    value={form.ulasan || ''}
                    onChange={(e) => setForm({ ...form, ulasan: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-stone-100">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Tarikh Tandatangan
                  </label>
                  <input
                    type="text"
                    value={form.tarikhSign || ''}
                    onChange={(e) => setForm({ ...form, tarikhSign: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Nama Guru Penasihat
                  </label>
                  <input
                    type="text"
                    value={form.namaGuruSign || ''}
                    onChange={(e) => setForm({ ...form, namaGuruSign: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Nama Setiausaha
                  </label>
                  <input
                    type="text"
                    value={form.namaSuSign || ''}
                    onChange={(e) => setForm({ ...form, namaSuSign: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-stone-300"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Upload New Photo directly to Google Drive GAMBAR_LAPORAN_2026 */}
              <div className="bg-white rounded-xl p-5 border border-stone-200 space-y-3">
                <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-emerald-700" /> Muat Naik Gambar Baru ke Google Drive (GAMBAR_LAPORAN_2026)
                </h3>
                <p className="text-xs text-stone-500">
                  Gambar akan dinamakan secara automatik sebagai{' '}
                  <code>{book.code}_M{selectedMinggu}_&lt;masa&gt;_&lt;fail&gt;</code> di dalam folder Google Drive dan terus dimasukkan ke Laporan Bergambar Minggu {selectedMinggu}.
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    placeholder="Kapsyen gambar (pilihan)..."
                    value={uploadCaption}
                    onChange={(e) => setUploadCaption(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-lg border border-stone-300"
                  />
                  <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer transition">
                    <Upload className="w-4 h-4" />
                    {uploading ? 'Memuat naik ke Drive...' : 'Pilih & Muat Naik Gambar'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleUploadToDrive}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Currently Attached Photos */}
              <div className="bg-white rounded-xl p-5 border border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-stone-900">
                    Gambar Dilampirkan Dalam Laporan Minggu {selectedMinggu} ({attachedPhotos.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => persistAttachedPhotos(attachedPhotos)}
                    className="text-xs font-bold text-emerald-800 hover:underline cursor-pointer"
                  >
                    Simpan Kapsyen
                  </button>
                </div>

                {attachedPhotos.length === 0 ? (
                  <p className="text-xs text-stone-500 py-4 text-center border border-dashed border-stone-300 rounded-lg">
                    Tiada gambar dipilih lagi. Muat naik gambar baru atau pilih dari senarai Google Drive di bawah.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {attachedPhotos.map((ph) => (
                      <div
                        key={ph.fileId}
                        className="border border-stone-200 rounded-xl overflow-hidden bg-stone-50 flex flex-col"
                      >
                        <div className="h-40 bg-stone-200 relative">
                          <img
                            src={ph.url}
                            alt={ph.name}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeAttachedPhoto(ph.fileId)}
                            className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600 text-white shadow hover:bg-red-700 cursor-pointer"
                            title="Keluarkan daripada laporan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="p-2.5 space-y-1.5">
                          <input
                            type="text"
                            value={ph.caption || ''}
                            onChange={(e) => updateCaption(ph.fileId, e.target.value)}
                            onBlur={() => persistAttachedPhotos(attachedPhotos)}
                            placeholder="Kapsyen gambar..."
                            className="w-full px-2.5 py-1.5 text-xs rounded border border-stone-300 bg-white"
                          />
                          <div className="flex items-center justify-between text-[10px] text-stone-500">
                            <span className="truncate">{ph.name}</span>
                            <a
                              href={ph.driveUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-emerald-800 font-semibold shrink-0"
                            >
                              Drive <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pick from Google Drive Folder GAMBAR_LAPORAN_2026 */}
              <div className="bg-white rounded-xl p-5 border border-stone-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-stone-900">
                    Pilih Daripada Folder Google Drive (GAMBAR_LAPORAN_2026)
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDriveFilter((f) => (f === 'UNIT' ? 'ALL' : 'UNIT'))
                      }
                      className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-semibold text-stone-700 cursor-pointer"
                    >
                      {driveFilter === 'UNIT' ? `Tapis: ${book.code}` : 'Papar Semua'}
                    </button>
                    <button
                      type="button"
                      onClick={() => fetchDrivePhotos(true)}
                      disabled={loadingDrive}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-900 text-white text-xs font-semibold cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingDrive ? 'animate-spin' : ''}`} />
                      Segar Semula
                    </button>
                  </div>
                </div>

                {visibleDrivePhotos.length === 0 ? (
                  <p className="text-xs text-stone-500 py-4 text-center">
                    Tiada gambar dijumpai untuk penapis ini.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {visibleDrivePhotos.map((ph) => {
                      const already = attachedPhotos.some((a) => a.fileId === ph.id);
                      return (
                        <div
                          key={ph.id}
                          className="border border-stone-200 rounded-lg overflow-hidden bg-stone-50 flex flex-col"
                        >
                          <img
                            src={ph.url}
                            alt={ph.name}
                            className="h-28 w-full object-cover bg-stone-200"
                          />
                          <div className="p-2 flex-1 flex flex-col justify-between gap-1.5">
                            <div className="text-[10px] font-medium text-stone-700 truncate">
                              {ph.name}
                            </div>
                            <button
                              type="button"
                              onClick={() => attachExistingPhoto(ph)}
                              disabled={already}
                              className={`w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                                already
                                  ? 'bg-emerald-100 text-emerald-800 cursor-default'
                                  : 'bg-stone-900 hover:bg-emerald-800 text-white'
                              }`}
                            >
                              {already ? (
                                'Dipilih'
                              ) : (
                                <>
                                  <Plus className="w-3 h-3" /> Guna Dalam Laporan
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-white border-t border-stone-200">
          <span className="text-xs text-stone-500">
            Minggu {selectedMinggu} • {book.code}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              Tutup
            </button>
            {activeTab === 'details' && (
              <button
                type="button"
                onClick={handleSaveDetails}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold shadow-sm transition disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Menyimpan...' : 'Simpan & Segerak Google Sheet'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
