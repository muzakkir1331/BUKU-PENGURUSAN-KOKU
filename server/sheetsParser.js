const CATEGORY_ORDER = [
  'UNIT BERUNIFORM',
  'KELAB DAN PERSATUAN',
  'SUKAN DAN PERMAINAN',
];

function parseReadAllOutput(rawText) {
  const sections = {};
  const parts = rawText.split(/^--- ([A-Z0-9_]+) ---\r?\n/m);
  for (let i = 1; i < parts.length; i += 2) {
    const tabName = parts[i].trim();
    const body = parts[i + 1] || '';
    const lastBracket = body.lastIndexOf(']');
    if (lastBracket === -1) continue;
    const jsonSlice = body.slice(0, lastBracket + 1).trim();
    try {
      sections[tabName] = JSON.parse(jsonSlice);
    } catch {
      // Ignore malformed trailing block if any
    }
  }
  return sections;
}

function parseUnitSheet(tabCode, rows) {
  const infoMap = {};
  const advisors = [];
  const ajk = [];
  const members = [];
  const rancanganTahunan = [];
  const weeklyReports = [];

  let currentSection = null;
  let headerSeen = false;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || [];
    const first = (row[0] || '').toString().trim();

    if (!first && row.every((c) => !(c || '').toString().trim())) {
      continue;
    }

    if (first.startsWith('[') && first.endsWith(']')) {
      currentSection = first;
      headerSeen = false;
      continue;
    }

    if (currentSection === '[MAKLUMAT_UNIT]') {
      const k = first;
      const v = (row[1] || '').toString().trim();
      if (k) infoMap[k] = v;
      continue;
    }

    if (!headerSeen && (first === 'BIL' || first === 'MINGGU')) {
      headerSeen = true;
      continue;
    }

    if (currentSection === '[GURU_PENASIHAT]') {
      const nama = (row[1] || '').toString().trim();
      if (!nama || nama === '-') continue;
      advisors.push({
        bil: Number(first) || advisors.length + 1,
        nama,
        kp: (row[2] || '').toString().trim(),
        alamat: (row[3] || '').toString().trim(),
        tel: (row[4] || '').toString().trim(),
      });
    } else if (currentSection === '[AJK]') {
      const jawatan = (row[1] || '').toString().trim();
      const nama = (row[2] || '').toString().trim();
      if (!jawatan && !nama) continue;
      ajk.push({
        bil: Number(first) || ajk.length + 1,
        jawatan,
        nama,
        kp: (row[3] || '').toString().trim(),
        ting: (row[4] || '').toString().trim(),
        alamatTel: (row[5] || '').toString().trim(),
      });
    } else if (currentSection === '[SENARAI_AHLI]') {
      const nama = (row[1] || '').toString().trim();
      if (!nama) continue;
      members.push({
        bil: Number(first) || members.length + 1,
        nama,
        kelas: (row[2] || '').toString().trim(),
      });
    } else if (currentSection === '[RANCANGAN_TAHUNAN]') {
      const aktiviti = (row[2] || '').toString().trim();
      if (!aktiviti && !(row[1] || '').toString().trim()) continue;
      rancanganTahunan.push({
        bil: Number(first) || rancanganTahunan.length + 1,
        tarikh: (row[1] || '').toString().trim(),
        aktiviti,
        tindakan: (row[3] || '').toString().trim(),
        catatan: (row[4] || '').toString().trim(),
        sheetRow: i + 1,
      });
    } else if (currentSection === '[LAPORAN_MINGGUAN]') {
      const mingguNum = parseInt(first, 10);
      if (Number.isNaN(mingguNum)) continue;
      const guruRaw = (row[8] || '').toString().trim();
      const guruBertugas = guruRaw
        ? guruRaw
            .split(';')
            .map((s) => s.trim())
            .filter((s) => s && s !== '-')
        : [];
      const lapRaw = (row[9] || '').toString().trim();
      const laporanKegiatan = lapRaw
        ? lapRaw
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
      const jumlahAhli = parseInt(row[6] || '0', 10) || 0;
      const jumlahHadir = parseInt(row[7] || '0', 10) || 0;
      weeklyReports.push({
        minggu: mingguNum,
        sheetRow: i + 1,
        namaAktiviti: (row[1] || '').toString().trim(),
        tarikh: (row[2] || '').toString().trim(),
        hari: (row[3] || '').toString().trim(),
        masa: (row[4] || '').toString().trim(),
        tempat: (row[5] || '').toString().trim(),
        jumlahAhli,
        jumlahHadir,
        peratusKehadiran:
          jumlahAhli > 0 ? ((jumlahHadir / jumlahAhli) * 100).toFixed(1) : '0.0',
        guruBertugas,
        laporanKegiatan,
        masalah: (row[10] || '').toString().trim(),
        ulasan: (row[11] || '').toString().trim(),
        tarikhSign: (row[12] || '').toString().trim(),
        namaGuruSign: (row[13] || '').toString().trim(),
        namaSuSign: (row[14] || '').toString().trim(),
      });
    }
  }

  const totalMembers =
    parseInt(infoMap['Jumlah Ahli Berdaftar'] || '0', 10) || members.length;

  const avgAttendance =
    weeklyReports.length > 0
      ? (
          weeklyReports.reduce(
            (acc, r) => acc + (parseFloat(r.peratusKehadiran) || 0),
            0
          ) / weeklyReports.length
        ).toFixed(1)
      : '0.0';

  const completedWeeks = weeklyReports.filter(
    (r) => r.namaAktiviti && r.laporanKegiatan.length > 0
  ).length;

  return {
    id: infoMap['ID Unit'] || tabCode.toLowerCase(),
    code: infoMap['Kod Unit'] || tabCode,
    title: infoMap['Nama Persatuan / Unit'] || tabCode,
    category: infoMap['Kategori'] || 'LAIN-LAIN',
    penyelaras: infoMap['Penyelaras'] || '-',
    motoUnit: infoMap['Moto Unit'] || '',
    totalMembers,
    avgAttendance,
    completedWeeks,
    advisors,
    ajk,
    members,
    rancanganTahunan,
    weeklyReports,
  };
}

