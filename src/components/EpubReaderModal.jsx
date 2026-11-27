import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Menu,
  BookOpen,
  Columns2,
  FileText,
  Download,
  Printer,
  Palette,
  Edit3,
  Camera,
  ZoomIn,
  ZoomOut,
  Users,
  Calendar,
  Award,
} from 'lucide-react';
import BookCoverArt from './BookCoverArt';
import { downloadBookExport } from '../utils/clientExporters';

function buildBookPages(book) {
  const pages = [
    { id: 'cover', label: 'Kulit Buku', group: 'Pengenalan', type: 'cover' },
    { id: 'info', label: 'Maklumat Unit & Statistik', group: 'Pengenalan', type: 'info' },
    { id: 'guru-ajk', label: 'Guru Penasihat & AJK', group: 'Organisasi', type: 'guru-ajk' },
    { id: 'ahli', label: 'Senarai Ahli Berdaftar', group: 'Organisasi', type: 'ahli' },
    { id: 'rancangan', label: 'Rancangan Aktiviti Tahunan', group: 'Perancangan', type: 'rancangan' },
  ];

  for (const rep of book.weeklyReports || []) {
    pages.push({
      id: `m${rep.minggu}-kegiatan`,
      label: `M${rep.minggu}: Laporan Kegiatan`,
      subLabel: rep.namaAktiviti,
      group: `Minggu ${rep.minggu}`,
      type: 'laporan-kegiatan',
      minggu: rep.minggu,
    });
    pages.push({
      id: `m${rep.minggu}-gambar`,
      label: `M${rep.minggu}: Laporan Bergambar (${rep.photos?.length || 0})`,
      group: `Minggu ${rep.minggu}`,
      type: 'laporan-bergambar',
      minggu: rep.minggu,
    });
  }

  return pages;
}

