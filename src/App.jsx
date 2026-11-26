import React, { useCallback, useEffect, useState } from 'react';
import BookshelfView from './components/BookshelfView';
import CoverEditorModal from './components/CoverEditorModal';
import EpubReaderModal from './components/EpubReaderModal';
import ReportEditorModal from './components/ReportEditorModal';
import DriveGalleryModal from './components/DriveGalleryModal';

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

  const [readerCode, setReaderCode] = useState(null);
  const [coverEditCode, setCoverEditCode] = useState(null);
  const [reportEditorState, setReportEditorState] = useState(null); // { code, minggu, tab }
  const [driveGalleryOpen, setDriveGalleryOpen] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  };

  const loadBooks = useCallback(async () => {
    try {
      const res = await fetch('/api/books');
      const data = await res.json();
      setBooks(data.books || []);
      setSyncedAt(data.syncedAt || null);
      if (data.spreadsheetId) setSpreadsheetId(data.spreadsheetId);
      if (data.driveFolderId) setDriveFolderId(data.driveFolderId);
    } catch (err) {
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
      const res = await fetch('/api/sync-sheets', { method: 'POST' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Gagal menyegerak Google Sheet.');
      setBooks(data.books || []);
      setSyncedAt(data.syncedAt || new Date().toISOString());
      showToast('Data 22 entiti berjaya disegerak daripada Google Sheet!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSyncing(false);
    }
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
