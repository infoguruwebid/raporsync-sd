# Dokumen Spesifikasi Kebutuhan Produk (PRD)
**Sistem:** Aplikasi Pendukung Pengolahan Nilai Raport SD (e-Rapor Companion)  
**Sekolah Referensi:** SDN 2 Cijemit, Kec. Ciniru, Kab. Kuningan, Jawa Barat (dapat dikustomisasi untuk sekolah lain di menu Setting)  
**Versi Blueprint:** 1.0.0  

---

## ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)

### 1. Nama Projek & Problem Statement
- **Nama Projek:** **RaporSync SD** *(Sistem Pengolahan Nilai Harian, STS, SAS & Ketercapaian TP Terintegrasi e-Rapor)* — bebas disesuaikan nama sekolah/lembaga pada menu Setting.
- **Masalah yang Diselesaikan:**
  1. Pengolahan nilai Kurikulum Merdeka di file Excel `.xlsb` (39 sheet) rentan salah rumus saat disalin antarkelas, berat dibuka di HP, dan sulit dikerjakan secara kolaboratif oleh beberapa guru bersamaan.
  2. Nilai mata pelajaran **Pendidikan Agama Islam (PAI)** dan **PJOK** yang diajar oleh Guru Mapel sering kali harus diketik ulang oleh Guru Kelas I–VI ke leger/raport masing-masing kelas.
  3. Pengisian Tujuan Pembelajaran (TP) dan penentuan status ketercapaian **`T` (Tercapai Optimal)** dan **`R` (Perlu Dioptimalkan/Peningkatan)** sesuai format import e-Rapor SD memakan waktu lama jika tidak terhubung otomatis dengan nilai harian siswa.
- **Solusi:** Aplikasi web responsif (HP & Desktop) bergaya **Editorial Akademik Modern** yang di-deploy ke **GitHub Pages** dan terhubung langsung secara real-time ke **Google Spreadsheet** melalui backend API **Google Apps Script**.

---

### 2. Peran Pengguna & Matriks Hak Akses
Login menggunakan **Pemilihan Jabatan/Kelas + PIN Khusus** (6 digit/karakter, dapat diubah per guru oleh Admin atau guru bersangkutan):

| Peran / Login | Cakupan Kelas | Cakupan Mata Pelajaran | Hak Akses Utama |
|---|---|---|---|
| **Guru Kelas I** | Kelas 1 | Semua Mapel Kelas 1 **kecuali** edit nilai PAI & PJOK *(read-only / otomatis tersinkron)* | Input Nilai Harian, STS, SAS mapel kelas; kelola TP mapel kelas; kelola & override dropdown `T`/`R` di HASIL; lihat nilai PAI & PJOK yang otomatis masuk; kelola data siswa kelas 1; export e-Rapor. |
| **Guru Kelas II** | Kelas 2 | Sama seperti Guru Kelas I (untuk Kelas 2) | Sama seperti Guru Kelas I (untuk Kelas 2). |
| **Guru Kelas III** | Kelas 3 | Sama seperti Guru Kelas I (untuk Kelas 3) | Sama seperti Guru Kelas I (untuk Kelas 3). |
| **Guru Kelas IV** | Kelas 4 | Sama seperti Guru Kelas I (untuk Kelas 4) | Sama seperti Guru Kelas I (untuk Kelas 4). |
| **Guru Kelas V** | Kelas 5 | Sama seperti Guru Kelas I (untuk Kelas 5) | Sama seperti Guru Kelas I (untuk Kelas 5). |
| **Guru Kelas VI** | Kelas 6 | Sama seperti Guru Kelas I (untuk Kelas 6) | Sama seperti Guru Kelas I (untuk Kelas 6). |
| **Guru Mapel PAI** | Kelas 1 s.d. 6 | Hanya **Pendidikan Agama Islam (PAI)** | Input Nilai Harian (TP), STS, SAS mapel PAI untuk seluruh kelas I–VI; isi/impor masal TP PAI per kelas; kelola dropdown `T`/`R` PAI; nilai otomatis masuk ke kelas I–VI. |
| **Guru Mapel PJOK** | Kelas 1 s.d. 6 | Hanya **Pendidikan Jasmani, Olahraga & Kesehatan (PJOK)** | Input Nilai Harian (TP), STS, SAS mapel PJOK untuk seluruh kelas I–VI; isi/impor masal TP PJOK per kelas; kelola dropdown `T`/`R` PJOK; nilai otomatis masuk ke kelas I–VI. |
| **Admin / Operator** | Kelas 1 s.d. 6 | Seluruh Mapel | Kelola Profil Sekolah, Daftar Guru & Reset PIN, Daftar Mapel per Kelas, KKTP Global/Per-Mapel, Impor Masal Data Siswa & TP lintas kelas, Audit & Sinkronisasi penuh. |

