const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getCoverHex(cover) {
  const spine = cover?.spineColor || '#064e3b';
  const accent = cover?.accentColor || '#d4af37';
  return { spine, accent };
}

async function generateBookEpub(book, photosDir, coverImagesDir) {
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

  const { spine, accent } = getCoverHex(book.cover);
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
    manifestItems.push(
      `<item id="${id}" href="${filename}" media-type="application/xhtml+xml"/>`
    );
    spineItems.push(`<itemref idref="${id}"/>`);
    navEntries.push({ filename, title });
  };

  // Optional cover background image embedding
  let coverImgHtml = '';
  if (book.cover?.backgroundImage && book.cover.backgroundImage.startsWith('/api/cover-images/')) {
    const fname = path.basename(book.cover.backgroundImage);
    const full = path.join(coverImagesDir, fname);
    if (fs.existsSync(full)) {
      const ext = path.extname(fname).toLowerCase().replace('.', '') || 'jpeg';
      const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
      const imgHref = `images/cover_${fname}`;
      zip.file(`OEBPS/${imgHref}`, fs.readFileSync(full));
      manifestItems.push(`<item id="cover-img" href="${imgHref}" media-type="${mime}"/>`);
      coverImgHtml = `<p><img src="${imgHref}" alt="Latar Kulit" style="max-width:75%;max-height:180px;border:2px solid ${accent};margin:0.8em 0;"/></p>`;
    }
  }

  // 1. Cover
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

  // 2. Maklumat Unit & Guru Penasihat & AJK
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

  // 3. Senarai Ahli
  const memberRows = (book.members || [])
    .map(
      (m) =>
        `<tr><td>${escXml(m.bil)}</td><td>${escXml(m.nama)}</td><td>${escXml(m.kelas)}</td></tr>`
    )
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

  // 4. Rancangan Aktiviti Tahunan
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

  // 5. Weekly Reports (Laporan Kegiatan + Laporan Bergambar)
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
        <tr>
          <td class="meta-label">NAMA AKTIVITI</td>
          <td colspan="4"><strong>${escXml(rep.namaAktiviti)}</strong></td>
        </tr>
        <tr>
          <td class="meta-label">Tarikh</td><td>${escXml(rep.tarikh)}</td>
          <td class="meta-label" rowspan="4" style="vertical-align:middle;text-align:center;">KEHADIRAN<br/><br/>Ahli Terlibat: ${escXml(rep.jumlahAhli)}<br/>Hadir: ${escXml(rep.jumlahHadir)}<br/>%: ${escXml(rep.peratusKehadiran)}%</td>
          <td class="meta-label" rowspan="4" colspan="2">GURU-GURU YANG BERTUGAS<br/>${guruLines}</td>
        </tr>
        <tr><td class="meta-label">Hari</td><td>${escXml(rep.hari)}</td></tr>
        <tr><td class="meta-label">Masa</td><td>${escXml(rep.masa)}</td></tr>
        <tr><td class="meta-label">Tempat</td><td>${escXml(rep.tempat)}</td></tr>
        <tr>
          <td class="meta-label">LAPORAN KEGIATAN</td>
          <td colspan="4">${kegiatanList || '<p>-</p>'}</td>
        </tr>
        <tr>
          <td class="meta-label">MASALAH-MASALAH</td>
          <td colspan="4">${escXml(rep.masalah || '-')}</td>
        </tr>
        <tr>
          <td class="meta-label">ULASAN GURU PEMBIMBING</td>
          <td colspan="4">${escXml(rep.ulasan || '-')}</td>
        </tr>
      </table>
      <table class="sig-table">
        <tr>
          <td>Tarikh : ${escXml(rep.tarikhSign || '____________')}</td>
          <td>__________________________<br/>(${escXml(rep.namaGuruSign || 'Guru Penasihat')})</td>
          <td>__________________________<br/>(${escXml(rep.namaSuSign || 'Setiausaha')})</td>
        </tr>
      </table>`
    );

    // Laporan Bergambar
    const photoBlocks = [];
    for (const ph of rep.photos || []) {
      const fileId = ph.fileId;
      if (!fileId) continue;
      let localPath = null;
      if (fs.existsSync(photosDir)) {
        const match = fs.readdirSync(photosDir).find((f) => f.startsWith(fileId));
        if (match) localPath = path.join(photosDir, match);
      }
      if (localPath && fs.existsSync(localPath)) {
        const ext = path.extname(localPath).toLowerCase().replace('.', '') || 'jpg';
        const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
        const imgKey = `img_${fileId}.${ext}`;
        if (!addedImages.has(imgKey)) {
          zip.file(`OEBPS/images/${imgKey}`, fs.readFileSync(localPath));
          manifestItems.push(
            `<item id="img-${escXml(fileId)}" href="images/${imgKey}" media-type="${mime}"/>`
          );
          addedImages.set(imgKey, true);
        }
        photoBlocks.push(
          `<div class="photo-item"><img src="images/${imgKey}" alt="${escXml(ph.caption || ph.name || 'Gambar Aktiviti')}"/><div class="photo-caption">${escXml(ph.caption || ph.name || '')}</div></div>`
        );
      }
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

  // nav.xhtml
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

  // content.opf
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

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

module.exports = { generateBookEpub };