export default function EpubReaderModal({
  book,
  onClose,
  onEditCover,
  onEditReport,
}) {
  const pages = useMemo(() => buildBookPages(book), [book]);
  const [pageIdx, setPageIdx] = useState(0);
  const [spreadMode, setSpreadMode] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [tocOpen, setTocOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );
  const [zoom, setZoom] = useState(100);
  const [exportingFmt, setExportingFmt] = useState(null);

  const step = spreadMode ? 2 : 1;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') {
        setPageIdx((i) => Math.min(pages.length - 1, i + step));
      } else if (e.key === 'ArrowLeft') {
        setPageIdx((i) => Math.max(0, i - step));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pages.length, step]);

  const currentPages = useMemo(() => {
    if (!spreadMode) return [pages[pageIdx]].filter(Boolean);
    // Keep cover standalone on first view if pageIdx === 0, or show pairs cleanly
    if (pageIdx === 0) return [pages[0]];
    const aligned = pageIdx % 2 === 1 ? pageIdx : pageIdx - 1;
    return [pages[aligned], pages[aligned + 1]].filter(Boolean);
  }, [pages, pageIdx, spreadMode]);

  const goNext = () => {
    if (!spreadMode) {
      setPageIdx((i) => Math.min(pages.length - 1, i + 1));
      return;
    }
    if (pageIdx === 0) {
      setPageIdx(1);
    } else {
      const aligned = pageIdx % 2 === 1 ? pageIdx : pageIdx - 1;
      if (aligned + 2 < pages.length) setPageIdx(aligned + 2);
    }
  };

  const goPrev = () => {
    if (!spreadMode) {
      setPageIdx((i) => Math.max(0, i - 1));
      return;
    }
    if (pageIdx <= 1) {
      setPageIdx(0);
    } else {
      const aligned = pageIdx % 2 === 1 ? pageIdx : pageIdx - 1;
      setPageIdx(Math.max(0, aligned - 2));
    }
  };

  const renderPageContent = (page, num) => {
    if (!page) return null;

    if (page.type === 'cover') {
      return (
        <div className="h-full flex flex-col justify-between p-4 sm:p-6">
          <div className="flex-1">
            <BookCoverArt book={book} size="reader" />
          </div>
        </div>
      );
    }

    if (page.type === 'info') {
      return (
        <div className="p-7 sm:p-9 space-y-6 font-serif-book text-stone-900">
          <div className="text-center border-b-2 border-stone-800 pb-4">
            <div className="text-xs font-bold tracking-[0.2em] uppercase text-emerald-900 font-sans">
              SABK SMA AL-HASANAH • PELAPORAN KOKURIKULUM 2026
            </div>
            <h2 className="text-2xl font-bold mt-1 font-sans">{book.title}</h2>
            {book.motoUnit && (
              <p className="text-sm italic text-stone-600 mt-1">“{book.motoUnit}”</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 font-sans text-xs">
            <div className="p-3 bg-stone-50 border border-stone-300 rounded-lg">
              <div className="text-stone-500 uppercase font-semibold">Kod &amp; ID Unit</div>
              <div className="text-sm font-bold text-stone-900 mt-0.5">
                {book.code} ({book.id})
              </div>
            </div>
            <div className="p-3 bg-stone-50 border border-stone-300 rounded-lg">
              <div className="text-stone-500 uppercase font-semibold">Kategori</div>
              <div className="text-sm font-bold text-stone-900 mt-0.5">{book.category}</div>
            </div>
            <div className="p-3 bg-stone-50 border border-stone-300 rounded-lg col-span-2">
              <div className="text-stone-500 uppercase font-semibold">Penyelaras Unit</div>
              <div className="text-sm font-bold text-stone-900 mt-0.5">{book.penyelaras}</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 font-sans text-center">
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <Users className="w-4 h-4 text-emerald-800 mx-auto mb-1" />
              <div className="text-lg font-extrabold text-emerald-950">{book.totalMembers}</div>
              <div className="text-[11px] text-emerald-800">Ahli Berdaftar</div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <Calendar className="w-4 h-4 text-amber-800 mx-auto mb-1" />
              <div className="text-lg font-extrabold text-amber-950">{book.completedWeeks}/12</div>
              <div className="text-[11px] text-amber-800">Minggu Lengkap</div>
            </div>
            <div className="p-3 rounded-lg bg-sky-50 border border-sky-200">
              <Award className="w-4 h-4 text-sky-800 mx-auto mb-1" />
              <div className="text-lg font-extrabold text-sky-950">{book.avgAttendance}%</div>
              <div className="text-[11px] text-sky-800">Purata Kehadiran</div>
            </div>
          </div>

          {/* Weekly Attendance Bar Summary */}
          <div className="font-sans">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 mb-2">
              Rekod Kehadiran Mingguan (Minggu 1 – 12)
            </h3>
            <div className="space-y-1.5">
              {(book.weeklyReports || []).map((r) => {
                const pct = Math.min(100, parseFloat(r.peratusKehadiran) || 0);
                return (
                  <div key={r.minggu} className="flex items-center gap-2 text-[11px]">
                    <span className="w-9 font-bold text-stone-700">M{r.minggu}</span>
                    <div className="flex-1 h-2.5 bg-stone-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-700 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-16 text-right font-semibold text-stone-700">
                      {r.jumlahHadir}/{r.jumlahAhli} ({r.peratusKehadiran}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (page.type === 'guru-ajk') {
      return (
        <div className="p-6 sm:p-8 space-y-5 text-stone-900">
          {/* Official GURU_AJK.pdf layout */}
          <div>
            <h2 className="text-center font-bold text-sm sm:text-base uppercase tracking-wide mb-2">
              SENARAI NAMA GURU PENASIHAT DAN AHLI JAWATANKUASA
            </h2>
            <table className="w-full border-collapse border border-stone-900 text-[11px]">
              <thead>
                <tr className="bg-stone-900 text-white">
                  <th className="border border-stone-800 px-1.5 py-1.5 w-8 text-center">BIL</th>
                  <th className="border border-stone-800 px-2 py-1.5 text-left">NAMA GURU PENASIHAT</th>
                  <th className="border border-stone-800 px-2 py-1.5 w-24 text-left">K/P</th>
                  <th className="border border-stone-800 px-2 py-1.5 text-left">ALAMAT RUMAH</th>
                  <th className="border border-stone-800 px-2 py-1.5 w-24 text-left">NO. TEL</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: Math.max(5, book.advisors?.length || 0) }).map((_, i) => {
                  const a = book.advisors?.[i];
                  return (
                    <tr key={i} className="even:bg-stone-50/70">
                      <td className="border border-stone-700 px-1.5 py-1 text-center font-semibold">
                        {i + 1}
                      </td>
                      <td className="border border-stone-700 px-2 py-1 font-medium">
                        {a?.nama || ''}
                      </td>
                      <td className="border border-stone-700 px-2 py-1">{a?.kp || ''}</td>
                      <td className="border border-stone-700 px-2 py-1">{a?.alamat || ''}</td>
                      <td className="border border-stone-700 px-2 py-1">{a?.tel || ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="text-center font-bold text-sm uppercase tracking-wide mb-2">
              AHLI JAWATANKUASA
            </h3>
            <table className="w-full border-collapse border border-stone-900 text-[10.5px]">
              <thead>
                <tr className="bg-stone-900 text-white">
                  <th className="border border-stone-800 px-1 py-1.5 w-7 text-center">BIL</th>
                  <th className="border border-stone-800 px-1.5 py-1.5 text-left">JAWATAN</th>
                  <th className="border border-stone-800 px-1.5 py-1.5 text-left">NAMA</th>
                  <th className="border border-stone-800 px-1.5 py-1.5 text-left">KP</th>
                  <th className="border border-stone-800 px-1.5 py-1.5 text-left">TING</th>
                  <th className="border border-stone-800 px-1.5 py-1.5 text-left">ALAMAT &amp; NO. TEL</th>
                </tr>
              </thead>
              <tbody>
                {(book.ajk || []).map((a, i) => (
                  <tr key={i} className="even:bg-stone-50/70">
                    <td className="border border-stone-700 px-1 py-1 text-center">{a.bil || i + 1}</td>
                    <td className="border border-stone-700 px-1.5 py-1 font-semibold">{a.jawatan}</td>
                    <td className="border border-stone-700 px-1.5 py-1">{a.nama}</td>
                    <td className="border border-stone-700 px-1.5 py-1 whitespace-nowrap">{a.kp}</td>
                    <td className="border border-stone-700 px-1.5 py-1 whitespace-nowrap">{a.ting}</td>
                    <td className="border border-stone-700 px-1.5 py-1">{a.alamatTel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (page.type === 'ahli') {
      return (
        <div className="p-6 sm:p-8 space-y-4 text-stone-900">
          <div className="text-center">
            <h2 className="font-bold text-sm sm:text-base uppercase tracking-wide">
              SENARAI NAMA AHLI BERDAFTAR
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">
              {book.title} • Jumlah Ahli: {book.totalMembers} orang
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-stone-800 text-[11px]">
              <thead>
                <tr className="bg-stone-900 text-white">
                  <th className="border border-stone-800 px-2 py-1.5 w-10 text-center">BIL</th>
                  <th className="border border-stone-800 px-2 py-1.5 text-left">NAMA PENUH AHLI</th>
                  <th className="border border-stone-800 px-2 py-1.5 w-28 text-left">KELAS</th>
                </tr>
              </thead>
              <tbody>
                {(book.members || []).map((m, idx) => (
                  <tr key={idx} className="even:bg-stone-50/70">
                    <td className="border border-stone-400 px-2 py-1 text-center">{m.bil}</td>
                    <td className="border border-stone-400 px-2 py-1">{m.nama}</td>
                    <td className="border border-stone-400 px-2 py-1 font-medium">{m.kelas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (page.type === 'rancangan') {
      return (
        <div className="p-6 sm:p-8 space-y-4 text-stone-900">
          <h2 className="text-center font-bold text-sm sm:text-base uppercase tracking-wide">
            RANCANGAN AKTIVITI TAHUNAN
          </h2>
          <table className="w-full border-collapse border border-stone-900 text-[11px]">
            <thead>
              <tr className="bg-stone-900 text-white">
                <th className="border border-stone-800 px-1.5 py-2 w-8 text-center">BIL</th>
                <th className="border border-stone-800 px-2 py-2 w-24 text-left">TARIKH</th>
                <th className="border border-stone-800 px-2 py-2 text-left">AKTIVITI</th>
                <th className="border border-stone-800 px-2 py-2 w-32 text-left">TINDAKAN</th>
                <th className="border border-stone-800 px-2 py-2 w-32 text-left">CATATAN</th>
              </tr>
            </thead>
            <tbody>
              {(book.rancanganTahunan || []).map((r, idx) => (
                <tr key={idx} className="even:bg-stone-50/70">
                  <td className="border border-stone-700 px-1.5 py-1.5 text-center font-semibold">
                    {r.bil}
                  </td>
                  <td className="border border-stone-700 px-2 py-1.5 whitespace-nowrap">{r.tarikh}</td>
                  <td className="border border-stone-700 px-2 py-1.5 font-medium">{r.aktiviti}</td>
                  <td className="border border-stone-700 px-2 py-1.5">{r.tindakan}</td>
                  <td className="border border-stone-700 px-2 py-1.5">{r.catatan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    if (page.type === 'laporan-kegiatan') {
      const rep = (book.weeklyReports || []).find((r) => r.minggu === page.minggu);
      if (!rep) return null;
      return (
        <div className="p-6 sm:p-7 text-stone-900 flex flex-col justify-between min-h-[700px]">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-900 text-amber-200">
                Minggu {rep.minggu}
              </span>
              <h2 className="text-center font-bold text-sm sm:text-base uppercase tracking-wide">
                LAPORAN KEGIATAN
              </h2>
              <button
                type="button"
                onClick={() => onEditReport(rep.minggu, 'details')}
                className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-stone-100 hover:bg-amber-100 border border-stone-300 text-[11px] font-semibold text-stone-800 transition cursor-pointer"
              >
                <Edit3 className="w-3 h-3" /> Edit
              </button>
            </div>

            {/* Official TEMPLATE_LAPORAN.pdf Page 1 Table */}
            <table className="w-full border-collapse border-2 border-stone-800 text-[11.5px]">
              <tbody>
                <tr>
                  <td className="border border-stone-700 px-2.5 py-2 font-bold bg-stone-50 w-28 uppercase">
                    NAMA AKTIVITI
                  </td>
                  <td colSpan={4} className="border border-stone-700 px-2.5 py-2 font-bold text-stone-900">
                    {rep.namaAktiviti}
                  </td>
                </tr>

                {/* Metadata + Kehadiran + Guru Bertugas 3-column block */}
                <tr>
                  <td className="border border-stone-700 px-2 py-1 font-semibold bg-stone-50">
                    Tarikh
                  </td>
                  <td className="border border-stone-700 px-2 py-1 w-32">{rep.tarikh}</td>
                  <td
                    colSpan={2}
                    className="border border-stone-700 px-2 py-1 font-bold text-center bg-stone-50"
                  >
                    KEHADIRAN
                  </td>
                  <td
                    rowSpan={4}
                    className="border border-stone-700 px-2.5 py-1.5 align-top w-52"
                  >
                    <div className="font-bold text-[10.5px] uppercase mb-1 border-b border-stone-300 pb-0.5">
                      GURU-GURU YANG BERTUGAS
                    </div>
                    <ol className="space-y-1 text-[10.5px]">
                      {[0, 1, 2].map((idx) => (
                        <li key={idx} className="border-b border-dotted border-stone-300 pb-0.5">
                          {idx + 1}. {rep.guruBertugas?.[idx] || '____________________'}
                        </li>
                      ))}
                    </ol>
                  </td>
                </tr>
                <tr>
                  <td className="border border-stone-700 px-2 py-1 font-semibold bg-stone-50">Hari</td>
                  <td className="border border-stone-700 px-2 py-1">{rep.hari}</td>
                  <td className="border border-stone-700 px-2 py-1 text-[10.5px]">Jumlah ahli terlibat</td>
                  <td className="border border-stone-700 px-2 py-1 text-center font-semibold w-14">
                    {rep.jumlahAhli}
                  </td>
                </tr>
                <tr>
                  <td className="border border-stone-700 px-2 py-1 font-semibold bg-stone-50">Masa</td>
                  <td className="border border-stone-700 px-2 py-1">{rep.masa}</td>
                  <td className="border border-stone-700 px-2 py-1 text-[10.5px]">Jumlah hadir</td>
                  <td className="border border-stone-700 px-2 py-1 text-center font-semibold">
                    {rep.jumlahHadir}
                  </td>
                </tr>
                <tr>
                  <td className="border border-stone-700 px-2 py-1 font-semibold bg-stone-50">Tempat</td>
                  <td className="border border-stone-700 px-2 py-1">{rep.tempat}</td>
                  <td className="border border-stone-700 px-2 py-1 text-[10.5px]">% Kehadiran</td>
                  <td className="border border-stone-700 px-2 py-1 text-center font-bold text-emerald-900">
                    {rep.peratusKehadiran}%
                  </td>
                </tr>

                {/* Laporan Kegiatan Lined Section */}
                <tr>
                  <td className="border border-stone-700 px-2.5 py-3 font-bold bg-stone-50 align-middle">
                    LAPORAN KEGIATAN
                  </td>
                  <td colSpan={4} className="border border-stone-700 p-0 align-top">
                    <div className="laporan-lined-paper min-h-[252px] px-3 py-0.5 text-[11.5px]">
                      {(rep.laporanKegiatan || []).map((item, idx) => (
                        <div key={idx} className="leading-[28px]">
                          <span className="font-semibold">{idx + 1}.</span> {item}
                        </div>
                      ))}
                    </div>
                  </td>
                </tr>

                {/* Masalah-Masalah */}
                <tr>
                  <td className="border border-stone-700 px-2.5 py-2.5 font-bold bg-stone-50 align-middle">
                    MASALAH-MASALAH
                  </td>
                  <td colSpan={4} className="border border-stone-700 p-0 align-top">
                    <div className="laporan-lined-paper min-h-[84px] px-3 py-0.5 text-[11.5px]">
                      <div className="leading-[28px]">{rep.masalah || '-'}</div>
                    </div>
                  </td>
                </tr>

                {/* Ulasan Guru Pembimbing */}
                <tr>
                  <td className="border border-stone-700 px-2.5 py-2.5 font-bold bg-stone-50 align-middle">
                    ULASAN GURU PEMBIMBING
                  </td>
                  <td colSpan={4} className="border border-stone-700 p-0 align-top">
                    <div className="laporan-lined-paper min-h-[84px] px-3 py-0.5 text-[11.5px]">
                      <div className="leading-[28px]">{rep.ulasan || '-'}</div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Signature Footer */}
          <div className="grid grid-cols-3 gap-4 pt-8 pb-2 text-[11px] text-center">
            <div className="text-left self-end">
              Tarikh : <span className="border-b border-stone-700 px-2 pb-0.5">{rep.tarikhSign || '____________'}</span>
            </div>
            <div>
              <div className="border-b border-stone-800 h-7 mb-1 font-serif-book italic text-stone-700 flex items-end justify-center text-[10px]">
                {rep.namaGuruSign}
              </div>
              <div className="font-semibold">(Guru Penasihat)</div>
            </div>
            <div>
              <div className="border-b border-stone-800 h-7 mb-1 font-serif-book italic text-stone-700 flex items-end justify-center text-[10px]">
                {rep.namaSuSign}
              </div>
              <div className="font-semibold">(Setiausaha)</div>
            </div>
          </div>
        </div>
      );
    }

    if (page.type === 'laporan-bergambar') {
      const rep = (book.weeklyReports || []).find((r) => r.minggu === page.minggu);
      if (!rep) return null;
      const photos = rep.photos || [];
      return (
        <div className="p-6 sm:p-7 text-stone-900 flex flex-col min-h-[700px]">
          {/* Official TEMPLATE_LAPORAN.pdf Page 2 Double Border Frame */}
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-stone-200 text-stone-700">
              Minggu {rep.minggu}
            </span>
            <h2 className="text-center font-bold text-sm sm:text-base uppercase tracking-wide">
              LAPORAN BERGAMBAR
            </h2>
            <button
              type="button"
              onClick={() => onEditReport(rep.minggu, 'photos')}
              className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-800 hover:bg-emerald-900 text-white text-[11px] font-semibold transition cursor-pointer"
            >
              <Camera className="w-3 h-3" /> Urus Gambar
            </button>
          </div>

          <div className="flex-1 border-4 border-double border-stone-800 p-4 flex flex-col">
            <div className="text-center border-b border-stone-300 pb-2 mb-4">
              <div className="text-xs font-bold text-stone-900">{rep.namaAktiviti}</div>
              <div className="text-[11px] text-stone-500">
                {rep.tarikh} • {rep.tempat}
              </div>
            </div>

            {photos.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 border-2 border-dashed border-stone-300 rounded-xl bg-stone-50/60">
                <Camera className="w-10 h-10 text-stone-400 mb-2" />
                <p className="text-sm font-bold text-stone-700">
                  Belum ada gambar aktiviti untuk Minggu {rep.minggu}
                </p>
                <p className="text-xs text-stone-500 mt-1 max-w-xs">
                  Muat naik gambar ke folder Google Drive <code>GAMBAR_LAPORAN_2026</code> atau pilih gambar sedia ada untuk dimasukkan ke dalam laporan ini.
                </p>
                <button
                  type="button"
                  onClick={() => onEditReport(rep.minggu, 'photos')}
                  className="no-print mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow-sm transition cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Muat Naik / Pilih Gambar Drive
                </button>
              </div>
            ) : (
              <div
                className={`grid gap-4 my-auto ${
                  photos.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {photos.map((ph, idx) => (
                  <figure
                    key={`${ph.fileId}-${idx}`}
                    className="border border-stone-300 rounded-lg overflow-hidden bg-white shadow-sm flex flex-col"
                  >
                    <div className="bg-stone-100 overflow-hidden flex items-center justify-center max-h-64">
                      <img
                        src={ph.url}
                        alt={ph.caption || ph.name || `Foto ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <figcaption className="px-2.5 py-2 text-[11px] text-stone-700 text-center italic bg-stone-50 border-t border-stone-200">
                      {ph.caption || ph.name}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </div>

          <div className="text-center text-[10px] text-stone-500 mt-2">
            Halaman {num} • Buku Pelaporan {book.code} (2026)
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="fixed inset-0 z-40 bg-stone-950/90 flex flex-col">
      {/* Top Reader Toolbar */}
      <div className="no-print bg-stone-900 text-stone-100 border-b border-stone-800 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Rak Buku
          </button>
          <button
            type="button"
            onClick={() => setTocOpen((o) => !o)}
            className={`p-2 rounded-lg transition cursor-pointer ${
              tocOpen ? 'bg-emerald-800 text-amber-200' : 'bg-stone-800 hover:bg-stone-700'
            }`}
            title="Isi Kandungan"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-white truncate">
              {book.cover?.title || book.title}
            </div>
            <div className="text-[10px] text-stone-400">
              {book.code} • Halaman {pageIdx + 1} daripada {pages.length}
            </div>
          </div>
        </div>

        {/* Center/Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden md:flex items-center bg-stone-800 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setSpreadMode(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                spreadMode ? 'bg-stone-700 text-white' : 'text-stone-400'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" /> 2 Halaman
            </button>
            <button
              type="button"
              onClick={() => setSpreadMode(false)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                !spreadMode ? 'bg-stone-700 text-white' : 'text-stone-400'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> 1 Halaman
            </button>
          </div>

          <div className="hidden sm:flex items-center bg-stone-800 rounded-lg px-1.5 py-1 gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(75, z - 10))}
              className="p-1 hover:text-amber-300 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono w-9 text-center">{zoom}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(130, z + 10))}
              className="p-1 hover:text-amber-300 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onEditCover}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-amber-200 transition cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Edit Kulit</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const activeMinggu = currentPages.find((p) => p?.minggu)?.minggu || 1;
              onEditReport(activeMinggu, 'details');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold text-white transition cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Edit Laporan</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Cetak
          </button>

          <button
            type="button"
            disabled={Boolean(exportingFmt)}
            onClick={async () => {
              setExportingFmt('epub');
              try {
                await downloadBookExport(book, 'epub');
              } finally {
                setExportingFmt(null);
              }
            }}
            title="Muat Turun Fail .EPUB"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-bold transition cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportingFmt === 'epub' ? 'Menjana...' : '.EPUB'}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(exportingFmt)}
            onClick={async () => {
              setExportingFmt('pdf');
              try {
                await downloadBookExport(book, 'pdf');
              } finally {
                setExportingFmt(null);
              }
            }}
            title="Muat Turun Fail .PDF Penuh"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportingFmt === 'pdf' ? 'Menjana...' : '.PDF'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Reader Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Table of Contents Sidebar */}
        {tocOpen && (
          <aside className="no-print w-64 sm:w-72 bg-stone-900 border-r border-stone-800 text-stone-200 overflow-y-auto p-3 space-y-1 shrink-0">
            <div className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" /> Isi Kandungan EPUB
            </div>
            {pages.map((p, idx) => {
              const isActive = currentPages.some((cp) => cp?.id === p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPageIdx(idx)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition cursor-pointer ${
                    isActive
                      ? 'bg-emerald-800/80 text-white font-bold border border-emerald-600'
                      : 'text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  <div className="truncate">{p.label}</div>
                  {p.subLabel && (
                    <div className="text-[10px] text-stone-400 truncate mt-0.5">{p.subLabel}</div>
                  )}
                </button>
              );
            })}
          </aside>
        )}

        {/* Book Canvas */}
        <div className="flex-1 overflow-auto bg-[#2a2520] relative flex flex-col items-center py-6 px-3 sm:px-8">
          <div
            className="transition-transform origin-top"
            style={{
              transform: `scale(${zoom / 100})`,
              width: spreadMode && currentPages.length > 1 ? '1080px' : '560px',
              maxWidth: '100%',
            }}
          >
            <div
              className={`grid gap-1 ${
                spreadMode && currentPages.length > 1
                  ? 'grid-cols-1 lg:grid-cols-2'
                  : 'grid-cols-1'
              }`}
            >
              {currentPages.map((p, idx) => {
                const absNum = pages.findIndex((x) => x.id === p.id) + 1;
                return (
                  <div
                    key={p.id}
                    className="epub-page-sheet print-only-page rounded-sm min-h-[720px] relative overflow-x-auto"
                  >
                    {renderPageContent(p, absNum)}
                    {p.type !== 'cover' && p.type !== 'laporan-bergambar' && (
                      <div className="text-center text-[10px] text-stone-400 pb-3">
                        Halaman {absNum} • {book.code}
                      </div>
                    )}
                    {/* Center gutter shadow when in 2-page spread */}
                    {spreadMode && currentPages.length > 1 && idx === 0 && (
                      <div className="hidden lg:block absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-black/10 to-transparent pointer-events-none" />
                    )}
                    {spreadMode && currentPages.length > 1 && idx === 1 && (
                      <div className="hidden lg:block absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-black/10 to-transparent pointer-events-none" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated Non-overlapping Bottom Navigation Footer */}
      <div className="no-print bg-stone-900 border-t border-stone-800 px-4 py-2 flex items-center justify-center gap-3 text-stone-100">
        <button
          type="button"
          onClick={goPrev}
          disabled={pageIdx === 0}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold disabled:opacity-35 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" /> Sebelumnya
        </button>
        <span className="text-xs font-semibold px-2 text-amber-200 truncate max-w-md">
          {currentPages.map((p) => p.label).join('  |  ')}
        </span>
        <button
          type="button"
          onClick={goNext}
          disabled={
            spreadMode
              ? currentPages.some((p) => p.id === pages[pages.length - 1]?.id)
              : pageIdx >= pages.length - 1
          }
          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold disabled:opacity-35 cursor-pointer"
        >
          Seterusnya <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
