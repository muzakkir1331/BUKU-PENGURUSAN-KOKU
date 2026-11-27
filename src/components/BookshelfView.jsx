import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  RefreshCw,
  Palette,
  Download,
  FolderOpen,
  FileSpreadsheet,
  Users,
  Award,
  CheckCircle2,
  LayoutGrid,
  Library,
  Camera,
} from 'lucide-react';
import BookCoverArt from './BookCoverArt';
import { resolveCoverStyle } from '../utils/coverThemes';
import { downloadBookExport } from '../utils/clientExporters';

const CATEGORIES = [
  { id: 'ALL', label: 'Semua Entiti', short: 'Semua' },
  { id: 'UNIT BERUNIFORM', label: 'Unit Beruniform', short: 'Unit Beruniform' },
  { id: 'KELAB DAN PERSATUAN', label: 'Kelab & Persatuan', short: 'Kelab & Persatuan' },
  { id: 'SUKAN DAN PERMAINAN', label: 'Sukan & Permainan', short: 'Sukan & Permainan' },
];

export default function BookshelfView({
  books,
  syncedAt,
  spreadsheetId,
  driveFolderId,
  syncing,
  onSyncSheets,
  onOpenBook,
  onEditCover,
  onOpenDriveGallery,
}) {
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [shelfMode, setShelfMode] = useState('cover'); // 'cover' | 'spine'
  const [downloadFormat, setDownloadFormat] = useState('pdf'); // 'epub' | 'pdf'
  const [exportingCode, setExportingCode] = useState(null);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (books || []).filter((b) => {
      if (selectedCat !== 'ALL' && b.category !== selectedCat) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        (b.penyelaras || '').toLowerCase().includes(q) ||
        (b.motoUnit || '').toLowerCase().includes(q)
      );
    });
  }, [books, search, selectedCat]);

  const groupedShelves = useMemo(() => {
    const order = ['UNIT BERUNIFORM', 'KELAB DAN PERSATUAN', 'SUKAN DAN PERMAINAN'];
    return order
      .map((cat) => ({
        category: cat,
        items: filteredBooks.filter((b) => b.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredBooks]);

  const stats = useMemo(() => {
    const totalEntities = books.length;
    const totalMembers = books.reduce((s, b) => s + (b.totalMembers || 0), 0);
    const totalReports = books.reduce((s, b) => s + (b.completedWeeks || 0), 0);
    const totalPhotos = books.reduce(
      (s, b) =>
        s +
        (b.weeklyReports || []).reduce((ps, r) => ps + (r.photos?.length || 0), 0),
      0
    );
    const avgAtt =
      books.length > 0
        ? (
            books.reduce((s, b) => s + (parseFloat(b.avgAttendance) || 0), 0) /
            books.length
          ).toFixed(1)
        : '0.0';
    return { totalEntities, totalMembers, totalReports, totalPhotos, avgAtt };
  }, [books]);

  return (
    <div className="min-h-screen bg-[#F3ECE1] text-stone-900">
      {/* Top School Banner */}
      <header className="bg-gradient-to-r from-[#072b21] via-[#0b3b2e] to-[#114839] text-amber-50 border-b-4 border-amber-500/80 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border-2 border-amber-400/70 flex items-center justify-center shrink-0 shadow-inner">
                <Library className="w-7 h-7 text-amber-300" />
              </div>
              <div>
                <div className="text-[11px] font-bold tracking-[0.22em] uppercase text-amber-300">
                  SABK SMA AL-HASANAH • PORTAL KOKURIKULUM DIGITAL
                </div>
                <h1 className="font-display-book text-2xl sm:text-3xl font-bold tracking-tight text-white mt-0.5">
                  Rak Buku Pelaporan Kokurikulum Digital (EPUB)
                </h1>
                <p className="text-xs sm:text-sm text-emerald-100/85 mt-1">
                  Merangkumi Unit Beruniform, Kelab &amp; Persatuan, serta Sukan &amp; Permainan Sesi 2026
                </p>
              </div>
            </div>

            {/* Primary Workspace Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onSyncSheets}
                disabled={syncing}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Menyegerak...' : 'Segerak Google Sheet'}
              </button>

              <button
                type="button"
                onClick={onOpenDriveGallery}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold text-xs sm:text-sm transition cursor-pointer"
              >
                <Camera className="w-4 h-4 text-amber-300" />
                Galeri Gambar Drive
              </button>

              <a
                href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-950 text-emerald-100 border border-emerald-700/60 text-xs font-semibold transition"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                Buka Sheet Guru
              </a>

              <a
                href={`https://drive.google.com/drive/folders/${driveFolderId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-950 text-emerald-100 border border-emerald-700/60 text-xs font-semibold transition"
              >
                <FolderOpen className="w-4 h-4 text-amber-300" />
                Folder Drive
              </a>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-amber-300" /> Koleksi Buku
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                {stats.totalEntities} <span className="text-xs font-medium text-emerald-200">Entiti</span>
              </div>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-300" /> Keahlian Berdaftar
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                {stats.totalMembers} <span className="text-xs font-medium text-emerald-200">Murid</span>
              </div>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" /> Laporan Mingguan
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                {stats.totalReports} <span className="text-xs font-medium text-emerald-200">/ {stats.totalEntities * 12} Minggu</span>
              </div>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-300" /> Purata Kehadiran
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                {stats.avgAtt}% <span className="text-xs font-medium text-emerald-200">({stats.totalPhotos} Foto Drive)</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Filter & View Controls */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <div className="bg-white/90 backdrop-blur rounded-2xl p-3.5 border border-stone-300/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Category Pills */}
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = selectedCat === cat.id;
              const count =
                cat.id === 'ALL'
                  ? books.length
                  : books.filter((b) => b.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCat(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#0b3b2e] text-amber-200 shadow-sm'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {cat.label} ({count})
                </button>
              );
            })}
          </div>

          {/* Search & Shelf Mode */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari unit, kod, penyelaras..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:ring-2 focus:ring-emerald-700 focus:outline-none"
              />
            </div>

            <div className="flex items-center bg-stone-100 p-1 rounded-xl border border-stone-200">
              <span className="text-[11px] font-bold text-stone-500 px-2 hidden sm:inline">
                Format:
              </span>
              <button
                type="button"
                onClick={() => setDownloadFormat('pdf')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  downloadFormat === 'pdf'
                    ? 'bg-red-700 text-white shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                .PDF
              </button>
              <button
                type="button"
                onClick={() => setDownloadFormat('epub')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  downloadFormat === 'epub'
                    ? 'bg-amber-400 text-stone-950 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                .EPUB
              </button>
            </div>

            <div className="flex items-center bg-stone-100 p-1 rounded-xl border border-stone-200">
              <button
                type="button"
                onClick={() => setShelfMode('cover')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  shelfMode === 'cover'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Kulit 3D
              </button>
              <button
                type="button"
                onClick={() => setShelfMode('spine')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  shelfMode === 'spine'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Library className="w-3.5 h-3.5" /> Tulang Buku
              </button>
            </div>
          </div>
        </div>

        {syncedAt && (
          <div className="mt-2.5 flex items-center justify-end text-[11px] text-stone-500">
            Segerak terakhir Google Sheet:{' '}
            <span className="font-semibold text-stone-700 ml-1">
              {new Date(syncedAt).toLocaleString('ms-MY')}
            </span>
          </div>
        )}
      </div>

      {/* Bookshelf Sections */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-12 pb-16">
        {groupedShelves.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-stone-300">
            <BookOpen className="w-10 h-10 text-stone-400 mx-auto mb-3" />
            <p className="font-bold text-stone-700">Tiada buku kokurikulum ditemui.</p>
            <p className="text-xs text-stone-500 mt-1">
              Cuba kata kunci carian lain atau tukar penapis kategori.
            </p>
          </div>
        ) : (
          groupedShelves.map((group) => (
            <section key={group.category} className="space-y-4">
              {/* Shelf Category Header */}
              <div className="flex items-center justify-between border-b-2 border-stone-300/80 pb-2">
                <div className="flex items-center gap-3">
                  <span className="w-3 h-7 rounded-full bg-emerald-800 inline-block" />
                  <div>
                    <h2 className="font-display-book text-2xl font-bold text-stone-900 tracking-wide">
                      {group.category}
                    </h2>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-stone-800 text-amber-200 text-xs font-bold">
                  {group.items.length} Buku
                </span>
              </div>

              {shelfMode === 'cover' ? (
                /* 3D Cover Bookshelf Grid with Wooden Plank */
                <div className="bg-gradient-to-b from-[#ebe2d2] to-[#dfd3be] rounded-2xl border border-stone-300/90 shadow-inner pt-8 px-5 sm:px-8 pb-0 overflow-hidden">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-6 gap-y-10 pb-8">
                    {group.items.map((book) => {
                      const photoCount = (book.weeklyReports || []).reduce(
                        (s, r) => s + (r.photos?.length || 0),
                        0
                      );
                      return (
                        <div key={book.code} className="flex flex-col group">
                          {/* Book Standing on Shelf */}
                          <div className="relative">
                            <div
                              onClick={() => onOpenBook(book.code)}
                              className="book-card-3d cursor-pointer relative"
                            >
                              <BookCoverArt book={book} size="shelf" />
                            </div>

                            {/* Quick Hover Actions Overlay */}
                            <div className="mt-2.5 flex items-center justify-between gap-1">
                              <button
                                type="button"
                                onClick={() => onOpenBook(book.code)}
                                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0b3b2e] hover:bg-[#072b21] text-white text-[11px] font-bold shadow-sm transition cursor-pointer"
                              >
                                <BookOpen className="w-3 h-3" /> Baca EPUB
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditCover(book.code)}
                                title="Edit Kulit Buku"
                                className="p-1.5 rounded-lg bg-white hover:bg-amber-50 border border-stone-300 text-stone-700 hover:text-amber-800 shadow-sm transition cursor-pointer"
                              >
                                <Palette className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={exportingCode === book.code}
                                onClick={async () => {
                                  setExportingCode(book.code);
                                  try {
                                    await downloadBookExport(book, downloadFormat);
                                  } finally {
                                    setExportingCode(null);
                                  }
                                }}
                                title={`Muat Turun Fail .${downloadFormat.toUpperCase()}`}
                                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[10.5px] font-extrabold shadow-sm transition cursor-pointer disabled:opacity-60 ${
                                  downloadFormat === 'pdf'
                                    ? 'bg-red-50 hover:bg-red-100 border-red-200 text-red-800'
                                    : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                                }`}
                              >
                                <Download className="w-3 h-3" />
                                {exportingCode === book.code ? '...' : downloadFormat.toUpperCase()}
                              </button>
                            </div>
                          </div>

                          {/* Book Info Below */}
                          <div className="mt-2 px-0.5">
                            <div className="text-xs font-bold text-stone-900 line-clamp-1">
                              {book.title}
                            </div>
                            <div className="flex items-center justify-between text-[10.5px] text-stone-600 mt-0.5">
                              <span>{book.completedWeeks}/12 Minggu</span>
                              <span>{book.avgAttendance}% Hadir</span>
                            </div>
                            {photoCount > 0 && (
                              <div className="text-[10px] text-emerald-800 font-semibold mt-0.5 flex items-center gap-1">
                                <Camera className="w-3 h-3" /> {photoCount} Foto Drive
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Wooden Shelf Lip */}
                  <div className="-mx-8 h-3 bookshelf-lip" />
                  <div className="-mx-8 h-5 bookshelf-plank" />
                </div>
              ) : (
                /* Library Spine View */
                <div className="bg-[#e6dccb] rounded-2xl border border-stone-300 shadow-inner pt-8 px-6 pb-0 overflow-hidden">
                  <div className="flex flex-wrap items-end gap-2.5 pb-0 min-h-[260px]">
                    {group.items.map((book) => {
                      const { spine, accent, textColor } = resolveCoverStyle(book.cover);
                      return (
                        <div
                          key={book.code}
                          onClick={() => onOpenBook(book.code)}
                          className="group relative w-14 sm:w-16 h-60 rounded-t-md cursor-pointer transition-all duration-300 hover:-translate-y-4 shadow-lg flex flex-col items-center justify-between py-3 px-1 border-x border-black/20"
                          style={{ backgroundColor: spine, color: textColor }}
                          title={`${book.title} — Klik untuk baca`}
                        >
                          <div
                            className="w-full h-1.5 rounded-full opacity-90"
                            style={{ backgroundColor: accent }}
                          />
                          <div
                            className="text-[11px] font-bold tracking-wider uppercase text-center leading-tight px-1"
                            style={{
                              writingMode: 'vertical-rl',
                              transform: 'rotate(180deg)',
                              maxHeight: '150px',
                              overflow: 'hidden',
                            }}
                          >
                            {book.title}
                          </div>
                          <div
                            className="text-[10px] font-extrabold px-1.5 py-0.5 rounded"
                            style={{ backgroundColor: accent, color: '#111827' }}
                          >
                            {book.code}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="-mx-6 h-3 bookshelf-lip" />
                  <div className="-mx-6 h-5 bookshelf-plank" />
                </div>
              )}
            </section>
          ))
        )}
      </main>
    </div>
  );
}
