import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import {
  fetchDriveImageDataUri,
  fetchUrlAsDataUri,
  isCloudMode,
} from './apiClient';

function hexToRgb(hex, fallback = [6, 78, 59]) {
  const clean = String(hex || '').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return fallback;
}

function cleanPdfText(str) {
  return String(str ?? '')
    .replace(/•/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function resolveAllBookImages(book) {
  const imageMap = new Map();
  const tasks = [];

  const bgUrl = book.cover?.backgroundImage;
  if (bgUrl) {
    const driveMatch = /\/d\/([a-zA-Z0-9_-]+)/.exec(bgUrl);
    tasks.push(
      (driveMatch ? fetchDriveImageDataUri(driveMatch[1]) : fetchUrlAsDataUri(bgUrl)).then(
        (dataUri) => {
          if (dataUri) imageMap.set('__cover_bg__', dataUri);
        }
      )
    );
  }

  for (const rep of book.weeklyReports || []) {
    for (const ph of rep.photos || []) {
      if (!ph.fileId || imageMap.has(ph.fileId)) continue;
      imageMap.set(ph.fileId, null);
      tasks.push(
        fetchDriveImageDataUri(ph.fileId).then((dataUri) => {
          if (dataUri) imageMap.set(ph.fileId, dataUri);
        })
      );
    }
  }

  await Promise.all(tasks);
  return imageMap;
}

function parseDataUriMeta(dataUri) {
  const m = /^data:([^;]+);base64,(.+)$/.exec(dataUri || '');
  if (!m) return null;
  const mime = m[1];
  const base64 = m[2];
  const ext = mime.includes('png') ? 'png' : 'jpg';
  const format = mime.includes('png') ? 'PNG' : 'JPEG';
  return { mime, base64, ext, format };
}

async function buildClientPdfBlob(book) {
  const images = await resolveAllBookImages(book);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const cover = book.cover || {};
  const spineRgb = hexToRgb(cover.spineColor, [6, 78, 59]);
  const accentRgb = hexToRgb(cover.accentColor, [234, 179, 8]);
  const textRgb = hexToRgb(cover.textColor, [255, 255, 255]);

  // 1. Cover
  doc.setFillColor(...spineRgb);
  doc.rect(0, 0, pageW, pageH, 'F');

  const coverBgUri = images.get('__cover_bg__');
  if (coverBgUri) {
    const meta = parseDataUriMeta(coverBgUri);
    if (meta) {
      try {
        doc.saveGraphicsState();
        doc.setGState(new doc.GState({ opacity: 0.25 }));
        doc.addImage(coverBgUri, meta.format, 14, 14, pageW - 28, pageH - 28, undefined, 'FAST');
        doc.restoreGraphicsState();
      } catch {
        // ignore
      }
    }
  }

  doc.setFillColor(0, 0, 0);
  doc.rect(0, 0, 10, pageH, 'F');
  doc.setDrawColor(...accentRgb);
  doc.setLineWidth(1.2);
  doc.rect(18, 14, pageW - 30, pageH - 28);
  doc.setLineWidth(0.4);
  doc.rect(20.5, 16.5, pageW - 35, pageH - 33);

  doc.setTextColor(...accentRgb);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(cleanPdfText(cover.schoolName || 'SABK SMA AL-HASANAH'), pageW / 2 + 3, 46, {
    align: 'center',
  });

  doc.setFontSize(10);
  doc.setTextColor(...textRgb);
  doc.text(cleanPdfText(cover.category || book.category || ''), pageW / 2 + 3, 56, {
    align: 'center',
  });

  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  const titleLines = doc.splitTextToSize(cleanPdfText(cover.title || book.title), 145);
  doc.text(titleLines, pageW / 2 + 3, 118, { align: 'center' });

  const afterTitleY = 118 + titleLines.length * 11 + 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text(
    cleanPdfText(cover.subtitle || 'Buku Pelaporan Kokurikulum Digital 2026'),
    pageW / 2 + 3,
    afterTitleY,
    { align: 'center' }
  );

  const moto = cover.motoUnit ?? book.motoUnit;
  if (moto) {
    doc.setDrawColor(...accentRgb);
    doc.line(55, afterTitleY + 12, pageW - 49, afterTitleY + 12);
    doc.setFont('times', 'italic');
    doc.setFontSize(12);
    doc.setTextColor(...accentRgb);
    doc.text(cleanPdfText(`"${moto}"`), pageW / 2 + 3, afterTitleY + 21, { align: 'center' });
    doc.line(55, afterTitleY + 26, pageW - 49, afterTitleY + 26);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...textRgb);
  doc.text(cleanPdfText(`Penyelaras: ${book.penyelaras || '-'}`), pageW / 2 + 3, pageH - 52, {
    align: 'center',
  });
  doc.setFillColor(...accentRgb);
  doc.roundedRect(30, pageH - 40, 26, 10, 2, 2, 'F');
  doc.setTextColor(17, 24, 39);
  doc.setFontSize(10);
  doc.text(cleanPdfText(book.code), 43, pageH - 33.5, { align: 'center' });
  doc.setTextColor(...textRgb);
  doc.text(cleanPdfText(`SESI ${cover.year || '2026'}`), pageW - 30, pageH - 33.5, {
    align: 'right',
  });

  // 2. Guru Penasihat & AJK
  doc.addPage();
  doc.setTextColor(28, 25, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('SENARAI NAMA GURU PENASIHAT DAN AHLI JAWATANKUASA', pageW / 2, 18, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    cleanPdfText(
      `Unit: ${book.title} (${book.code})  |  Kategori: ${book.category}  |  Ahli: ${book.totalMembers} orang  |  Purata Kehadiran: ${book.avgAttendance}%`
    ),
    pageW / 2,
    25,
    { align: 'center' }
  );

  autoTable(doc, {
    startY: 30,
    margin: { left: 14, right: 14 },
    head: [['BIL', 'NAMA GURU PENASIHAT', 'K/P', 'ALAMAT RUMAH', 'NO. TEL']],
    body: (book.advisors || []).map((a, i) => [
      a.bil || i + 1,
      cleanPdfText(a.nama),
      cleanPdfText(a.kp),
      cleanPdfText(a.alamat),
      cleanPdfText(a.tel),
    ]),
    styles: { fontSize: 8, cellPadding: 2, lineColor: [68, 64, 60], lineWidth: 0.2 },
    headStyles: { fillColor: [28, 25, 23], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 10, halign: 'center' } },
  });

  const ajkY = (doc.lastAutoTable?.finalY || 75) + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('AHLI JAWATANKUASA', pageW / 2, ajkY, { align: 'center' });

  autoTable(doc, {
    startY: ajkY + 4,
    margin: { left: 14, right: 14 },
    head: [['BIL', 'JAWATAN', 'NAMA', 'KP', 'TING', 'ALAMAT & NO. TEL']],
    body: (book.ajk || []).map((a, i) => [
      a.bil || i + 1,
      cleanPdfText(a.jawatan),
      cleanPdfText(a.nama),
      cleanPdfText(a.kp),
      cleanPdfText(a.ting),
      cleanPdfText(a.alamatTel),
    ]),
    styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: [68, 64, 60], lineWidth: 0.2 },
    headStyles: { fillColor: [28, 25, 23], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 9, halign: 'center' } },
  });

  // 3. Senarai Ahli
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(cleanPdfText(`SENARAI NAMA AHLI BERDAFTAR (${book.totalMembers} ORANG)`), pageW / 2, 18, {
    align: 'center',
  });

  autoTable(doc, {
    startY: 24,
    margin: { left: 14, right: 14, bottom: 16 },
    head: [['BIL', 'NAMA PENUH AHLI', 'KELAS']],
    body: (book.members || []).map((m, i) => [
      m.bil || i + 1,
      cleanPdfText(m.nama),
      cleanPdfText(m.kelas),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2, lineColor: [120, 113, 108], lineWidth: 0.2 },
    headStyles: { fillColor: [28, 25, 23], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 14, halign: 'center' }, 2: { cellWidth: 38 } },
  });

  // 4. Rancangan Aktiviti Tahunan
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('RANCANGAN AKTIVITI TAHUNAN', pageW / 2, 18, { align: 'center' });

  autoTable(doc, {
    startY: 24,
    margin: { left: 14, right: 14, bottom: 16 },
    head: [['BIL', 'TARIKH', 'AKTIVITI', 'TINDAKAN', 'CATATAN']],
    body: (book.rancanganTahunan || []).map((r, i) => [
      r.bil || i + 1,
      cleanPdfText(r.tarikh),
      cleanPdfText(r.aktiviti),
      cleanPdfText(r.tindakan),
      cleanPdfText(r.catatan),
    ]),
    styles: { fontSize: 8, cellPadding: 2.2, lineColor: [68, 64, 60], lineWidth: 0.2 },
    headStyles: { fillColor: [28, 25, 23], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 24 },
      3: { cellWidth: 38 },
      4: { cellWidth: 38 },
    },
  });

  // 5. Weekly Reports
  for (const rep of book.weeklyReports || []) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(28, 25, 23);
    doc.text(cleanPdfText(`LAPORAN KEGIATAN - MINGGU ${rep.minggu}`), pageW / 2, 18, {
      align: 'center',
    });

    const guruText = [0, 1, 2]
      .map((idx) => `${idx + 1}. ${cleanPdfText(rep.guruBertugas?.[idx] || '____________________')}`)
      .join('\n');
    const kegiatanText = (rep.laporanKegiatan || [])
      .map((line, i) => `${i + 1}. ${cleanPdfText(line)}`)
      .join('\n\n');

    autoTable(doc, {
      startY: 23,
      margin: { left: 14, right: 14 },
      theme: 'grid',
      styles: {
        fontSize: 8.8,
        cellPadding: 2.5,
        textColor: [28, 25, 23],
        lineColor: [41, 37, 36],
        lineWidth: 0.3,
        valign: 'top',
      },
      body: [
        [
          {
            content: 'NAMA AKTIVITI',
            styles: { fontStyle: 'bold', fillColor: [245, 245, 244], cellWidth: 34 },
          },
          { content: cleanPdfText(rep.namaAktiviti), colSpan: 4, styles: { fontStyle: 'bold' } },
        ],
        [
          { content: 'Tarikh', styles: { fontStyle: 'bold', fillColor: [245, 245, 244] } },
          { content: cleanPdfText(rep.tarikh), styles: { cellWidth: 36 } },
          {
            content: 'KEHADIRAN',
            colSpan: 2,
            styles: { fontStyle: 'bold', halign: 'center', fillColor: [245, 245, 244] },
          },
          {
            content: `GURU-GURU YANG BERTUGAS\n${guruText}`,
            rowSpan: 4,
            styles: { cellWidth: 60 },
          },
        ],
        [
          { content: 'Hari', styles: { fontStyle: 'bold', fillColor: [245, 245, 244] } },
          { content: cleanPdfText(rep.hari) },
          { content: 'Jumlah ahli terlibat', styles: { cellWidth: 34 } },
          { content: String(rep.jumlahAhli), styles: { halign: 'center', fontStyle: 'bold', cellWidth: 18 } },
        ],
        [
          { content: 'Masa', styles: { fontStyle: 'bold', fillColor: [245, 245, 244] } },
          { content: cleanPdfText(rep.masa) },
          { content: 'Jumlah hadir' },
          { content: String(rep.jumlahHadir), styles: { halign: 'center', fontStyle: 'bold' } },
        ],
        [
          { content: 'Tempat', styles: { fontStyle: 'bold', fillColor: [245, 245, 244] } },
          { content: cleanPdfText(rep.tempat) },
          { content: '% Kehadiran' },
          {
            content: `${rep.peratusKehadiran}%`,
            styles: { halign: 'center', fontStyle: 'bold', textColor: [6, 78, 59] },
          },
        ],
        [
          {
            content: 'LAPORAN\nKEGIATAN',
            styles: { fontStyle: 'bold', fillColor: [245, 245, 244], valign: 'middle' },
          },
          { content: kegiatanText || '-', colSpan: 4, styles: { minCellHeight: 82 } },
        ],
        [
          {
            content: 'MASALAH-\nMASALAH',
            styles: { fontStyle: 'bold', fillColor: [245, 245, 244], valign: 'middle' },
          },
          { content: cleanPdfText(rep.masalah || '-'), colSpan: 4, styles: { minCellHeight: 24 } },
        ],
        [
          {
            content: 'ULASAN GURU\nPEMBIMBING',
            styles: { fontStyle: 'bold', fillColor: [245, 245, 244], valign: 'middle' },
          },
          { content: cleanPdfText(rep.ulasan || '-'), colSpan: 4, styles: { minCellHeight: 24 } },
        ],
      ],
    });

    const sigY = Math.min(pageH - 36, (doc.lastAutoTable?.finalY || 220) + 22);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(cleanPdfText(`Tarikh : ${rep.tarikhSign || '____________'}`), 16, sigY);

    doc.setFontSize(7.2);
    const guruNameLines = doc.splitTextToSize(cleanPdfText(rep.namaGuruSign || ''), 54);
    doc.text(guruNameLines, 102, sigY - 2 - (guruNameLines.length - 1) * 3.2, { align: 'center' });
    doc.line(75, sigY, 129, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('(Guru Penasihat)', 102, sigY + 5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    const suNameLines = doc.splitTextToSize(cleanPdfText(rep.namaSuSign || ''), 54);
    doc.text(suNameLines, 167, sigY - 2 - (suNameLines.length - 1) * 3.2, { align: 'center' });
    doc.line(140, sigY, 194, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('(Setiausaha)', 167, sigY + 5, { align: 'center' });

    // Laporan Bergambar
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(28, 25, 23);
    doc.text(cleanPdfText(`LAPORAN BERGAMBAR - MINGGU ${rep.minggu}`), pageW / 2, 18, {
      align: 'center',
    });

    doc.setDrawColor(28, 25, 23);
    doc.setLineWidth(0.7);
    doc.rect(14, 23, pageW - 28, pageH - 40);
    doc.setLineWidth(0.25);
    doc.rect(15.5, 24.5, pageW - 31, pageH - 43);

    doc.setFontSize(10);
    doc.text(cleanPdfText(rep.namaAktiviti), pageW / 2, 33, {
      align: 'center',
      maxWidth: pageW - 40,
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(87, 83, 78);
    doc.text(cleanPdfText(`${rep.tarikh}  |  ${rep.tempat}`), pageW / 2, 39, { align: 'center' });

    const validPhotos = (rep.photos || [])
      .map((ph) => ({ ph, dataUri: images.get(ph.fileId) }))
      .filter((x) => x.dataUri && parseDataUriMeta(x.dataUri));

    if (validPhotos.length === 0) {
      doc.setFontSize(10);
      doc.setTextColor(120, 113, 108);
      doc.text('Tiada gambar aktiviti dilampirkan untuk minggu ini.', pageW / 2, 140, {
        align: 'center',
      });
    } else if (validPhotos.length <= 2) {
      let curY = 48;
      const maxImgW = validPhotos.length === 1 ? 156 : 140;
      const maxImgH = validPhotos.length === 1 ? 120 : 88;
      for (const { ph, dataUri } of validPhotos) {
        const meta = parseDataUriMeta(dataUri);
        try {
          const props = doc.getImageProperties(dataUri);
          const ratio = Math.min(maxImgW / props.width, maxImgH / props.height);
          const drawW = props.width * ratio;
          const drawH = props.height * ratio;
          const drawX = (pageW - drawW) / 2;

          doc.setDrawColor(203, 213, 225);
          doc.rect(drawX - 1, curY - 1, drawW + 2, drawH + 2);
          doc.addImage(dataUri, meta.format, drawX, curY, drawW, drawH, undefined, 'MEDIUM');

          curY += drawH + 5;
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8.5);
          doc.setTextColor(51, 65, 85);
          const capLines = doc.splitTextToSize(cleanPdfText(ph.caption || ph.name || ''), 155);
          doc.text(capLines, pageW / 2, curY, { align: 'center' });
          curY += capLines.length * 4 + 8;
        } catch {
          // ignore
        }
      }
    } else {
      const cellW = 82;
      const cellH = 66;
      validPhotos.slice(0, 4).forEach(({ ph, dataUri }, idx) => {
        const meta = parseDataUriMeta(dataUri);
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cellX = 20 + col * 88;
        const cellY = 48 + row * 98;
        try {
          const props = doc.getImageProperties(dataUri);
          const ratio = Math.min(cellW / props.width, cellH / props.height);
          const drawW = props.width * ratio;
          const drawH = props.height * ratio;
          const drawX = cellX + (cellW - drawW) / 2;
          doc.setDrawColor(203, 213, 225);
          doc.rect(drawX - 1, cellY - 1, drawW + 2, drawH + 2);
          doc.addImage(dataUri, meta.format, drawX, cellY, drawW, drawH, undefined, 'MEDIUM');

          doc.setFont('helvetica', 'italic');
          doc.setFontSize(7.5);
          doc.setTextColor(51, 65, 85);
          const capLines = doc.splitTextToSize(cleanPdfText(ph.caption || ph.name || ''), cellW);
          doc.text(capLines.slice(0, 3), cellX + cellW / 2, cellY + drawH + 4, { align: 'center' });
        } catch {
          // ignore
        }
      });
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 113, 108);
    doc.text(
      cleanPdfText(`Halaman ${p} | Buku Pelaporan Kokurikulum ${book.code} (2026)`),
      pageW / 2,
      pageH - 8,
      { align: 'center' }
    );
  }

  return doc.output('blob');
}

async function buildClientEpubBlob(book) {
  const images = await resolveAllBookImages(book);
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  const spine = book.cover?.spineColor || '#064e3b';
  const accent = book.cover?.accentColor || '#d4af37';
  const css = `
body { font-family: Georgia, "Times New Roman", serif; color: #1c1917; margin: 1.2em; line-height: 1.45; }
h1, h2, h3 { font-family: "Helvetica Neue", Arial, sans-serif; color: #111827; margin-top: 0.4em; }
.cover-box { background: ${spine}; color: #ffffff; padding: 2.5em 1.8em; border: 4px solid ${accent}; text-align: center; border-radius: 6px; }
.cover-school { font-size: 0.85em; letter-spacing: 0.14em; text-transform: uppercase; color: ${accent}; font-weight: bold; }
.cover-title { font-size: 1.9em; margin: 0.6em 0 0.3em; color: #ffffff; }
.cover-sub { font-size: 1em; opacity: 0.92; margin-bottom: 1.2em; }
.cover-moto { font-style: italic; font-size: 0.95em; color: ${accent}; border-top: 1px solid ${accent}; border-bottom: 1px solid ${accent}; padding: 0.5em 0; margin: 1em auto; max-width: 80%; }
table { width: 100%; border-collapse: collapse; margin: 0.8em 0 1.2em; font-size: 0.82em; }
th, td { border: 1px solid #334155; padding: 5px 7px; vertical-align: top; text-align: left; }
th { background: #1e293b; color: #ffffff; font-weight: bold; }
.report-title { text-align: center; font-size: 1.15em; font-weight: bold; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 0.6em; }
.meta-label { font-weight: bold; background: #f8fafc; width: 22%; }
.sig-table td { border: none; text-align: center; padding-top: 2.5em; font-size: 0.85em; }
.photo-frame { border: 3px double #1e293b; padding: 1em; min-height: 500px; }
.photo-item { margin-bottom: 1em; text-align: center; }
.photo-item img { max-width: 92%; max-height: 300px; border: 1px solid #cbd5e1; }
.photo-caption { font-size: 0.82em; color: #334155; margin-top: 0.3em; font-style: italic; }
`;
  zip.file('OEBPS/styles/book.css', css);

  const manifestItems = [
    `<item id="css" href="styles/book.css" media-type="text/css"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
  ];
  const spineItems = [];
  const navEntries = [];
  const addedImages = new Map();

  const xhtmlWrap = (title, body) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="ms" lang="ms">
<head>
  <meta charset="UTF-8"/>
  <title>${escXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="styles/book.css"/>
</head>
<body>
${body}
</body>
</html>`;

  const addPage = (id, filename, title, bodyHtml) => {
    zip.file(`OEBPS/${filename}`, xhtmlWrap(title, bodyHtml));
    manifestItems.push(`<item id="${id}" href="${filename}" media-type="application/xhtml+xml"/>`);
    spineItems.push(`<itemref idref="${id}"/>`);
    navEntries.push({ filename, title });
  };

  let coverImgHtml = '';
  const coverBgUri = images.get('__cover_bg__');
  if (coverBgUri) {
    const meta = parseDataUriMeta(coverBgUri);
    if (meta) {
      const imgHref = `images/cover_bg.${meta.ext}`;
      zip.file(`OEBPS/${imgHref}`, meta.base64, { base64: true });
      manifestItems.push(`<item id="cover-img" href="${imgHref}" media-type="${meta.mime}"/>`);
      coverImgHtml = `<p><img src="${imgHref}" alt="Latar Kulit" style="max-width:75%;max-height:180px;border:2px solid ${accent};margin:0.8em 0;"/></p>`;
    }
  }

  addPage(
    'cover',
    'cover.xhtml',
    'Kulit Buku',
    `<div class="cover-box">
      <div class="cover-school">${escXml(book.cover?.schoolName || 'SABK SMA AL-HASANAH')}</div>
      <p style="font-size:0.85em;letter-spacing:0.1em;margin-top:0.5em;">${escXml(book.category)}</p>
      <h1 class="cover-title">${escXml(book.cover?.title || book.title)}</h1>
      <div class="cover-sub">${escXml(book.cover?.subtitle || 'Buku Pelaporan Kokurikulum Digital 2026')}</div>
      ${coverImgHtml}
      ${book.motoUnit ? `<div class="cover-moto">“${escXml(book.motoUnit)}”</div>` : ''}
      <p style="margin-top:1.5em;font-size:0.9em;">Kod Unit: <strong>${escXml(book.code)}</strong> | Tahun: <strong>${escXml(book.cover?.year || '2026')}</strong></p>
      <p style="font-size:0.85em;">Penyelaras: ${escXml(book.penyelaras)}</p>
    </div>`
  );

  const advisorsRows = (book.advisors || [])
    .map(
      (a) =>
        `<tr><td>${escXml(a.bil)}</td><td>${escXml(a.nama)}</td><td>${escXml(a.kp)}</td><td>${escXml(a.alamat)}</td><td>${escXml(a.tel)}</td></tr>`
    )
    .join('');
  const ajkRows = (book.ajk || [])
    .map(
      (a) =>
        `<tr><td>${escXml(a.bil)}</td><td>${escXml(a.jawatan)}</td><td>${escXml(a.nama)}</td><td>${escXml(a.kp)}</td><td>${escXml(a.ting)}</td><td>${escXml(a.alamatTel)}</td></tr>`
    )
    .join('');

  addPage(
    'guru-ajk',
    'guru_ajk.xhtml',
    'Guru Penasihat & Ahli Jawatankuasa',
    `<div class="report-title">SENARAI NAMA GURU PENASIHAT DAN AHLI JAWATANKUASA</div>
    <p><strong>Unit:</strong> ${escXml(book.title)} (${escXml(book.code)}) &nbsp;|&nbsp; <strong>Kategori:</strong> ${escXml(book.category)} &nbsp;|&nbsp; <strong>Jumlah Ahli:</strong> ${escXml(book.totalMembers)}</p>
    <table>
      <thead><tr><th>BIL</th><th>NAMA GURU PENASIHAT</th><th>K/P</th><th>ALAMAT RUMAH</th><th>NO. TEL</th></tr></thead>
      <tbody>${advisorsRows || '<tr><td colspan="5">Tiada rekod</td></tr>'}</tbody>
    </table>
    <div class="report-title" style="margin-top:1em;">AHLI JAWATANKUASA</div>
    <table>
      <thead><tr><th>BIL</th><th>JAWATAN</th><th>NAMA</th><th>KP</th><th>TING</th><th>ALAMAT &amp; NO. TEL</th></tr></thead>
      <tbody>${ajkRows || '<tr><td colspan="6">Tiada rekod</td></tr>'}</tbody>
    </table>`
  );

  const memberRows = (book.members || [])
    .map((m) => `<tr><td>${escXml(m.bil)}</td><td>${escXml(m.nama)}</td><td>${escXml(m.kelas)}</td></tr>`)
    .join('');
  addPage(
    'ahli',
    'senarai_ahli.xhtml',
    'Senarai Nama Ahli Berdaftar',
    `<div class="report-title">SENARAI NAMA AHLI BERDAFTAR (${escXml(book.totalMembers)} ORANG)</div>
    <table>
      <thead><tr><th style="width:10%;">BIL</th><th>NAMA PENUH AHLI</th><th style="width:24%;">KELAS</th></tr></thead>
      <tbody>${memberRows || '<tr><td colspan="3">Tiada rekod</td></tr>'}</tbody>
    </table>`
  );

  const rptRows = (book.rancanganTahunan || [])
    .map(
      (r) =>
        `<tr><td>${escXml(r.bil)}</td><td>${escXml(r.tarikh)}</td><td>${escXml(r.aktiviti)}</td><td>${escXml(r.tindakan)}</td><td>${escXml(r.catatan)}</td></tr>`
    )
    .join('');
  addPage(
    'rancangan',
    'rancangan_tahunan.xhtml',
    'Rancangan Aktiviti Tahunan',
    `<div class="report-title">RANCANGAN AKTIVITI TAHUNAN</div>
    <table>
      <thead><tr><th>BIL</th><th>TARIKH</th><th>AKTIVITI</th><th>TINDAKAN</th><th>CATATAN</th></tr></thead>
      <tbody>${rptRows || '<tr><td colspan="5">Tiada rekod</td></tr>'}</tbody>
    </table>`
  );

  for (const rep of book.weeklyReports || []) {
    const guruLines = [0, 1, 2]
      .map((idx) => `${idx + 1}. ${escXml(rep.guruBertugas?.[idx] || '____________________')}`)
      .join('<br/>');
    const kegiatanList = (rep.laporanKegiatan || [])
      .map((line, i) => `<p style="margin:0.25em 0;">${i + 1}. ${escXml(line)}</p>`)
      .join('');

    addPage(
      `minggu-${rep.minggu}-kegiatan`,
      `minggu_${rep.minggu}_kegiatan.xhtml`,
      `Minggu ${rep.minggu}: Laporan Kegiatan`,
      `<div class="report-title">LAPORAN KEGIATAN — MINGGU ${escXml(rep.minggu)}</div>
      <table>
        <tr><td class="meta-label">NAMA AKTIVITI</td><td colspan="4"><strong>${escXml(rep.namaAktiviti)}</strong></td></tr>
        <tr>
          <td class="meta-label">Tarikh</td><td>${escXml(rep.tarikh)}</td>
          <td class="meta-label" rowspan="4" style="vertical-align:middle;text-align:center;">KEHADIRAN<br/><br/>Ahli Terlibat: ${escXml(rep.jumlahAhli)}<br/>Hadir: ${escXml(rep.jumlahHadir)}<br/>%: ${escXml(rep.peratusKehadiran)}%</td>
          <td class="meta-label" rowspan="4" colspan="2">GURU-GURU YANG BERTUGAS<br/>${guruLines}</td>
        </tr>
        <tr><td class="meta-label">Hari</td><td>${escXml(rep.hari)}</td></tr>
        <tr><td class="meta-label">Masa</td><td>${escXml(rep.masa)}</td></tr>
        <tr><td class="meta-label">Tempat</td><td>${escXml(rep.tempat)}</td></tr>
        <tr><td class="meta-label">LAPORAN KEGIATAN</td><td colspan="4">${kegiatanList || '<p>-</p>'}</td></tr>
        <tr><td class="meta-label">MASALAH-MASALAH</td><td colspan="4">${escXml(rep.masalah || '-')}</td></tr>
        <tr><td class="meta-label">ULASAN GURU PEMBIMBING</td><td colspan="4">${escXml(rep.ulasan || '-')}</td></tr>
      </table>
      <table class="sig-table">
        <tr>
          <td>Tarikh : ${escXml(rep.tarikhSign || '____________')}</td>
          <td>__________________________<br/>(${escXml(rep.namaGuruSign || 'Guru Penasihat')})</td>
          <td>__________________________<br/>(${escXml(rep.namaSuSign || 'Setiausaha')})</td>
        </tr>
      </table>`
    );

    const photoBlocks = [];
    for (const ph of rep.photos || []) {
      const dataUri = images.get(ph.fileId);
      const meta = parseDataUriMeta(dataUri);
      if (!meta) continue;
      const imgKey = `img_${ph.fileId}.${meta.ext}`;
      if (!addedImages.has(imgKey)) {
        zip.file(`OEBPS/images/${imgKey}`, meta.base64, { base64: true });
        manifestItems.push(`<item id="img-${escXml(ph.fileId)}" href="images/${imgKey}" media-type="${meta.mime}"/>`);
        addedImages.set(imgKey, true);
      }
      photoBlocks.push(
        `<div class="photo-item"><img src="images/${imgKey}" alt="${escXml(ph.caption || ph.name || 'Gambar Aktiviti')}"/><div class="photo-caption">${escXml(ph.caption || ph.name || '')}</div></div>`
      );
    }

    addPage(
      `minggu-${rep.minggu}-gambar`,
      `minggu_${rep.minggu}_gambar.xhtml`,
      `Minggu ${rep.minggu}: Laporan Bergambar`,
      `<div class="report-title">LAPORAN BERGAMBAR — MINGGU ${escXml(rep.minggu)}</div>
      <div class="photo-frame">
        <p style="text-align:center;font-weight:bold;margin-bottom:1em;">${escXml(rep.namaAktiviti)} (${escXml(rep.tarikh)})</p>
        ${
          photoBlocks.length > 0
            ? photoBlocks.join('\n')
            : '<p style="text-align:center;color:#64748b;margin-top:4em;">Tiada gambar aktiviti dilampirkan untuk minggu ini.</p>'
        }
      </div>`
    );
  }

  const navList = navEntries
    .map((e) => `<li><a href="${escXml(e.filename)}">${escXml(e.title)}</a></li>`)
    .join('\n      ');
  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="ms" lang="ms">
<head><meta charset="UTF-8"/><title>Isi Kandungan</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Isi Kandungan</h1>
    <ol>
      ${navList}
    </ol>
  </nav>
</body>
</html>`
  );

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">smaah-koku-2026-${escXml(book.code)}</dc:identifier>
    <dc:title>${escXml(book.cover?.title || book.title)} — Pelaporan Kokurikulum 2026</dc:title>
    <dc:creator>${escXml(book.penyelaras || 'SABK SMA Al-Hasanah')}</dc:creator>
    <dc:language>ms</dc:language>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine>
    ${spineItems.join('\n    ')}
  </spine>
</package>`
  );

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export async function downloadBookExport(book, format) {
  if (!isCloudMode()) {
    window.location.href = `/api/books/${book.code}/${format}`;
    return;
  }
  const filename = `${book.code}_Buku_Pelaporan_Kokurikulum_2026.${format}`;
  if (format === 'pdf') {
    const blob = await buildClientPdfBlob(book);
    triggerBlobDownload(blob, filename);
    return;
  }
  const blob = await buildClientEpubBlob(book);
  triggerBlobDownload(blob, filename);
}
