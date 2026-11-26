const fs = require('fs');
const path = require('path');
const { jsPDF } = require('jspdf');
const { autoTable } = require('jspdf-autotable');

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

function readImageDataUri(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const ext = path.extname(filePath).toLowerCase();
  const format = ext === '.png' ? 'PNG' : 'JPEG';
  const mime = format === 'PNG' ? 'image/png' : 'image/jpeg';
  const b64 = fs.readFileSync(filePath).toString('base64');
  return { dataUri: `data:${mime};base64,${b64}`, format };
}

function addPageFooter(doc, code, pageNum) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(120, 113, 108);
  doc.text(
    cleanPdfText(`Halaman ${pageNum} | Buku Pelaporan Kokurikulum ${code} (2026)`),
    pageWidth / 2,
    pageHeight - 8,
    { align: 'center' }
  );
}

async function generateBookPdf(book, photosDir, coverImagesDir) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const pageH = doc.internal.pageSize.getHeight(); // 297mm

  const cover = book.cover || {};
  const spineRgb = hexToRgb(cover.spineColor, [6, 78, 59]);
  const accentRgb = hexToRgb(cover.accentColor, [234, 179, 8]);
  const textRgb = hexToRgb(cover.textColor, [255, 255, 255]);

  // 1. COVER PAGE
  doc.setFillColor(...spineRgb);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Optional cover background image
  if (cover.backgroundImage && cover.backgroundImage.startsWith('/api/cover-images/')) {
    const bgFile = path.join(coverImagesDir, path.basename(cover.backgroundImage));
    const imgData = readImageDataUri(bgFile);
    if (imgData) {
      try {
        doc.saveGraphicsState();
        doc.setGState(new doc.GState({ opacity: 0.25 }));
        doc.addImage(imgData.dataUri, imgData.format, 14, 14, pageW - 28, pageH - 28, undefined, 'FAST');
        doc.restoreGraphicsState();
      } catch {
        // Fallback silently if GState unsupported
      }
    }
  }

  // Spine strip & double border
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
    doc.text(cleanPdfText(`"${moto}"`), pageW / 2 + 3, afterTitleY + 21, {
      align: 'center',
    });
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

  // 2. MAKLUMAT UNIT, GURU PENASIHAT & AJK
  doc.addPage();
  doc.setTextColor(28, 25, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(
    cleanPdfText('SENARAI NAMA GURU PENASIHAT DAN AHLI JAWATANKUASA'),
    pageW / 2,
    18,
    { align: 'center' }
  );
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

  // 3. SENARAI NAMA AHLI BERDAFTAR
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(28, 25, 23);
  doc.text(
    cleanPdfText(`SENARAI NAMA AHLI BERDAFTAR (${book.totalMembers} ORANG)`),
    pageW / 2,
    18,
    { align: 'center' }
  );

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
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      2: { cellWidth: 38 },
    },
  });

  // 4. RANCANGAN AKTIVITI TAHUNAN
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(28, 25, 23);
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

  // 5. WEEKLY REPORTS (MINGGU 1 - 12): LAPORAN KEGIATAN + LAPORAN BERGAMBAR
  for (const rep of book.weeklyReports || []) {
    // Page A: Laporan Kegiatan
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
          {
            content: cleanPdfText(rep.namaAktiviti),
            colSpan: 4,
            styles: { fontStyle: 'bold' },
          },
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
          {
            content: kegiatanText || '-',
            colSpan: 4,
            styles: { minCellHeight: 82 },
          },
        ],
        [
          {
            content: 'MASALAH-\nMASALAH',
            styles: { fontStyle: 'bold', fillColor: [245, 245, 244], valign: 'middle' },
          },
          {
            content: cleanPdfText(rep.masalah || '-'),
            colSpan: 4,
            styles: { minCellHeight: 24 },
          },
        ],
        [
          {
            content: 'ULASAN GURU\nPEMBIMBING',
            styles: { fontStyle: 'bold', fillColor: [245, 245, 244], valign: 'middle' },
          },
          {
            content: cleanPdfText(rep.ulasan || '-'),
            colSpan: 4,
            styles: { minCellHeight: 24 },
          },
        ],
      ],
    });

    const sigY = Math.min(pageH - 36, (doc.lastAutoTable?.finalY || 220) + 22);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(cleanPdfText(`Tarikh : ${rep.tarikhSign || '____________'}`), 16, sigY);

    doc.setFontSize(7.2);
    const guruNameLines = doc.splitTextToSize(cleanPdfText(rep.namaGuruSign || ''), 54);
    doc.text(guruNameLines, 102, sigY - 2 - (guruNameLines.length - 1) * 3.2, {
      align: 'center',
    });
    doc.line(75, sigY, 129, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('(Guru Penasihat)', 102, sigY + 5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    const suNameLines = doc.splitTextToSize(cleanPdfText(rep.namaSuSign || ''), 54);
    doc.text(suNameLines, 167, sigY - 2 - (suNameLines.length - 1) * 3.2, {
      align: 'center',
    });
    doc.line(140, sigY, 194, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('(Setiausaha)', 167, sigY + 5, { align: 'center' });

    // Page B: Laporan Bergambar
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(28, 25, 23);
    doc.text(cleanPdfText(`LAPORAN BERGAMBAR - MINGGU ${rep.minggu}`), pageW / 2, 18, {
      align: 'center',
    });

    // Double frame matching TEMPLATE_LAPORAN.pdf page 2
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
    doc.text(cleanPdfText(`${rep.tarikh}  |  ${rep.tempat}`), pageW / 2, 39, {
      align: 'center',
    });

    const photos = rep.photos || [];
    if (photos.length === 0) {
      doc.setFontSize(10);
      doc.setTextColor(120, 113, 108);
      doc.text(
        'Tiada gambar aktiviti dilampirkan untuk minggu ini.',
        pageW / 2,
        140,
        { align: 'center' }
      );
    } else {
      const validPhotos = [];
      for (const ph of photos) {
        const fileId = ph.fileId;
        if (!fileId || !fs.existsSync(photosDir)) continue;
        const match = fs.readdirSync(photosDir).find((f) => f.startsWith(fileId));
        if (!match) continue;
        const imgData = readImageDataUri(path.join(photosDir, match));
        if (imgData) validPhotos.push({ ph, imgData });
      }

      if (validPhotos.length === 0) {
        doc.setFontSize(10);
        doc.setTextColor(120, 113, 108);
        doc.text(
          'Gambar aktiviti tidak dapat dimuatkan ke dalam PDF.',
          pageW / 2,
          140,
          { align: 'center' }
        );
      } else if (validPhotos.length <= 2) {
        let curY = 48;
        const maxImgW = validPhotos.length === 1 ? 156 : 140;
        const maxImgH = validPhotos.length === 1 ? 120 : 88;
        for (const { ph, imgData } of validPhotos) {
          try {
            const props = doc.getImageProperties(imgData.dataUri);
            const ratio = Math.min(maxImgW / props.width, maxImgH / props.height);
            const drawW = props.width * ratio;
            const drawH = props.height * ratio;
            const drawX = (pageW - drawW) / 2;

            doc.setDrawColor(203, 213, 225);
            doc.rect(drawX - 1, curY - 1, drawW + 2, drawH + 2);
            doc.addImage(imgData.dataUri, imgData.format, drawX, curY, drawW, drawH, undefined, 'MEDIUM');

            curY += drawH + 5;
            doc.setFont('helvetica', 'italic');
            doc.setFontSize(8.5);
            doc.setTextColor(51, 65, 85);
            const capLines = doc.splitTextToSize(cleanPdfText(ph.caption || ph.name || ''), 155);
            doc.text(capLines, pageW / 2, curY, { align: 'center' });
            curY += capLines.length * 4 + 8;
          } catch {
            // Skip invalid image
          }
        }
      } else {
        // 2-column grid for 3-4+ photos
        const cellW = 82;
        const cellH = 66;
        validPhotos.slice(0, 4).forEach(({ ph, imgData }, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const cellX = 20 + col * 88;
          const cellY = 48 + row * 98;
          try {
            const props = doc.getImageProperties(imgData.dataUri);
            const ratio = Math.min(cellW / props.width, cellH / props.height);
            const drawW = props.width * ratio;
            const drawH = props.height * ratio;
            const drawX = cellX + (cellW - drawW) / 2;
            doc.setDrawColor(203, 213, 225);
            doc.rect(drawX - 1, cellY - 1, drawW + 2, drawH + 2);
            doc.addImage(imgData.dataUri, imgData.format, drawX, cellY, drawW, drawH, undefined, 'MEDIUM');

            doc.setFont('helvetica', 'italic');
            doc.setFontSize(7.5);
            doc.setTextColor(51, 65, 85);
            const capLines = doc.splitTextToSize(cleanPdfText(ph.caption || ph.name || ''), cellW);
            doc.text(capLines.slice(0, 3), cellX + cellW / 2, cellY + drawH + 4, {
              align: 'center',
            });
          } catch {
            // Skip invalid image
          }
        });
      }
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    addPageFooter(doc, book.code, p);
  }

  return Buffer.from(doc.output('arraybuffer'));
}

module.exports = { generateBookPdf };
