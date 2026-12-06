/**
 * RaporSync SD — Database Initialization & Safe Migration
 * Aturan mutlak:
 *  1. Dilarang memakai karakter underscore (_) pada nama tab sheet.
 *  2. Idempoten & non-destruktif: jika tab sudah ada, JANGAN hapus/clear.
 *  3. Kolom baru ditambahkan di sisi paling kanan tanpa menggeser kolom lama.
 *  4. Data awal (seed) hanya diisi jika sheet benar-benar kosong (<= 1 baris header).
 */

var SHEET_NAMES = {
  SEKOLAH: 'DataSekolah',
  PENGGUNA: 'DataPengguna',
  MAPEL: 'DataMapel',
  SISWA: 'DataSiswa',
  TP: 'DataTP',
  NILAI_HARIAN: 'NilaiHarianTP',
  NILAI_SUMATIF: 'NilaiSumatif',
  HASIL_TP: 'HasilRaporTP',
  KEHADIRAN: 'DataKehadiran',
};

var SCHEMAS = [
  {
    name: SHEET_NAMES.SEKOLAH,
    headers: [
      'IdProfil', 'NamaSekolah', 'NPSN', 'NSS', 'Alamat', 'KodePos',
      'Desa', 'Kecamatan', 'Kabupaten', 'Provinsi', 'Email',
      'KepalaSekolah', 'NIPKepsek', 'TahunPelajaran', 'SemesterAktif',
      'TempatTanggalRapor', 'KKTPDefault'
    ],
  },
  {
    name: SHEET_NAMES.PENGGUNA,
    headers: [
      'IdUser', 'RoleCode', 'NamaTampilan', 'NamaGuru', 'NIPGuru',
      'KelasAkses', 'MapelAkses', 'PinHash', 'StatusAktif'
    ],
  },
  {
    name: SHEET_NAMES.MAPEL,
    headers: [
      'IdMapel', 'KodeMapel', 'NamaMapel', 'Kategori', 'PemilikRole', 'Urutan', 'KelasBerlaku'
    ],
  },
  {
    name: SHEET_NAMES.SISWA,
    headers: [
      'IdSiswa', 'Kelas', 'NIPD', 'NISN', 'NamaSiswa', 'JenisKelamin',
      'TempatLahir', 'TanggalLahir', 'Agama', 'SekolahSebelumnya',
      'AlamatSiswa', 'NamaAyah', 'NamaIbu', 'PekerjaanAyah', 'PekerjaanIbu', 'StatusAktif'
    ],
  },
  {
    name: SHEET_NAMES.TP,
    headers: [
      'IdTP', 'Kelas', 'KodeMapel', 'Semester', 'KodeTP',
      'LingkupMateri', 'DeskripsiTP', 'Urutan', 'StatusAktif'
    ],
  },
  {
    name: SHEET_NAMES.NILAI_HARIAN,
    headers: [
      'IdNilaiTP', 'TahunPelajaran', 'Semester', 'Kelas', 'KodeMapel',
      'IdSiswa', 'IdTP', 'SkorHarian', 'UpdatedAt', 'UpdatedBy'
    ],
  },
  {
    name: SHEET_NAMES.NILAI_SUMATIF,
    headers: [
      'IdSumatif', 'TahunPelajaran', 'Semester', 'Kelas', 'KodeMapel',
      'IdSiswa', 'RataHarian', 'NilaiSTS', 'NilaiSAS', 'NilaiRaport',
      'UpdatedAt', 'UpdatedBy'
    ],
  },
  {
    name: SHEET_NAMES.HASIL_TP,
    headers: [
      'IdHasil', 'TahunPelajaran', 'Semester', 'Kelas', 'KodeMapel',
      'IdSiswa', 'IdTP', 'StatusKetercapaian', 'IsManualOverride',
      'UpdatedAt', 'UpdatedBy'
    ],
  },
  {
    name: SHEET_NAMES.KEHADIRAN,
    headers: [
      'IdKehadiran', 'TahunPelajaran', 'Semester', 'Kelas', 'IdSiswa',
      'Sakit', 'Ijin', 'TanpaKeterangan', 'UpdatedAt', 'UpdatedBy'
    ],
  },
];

