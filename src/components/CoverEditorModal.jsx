import React, { useEffect, useState } from 'react';
import {
  X,
  Palette,
  Image as ImageIcon,
  Upload,
  RotateCcw,
  Save,
  Sparkles,
  Check,
} from 'lucide-react';
import BookCoverArt from './BookCoverArt';
import {
  COVER_PALETTES,
  ICON_OPTIONS,
  LAYOUT_STYLES,
  getBookIcon,
} from '../utils/coverThemes';

export default function CoverEditorModal({ book, onClose, onSave }) {
  const [draft, setDraft] = useState(() => ({ ...(book?.cover || {}) }));
  const [backgrounds, setBackgrounds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    fetch('/api/cover-backgrounds')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setBackgrounds(d.files || []);
      })
      .catch(() => {});
  }, []);

  const applyPalette = (p) => {
    setDraft((prev) => ({
      ...prev,
      spineColor: p.spineColor,
      accentColor: p.accentColor,
      textColor: p.textColor,
      customBgGradient: p.bgGradient,
    }));
  };

  const handleUploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`/api/books/${book.code}/cover-image`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Gagal memuat naik gambar kulit.');
      setDraft((prev) => ({ ...prev, backgroundImage: data.imageUrl }));
      setBackgrounds((prev) => [
        { name: file.name, url: data.imageUrl, isPreset: false },
        ...prev,
      ]);
      setStatusMsg('Gambar latar kulit berjaya dimuat naik.');
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg('');
    try {
      const res = await fetch(`/api/books/${book.code}/cover`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Gagal menyimpan kulit buku.');
      onSave(book.code, data.cover);
      onClose();
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    const def = COVER_PALETTES[0];
    setDraft((prev) => ({
      ...prev,
      title: book.title,
      subtitle: 'Buku Pelaporan Kokurikulum Digital 2026',
      schoolName: 'SABK SMA AL-HASANAH',
      year: '2026',
      motoUnit: book.motoUnit || '',
      layoutStyle: 'klasik-emas',
      spineColor: def.spineColor,
      accentColor: def.accentColor,
      textColor: def.textColor,
      customBgGradient: def.bgGradient,
      backgroundImage: '',
    }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#FAF7F0] border border-stone-300 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-stone-900 text-amber-50 border-b border-stone-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-300">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg">
                Editor Kulit Buku — {book.title} ({book.code})
              </h2>
              <p className="text-xs text-stone-300">
                Ubah suai gaya kulit, warna, ikon, teks, dan gambar latar kulit buku EPUB
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-stone-800 text-stone-300 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
          {/* Live Preview */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center bg-gradient-to-b from-stone-200/70 to-stone-300/60 rounded-xl p-6 border border-stone-300">
            <span className="text-xs font-bold uppercase tracking-widest text-stone-600 mb-3 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-700" /> Pratonton Langsung Kulit EPUB
            </span>
            <div className="w-64 sm:w-72">
              <BookCoverArt book={book} coverOverride={draft} size="preview" />
            </div>
            <div className="mt-4 text-center text-xs text-stone-600">
              Tulisan, warna, &amp; gambar latar akan turut digunakan dalam paparan pembaca dan fail <code>.epub</code>.
            </div>
          </div>

          {/* Controls */}
          <div className="lg:col-span-7 space-y-5">
            {/* Texts */}
            <div className="bg-white rounded-xl p-4 border border-stone-200 space-y-3">
              <h3 className="text-sm font-bold text-stone-800">Maklumat Pada Kulit Buku</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Tajuk Buku / Unit
                  </label>
                  <input
                    type="text"
                    value={draft.title || ''}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Subtajuk
                  </label>
                  <input
                    type="text"
                    value={draft.subtitle || ''}
                    onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Nama Sekolah
                  </label>
                  <input
                    type="text"
                    value={draft.schoolName || ''}
                    onChange={(e) => setDraft({ ...draft, schoolName: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Sesi / Tahun
                  </label>
                  <input
                    type="text"
                    value={draft.year || '2026'}
                    onChange={(e) => setDraft({ ...draft, year: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Moto Unit (dipapar pada kulit penuh)
                  </label>
                  <input
                    type="text"
                    value={draft.motoUnit ?? book.motoUnit ?? ''}
                    onChange={(e) => setDraft({ ...draft, motoUnit: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Layout Style */}
            <div className="bg-white rounded-xl p-4 border border-stone-200 space-y-2.5">
              <h3 className="text-sm font-bold text-stone-800">Gaya Reka Bentuk Kulit</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {LAYOUT_STYLES.map((st) => {
                  const active = (draft.layoutStyle || 'klasik-emas') === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, layoutStyle: st.id })}
                      className={`text-left p-2.5 rounded-lg border transition ${
                        active
                          ? 'border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700'
                          : 'border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <div className="text-xs font-bold text-stone-900">{st.name}</div>
                      <div className="text-[10px] text-stone-500 mt-0.5 leading-snug">
                        {st.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Palettes & Custom Colors */}
            <div className="bg-white rounded-xl p-4 border border-stone-200 space-y-3">
              <h3 className="text-sm font-bold text-stone-800">Tema Warna &amp; Tulang Buku</h3>
              <div className="flex flex-wrap gap-2">
                {COVER_PALETTES.map((p) => {
                  const active =
                    (draft.spineColor || '').toLowerCase() === p.spineColor.toLowerCase();
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPalette(p)}
                      title={p.name}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                        active
                          ? 'border-stone-900 bg-stone-100 ring-1 ring-stone-900'
                          : 'border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/20 flex items-center justify-center"
                        style={{ background: p.bgGradient }}
                      >
                        {active && <Check className="w-2.5 h-2.5 text-white" />}
                      </span>
                      <span className="text-stone-700">{p.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-stone-100">
                <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                  <input
                    type="color"
                    value={draft.spineColor || '#064e3b'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        spineColor: e.target.value,
                        customBgGradient: `linear-gradient(145deg, ${e.target.value}ee 0%, ${e.target.value} 60%, #090d16 100%)`,
                      })
                    }
                    className="w-8 h-8 rounded cursor-pointer border border-stone-300"
                  />
                  Warna Utama
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                  <input
                    type="color"
                    value={draft.accentColor || '#eab308'}
                    onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                    className="w-8 h-8 rounded cursor-pointer border border-stone-300"
                  />
                  Warna Aksen
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                  <input
                    type="color"
                    value={draft.textColor || '#ffffff'}
                    onChange={(e) => setDraft({ ...draft, textColor: e.target.value })}
                    className="w-8 h-8 rounded cursor-pointer border border-stone-300"
                  />
                  Warna Teks
                </label>
              </div>
            </div>

            {/* Icon picker */}
            <div className="bg-white rounded-xl p-4 border border-stone-200 space-y-2.5">
              <h3 className="text-sm font-bold text-stone-800">Ikon / Lambang Unit</h3>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {ICON_OPTIONS.map((opt) => {
                  const IconComp = getBookIcon(opt.id);
                  const active = (draft.icon || book.icon) === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, icon: opt.id })}
                      className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-[10px] transition ${
                        active
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900 font-bold'
                          : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      <IconComp className="w-4 h-4" />
                      <span className="truncate w-full text-center">{opt.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cover Background Image */}
            <div className="bg-white rounded-xl p-4 border border-stone-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-emerald-700" /> Gambar Latar Kulit
                </h3>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold cursor-pointer hover:bg-stone-800 transition">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Memuat naik...' : 'Muat Naik Gambar'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadImage}
                    className="hidden"
                    disabled={uploading}
                  />
                </label>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, backgroundImage: '' })}
                  className={`shrink-0 w-20 h-16 rounded-lg border text-xs font-medium flex items-center justify-center ${
                    !draft.backgroundImage
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-700'
                      : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  Tiada
                </button>
                {backgrounds.map((bg) => {
                  const active = draft.backgroundImage === bg.url;
                  return (
                    <button
                      key={bg.url}
                      type="button"
                      onClick={() => setDraft({ ...draft, backgroundImage: bg.url })}
                      className={`shrink-0 w-24 h-16 rounded-lg overflow-hidden border relative ${
                        active ? 'border-emerald-700 ring-2 ring-emerald-600' : 'border-stone-200'
                      }`}
                    >
                      <img src={bg.url} alt={bg.name} className="w-full h-full object-cover" />
                    </button>
                  );
                })}
              </div>
            </div>

            {statusMsg && (
              <div className="text-xs font-medium px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                {statusMsg}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-white border-t border-stone-200">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 text-stone-700 text-sm font-medium hover:bg-stone-100 transition"
          >
            <RotateCcw className="w-4 h-4" /> Tetap Semula
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-stone-600 hover:bg-stone-100 transition"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
            >
              <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan Kulit Buku'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