> **Catatan Integritas Data Lintas Peran:** Guru Kelas tetap dapat **melihat** nilai PAI & PJOK serta status `T`/`R` kelasnya di menu **HASIL** (dan mengekspor ke e-Rapor), namun kolom edit skor PAI & PJOK dikunci pada akun Guru Kelas dengan penanda `"Disinkronkan dari Guru Mapel PAI/PJOK"` agar tidak terjadi timpa-menimpa data.

---

### 3. Arsitektur & Lingkungan Kerja
1. **Frontend (GitHub Pages — `/frontend`):**
   - Stack: **Next.js (App Router, TypeScript, Static Export `output: 'export'`)** + **GSAP** + **Lenis** + ikon vektor SVG inline + **SheetJS (`xlsx`)** untuk export & impor masal Excel langsung di browser.
   - Alasan pemilihan stack: Menghasilkan HTML statis berkinerja tinggi di GitHub Pages (tanpa batasan iframe Google Apps Script), mendukung penuh transisi halus dan standar kualitas **Awwwards / Jury** (`shoot.mjs`, `audit.mjs`, Playwright), serta responsif untuk HP (390px) dan Desktop (1440px).
   - Terhubung ke Backend GAS melalui `fetch()` HTTPS (CORS-safe POST `text/plain` JSON payload / GET query) dengan **Client-Side In-Memory Caching** agar perpindahan antar menu instan (0 detik) dan hemat kuota eksekusi Apps Script, dilengkapi tombol **"Refresh Data"** di setiap modul.
2. **Backend & Database (Google Apps Script + Google Spreadsheet — `/gas`):**
   - `gas/code.gs`: Backend API controller (`doGet`, `doPost`), verifikasi token/PIN sesi, CRUD & search/filter/pagination murni di server, `LockService.getScriptLock()` untuk mencegah tabrakan data multi-user, serta generator ID sekuensial (`MAX + 1`).
   - `gas/setup.gs`: Inisialisasi sheet otomatis (**Safe Migration** — idempoten, non-destruktif, tanpa karakter underscore `_` pada nama tab sheet, penambahan kolom baru di posisi paling kanan, dan seed data awal hanya jika tab masih kosong).
   - `gas/appsscript.json`: Konfigurasi manifest Web App Google Apps Script (`EXECUTE_AS_USER_DEPLOYING`, `ANYONE_ANONYMOUS` agar dapat diakses oleh frontend GitHub Pages dengan autentikasi PIN berbasis aplikasi).
3. **Alur Deploy & Repository GitHub:**
   - Root repo menyimpan folder `frontend/` (otomatis ter-deploy ke **GitHub Pages** via GitHub Actions `.github/workflows/deploy.yml`) dan folder `gas/` (siap copy-paste ke editor Google Apps Script atau push otomatis via `clasp`).

---

### 4. Alur Kerja Aplikasi (User Flow)
1. **Halaman Gerbang / Login:**
   - Guru membuka URL GitHub Pages -> muncul halaman utama beridentitas sekolah + kartu login pilih peran (**Guru Kelas I–VI**, **Guru PAI**, **Guru PJOK**, atau **Admin/Operator**) + input PIN 6 digit (tersedia juga tombol *Demo / Setup URL API GAS* saat pertama kali menghubungkan Spreadsheet).
   - Setelah PIN terverifikasi oleh `code.gs`, pengguna diarahkan ke **Dashboard Ringkas** (Grid 2–3 kolom metrik utama: Jumlah Siswa, Kelengkapan Nilai Mapel, Status Sinkronisasi PAI/PJOK, dan pintasan menu).
2. **Menu 1 — Input Nilai:**
   - Pilih **Kelas** (terkunci otomatis untuk Guru Kelas; dapat pilih Kelas I–VI untuk Guru PAI/PJOK/Admin) dan **Mata Pelajaran** + **Semester (1/2) & Tahun Pelajaran**.
   - Di dalam menu ini tersedia 3 sub-tab / tampilan terpadu yang dapat diisi cepat:
     - **Tab Harian (Per TP):** Menampilkan daftar siswa vs kolom TP aktif (`TP.211`, `TP.212`, dst. atau `TP 1`, `TP 2`, dst.). Tiap sel menerima nilai angka `0–100`. Sistem menghitung **Rata-Rata Harian** per siswa secara otomatis.
     - **Tab STS & SAS:** Input nilai **STS (Sumatif Tengah Semester)** dan **SAS (Sumatif Akhir Semester)** per siswa (`0–100`).
     - **Rekap & Nilai Raport Otomatis:** Menampilkan kolom ringkasan real-time:
       $$\text{Nilai Raport} = \text{ROUND}\left(\frac{\text{Rata-Rata Harian} + \text{Nilai STS} + \text{Nilai SAS}}{3}\right)$$
   - Tombol **"Simpan Nilai"** mengirim perubahan ke `code.gs` (dilindungi `LockService`), sekaligus memicu pembaruan otomatis status rekomendasi `T`/`R` di sheet `HasilRaporTP` (tanpa menimpa sel `T`/`R` yang sudah di-override manual oleh guru!).
