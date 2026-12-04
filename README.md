# RaporSync SD — Aplikasi Pengolahan Nilai Raport (Apps Script + GitHub Pages)

Aplikasi pengolahan nilai harian per Tujuan Pembelajaran (TP), STS, SAS, Nilai Raport, dan format import e-Rapor SD (`T` / `R`) yang terhubung ke Google Spreadsheet melalui Google Apps Script.

## Fitur Utama
1. **Login Peran & Sinkronisasi Lintas Kelas:** Guru Kelas I, II, III, IV, V, VI, Guru Mapel **PAI**, Guru Mapel **PJOK**, serta **Admin / Operator**. Nilai PAI dan PJOK dari Guru Mapel otomatis masuk ke kelas I–VI secara *read-only*.
2. **Menu Input Nilai:** Input nilai harian per TP, STS, dan SAS dengan rumus otomatis `Nilai Raport = ROUND((Rata-rata Harian + STS + SAS) / 3)`.
3. **Menu HASIL (e-Rapor):** Tabel format import e-Rapor (`NO | NISN | NAMA SISWA | NILAI RAPOR | TINGKAT KETERCAPAIAN TP | VALIDASI NILAI`) dengan dropdown `T` (Tercapai Optimal) dan `R` (Perlu Dioptimalkan), blok `KETERANGAN`, Leger Kelas, serta ekspor langsung ke `.xlsx`.
4. **Menu Setting:** Input TP langsung atau impor masal Excel `.xlsx/.csv` (template tersedia), biodata lengkap siswa (Nama, NIPD, NISN, L/P, Tempat & Tanggal Lahir, Agama, Sekolah Sebelumnya, Nama & Pekerjaan Ayah/Ibu, Alamat), profil sekolah, KKTP, dan PIN guru.

## Struktur Folder
- `gas/setup.gs`, `gas/code.gs`, `gas/appsscript.json`: Backend API Google Apps Script & inisialisasi Safe Migration 8 tab Google Sheets.
- `frontend/`: Aplikasi Next.js Static Export (`output: 'export'`) siap deploy ke GitHub Pages.
- `.github/workflows/deploy.yml`: Workflow GitHub Actions untuk build & deploy otomatis ke GitHub Pages.

## Cara Menjalankan Lokal
```bash
cd frontend
npm install
npm run dev
```

## Cara Pasang Google Apps Script & GitHub Pages
Lihat instruksi langkah demi langkah di halaman **`/panduan/`** di dalam aplikasi atau di [prd.md](prd.md).
