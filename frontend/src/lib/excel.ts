import * as XLSX from 'xlsx';
import type { SiswaItem, TPItem } from './api';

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
  sumatifMap: Record<string, { nilaiRaport: number | string }>;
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
    const allFilled = nilaiRaport !== '' && (tps.length === 0 || statuses.every((s) => s === 'T' || s === 'R'));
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