3. **Menu 2 — HASIL (Output e-Rapor):**
   - Meniru tata letak persis seperti **foto referensi e-Rapor SD** yang diunggah pengguna:
     - Header laporan: `FORMAT IMPORT NILAI RAPOR [NAMA MAPEL], KELAS [X]`
     - Kolom tabel: `NO` | `NISN` | `NAMA SISWA` | `NILAI RAPOR` | `TINGKAT KETERCAPAIAN TP` (berisi seluruh kolom kode TP aktif mapel tersebut, misal `TP.211`, `TP.212`, ... hingga `TP.21N`) | `VALIDASI NILAI` (otomatis `"Valid"` jika Nilai Raport dan seluruh TP terisi, atau `"Belum Lengkap"`).
     - Setiap sel di bawah `TINGKAT KETERCAPAIAN TP` berupa **Dropdown Interaktif**:
       - **`T`** = TP dicapai dengan Sangat Optimal *(otomatis direkomendasikan jika nilai TP $\ge$ KKTP, misal 75)*
       - **`R`** = TP masih Perlu Peningkatan / perlu dioptimalkan *(otomatis direkomendasikan jika nilai TP $<$ KKTP)*
     - Bagian bawah tabel menampilkan blok **`KETERANGAN :`** berisi daftar lengkap `> KODE_TP : Deskripsi Tujuan Pembelajaran`, serta **Deskripsi Capaian Kompetensi Raport** otomatis (gabungan narasi TP tertinggi `T` dan TP terendah `R`).
     - Untuk Guru Kelas, tersedia filter mapel termasuk **PAI** dan **PJOK** yang nilainya otomatis terisi dari inputan Guru Mapel PAI & PJOK!
     - Tombol aksi: **Simpan Perubahan Dropdown T/R**, **Sinkronkan Otomatis dari Nilai Harian**, **Export Excel Format e-Rapor (.xlsx)**, dan **Cetak / Print PDF**.
4. **Menu 3 — Setting:**
   - **Sub-menu Data Siswa:** Tambah, ubah, hapus (non-aktif), cari, dan **Impor Masal Excel/CSV** dengan kolom lengkap sesuai permintaan pengguna & Excel `.xlsb`:
     - `Nama Siswa`, `NIPD / NIS`, `NISN`, `Jenis Kelamin (L/P)`, `Tempat Lahir`, `Tanggal Lahir`, `Agama`, `Sekolah Sebelumnya`, `Alamat Siswa`, `Nama Ayah`, `Nama Ibu`, `Pekerjaan Ayah`, `Pekerjaan Ibu`.
   - **Sub-menu Tujuan Pembelajaran (TP):**
     - **Isi Langsung di Aplikasi:** Form tambah/edit/hapus TP per Kelas, Mapel, Semester dengan Kode TP (contoh: `TP.211` atau `TP.611`), Lingkup Materi, dan Deskripsi TP.
     - **Impor Masal TP:** Tombol **"Unduh Template Impor TP (.xlsx)"** dengan format kolom baku (`Kode_TP | Kelas | Mapel | Semester | Lingkup_Materi | Deskripsi_TP`), lalu unggah kembali untuk langsung masuk ke Google Spreadsheet sekaligus dalam 1 klik.
   - **Sub-menu Sekolah, KKTP & Manajemen Guru (Admin/Pengguna):**
     - Pengaturan Identitas Sekolah (`Nama Sekolah`, `NPSN`, `Alamat`, `Kepala Sekolah`, `Tahun Pelajaran`, `Semester Aktif`, `Tanggal Rapor`), batas **KKTP** (default `75`), daftar **Mata Pelajaran**, serta manajemen **PIN Login** untuk Guru Kelas I–VI, PAI, PJOK, dan Admin.

---

### 5. Desain Basis Data (Google Spreadsheet)
> **Aturan Mutlak ZettBOT:** Seluruh nama tab sheet **DILARANG menggunakan karakter underscore (`_`)** dan seluruh pembacaan baris di `code.gs` wajib menggunakan **Index-Based Column Mapping (`COL`)** agar kebal terhadap perubahan teks header oleh pengguna.

