export const site = {
  name: 'RaporSync SD',
  tagline: 'Pengolahan Nilai Harian, STS, SAS & Ketercapaian TP Terintegrasi e-Rapor',
  description:
    'Aplikasi pengolahan nilai raport sekolah dasar berbasis Google Apps Script dan Google Spreadsheet dengan sinkronisasi otomatis nilai Guru Mapel PAI & PJOK ke Kelas I–VI serta ekspor format e-Rapor.',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://raporsync-sd.github.io',
  email: 'sdn2cijemitciniru@gmail.com',
  schoolDefault: 'SDN 2 Cijemit',
  defaultGasUrl: process.env.NEXT_PUBLIC_GAS_URL || '',
};

export interface RoleOption {
  roleCode: string;
  namaTampilan: string;
  badge: string;
  kelasLabel: string;
  scopeDesc: string;
}

export const ROLE_OPTIONS: RoleOption[] = [
  { roleCode: 'GURU_KLS_1', namaTampilan: 'Guru Kelas I', badge: 'KLS 1', kelasLabel: 'Kelas 1', scopeDesc: 'Semua mapel Kelas 1 (PAI & PJOK otomatis sinkron)' },
  { roleCode: 'GURU_KLS_2', namaTampilan: 'Guru Kelas II', badge: 'KLS 2', kelasLabel: 'Kelas 2', scopeDesc: 'Semua mapel Kelas 2 (PAI & PJOK otomatis sinkron)' },
  { roleCode: 'GURU_KLS_3', namaTampilan: 'Guru Kelas III', badge: 'KLS 3', kelasLabel: 'Kelas 3', scopeDesc: 'Semua mapel Kelas 3 (PAI & PJOK otomatis sinkron)' },
  { roleCode: 'GURU_KLS_4', namaTampilan: 'Guru Kelas IV', badge: 'KLS 4', kelasLabel: 'Kelas 4', scopeDesc: 'Semua mapel Kelas 4 (PAI & PJOK otomatis sinkron)' },
  { roleCode: 'GURU_KLS_5', namaTampilan: 'Guru Kelas V', badge: 'KLS 5', kelasLabel: 'Kelas 5', scopeDesc: 'Semua mapel Kelas 5 (PAI & PJOK otomatis sinkron)' },
  { roleCode: 'GURU_KLS_6', namaTampilan: 'Guru Kelas VI', badge: 'KLS 6', kelasLabel: 'Kelas 6', scopeDesc: 'Semua mapel Kelas 6 (PAI & PJOK otomatis sinkron)' },
  { roleCode: 'GURU_PAI', namaTampilan: 'Guru Mapel PAI', badge: 'PAI', kelasLabel: 'Kelas 1–6', scopeDesc: 'Input PAI Kelas I–VI, otomatis masuk ke kelas' },
  { roleCode: 'GURU_PJOK', namaTampilan: 'Guru Mapel PJOK', badge: 'PJOK', kelasLabel: 'Kelas 1–6', scopeDesc: 'Input PJOK Kelas I–VI, otomatis masuk ke kelas' },
  { roleCode: 'ADMIN', namaTampilan: 'Admin / Operator', badge: 'ADMIN', kelasLabel: 'Semua Kelas', scopeDesc: 'Profil sekolah, KKTP, mapel, dan PIN semua guru' },
];