function parseAllSheets(sections) {
  const rekodRows = sections.REKOD_INDUK || [];
  const rekodInduk = [];
  for (const r of rekodRows) {
    if (r && /^\d+$/.test((r[0] || '').toString().trim())) {
      rekodInduk.push({
        bil: Number(r[0]),
        code: (r[1] || '').trim(),
        title: (r[2] || '').trim(),
        category: (r[3] || '').trim(),
        penyelaras: (r[4] || '').trim(),
        motoUnit: (r[5] || '').trim(),
        totalMembers: Number(r[6]) || 0,
        mingguLengkap: (r[7] || '').trim(),
        purataKehadiran: (r[8] || '').trim(),
      });
    }
  }

  const units = [];
  const orderedCodes =
    rekodInduk.length > 0
      ? rekodInduk.map((r) => r.code)
      : Object.keys(sections).filter((k) => k !== 'REKOD_INDUK');

  for (const code of orderedCodes) {
    if (!sections[code]) continue;
    units.push(parseUnitSheet(code, sections[code]));
  }

  units.sort((a, b) => {
    const ca = CATEGORY_ORDER.indexOf(a.category);
    const cb = CATEGORY_ORDER.indexOf(b.category);
    if (ca !== cb) return (ca === -1 ? 99 : ca) - (cb === -1 ? 99 : cb);
    return 0;
  });

  return {
    rekodInduk,
    units,
    syncedAt: new Date().toISOString(),
  };
}

module.exports = {
  CATEGORY_ORDER,
  parseReadAllOutput,
  parseUnitSheet,
  parseAllSheets,
};