1. **Tab `DataSekolah`**
   - Kolom (`COL`): `[0] IdProfil`, `[1] NamaSekolah`, `[2] NPSN`, `[3] NSS`, `[4] Alamat`, `[5] KodePos`, `[6] Desa`, `[7] Kecamatan`, `[8] Kabupaten`, `[9] Provinsi`, `[10] Email`, `[11] KepalaSekolah`, `[12] NIPKepsek`, `[13] TahunPelajaran`, `[14] SemesterAktif`, `[15] TempatTanggalRapor`, `[16] KKTPDefault`
   - Contoh baris: `SCH-2026-001 | SDN 2 Cijemit | 20213535 | 101025103008 | Dusun Ciloa | 45565 | Cijemit | Ciniru | Kuningan | Jawa Barat | sdn2cijemitciniru@gmail.com | MUNAH, S.Pd., MPd | - | 2026/2027 | 1 | Cijemit, 22 Desember 2026 | 75`

2. **Tab `DataPengguna`**
   - Kolom (`COL`): `[0] IdUser`, `[1] RoleCode`, `[2] NamaTampilan`, `[3] NamaGuru`, `[4] NIPGuru`, `[5] KelasAkses`, `[6] MapelAkses`, `[7] PinHash`, `[8] StatusAktif`
   - Contoh baris: `USR-2026-001 | GURU_KLS_2 | Guru Kelas II | ADE RUSDIANA, S.Pd. | 19820905 202221 1 006 | 2 | ALL_CLASS | 123456 | AKTIF`
   - Contoh Guru Mapel: `USR-2026-007 | GURU_PAI | Guru Mapel PAI | Guru PAI SDN 2 Cijemit | - | ALL | PAI | 123456 | AKTIF`

3. **Tab `DataMapel`**
   - Kolom (`COL`): `[0] IdMapel`, `[1] KodeMapel`, `[2] NamaMapel`, `[3] Kategori`, `[4] PemilikRole`, `[5] Urutan`
   - Contoh baris: `MPL-2026-001 | PAI | Pendidikan Agama Islam | WAJIB | GURU_PAI | 1`, `MPL-2026-002 | PPKN | Pendidikan Pancasila | WAJIB | GURU_KELAS | 2`, `MPL-2026-006 | PJOK | Pendidikan Jasmani dan Olahraga | WAJIB | GURU_PJOK | 6`, dst.

4. **Tab `DataSiswa`**
   - Kolom (`COL`): `[0] IdSiswa`, `[1] Kelas`, `[2] NIPD`, `[3] NISN`, `[4] NamaSiswa`, `[5] JenisKelamin`, `[6] TempatLahir`, `[7] TanggalLahir`, `[8] Agama`, `[9] SekolahSebelumnya`, `[10] AlamatSiswa`, `[11] NamaAyah`, `[12] NamaIbu`, `[13] PekerjaanAyah`, `[14] PekerjaanIbu`, `[15] StatusAktif`
   - Contoh baris: `SIS-202607-001 | 2 | 252601001 | 3194042945 | ADZKIA NASHA GIANA | P | KUNINGAN | 2019-05-05 | Islam | TK PGRI Cijemit | Dusun Bakom | AGI MARYAGIANA | DESI KARTIKA | Petani | Tidak bekerja | AKTIF`

5. **Tab `DataTP`**
   - Kolom (`COL`): `[0] IdTP`, `[1] Kelas`, `[2] KodeMapel`, `[3] Semester`, `[4] KodeTP`, `[5] LingkupMateri`, `[6] DeskripsiTP`, `[7] Urutan`, `[8] StatusAktif`
   - Contoh baris: `TP-202607-001 | 2 | PPKN | 1 | TP.211 | Pancasila Dasar Negaraku | Menyebutkan bunyi kelima sila dan simbol Pancasila dengan benar. | 1 | AKTIF`

6. **Tab `NilaiHarianTP`**
   - Kolom (`COL`): `[0] IdNilaiTP`, `[1] TahunPelajaran`, `[2] Semester`, `[3] Kelas`, `[4] KodeMapel`, `[5] IdSiswa`, `[6] IdTP`, `[7] SkorHarian`, `[8] UpdatedAt`, `[9] UpdatedBy`
   - Contoh baris: `NH-202607-001 | 2026/2027 | 1 | 2 | PPKN | SIS-202607-001 | TP-202607-001 | 88 | 2026-12-04T09:00:00Z | USR-2026-002`

7. **Tab `NilaiSumatif`**
   - Kolom (`COL`): `[0] IdSumatif`, `[1] TahunPelajaran`, `[2] Semester`, `[3] Kelas`, `[4] KodeMapel`, `[5] IdSiswa`, `[6] RataHarian`, `[7] NilaiSTS`, `[8] NilaiSAS`, `[9] NilaiRaport`, `[10] UpdatedAt`, `[11] UpdatedBy`
   - Contoh baris: `SUM-202607-001 | 2026/2027 | 1 | 2 | PPKN | SIS-202607-001 | 86.5 | 84 | 88 | 86 | 2026-12-04T09:05:00Z | USR-2026-002`