/**
 * Jalankan fungsi ini dari Editor Google Apps Script (atau menu Setup)
 * untuk membuat seluruh sheet dan mengisi data awal secara aman.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var created = [];
    var migrated = [];

    SCHEMAS.forEach(function (schema) {
      var sheet = ss.getSheetByName(schema.name);
      if (!sheet) {
        sheet = ss.insertSheet(schema.name);
        sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
        formatHeaderRow_(sheet, schema.headers.length);
        created.push(schema.name);
      } else {
        var lastCol = sheet.getLastColumn();
        if (lastCol === 0) {
          sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
          formatHeaderRow_(sheet, schema.headers.length);
        } else if (lastCol < schema.headers.length) {
          // Safe Migration: tambahkan kolom baru di paling kanan tanpa menggeser data lama
          var missing = schema.headers.slice(lastCol);
          sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
          formatHeaderRow_(sheet, schema.headers.length);
          migrated.push(schema.name + ' (+' + missing.length + ' col)');
        }
      }
    });

    // Data awal hanya dimasukkan jika masing-masing sheet masih kosong (<= 1 baris)
    seedIfEmpty_(ss);
    // Migrasi non-destruktif untuk tambahan Mapel KKA Kelas 5 & 9 TP (bila belum ada)
    migrateMapelAndKKA_(ss);

    return {
      ok: true,
      created: created,
      migrated: migrated,
      message: 'Inisialisasi dan Safe Migration selesai.',
    };
  } finally {
    lock.releaseLock();
  }
}

function formatHeaderRow_(sheet, colCount) {
  var range = sheet.getRange(1, 1, 1, colCount);
  range.setFontWeight('bold');
  range.setBackground('#14532D');
  range.setFontColor('#FFFFFF');
  sheet.setFrozenRows(1);
}

function seedIfEmpty_(ss) {
  var sSekolah = ss.getSheetByName(SHEET_NAMES.SEKOLAH);
  if (sSekolah && sSekolah.getLastRow() <= 1) {
    sSekolah.appendRow([
      'SCH-202607-001',
      'SDN 2 Cijemit',
      '20213535',
      '101025103008',
      'Dusun Ciloa',
      '45565',
      'Cijemit',
      'Ciniru',
      'Kuningan',
      'Jawa Barat',
      'sdn2cijemitciniru@gmail.com',
      'MUNAH, S.Pd., MPd',
      '-',
      '2026/2027',
      1,
      'Cijemit, 22 Desember 2026',
      75
    ]);
  }

  var sUsers = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
  if (sUsers && sUsers.getLastRow() <= 1) {
    var defaultUsers = [
      ['USR-202607-001', 'GURU_KLS_1', 'Guru Kelas I', 'Guru Kelas 1', '-', '1', 'ALL_CLASS', '123456', 'AKTIF'],
      ['USR-202607-002', 'GURU_KLS_2', 'Guru Kelas II', 'ADE RUSDIANA, S.Pd.', '19820905 202221 1 006', '2', 'ALL_CLASS', '123456', 'AKTIF'],
      ['USR-202607-003', 'GURU_KLS_3', 'Guru Kelas III', 'Guru Kelas 3', '-', '3', 'ALL_CLASS', '123456', 'AKTIF'],
      ['USR-202607-004', 'GURU_KLS_4', 'Guru Kelas IV', 'Guru Kelas 4', '-', '4', 'ALL_CLASS', '123456', 'AKTIF'],
      ['USR-202607-005', 'GURU_KLS_5', 'Guru Kelas V', 'Guru Kelas 5', '-', '5', 'ALL_CLASS', '123456', 'AKTIF'],
      ['USR-202607-006', 'GURU_KLS_6', 'Guru Kelas VI', 'Guru Kelas 6', '-', '6', 'ALL_CLASS', '123456', 'AKTIF'],
      ['USR-202607-007', 'GURU_PAI', 'Guru Mapel PAI', 'Guru PAI', '-', 'ALL', 'PAI', '123456', 'AKTIF'],
      ['USR-202607-008', 'GURU_PJOK', 'Guru Mapel PJOK', 'Guru PJOK', '-', 'ALL', 'PJOK', '123456', 'AKTIF'],
      ['USR-202607-009', 'ADMIN', 'Admin / Operator', 'Operator Sekolah', '-', 'ALL', 'ALL', '123456', 'AKTIF'],
    ];
    sUsers.getRange(2, 1, defaultUsers.length, defaultUsers[0].length).setValues(defaultUsers);
  }

  var sMapel = ss.getSheetByName(SHEET_NAMES.MAPEL);
  if (sMapel && sMapel.getLastRow() <= 1) {
    var defaultMapel = [
      ['MPL-202607-001', 'PAI', 'Pendidikan Agama Islam', 'WAJIB', 'GURU_PAI', 1, 'ALL'],
      ['MPL-202607-002', 'PPKN', 'Pendidikan Pancasila', 'WAJIB', 'GURU_KELAS', 2, 'ALL'],
      ['MPL-202607-003', 'BINDO', 'Bahasa Indonesia', 'WAJIB', 'GURU_KELAS', 3, 'ALL'],
      ['MPL-202607-004', 'MTK', 'Matematika', 'WAJIB', 'GURU_KELAS', 4, 'ALL'],
      ['MPL-202607-005', 'IPAS', 'IPAS', 'WAJIB', 'GURU_KELAS', 5, 'ALL'],
      ['MPL-202607-006', 'SRUPA', 'Seni Rupa', 'WAJIB', 'GURU_KELAS', 6, 'ALL'],
      ['MPL-202607-007', 'PJOK', 'Pendidikan Jasmani dan Olahraga', 'WAJIB', 'GURU_PJOK', 7, 'ALL'],
      ['MPL-202607-008', 'BING', 'Bahasa Inggris', 'PILIHAN', 'GURU_KELAS', 8, 'ALL'],
      ['MPL-202607-009', 'SUNDA', 'Bahasa Sunda', 'MULOK', 'GURU_KELAS', 9, 'ALL'],
      ['MPL-202607-010', 'KKA', 'Koding dan Kecerdasan Artifisial', 'PILIHAN', 'GURU_KELAS', 10, '5'],
    ];
    sMapel.getRange(2, 1, defaultMapel.length, defaultMapel[0].length).setValues(defaultMapel);
  }

  var sSiswa = ss.getSheetByName(SHEET_NAMES.SISWA);
  if (sSiswa && sSiswa.getLastRow() <= 1) {
    var seedSiswa = [
      ['SIS-202607-001', 2, '252601001', '3194042945', 'ADZKIA NASHA GIANA', 'P', 'KUNINGAN', '2019-05-05', 'Islam', '-', 'DUSUN BAKOM', 'AGI MARYAGIANA', 'DESI KARTIKA', 'Petani', 'Tidak bekerja', 'AKTIF'],
      ['SIS-202607-002', 2, '252601002', '3189551055', 'MOZA NATHANIA', 'P', 'KUNINGAN', '2018-10-02', 'Islam', '-', 'CILOA', 'UGI WARGI', 'WASKI SUGRIAWATI', 'Buruh', 'Tidak bekerja', 'AKTIF'],
      ['SIS-202607-003', 2, '252601003', '3195634993', 'MUHAMAD JAMMY JOVANDA', 'L', 'Kuningan', '2019-01-29', 'Islam', '-', 'Dusun Sukacai', 'JOJO', "ENJUM JUM'ATI", 'Wiraswasta', 'Tidak bekerja', 'AKTIF'],
      ['SIS-202607-004', 2, '252601004', '3185078345', 'Muhamad Yogi Saputra', 'L', 'Kuningan', '2018-12-18', 'Islam', '-', 'JLN SUKACAI', 'wihariya', 'susilawati', 'Lainnya', 'Tidak bekerja', 'AKTIF'],
      ['SIS-202607-005', 2, '252601005', '3182622915', 'Muhammad Umar Mubarok', 'L', 'Kuningan', '2018-06-20', 'Islam', '-', 'Ciloa', 'Deden Syarifudin', 'Iis Sugiarti', 'Lainnya', 'Tidak bekerja', 'AKTIF'],
      ['SIS-202607-006', 2, '252601006', '3189444878', 'RANI ANGGRAENI', 'P', 'KUNINGAN', '2018-08-24', 'Islam', '-', 'DUSUN SUKACAI', '-', 'IROH ROHANI', 'Pedagang Kecil', 'Tidak bekerja', 'AKTIF'],
      ['SIS-202607-007', 2, '252601007', '3182558704', 'RANIA PUTRI ARDANI', 'P', 'KUNINGAN', '2018-07-18', 'Islam', '-', 'DUSUN SUKACAI', '-', 'YATI SUMIATI', 'Pedagang Kecil', 'Tidak bekerja', 'AKTIF'],
      ['SIS-202607-008', 2, '252601008', '3195030215', 'SHIENA DIANA PUSPITASARI', 'P', 'KUNINGAN', '2019-02-16', 'Islam', '-', 'SUKACAI', 'NOVA ROHANDIYANA', 'YANI PUTRI', 'Wiraswasta', 'Tidak bekerja', 'AKTIF'],
      ['SIS-202607-009', 2, '252601009', '3182027985', 'ZAHRA INDAH AYUNI', 'P', 'KUNINGAN', '2018-11-16', 'Islam', '-', 'CILOA', 'JAEDIN', 'KARTI', 'Buruh', 'Tidak bekerja', 'AKTIF'],
    ];
    sSiswa.getRange(2, 1, seedSiswa.length, seedSiswa[0].length).setValues(seedSiswa);
  }

  var sTP = ss.getSheetByName(SHEET_NAMES.TP);
  if (sTP && sTP.getLastRow() <= 1) {
    var rawTP = [
      // PAI Kelas 2
      [2, 'PAI', 1, 'TP.211', "Ayo Belajar Al-Qur'an", 'Menjelaskan pesan pokok QS. an-Nas dan menyebutkan huruf hijaiah bersambung.', 1],
      [2, 'PAI', 1, 'TP.212', "Ayo Belajar Al-Qur'an", 'Membaca dan menghafalkan QS. an-Nas serta membaca huruf hijaiah bersambung.', 2],
      [2, 'PAI', 1, 'TP.213', 'Mari Mengenal Allah Swt.', "Menyebutkan arti asmaulhusna al-Hafiz, al-Wali, al-'Alim, dan al-Khabir.", 3],
      [2, 'PAI', 1, 'TP.214', 'Mari Mengenal Allah Swt.', "Membuat kaligrafi asmaulhusna al-Hafiz, al-Wali, al-'Alim, dan al-Khabir.", 4],
      [2, 'PAI', 1, 'TP.215', 'Ayo Berprilaku Terpuji', 'Menyebutkan arti dan memberikan contoh sikap empati, jujur, serta menyayangi.', 5],
      [2, 'PAI', 1, 'TP.216', 'Ayo Berprilaku Terpuji', 'Membuat kreasi cerita pendek tentang sikap empati, jujur, dan menyayangi.', 6],
      [2, 'PAI', 1, 'TP.217', 'Alhamdulillah Aku Bisa Salat', 'Menjelaskan ketentuan azan, ikamah, dan tata cara pelaksanaan salat fardu.', 7],
      [2, 'PAI', 1, 'TP.218', 'Alhamdulillah Aku Bisa Salat', 'Mempraktikkan ketentuan azan, ikamah, serta gerakan bacaan salat fardu.', 8],
      [2, 'PAI', 1, 'TP.219', 'Asyik Belajar Kisah Nabi Nuh a.s.', 'Menjelaskan kisah keteladanan Nabi Nuh a.s. secara runtut dan benar.', 9],
      [2, 'PAI', 1, 'TP.2110', 'Asyik Belajar Kisah Nabi Nuh a.s.', 'Menyusun kartu kisah dan menceritakan kembali kisah keteladanan Nabi Nuh.', 10],
      // PPKN Kelas 2
      [2, 'PPKN', 1, 'TP.221', 'Pancasila Dasar Negaraku', 'Peserta didik mampu menyebutkan bunyi kelima sila dan simbol Pancasila dengan benar.', 1],
      [2, 'PPKN', 1, 'TP.222', 'Pancasila Dasar Negaraku', 'Peserta didik mampu menentukan arti dan makna simbol setiap sila Pancasila.', 2],
      [2, 'PPKN', 1, 'TP.223', 'Pancasila Dasar Negaraku', 'Peserta didik mampu menjelaskan penerapan nilai-nilai Pancasila dalam kehidupan sehari-hari.', 3],
      [2, 'PPKN', 1, 'TP.224', 'Pancasila Dasar Negaraku', 'Peserta didik mampu menentukan sikap yang sesuai dengan nilai dan sila-sila Pancasila.', 4],
      [2, 'PPKN', 1, 'TP.225', 'Menaati Aturan Di Sekitarku', 'Peserta didik mampu menjelaskan berbagai aturan yang berlaku di lingkungan rumah.', 5],
      [2, 'PPKN', 1, 'TP.226', 'Menaati Aturan Di Sekitarku', 'Peserta didik mampu mengidentifikasi perilaku mematuhi aturan di rumah.', 6],
      [2, 'PPKN', 1, 'TP.227', 'Menaati Aturan Di Sekitarku', 'Peserta didik mampu menjelaskan manfaat mematuhi aturan yang berlaku di rumah.', 7],
      [2, 'PPKN', 1, 'TP.228', 'Menaati Aturan Di Sekitarku', 'Peserta didik mampu menjelaskan berbagai aturan yang berlaku di lingkungan sekolah.', 8],
      [2, 'PPKN', 1, 'TP.229', 'Menaati Aturan Di Sekitarku', 'Peserta didik mampu mengidentifikasi perilaku mematuhi aturan di sekolah.', 9],
      [2, 'PPKN', 1, 'TP.2210', 'Menaati Aturan Di Sekitarku', 'Peserta didik mampu mengelompokkan aturan rumah dan sekolah serta sikap patuh dan tidak patuh.', 10],
      // BINDO Kelas 2
      [2, 'BINDO', 1, 'TP.231', 'Mengenal Perasaan', 'Menjelaskan kosakata perasaan dan menceritakan pengalaman sesuai isi cerita.', 1],
      [2, 'BINDO', 1, 'TP.232', 'Mengenal Perasaan', 'Menggunakan huruf kapital, tanda titik, dan tanda seru serta berbicara dengan volume tepat.', 2],
      [2, 'BINDO', 1, 'TP.233', 'Menjaga Kesehatan', 'Memahami kosakata baru dan menulis informasi menggunakan kata kunci sesuai topik.', 3],
      [2, 'BINDO', 1, 'TP.234', 'Menjaga Kesehatan', 'Mengenali fungsi kata tanya serta menulis kalimat dengan subjek, predikat, dan objek.', 4],
      [2, 'BINDO', 1, 'TP.235', 'Berhati-hati di Mana Saja', 'Menceritakan kejadian secara runtut berdasarkan gambar seri dan alur awal, tengah, akhir.', 5],
      [2, 'BINDO', 1, 'TP.236', 'Berhati-hati di Mana Saja', 'Membaca grafik dan menuliskan informasi yang diperoleh dengan tepat.', 6],
      [2, 'BINDO', 1, 'TP.237', 'Keluargaku Unik', 'Menyimpulkan nama tempat dari ciri-cirinya dan mengenali tanda di tempat umum.', 7],
      [2, 'BINDO', 1, 'TP.238', 'Keluargaku Unik', 'Menulis penggunaan "di-" sebagai kata depan dan awalan dengan benar.', 8],
      [2, 'BINDO', 1, 'TP.239', 'Keluargaku Unik', 'Mengenali dan membedakan kata kerja aktif dan kata kerja pasif.', 9],
      [2, 'BINDO', 1, 'TP.2310', 'Keluargaku Unik', 'Membedakan kalimat fakta dan opini serta menyimpulkan informasi dari teks.', 10],
      // MTK Kelas 2
      [2, 'MTK', 1, 'TP.241', 'Bilangan 1 Sampai 1.000', 'Menghitung, membaca, dan menulis bilangan sampai dengan 100.', 1],
      [2, 'MTK', 1, 'TP.242', 'Bilangan 1 Sampai 1.000', 'Mengidentifikasi nilai tempat ratusan, puluhan, dan satuan.', 2],
      [2, 'MTK', 1, 'TP.243', 'Bilangan 1 Sampai 1.000', 'Membandingkan serta mengurutkan bilangan dari terkecil atau terbesar.', 3],
      [2, 'MTK', 1, 'TP.244', 'Cara Berhitung', 'Menentukan hasil operasi penjumlahan bilangan cacah.', 4],
      [2, 'MTK', 1, 'TP.245', 'Cara Berhitung', 'Menentukan hasil operasi pengurangan bilangan cacah.', 5],
      [2, 'MTK', 1, 'TP.246', 'Cara Berhitung', 'Menentukan hasil operasi campuran penjumlahan dan pengurangan bilangan cacah.', 6],
      [2, 'MTK', 1, 'TP.247', 'Cara Berhitung', 'Menyelesaikan soal cerita penjumlahan dan pengurangan bilangan cacah.', 7],
      [2, 'MTK', 1, 'TP.248', 'Waktu dan Durasi', 'Membaca dan menuliskan waktu dalam aktivitas sehari-hari.', 8],
      [2, 'MTK', 1, 'TP.249', 'Waktu dan Durasi', 'Membandingkan durasi waktu dalam aktivitas sehari-hari.', 9],
      [2, 'MTK', 1, 'TP.2410', 'Panjang', 'Mengukur, mengestimasi, dan membandingkan panjang benda dengan satuan tidak baku.', 10],
      // SRUPA Kelas 2
      [2, 'SRUPA', 1, 'TP.251', 'Melihat dan Menggunakan Warna', 'Mengidentifikasi warna primer, sekunder, dan tertier serta hasil pencampurannya.', 1],
      [2, 'SRUPA', 1, 'TP.252', 'Melihat dan Menggunakan Warna', 'Mengenali warna primer merah, kuning, dan biru pada karya seni rupa.', 2],
      [2, 'SRUPA', 1, 'TP.253', 'Eksplorasi Alat dan Bahan', 'Mengidentifikasi garis lurus, lengkung, horizontal, vertikal, diagonal, gelombang, dan zigzag.', 3],
      [2, 'SRUPA', 1, 'TP.254', 'Eksplorasi Alat dan Bahan', 'Mengenali perpaduan warna pada gambar dan lingkungan sekitar.', 4],
      [2, 'SRUPA', 1, 'TP.255', 'Karya Cetak Bentuk Sekitar', 'Mengenali batik sebagai motif khas daerah serta motif Mega Mendung, Kamuning, Kawung, dan Parang.', 5],
      [2, 'SRUPA', 1, 'TP.256', 'Karya Cetak Bentuk Sekitar', 'Mengidentifikasi asal batik Kamuning dari Kuningan dan motif Kawung serta Parang dari Solo.', 6],
      [2, 'SRUPA', 1, 'TP.257', 'Karya Cetak Bentuk Sekitar', 'Mengenali origami sebagai seni melipat kertas serta bentuk hewan, bunga, dan mahkota.', 7],
      [2, 'SRUPA', 1, 'TP.258', 'Menggambar Pemandangan', 'Membedakan karya seni rupa 2D dan 3D berdasarkan panjang, lebar, dan tinggi.', 8],
      [2, 'SRUPA', 1, 'TP.259', 'Menggambar Pemandangan', 'Mengidentifikasi bahan karya tiga dimensi, yaitu bahan alam dan buatan.', 9],
      [2, 'SRUPA', 1, 'TP.2510', 'Menggambar Pola', 'Mengenali kegiatan menggambar, media gambar, posisi potret, dan gambar tokoh pejuang Soekarno.', 10],
      // PJOK Kelas 2
      [2, 'PJOK', 1, 'TP.261', 'Gerak Dasar Lokomotor', 'Mempraktikkan variasi gerak lokomotor dalam permainan sederhana.', 1],
      [2, 'PJOK', 1, 'TP.262', 'Gerak Dasar Nonlokomotor', 'Mengombinasikan gerak nonlokomotor dengan koordinasi tubuh.', 2],
      [2, 'PJOK', 1, 'TP.263', 'Gerak Dasar Manipulatif', 'Mempraktikkan gerak manipulatif melalui permainan bola sederhana.', 3],
      // SUNDA Kelas 2
      [2, 'SUNDA', 1, 'TP.271', 'Kaulinan Barudak', 'Memahami isi, maksud, dan tujuan teks kaulinan barudak serta jenis dan kawihnya.', 1],
      [2, 'SUNDA', 1, 'TP.272', 'Kaulinan Barudak', 'Menjelaskan cara memainkan kaulinan barudak dengan benar.', 2],
      [2, 'SUNDA', 1, 'TP.273', 'Huruf Sambung', 'Memahami cara menulis huruf sambung sesuai kaidah.', 3],
      [2, 'SUNDA', 1, 'TP.274', 'Pagawéan Sapopoé', 'Memahami isi teks pagawéan sapopoé di sakola jeung di imah.', 4],
      [2, 'SUNDA', 1, 'TP.275', 'Lingkungan Sakola', 'Memahami gambar dan teks tentang lingkungan sakola.', 5],
      [2, 'SUNDA', 1, 'TP.276', 'Lingkungan Sakola', 'Memahami dan memeragakan percakapan tanya jawab tentang lingkungan sakola.', 6],
      [2, 'SUNDA', 1, 'TP.277', 'Kalimat Ajakan & Parentah', 'Mengenali dan menggunakan kalimat ajakan serta kalimat parentah.', 7],
      [2, 'SUNDA', 1, 'TP.278', 'Hirup Berséka', 'Memahami isi teks hirup berséka dan cara membersihkan badan.', 8],
      [2, 'SUNDA', 1, 'TP.279', 'Sajak & Carita', 'Memahami isi sajak, membacakannya, dan menceritakan cerita berdasarkan gambar.', 9],
      [2, 'SUNDA', 1, 'TP.2710', 'Kalimat Sederhana', 'Menulis kalimat sederhana dengan unsur jéjér, carita, dan objék.', 10],
    ];
    var tpRows = rawTP.map(function (t, idx) {
      var seq = ('000' + (idx + 1)).slice(-3);
      return ['TP-202607-' + seq, t[0], t[1], t[2], t[3], t[4], t[5], t[6], 'AKTIF'];
    });
    sTP.getRange(2, 1, tpRows.length, tpRows[0].length).setValues(tpRows);
  }
}

function migrateMapelAndKKA_(ss) {
  var sMapel = ss.getSheetByName(SHEET_NAMES.MAPEL);
  if (sMapel && sMapel.getLastRow() > 1) {
    var lastRowM = sMapel.getLastRow();
    var mVals = sMapel.getRange(2, 1, lastRowM - 1, Math.max(7, sMapel.getLastColumn())).getValues();
    var hasKKA = false;
    for (var i = 0; i < mVals.length; i++) {
      var kode = String(mVals[i][1] || '').trim().toUpperCase();
      if (kode === 'KKA') hasKKA = true;
      if (!mVals[i][6]) {
        sMapel.getRange(i + 2, 7).setValue(kode === 'KKA' ? '5' : 'ALL');
      }
    }
    if (!hasKKA) {
      sMapel.appendRow(['MPL-202607-010', 'KKA', 'Koding dan Kecerdasan Artifisial', 'PILIHAN', 'GURU_KELAS', 10, '5']);
    }
  }

  var sTP = ss.getSheetByName(SHEET_NAMES.TP);
  if (sTP) {
    var lastRowT = sTP.getLastRow();
    var hasKKATp = false;
    var maxNum = 0;
    if (lastRowT > 1) {
      var tVals = sTP.getRange(2, 1, lastRowT - 1, 9).getValues();
      for (var j = 0; j < tVals.length; j++) {
        var idStr = String(tVals[j][0] || '');
        var parts = idStr.split('-');
        if (parts.length === 3) {
          var n = parseInt(parts[2], 10);
          if (!isNaN(n) && n > maxNum) maxNum = n;
        }
        if (Number(tVals[j][1]) === 5 && String(tVals[j][2]).trim().toUpperCase() === 'KKA' && String(tVals[j][8]) === 'AKTIF') {
          hasKKATp = true;
        }
      }
    }
    if (!hasKKATp) {
      var kkaTPs = [
        [5, 'KKA', 1, 'TP.5101', 'Berpikir Komputasional', 'Memahami masalah sederhana sehari-hari dan memecahkannya secara sistematis.', 1],
        [5, 'KKA', 1, 'TP.5102', 'Algoritma Dasar', 'Menyusun urutan instruksi logis, algoritma harian, dan representasi simbol.', 2],
        [5, 'KKA', 1, 'TP.5103', 'Eksperimen & Debugging', 'Melakukan eksperimen dan debugging (memperbaiki kesalahan) pada instruksi atau alur langkah sederhana.', 3],
        [5, 'KKA', 1, 'TP.5104', 'Koding Visual Blok', 'Mengenal lingkungan koding visual berbasis blok (seperti Scratch atau ScratchJr).', 4],
        [5, 'KKA', 1, 'TP.5105', 'Proyek Koding Interaktif', 'Membuat perintah logis, animasi, atau proyek interaktif sederhana.', 5],
        [5, 'KKA', 1, 'TP.5106', 'Sistem Komputer & Digital', 'Memahami dasar sistem komputer, perangkat digital, dan manfaat serta risiko teknologi.', 6],
        [5, 'KKA', 1, 'TP.5107', 'Keamanan & Literasi Digital', 'Menerapkan penggunaan gawai yang aman, menjaga privasi maya, dan mewaspadai hoaks atau disinformasi.', 7],
        [5, 'KKA', 1, 'TP.5108', 'Pengenalan Kecerdasan Artifisial', 'Memahami perbedaan dasar antara koding/perangkat biasa dan AI melalui contoh sehari-hari.', 8],
        [5, 'KKA', 1, 'TP.5109', 'Etika & Pemanfaatan AI', 'Mengenal peran data serta manfaat dan tantangan penggunaan AI secara bijak.', 9],
      ];
      var ym = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM');
      var rowsToAdd = kkaTPs.map(function (t, idx) {
        var seq = ('000' + (maxNum + idx + 1)).slice(-3);
        return ['TP-' + ym + '-' + seq, t[0], t[1], t[2], t[3], t[4], t[5], t[6], 'AKTIF'];
      });
      sTP.getRange(lastRowT + 1, 1, rowsToAdd.length, 9).setValues(rowsToAdd);
    }
  }
}
