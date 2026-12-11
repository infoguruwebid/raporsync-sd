import * as XLSX from 'xlsx';
import type { SiswaItem, TPItem } from './api';

export function isSumatifComplete(sum?: {
  rataHarian?: number | string;
  sts?: number | string;
  sas?: number | string;
  nilaiRaport?: number | string;
}): boolean {
  if (!sum) return false;
  const hasVal = (v: number | string | undefined) => v !== '' && v !== null && v !== undefined;
  return hasVal(sum.rataHarian) && hasVal(sum.sts) && hasVal(sum.sas) && hasVal(sum.nilaiRaport);
}

/**
 * Ekspor Excel persis format import e-Rapor pada foto referensi:
 * Baris 1: FORMAT IMPORT NILAI RAPOR [MAPEL], KELAS [KELAS]
 * Baris 3-4: NO | NISN | NAMA SISWA | NILAI RAPOR | TINGKAT KETERCAPAIAN TP (TP...) | VALIDASI NILAI
 * Bawah tabel: KETERANGAN : > KODE_TP : Deskripsi
 */
export function exportHasilERaporXlsx(params: {
  mapelNama: string;
  kelas: number;
  students: SiswaItem[];
  tps: TPItem[];
  sumatifMap: Record<string, { rataHarian: number | string; sts: number | string; sas: number | string; nilaiRaport: number | string }>;
  hasilMap: Record<string, { status: string }>;
}) {
  const { mapelNama, kelas, students, tps, sumatifMap, hasilMap } = params;
  const aoa: (string | number)[][] = [];
  aoa.push([`FORMAT IMPORT NILAI RAPOR ${mapelNama.toUpperCase()} , KELAS KELAS ${kelas}`]);
  aoa.push([]);

  const tpCodes = tps.map((t) => t.kodeTP);
  const topHeader = ['NO', 'NISN', 'NAMA SISWA', 'NILAI RAPOR', 'TINGKAT KETERCAPAIAN TP'];
  for (let i = 1; i < Math.max(1, tpCodes.length); i++) topHeader.push('');
  topHeader.push('VALIDASI NILAI');
  aoa.push(topHeader);

  const subHeader = ['', '', '', '', ...(tpCodes.length ? tpCodes : ['-']), 'NILAI'];
  aoa.push(subHeader);

  students.forEach((st, idx) => {
    const sum = sumatifMap[st.id];
    const nilaiRaport = sum && sum.nilaiRaport !== '' && sum.nilaiRaport !== undefined ? Number(sum.nilaiRaport) : '';
    const statuses = tps.length
      ? tps.map((tp) => hasilMap[`${st.id}|${tp.id}`]?.status || '')
      : [''];
    const allFilled = isSumatifComplete(sum);
    aoa.push([idx + 1, st.nisn || '-', st.nama, nilaiRaport, ...statuses, allFilled ? 'Valid' : 'Belum Lengkap']);
  });

  aoa.push([]);
  aoa.push(['KETERANGAN :']);
  tps.forEach((tp) => {
    aoa.push([`> ${tp.kodeTP} : ${tp.deskripsi}`]);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const tpEndCol = 4 + Math.max(0, tpCodes.length - 1);
  ws['!merges'] = [
    { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } },
    { s: { r: 2, c: 1 }, e: { r: 3, c: 1 } },
    { s: { r: 2, c: 2 }, e: { r: 3, c: 2 } },
    { s: { r: 2, c: 3 }, e: { r: 3, c: 3 } },
    { s: { r: 2, c: 4 }, e: { r: 2, c: tpEndCol } },
  ];
  ws['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 30 },
    { wch: 13 },
    ...tpCodes.map(() => ({ wch: 10 })),
    { wch: 15 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Format e-Rapor');
  const safeName = mapelNama.replace(/[^a-zA-Z0-9]+/g, '_');
  XLSX.writeFile(wb, `FORMAT_ERAPOR_${safeName}_KELAS_${kelas}.xlsx`);
}

export function downloadTemplateTPXlsx(kelasDefault: number, mapelDefault: string, semesterDefault: number) {
  const rows = [
    ['Kelas', 'KodeMapel', 'Semester', 'KodeTP', 'LingkupMateri', 'DeskripsiTP', 'Urutan'],
    [kelasDefault, mapelDefault, semesterDefault, `TP.${kelasDefault}11`, 'Contoh Lingkup Materi 1', 'Peserta didik mampu menjelaskan konsep dasar materi pembelajaran dengan tepat.', 1],
    [kelasDefault, mapelDefault, semesterDefault, `TP.${kelasDefault}12`, 'Contoh Lingkup Materi 1', 'Peserta didik mampu mempraktikkan keterampilan dasar sesuai tujuan pembelajaran.', 2],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 28 }, { wch: 64 }, { wch: 8 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template TP');
  XLSX.writeFile(wb, `TEMPLATE_IMPOR_TP_KELAS_${kelasDefault}.xlsx`);
}

export function downloadTemplateSiswaXlsx(kelasDefault: number) {
  const rows = [
    ['Kelas', 'NIPD', 'NISN', 'NamaSiswa', 'JenisKelamin', 'TempatLahir', 'TanggalLahir', 'Agama', 'SekolahSebelumnya', 'AlamatSiswa', 'NamaAyah', 'NamaIbu', 'PekerjaanAyah', 'PekerjaanIbu'],
    [kelasDefault, '252601099', '3190001234', 'CONTOH NAMA SISWA', 'L', 'Kuningan', '2018-05-12', 'Islam', 'TK Pertiwi', 'Dusun Ciloa', 'NAMA AYAH', 'NAMA IBU', 'Petani', 'Ibu Rumah Tangga'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = rows[0].map(() => ({ wch: 18 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Siswa');
  XLSX.writeFile(wb, `TEMPLATE_IMPOR_SISWA_KELAS_${kelasDefault}.xlsx`);
}

export async function parseExcelFile(file: File): Promise<Record<string, unknown>[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
}

/**
 * Unduh format upload nilai masal dinamis per Kelas + Mapel + Semester.
 * Kolom: NO | ID_SISWA | NISN | NAMA_SISWA | [KodeTP_1..] | STS | SAS
 */
export function downloadTemplateNilaiXlsx(params: {
  kelas: number;
  mapel: string;
  mapelNama: string;
  semester: number;
  students: SiswaItem[];
  tps: TPItem[];
  harianMap: Record<string, number | string>;
  sumatifMap: Record<string, { sts: number | string; sas: number | string }>;
}) {
  const { kelas, mapel, mapelNama, semester, students, tps, harianMap, sumatifMap } = params;
  const tpHeaders = tps.map((t) => t.kodeTP);
  const headers = ['NO', 'ID_SISWA', 'NISN', 'NAMA_SISWA', ...tpHeaders, 'STS', 'SAS'];
  const rows: (string | number)[][] = [headers];

  students.forEach((st, idx) => {
    const tpVals = tps.map((tp) => {
      const val = harianMap[`${st.id}|${tp.id}`];
      return val !== undefined && val !== '' ? Number(val) : '';
    });
    const sum = sumatifMap[st.id];
    const sts = sum && sum.sts !== undefined && sum.sts !== '' ? Number(sum.sts) : '';
    const sas = sum && sum.sas !== undefined && sum.sas !== '' ? Number(sum.sas) : '';
    rows.push([idx + 1, st.id, st.nisn || '', st.nama, ...tpVals, sts, sas]);
  });

  const ws1 = XLSX.utils.aoa_to_sheet(rows);
  ws1['!cols'] = [
    { wch: 5 },
    { wch: 16 },
    { wch: 14 },
    { wch: 28 },
    ...tpHeaders.map(() => ({ wch: 10 })),
    { wch: 9 },
    { wch: 9 },
  ];

  const ketRows: (string | number)[][] = [
    [`KETERANGAN TUJUAN PEMBELAJARAN — ${mapelNama.toUpperCase()} (KELAS ${kelas}, SEMESTER ${semester})`],
    ['PETUNJUK', 'Isi nilai angka 0 - 100 pada sheet "Template Input Nilai", jangan ubah kolom ID_SISWA atau nama header Kode TP.'],
    [],
    ['KODE_TP', 'LINGKUP_MATERI', 'DESKRIPSI_TP'],
    ...tps.map((tp) => [tp.kodeTP, tp.lingkupMateri || '-', tp.deskripsi]),
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(ketRows);
  ws2['!cols'] = [{ wch: 14 }, { wch: 28 }, { wch: 70 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws1, 'Template Input Nilai');
  XLSX.utils.book_append_sheet(wb, ws2, 'Keterangan TP');
  XLSX.writeFile(wb, `FORMAT_UPLOAD_NILAI_${mapel}_KLS${kelas}_SEM${semester}.xlsx`);
}

export function exportJuaraKelasXlsx(params: {
  tahunPelajaran: string;
  semester: number;
  classes: Array<{
    kelas: number;
    ranking: Array<{
      peringkat: number;
      nisn: string;
      nama: string;
      totalNilai: number;
      rataRata: number;
      mapelTerisi: number;
      totalMapel: number;
    }>;
  }>;
}) {
  const wb = XLSX.utils.book_new();
  params.classes.forEach((cls) => {
    const aoa: (string | number)[][] = [
      [`REKAP JUARA & PERINGKAT KELAS ${cls.kelas} (TA ${params.tahunPelajaran} - SEMESTER ${params.semester})`],
      [],
      ['PERINGKAT', 'NISN', 'NAMA SISWA', 'TOTAL NILAI', 'RATA-RATA', 'KELENGKAPAN MAPEL', 'PREDIKAT'],
      ...cls.ranking.map((r) => [
        r.peringkat,
        r.nisn || '-',
        r.nama,
        r.totalNilai,
        r.rataRata,
        `${r.mapelTerisi} / ${r.totalMapel}`,
        r.peringkat <= 3 ? `Juara ${r.peringkat}` : '-',
      ]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 11 }, { wch: 14 }, { wch: 30 }, { wch: 13 }, { wch: 12 }, { wch: 19 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, ws, `Kelas ${cls.kelas}`);
  });
  XLSX.writeFile(wb, `REKAP_JUARA_KELAS_SEM${params.semester}.xlsx`);
}

export function exportKehadiranXlsx(params: {
  kelas: number;
  semester: number;
  tahunPelajaran: string;
  students: SiswaItem[];
  kehadiranMap: Record<string, { sakit: number; ijin: number; tanpaKeterangan: number }>;
}) {
  const aoa: (string | number)[][] = [
    [`REKAP KETIDAKHADIRAN SISWA KELAS ${params.kelas} (TA ${params.tahunPelajaran} - SEMESTER ${params.semester})`],
    [],
    ['No', 'Nama Siswa', 'NISN', 'NIS', 'Jml Ketidakhadiran', '', ''],
    ['', '', '', '', 'Sakit', 'Ijin', 'Tanpa Keterangan'],
    ...params.students.map((st, idx) => {
      const k = params.kehadiranMap[st.id] || { sakit: 0, ijin: 0, tanpaKeterangan: 0 };
      return [idx + 1, st.nama, st.nisn || '-', st.nipd || '-', k.sakit, k.ijin, k.tanpaKeterangan];
    }),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } },
    { s: { r: 2, c: 1 }, e: { r: 3, c: 1 } },
    { s: { r: 2, c: 2 }, e: { r: 3, c: 2 } },
    { s: { r: 2, c: 3 }, e: { r: 3, c: 3 } },
    { s: { r: 2, c: 4 }, e: { r: 2, c: 6 } },
  ];
  ws['!cols'] = [{ wch: 5 }, { wch: 30 }, { wch: 14 }, { wch: 14 }, { wch: 10 }, { wch: 10 }, { wch: 18 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Kehadiran');
  XLSX.writeFile(wb, `KEHADIRAN_KELAS_${params.kelas}_SEM${params.semester}.xlsx`);
}

export function exportRekapNilaiXlsx(params: {
  namaSekolah: string;
  kelas: number;
  semester: number;
  tahunPelajaran: string;
  kepalaSekolah?: string;
  nipKepsek?: string;
  guruKelas?: string;
  nipGuru?: string;
  tempatTanggal?: string;
  mapels: Array<{ kode: string; nama: string }>;
  rows: Array<{
    no: number;
    nama: string;
    scores: Array<number | string>;
    jml: number;
    capaianKelas: number | string;
    rataRata: number | string;
  }>;
}) {
  const {
    namaSekolah,
    kelas,
    semester,
    tahunPelajaran,
    kepalaSekolah,
    nipKepsek,
    guruKelas,
    nipGuru,
    tempatTanggal,
    mapels,
    rows,
  } = params;
  const semText = semester === 1 ? 'SEMESTER I (GANJIL)' : 'SEMESTER II (GENAP)';
  const romawi = ['I', 'II', 'III', 'IV', 'V', 'VI'][kelas - 1] || String(kelas);
  const mapelHeaders = mapels.map((m) => m.nama);
  const rekapSpan = Math.max(1, mapelHeaders.length + 2);
  const topRow: (string | number)[] = ['NO', 'Nama Siswa', 'REKAP MAPEL'];
  for (let i = 1; i < rekapSpan; i++) topRow.push('');
  topRow.push('Rata-Rata');

  const subRow: (string | number)[] = ['', '', ...mapelHeaders, 'JML', 'CAPAIAN KELAS', ''];
  const lastMapelCol = 2 + rekapSpan - 1;
  const totalCols = lastMapelCol + 2;
  const rightSignCol = Math.max(4, totalCols - 4);

  const makeSignRow = (leftText: string, rightText: string): (string | number)[] => {
    const row: (string | number)[] = new Array(totalCols).fill('');
    row[1] = leftText;
    row[rightSignCol] = rightText;
    return row;
  };

  const aoa: (string | number)[][] = [
    [namaSekolah.toUpperCase()],
    [semText],
    [`TAHUN PELAJARAN ${tahunPelajaran} · KELAS ${kelas}`],
    [],
    topRow,
    subRow,
    ...rows.map((r) => [r.no, r.nama, ...r.scores, r.jml, r.capaianKelas, r.rataRata]),
    [],
    makeSignRow('Mengetahui,', tempatTanggal || '.........................., ....................'),
    makeSignRow('Kepala Sekolah,', `Guru Kelas ${romawi},`),
    [],
    [],
    [],
    makeSignRow(kepalaSekolah || '......................................', guruKelas || '......................................'),
    makeSignRow(`NIP. ${nipKepsek || '-'}`, `NIP. ${nipGuru || '-'}`),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 4, c: 0 }, e: { r: 5, c: 0 } },
    { s: { r: 4, c: 1 }, e: { r: 5, c: 1 } },
    { s: { r: 4, c: 2 }, e: { r: 4, c: lastMapelCol } },
    { s: { r: 4, c: lastMapelCol + 1 }, e: { r: 5, c: lastMapelCol + 1 } },
  ];
  ws['!cols'] = [
    { wch: 5 },
    { wch: 28 },
    ...mapelHeaders.map(() => ({ wch: 14 })),
    { wch: 9 },
    { wch: 15 },
    { wch: 11 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Nilai');
  XLSX.writeFile(wb, `REKAP_NILAI_KELAS_${kelas}_SEM${semester}.xlsx`);
}

export interface TarafSerapExcelRow {
  no: number;
  namaMapel: string;
  kkm: number | string;
  sasAvg: number | string;
  sasMax: number | string;
  sasMin: number | string;
  raportAvg: number | string;
  raportMax: number | string;
  raportMin: number | string;
  persentaseKet: string;
}

export function exportTarafSerapXlsx(params: {
  namaSekolah: string;
  kecamatan: string;
  kabupaten: string;
  kelas: number;
  semester: number;
  tahunPelajaran: string;
  kepalaSekolah?: string;
  nipKepsek?: string;
  guruKelas?: string;
  nipGuru?: string;
  tempatTanggal?: string;
  rows: TarafSerapExcelRow[];
  jumlahRow: (string | number)[];
  rataRow: (string | number)[];
}) {
  const {
    namaSekolah,
    kecamatan,
    kabupaten,
    kelas,
    semester,
    tahunPelajaran,
    kepalaSekolah,
    nipKepsek,
    guruKelas,
    nipGuru,
    tempatTanggal,
    rows,
    jumlahRow,
    rataRow,
  } = params;

  const romawiKelas = ['I', 'II', 'III', 'IV', 'V', 'VI'][kelas - 1] || String(kelas);
  const kataKelas = ['SATU', 'DUA', 'TIGA', 'EMPAT', 'LIMA', 'ENAM'][kelas - 1] || '';
  const romawiSem = semester === 1 ? 'I' : 'II';
  const kataSem = semester === 1 ? 'SATU' : 'DUA';

  const makeSignRow = (leftText: string, rightText: string): (string | number)[] => {
    const r: (string | number)[] = new Array(10).fill('');
    r[1] = leftText;
    r[6] = rightText;
    return r;
  };

  const aoa: (string | number)[][] = [
    [`TARAF SERAP SEMESTER ${romawiSem} TAHUN ${tahunPelajaran}`],
    ['KELAS', `: ${romawiKelas}${kataKelas ? ` (${kataKelas})` : ''}`],
    ['SEMESTER', `: ${romawiSem} (${kataSem})`],
    ['SEKOLAH', `: ${namaSekolah.toUpperCase()}`],
    ['KECAMATAN', `: ${(kecamatan || '-').toUpperCase()}`],
    ['KABUPATEN', `: ${(kabupaten || '-').toUpperCase()}`],
    [],
    ['No', 'Nama Pelajaran', 'KKM', 'SAS', '', '', 'Nilai Raport', '', '', 'Persentase Ket'],
    ['', '', '', 'Rata-Rata', 'Tertinggi', 'Terendah', 'Rata-Rata', 'Tertinggi', 'Terendah', ''],
    ...rows.map((r) => [
      r.no,
      r.namaMapel,
      r.kkm,
      r.sasAvg,
      r.sasMax,
      r.sasMin,
      r.raportAvg,
      r.raportMax,
      r.raportMin,
      r.persentaseKet,
    ]),
    jumlahRow,
    rataRow,
    [],
    makeSignRow('Mengetahui,', tempatTanggal || '.........................., ....................'),
    makeSignRow('Kepala Sekolah,', `Guru Kelas ${romawiKelas},`),
    [],
    [],
    [],
    makeSignRow(kepalaSekolah || '......................................', guruKelas || '......................................'),
    makeSignRow(`NIP. ${nipKepsek || '-'}`, `NIP. ${nipGuru || '-'}`),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 7, c: 0 }, e: { r: 8, c: 0 } },
    { s: { r: 7, c: 1 }, e: { r: 8, c: 1 } },
    { s: { r: 7, c: 2 }, e: { r: 8, c: 2 } },
    { s: { r: 7, c: 3 }, e: { r: 7, c: 5 } },
    { s: { r: 7, c: 6 }, e: { r: 7, c: 8 } },
    { s: { r: 7, c: 9 }, e: { r: 8, c: 9 } },
  ];
  ws['!cols'] = [
    { wch: 5 },
    { wch: 28 },
    { wch: 8 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 16 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Taraf Serap');
  XLSX.writeFile(wb, `TARAF_SERAP_KELAS_${kelas}_SEM${semester}.xlsx`);
}