8. **Tab `HasilRaporTP`**
   - Kolom (`COL`): `[0] IdHasil`, `[1] TahunPelajaran`, `[2] Semester`, `[3] Kelas`, `[4] KodeMapel`, `[5] IdSiswa`, `[6] IdTP`, `[7] StatusKetercapaian`, `[8] IsManualOverride`, `[9] UpdatedAt`, `[10] UpdatedBy`
   - Contoh baris: `HSL-202607-001 | 2026/2027 | 1 | 2 | PPKN | SIS-202607-001 | TP-202607-001 | T | FALSE | 2026-12-04T09:05:00Z | USR-2026-002`

---

### 6. Aturan Validasi & Logika Khusus
1. **Formula Nilai Raport (Exact Match):**
   - `RataHarian` = rata-rata nilai dari seluruh TP aktif yang sudah terisi nilainya untuk siswa & mapel tersebut.
   - `NilaiRaport` = `Math.round((RataHarian + NilaiSTS + NilaiSAS) / 3)` *(dibulatkan bilangan bulat 0–100 sesuai standar e-Rapor SD)*. Jika salah satu komponen STS/SAS belum diisi, sistem menampilkan preview sementara dengan penanda `"Belum Lengkap"` pada kolom Validasi Nilai.
2. **Validasi Skor & Input:**
   - Semua input nilai hanya menerima angka `0` s.d. `100`.
   - Status di menu HASIL hanya menerima `'T'`, `'R'`, atau `''` (kosong).
   - NISN diverifikasi numerik (10 digit dianjurkan, peringatan non-blokir jika berbeda) dan tidak boleh duplikat dalam satu kelas aktif.
   - Seluruh payload eksternal disanitasi dari karakter injeksi formula spreadsheet (`=`, `+`, `-`, `@` di awal string teks).
3. **Otomatisasi & Override Dropdown `T` / `R`:**
   - Saat nilai harian TP disimpan: jika `IsManualOverride === false` (atau belum ada baris di `HasilRaporTP`), sistem otomatis mengisi `T` bila `SkorHarian >= KKTP` dan `R` bila `SkorHarian < KKTP`.
   - Saat guru mengubah dropdown `T`/`R` di menu **HASIL**, `IsManualOverride` ditandai `TRUE` sehingga perubahan manual guru terjaga aman dan tidak tertimpa. Guru tetap dapat menekan tombol **"Reset Otomatis dari Nilai Harian"** kapan saja.
4. **Sinkronisasi Lintas Peran (PAI & PJOK):**
   - Semua data PAI dan PJOK disimpan berdasarkan kunci `(TahunPelajaran, Semester, Kelas, KodeMapel='PAI'|'PJOK', IdSiswa)` pada sheet yang sama.
   - Karena menggunakan single-source-of-truth pada sheet `NilaiSumatif` dan `HasilRaporTP`, setiap penyimpanan dari Guru PAI/PJOK langsung terbaca instan di menu HASIL dan Leger milik Guru Kelas I–VI.
5. **Penomoran ID Otomatis Anti-Tabrakan:**
   - Setiap pembuatan record baru memakai `LockService.getScriptLock().waitLock(15000)` dan memindai suffix nomor tertinggi (`MAX + 1`) pada periode `YYYYMM` berjalan (`PREFIX-YYYYMM-XXX`).
6. **Search, Filter & Pagination Murni di Backend:**
   - Endpoint `listSiswa`, `listTP`, `getGradeMatrix`, `getHasilMatrix` mendukung parameter `search`, `kelas`, `mapel`, `semester`, `limit`, dan `offset` yang dieksekusi langsung di Google Apps Script (`code.gs`).

---

### 7. Rencana Antarmuka & Standar Awwwards (`/awwwards` + `/jury`)
- **Konsep Visual (*Design System*):** **"Buku Induk & Lembar Nilai Cetak Kontemporer" (Editorial Akademik Modern / Anti-AI)** — terinspirasi kerapian buku induk sekolah Indonesia yang bersih, dipadu grid Swiss presisi dan kejelasan tipografi editorial.
  - **Palet Warna:** Ground `#F8F7F4` (kertas gading hangat), Surface `#FFFFFF`, Ink `#111613` (tinta arang), Muted `#5A655E`, Hairline `#E2E5E0`, Accent `#14532D` (Hijau Zamrud Pendidikan) + Signal `T` (`#15803D` / Emerald lembut) & `R` (`#B45309` / Amber hangat).
  - **Tipografi:** Google Fonts **Schibsted Grotesk** / **Host Grotesk** (display & UI tajam) + **JetBrains Mono** (tabular numerals untuk NISN, skor nilai, kode TP `TP.211`, dan metrik).
  - **Motion & Interaksi (GSAP + Lenis):** Transisi halaman/tab halus tanpa hard-cut, micro-interaction pada setiap tombol primer, baris tabel, dan dropdown `T`/`R`, serta dukungan penuh `prefers-reduced-motion` dan aksesibilitas keyboard (`focus-visible`).
