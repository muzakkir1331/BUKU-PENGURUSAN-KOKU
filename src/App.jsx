import React, { useCallback, useEffect, useState } from 'react';
import BookshelfView from './components/BookshelfView';
import CoverEditorModal from './components/CoverEditorModal';
import EpubReaderModal from './components/EpubReaderModal';
import ReportEditorModal from './components/ReportEditorModal';
import DriveGalleryModal from './components/DriveGalleryModal';
import {
  fetchBooksData,
  getGasUrl,
  isCloudMode,
  setStoredGasUrl,
  syncSheetsData,
} from './utils/apiClient';

export default function App() {
  const [books, setBooks] = useState([]);
  const [syncedAt, setSyncedAt] = useState(null);
  const [spreadsheetId, setSpreadsheetId] = useState(
    '1K9Qkq6cc4CYt9Sxvawu8Bc9al59gXN3UH-UHUN6KI0Y'
  );
  const [driveFolderId, setDriveFolderId] = useState(
    '11jW_ADry2VImcwvlCZiY3JXDf-enz2Lm'
  );
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState(null);
  const [needsCloudSetup, setNeedsCloudSetup] = useState(false);
  const [gasInput, setGasInput] = useState(() => getGasUrl());
  const [loadError, setLoadError] = useState('');

  const [readerCode, setReaderCode] = useState(null);
  const [coverEditCode, setCoverEditCode] = useState(null);
  const [reportEditorState, setReportEditorState] = useState(null); // { code, minggu, tab }
  const [driveGalleryOpen, setDriveGalleryOpen] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  };

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await fetchBooksData();
      setBooks(data.books || []);
      setSyncedAt(data.syncedAt || null);
      if (data.spreadsheetId) setSpreadsheetId(data.spreadsheetId);
      if (data.driveFolderId) setDriveFolderId(data.driveFolderId);
      setNeedsCloudSetup(false);
    } catch (err) {
      if (err.isNonJson && !isCloudMode()) {
        setNeedsCloudSetup(true);
      }
      setLoadError(err.message);
      showToast(`Gagal memuatkan data buku: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const handleSyncSheets = async () => {
    setSyncing(true);
    try {
      const data = await syncSheetsData();
      setBooks(data.books || []);
      setSyncedAt(data.syncedAt || new Date().toISOString());
      showToast('Data 22 entiti berjaya disegerak daripada Google Sheet!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveGasUrl = (e) => {
    e.preventDefault();
    if (!gasInput.trim()) return;
    setStoredGasUrl(gasInput.trim());
    loadBooks();
  };

  const handleCoverSaved = (code, updatedCover) => {
    setBooks((prev) =>
      prev.map((b) => (b.code === code ? { ...b, cover: updatedCover } : b))
    );
    showToast(`Kulit buku ${code} berjaya dikemaskini.`);
  };

  const handleReportSaved = (code, minggu, updatedReport) => {
    setBooks((prev) =>
      prev.map((b) => {
        if (b.code !== code) return b;
        const nextReports = (b.weeklyReports || []).map((r) =>
          r.minggu === minggu ? { ...updatedReport, photos: r.photos } : r
        );
        return { ...b, weeklyReports: nextReports };
      })
    );
  };

  const handlePhotosUpdated = (code, minggu, photos) => {
    setBooks((prev) =>
      prev.map((b) => {
        if (b.code !== code) return b;
        const nextReports = (b.weeklyReports || []).map((r) =>
          r.minggu === minggu ? { ...r, photos } : r
        );
        return { ...b, weeklyReports: nextReports };
      })
    );
  };

  const activeReaderBook = books.find((b) => b.code === readerCode) || null;
  const activeCoverBook = books.find((b) => b.code === coverEditCode) || null;
  const activeReportBook =
    books.find((b) => b.code === reportEditorState?.code) || null;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3ECE1] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-emerald-800 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold text-stone-700">
            Memuatkan Rak Buku Kokurikulum Digital...
          </p>
        </div>
      </div>
    );
  }

  if (needsCloudSetup && books.length === 0) {
    return (
      <div className="min-h-screen bg-[#F3ECE1] flex items-center justify-center p-4">
        <form
          onSubmit={handleSaveGasUrl}
          className="bg-white border border-stone-300 rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4"
        >
          <div className="text-xs font-bold uppercase tracking-widest text-emerald-800">
            Mod Awan Vercel + Google Apps Script
          </div>
          <h1 className="text-xl font-bold text-stone-900">
            Sambungkan Backend Google Apps Script
          </h1>
          <p className="text-xs text-stone-600 leading-relaxed">
            Pelayan API setempat tidak dikesan pada hos ini. Untuk menyambung terus ke Google Sheet dan Google Drive, tampal URL <strong>Web App (`/exec`)</strong> daripada <code>gas/Code.gs</code> atau tetapkan <code>VITE_GAS_URL</code> dalam Environment Variables Vercel.
          </p>
          {loadError && (
            <div className="text-[11px] bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 rounded-lg">
              {loadError}
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              URL Web App Google Apps Script
            </label>
            <input
              type="url"
              required
              placeholder="https://script.google.com/macros/s/.../exec"
              value={gasInput}
              onChange={(e) => setGasInput(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={loadBooks}
              className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              Cuba Semula
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
            >
              Simpan &amp; Muat Data
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <>
      <BookshelfView
        books={books}
        syncedAt={syncedAt}
        spreadsheetId={spreadsheetId}
        driveFolderId={driveFolderId}
        syncing={syncing}
        onSyncSheets={handleSyncSheets}
        onOpenBook={(code) => setReaderCode(code)}
        onEditCover={(code) => setCoverEditCode(code)}
        onOpenDriveGallery={() => setDriveGalleryOpen(true)}
      />

      {activeReaderBook && (
        <EpubReaderModal
          book={activeReaderBook}
          onClose={() => setReaderCode(null)}
          onEditCover={() => setCoverEditCode(activeReaderBook.code)}
          onEditReport={(minggu, tab = 'details') =>
            setReportEditorState({ code: activeReaderBook.code, minggu, tab })
          }
        />
      )}

      {activeCoverBook && (
        <CoverEditorModal
          book={activeCoverBook}
          onClose={() => setCoverEditCode(null)}
          onSave={handleCoverSaved}
        />
      )}

      {activeReportBook && reportEditorState && (
        <ReportEditorModal
          book={activeReportBook}
          initialMinggu={reportEditorState.minggu}
          initialTab={reportEditorState.tab}
          onClose={() => setReportEditorState(null)}
          onReportSaved={handleReportSaved}
          onPhotosUpdated={handlePhotosUpdated}
        />
      )}

      {driveGalleryOpen && (
        <DriveGalleryModal
          books={books}
          driveFolderId={driveFolderId}
          onClose={() => setDriveGalleryOpen(false)}
          onAttached={loadBooks}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] px-4 py-3 rounded-xl shadow-xl text-xs sm:text-sm font-bold border ${
            toast.type === 'error'
              ? 'bg-red-900 text-red-50 border-red-700'
              : 'bg-emerald-900 text-amber-100 border-emerald-700'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </>
  );
}