- **Struktur Navigasi (Mobile-Friendly First):**
  - **Desktop & HP:** Bilah navigasi utama berisi menu esensial: **Dashboard**, **Input Nilai**, **HASIL (e-Rapor)**, **Setting**, plus tombol overflow **"Lainnya"** di sisi kanan (Info Akun, Ganti Kelas/Peran, Pengaturan API Spreadsheet, Keluar).
  - **Kartu Metrik Dashboard:** Tata letak Grid 2–3 kolom kompak (bukan tumpukan 1 kolom ke bawah).
  - **Tabel Penilaian & HASIL:** Skala font responsif (*fluid table typography*) dengan sticky header dan sticky kolom `NAMA SISWA` agar nyaman discroll di layar HP maupun monitor lebar, tanpa memotong nama siswa atau kode TP.

---

### 8. Kriteria Pengujian
1. **Fungsional Guru Kelas I–VI:** Login sebagai Guru Kelas II -> input nilai harian per TP, STS, dan SAS -> verifikasi Nilai Raport = `(Rata-rata Harian + STS + SAS) / 3` -> buka HASIL -> verifikasi dropdown `T`/`R` terisi otomatis dan dapat diubah manual -> export `.xlsx` sesuai format e-Rapor foto.
2. **Fungsional Guru Mapel & Sinkronisasi Otomatis:** Login sebagai Guru PAI (atau PJOK) -> pilih Kelas 2 -> input nilai PAI & simpan -> login ulang sebagai Guru Kelas II -> buka menu HASIL / Input Nilai mapel PAI -> verifikasi nilai & status `T`/`R` otomatis muncul tanpa input ulang dan berstatus read-only di Guru Kelas.
3. **Fungsional Setting & Impor Masal:** Unduh template Excel TP -> tambah/edit 5 TP -> unggah kembali -> verifikasi TP muncul di Input Nilai & kolom HASIL. Tambah/impor data siswa lengkap (NIPD, NISN, L/P, TTL, Ayah/Ibu, Pekerjaan, Sekolah Sebelumnya).
4. **Kualitas Visual & Teknis (`/jury` QA):** Build produksi statis (`next build`), jalankan `shoot.mjs` + `audit.mjs` + peninjauan critic independen: nol console error, nol horizontal overflow pada HP (390px) dan Desktop (1440px), aksesibilitas axe bersih, LCP < 2.5s, CLS < 0.05, serta skor target ≥ 8.

---

## ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

### Status Arsitektur & Lingkungan Aktif
- **Fase Saat Ini:** Implementasi selesai dan lolos `next build` (Static Export `frontend/out/`) serta verifikasi sintaks `gas/setup.gs` dan `gas/code.gs`.
- **Target Deployment:**
  - Frontend: GitHub Pages (`frontend/`, Next.js 16 Static Export + GSAP + Lenis + SheetJS + `.github/workflows/deploy.yml`).
  - Backend: Google Apps Script (`gas/setup.gs`, `gas/code.gs`, `gas/appsscript.json`) terhubung ke Google Spreadsheet.
- **Font Self-Hosted:** `Schibsted Grotesk` & `JetBrains Mono` (`frontend/src/fonts/*.woff2`) via `next/font/local`.

### Skema Kolom Database Terkini yang Sedang Berjalan
- `DataSekolah`: `IdProfil[0]`, `NamaSekolah[1]`, `NPSN[2]`, `NSS[3]`, `Alamat[4]`, `KodePos[5]`, `Desa[6]`, `Kecamatan[7]`, `Kabupaten[8]`, `Provinsi[9]`, `Email[10]`, `KepalaSekolah[11]`, `NIPKepsek[12]`, `TahunPelajaran[13]`, `SemesterAktif[14]`, `TempatTanggalRapor[15]`, `KKTPDefault[16]`
- `DataPengguna`: `IdUser[0]`, `RoleCode[1]`, `NamaTampilan[2]`, `NamaGuru[3]`, `NIPGuru[4]`, `KelasAkses[5]`, `MapelAkses[6]`, `PinHash[7]`, `StatusAktif[8]`
- `DataMapel`: `IdMapel[0]`, `KodeMapel[1]`, `NamaMapel[2]`, `Kategori[3]`, `PemilikRole[4]`, `Urutan[5]`, `KelasBerlaku[6]`
- `DataSiswa`: `IdSiswa[0]`, `Kelas[1]`, `NIPD[2]`, `NISN[3]`, `NamaSiswa[4]`, `JenisKelamin[5]`, `TempatLahir[6]`, `TanggalLahir[7]`, `Agama[8]`, `SekolahSebelumnya[9]`, `AlamatSiswa[10]`, `NamaAyah[11]`, `NamaIbu[12]`, `PekerjaanAyah[13]`, `PekerjaanIbu[14]`, `StatusAktif[15]`
- `DataTP`: `IdTP[0]`, `Kelas[1]`, `KodeMapel[2]`, `Semester[3]`, `KodeTP[4]`, `LingkupMateri[5]`, `DeskripsiTP[6]`, `Urutan[7]`, `StatusAktif[8]`
- `NilaiHarianTP`: `IdNilaiTP[0]`, `TahunPelajaran[1]`, `Semester[2]`, `Kelas[3]`, `KodeMapel[4]`, `IdSiswa[5]`, `IdTP[6]`, `SkorHarian[7]`, `UpdatedAt[8]`, `UpdatedBy[9]`
- `NilaiSumatif`: `IdSumatif[0]`, `TahunPelajaran[1]`, `Semester[2]`, `Kelas[3]`, `KodeMapel[4]`, `IdSiswa[5]`, `RataHarian[6]`, `NilaiSTS[7]`, `NilaiSAS[8]`, `NilaiRaport[9]`, `UpdatedAt[10]`, `UpdatedBy[11]`
- `HasilRaporTP`: `IdHasil[0]`, `TahunPelajaran[1]`, `Semester[2]`, `Kelas[3]`, `KodeMapel[4]`, `IdSiswa[5]`, `IdTP[6]`, `StatusKetercapaian[7]`, `IsManualOverride[8]`, `UpdatedAt[9]`, `UpdatedBy[10]`
- `DataKehadiran`: `IdKehadiran[0]`, `TahunPelajaran[1]`, `Semester[2]`, `Kelas[3]`, `IdSiswa[4]`, `Sakit[5]`, `Ijin[6]`, `TanpaKeterangan[7]`, `UpdatedAt[8]`, `UpdatedBy[9]`

### Logika Bisnis & Formula Hitung yang Berlaku Saat Ini
- `NilaiRaport = Math.round((RataHarian + NilaiSTS + NilaiSAS) / 3)`
- Otomatisasi status `T`/`R` berbasis perbandingan nilai TP siswa per mapel (`computeAutoTPStatusMap_`): jika terdapat $\ge 2$ TP bernilai dan `minScore < maxScore`, TP dengan nilai terendah (`=== minScore`) otomatis ditandai `R` dan lainnya `T`; jika baru 1 TP atau semua nilai sama, semuanya `T`. Tetap dapat di-override manual via dropdown di menu HASIL (`IsManualOverride = TRUE`).
- Baik **Guru Mapel PAI/PJOK** (untuk Kelas 1–6) maupun **Guru Kelas I–VI** (untuk kelasnya masing-masing) berwenang mengisi/mengedit nilai, status `T`/`R`, upload masal, dan TP mapel `PAI` & `PJOK` secara kolaboratif dua arah pada satu sumber data Spreadsheet.
- Mapel `Koding dan Kecerdasan Artifisial (KKA)` difilter melalui kolom `DataMapel.KelasBerlaku` agar tampil khusus di Kelas 5 (beserta 9 TP Semester 1 Fase C).

### Log Pembaruan Resmi
- `[v1.0.0]` Implementasi awal selesai: backend GAS (`gas/setup.gs`, `gas/code.gs`), frontend Next.js static export (`frontend/`), GitHub Actions deploy workflow (`.github/workflows/deploy.yml`), serta dokumen `DESIGN.md` & `README.md`.
- `[v1.0.1]` Perbaikan routing `basePath` pada adapter transisi `frontend/src/engine/next.tsx` (`stripBasePath`) agar navigasi menu di sub-path GitHub Pages (`/raporsync-sd/...`) tidak menggandakan prefix rute.
- `[v1.1.0]` Penambahan fitur **Format & Upload Nilai Masal (.xlsx/.csv)** dinamis per Kelas + Mapel + Semester pada menu Input Nilai (`InputClient.tsx`, `excel.ts`), serta **Menu Juara Kelas (`/juara/`)** yang menampilkan Ranking 1–3 dan peringkat lengkap per kelas (`code.gs` `getJuaraKelas`, `JuaraClient.tsx`, `Header.tsx`, `DashboardClient.tsx`).
- `[v1.2.0]` Penambahan **Menu Kehadiran (`/kehadiran/`)** dengan tab database `DataKehadiran` (Safe Migration otomatis di `setup.gs` & `code.gs` `ensureReady_`), serta perbaikan parsing & tampilan tanggal lahir siswa (`formatDateStr_` di `code.gs` & `formatTanggalIndo` di `SettingClient.tsx`).
- `[v1.3.0]` Penambahan Mapel **Koding dan Kecerdasan Artifisial (`KKA`)** khusus Kelas 5 beserta 9 TP Semester 1 (via kolom `KelasBerlaku` & `migrateMapelAndKKA_`), serta pembukaan izin tulis mapel `PAI` dan `PJOK` bagi akun **Guru Kelas I–VI** (`checkWritePermission_` & `filterMapelsForRoleAndClass`).
- `[v1.4.0]` Daftar deskripsi TP di bawah tabel Input Nilai (`InputClient.tsx`), otomatisasi `T`/`R` berbasis nilai TP terendah siswa (`computeAutoTPStatusMap_` di `code.gs`), bagan persentase nilai per kelas & per mapel di Dashboard (`DashboardClient.tsx`), serta tautan footer `created by UbayLabs` ke `wa.me/6289514437612` (`Footer.tsx`).
- `[v1.4.1]` Pembaruan `handleGetHasilMatrix_` (`code.gs`) agar sel non-override (`isManual === false`) selalu dihitung ulang berbasis nilai TP terendah = `R`, serta pembaruan `VALIDASI NILAI` (`isSumatifComplete` di `excel.ts` & `HasilClient.tsx`) agar status `Valid` ditentukan oleh kelengkapan **Rata-Rata Harian, STS, dan SAS** (tidak gagal bila ada TP harian kosong).
- `[v1.5.0]` Optimasi performa & Auto-Sync tanpa kehilangan data: per-request sheet cache (`_reqSheetCache`) dan batch range writes (`appendRowsBatch_` / `applyRowUpdates_` di bawah `LockService`) pada `gas/code.gs`, cache navigasi `sessionStorage` + draft recovery `localStorage` (`api.ts`), hook `useAutoSync` (`1.5s` debounce dirty-only di Input Nilai, HASIL `T`/`R`, dan Kehadiran), serta menu baru **Rekap Nilai (`/rekap/`)** (`RekapClient.tsx`, `exportRekapNilaiXlsx` di `excel.ts`) dengan format Leger Sekolah, `JML`, `CAPAIAN KELAS`, `Rata-Rata`, Ekspor Excel, dan Cetak.
- `[v1.5.1]` Perapihan cetak/PDF (A4 Landscape, header mapel vertikal, kontras hitam-putih, dan bebas terpotong) serta blok tanda tangan resmi **Kepala Sekolah** & **Guru Kelas I–VI** (beserta NIP & tempat/tanggal rapor dari `DataSekolah` dan `DataPengguna`) pada layar Rekap Nilai, hasil Cetak/PDF, dan Ekspor Excel (`code.gs`, `api.ts`, `excel.ts`, `RekapClient.tsx`, `globals.css`).
- `[v1.5.2]` Akselerasi Recall Data & Concurrency-Safe Caching tanpa mengubah struktur Spreadsheet lama: fast-path `ensureReady_()`, RAM cache terpecah per kelas (`CacheService.getScriptCache()` dengan chunking < 85 KB & invalidasi berbasis token versi per kelas `RS_VER_K1..6` di dalam `LockService`), endpoint 1-kali tarik per kelas `getClassBundle` (`gas/code.gs`), serta cache persisten `localStorage` + *Stale-While-Revalidate* + *in-place cache patching* setelah Auto-Sync (`api.ts`, `DashboardClient.tsx`, `InputClient.tsx`, `HasilClient.tsx`, `RekapClient.tsx`, `KehadiranClient.tsx`).
- `[v1.6.0]` Penambahan menu **Taraf Serap (`/taraf-serap/`)** (`TarafSerapClient.tsx`, `exportTarafSerapXlsx` di `excel.ts`, `saveTarafKkm` via `PropertiesService` di `code.gs`): kop metadata sekolah (`TARAF SERAP SEMESTER ... TAHUN ...`, `KELAS`, `SEMESTER`, `SEKOLAH`, `KECAMATAN`, `KABUPATEN`), input KKM per mapel dengan Auto-Sync, kolom `SAS` (`Rata-Rata`, `Tertinggi`, `Terendah`), `Nilai Raport` (`Rata-Rata`, `Tertinggi`, `Terendah`), `Persentase Ket` ($\text{Nilai Raport} \ge \text{KKM}$), baris ringkasan `Jumlah` & `Rata-Rata`, Export Excel, Cetak/Simpan PDF, serta tanda tangan Kepala Sekolah & Guru Kelas I–VI.
- `[v1.6.1]` Penambahan input **NIP Kepala Sekolah** (`nipKepsek`) pada form Identitas Sekolah di [SettingClient.tsx](file:///d:/APLIKASI%20PENDUKUNG%20RAPORT/frontend/src/components/SettingClient.tsx) serta pembaruan sesi & cache `bundle:`/`leger:` pada `saveSekolah` & `saveUserAccount` di `api.ts`.
- `[v1.6.2]` Pembulatan seluruh angka statistik & persentase ketuntasan di menu **Taraf Serap** (`TarafSerapClient.tsx` & Excel export) menjadi bilangan bulat (`Math.round`).
