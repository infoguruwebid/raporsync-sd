/**
 * RaporSync SD — Backend API Controller (Google Apps Script)
 * Standar Rekayasa:
 *  - Index-Based Column Mapping (COL_*): kebal terhadap perubahan teks header.
 *  - LockService + MAX + 1 Sequential Unique ID Generator.
 *  - Search, Filter, & Pagination dieksekusi murni di backend.
 *  - Sinkronisasi otomatis lintas peran: Guru Mapel PAI & PJOK -> Guru Kelas I–VI.
 */

var COL_SEKOLAH = {
  ID: 0, NAMA: 1, NPSN: 2, NSS: 3, ALAMAT: 4, KODE_POS: 5,
  DESA: 6, KECAMATAN: 7, KABUPATEN: 8, PROVINSI: 9, EMAIL: 10,
  KEPSEK: 11, NIP_KEPSEK: 12, TAHUN_PELAJARAN: 13, SEMESTER_AKTIF: 14,
  TEMPAT_TANGGAL_RAPOR: 15, KKTP_DEFAULT: 16
};

var COL_USER = {
  ID: 0, ROLE_CODE: 1, NAMA_TAMPILAN: 2, NAMA_GURU: 3, NIP_GURU: 4,
  KELAS_AKSES: 5, MAPEL_AKSES: 6, PIN_HASH: 7, STATUS_AKTIF: 8
};

var COL_MAPEL = {
  ID: 0, KODE: 1, NAMA: 2, KATEGORI: 3, PEMILIK_ROLE: 4, URUTAN: 5, KELAS_BERLAKU: 6
};

var COL_SISWA = {
  ID: 0, KELAS: 1, NIPD: 2, NISN: 3, NAMA: 4, JK: 5,
  TEMPAT_LAHIR: 6, TANGGAL_LAHIR: 7, AGAMA: 8, SEKOLAH_SEBELUMNYA: 9,
  ALAMAT: 10, NAMA_AYAH: 11, NAMA_IBU: 12, PEKERJAAN_AYAH: 13,
  PEKERJAAN_IBU: 14, STATUS_AKTIF: 15
};

var COL_TP = {
  ID: 0, KELAS: 1, KODE_MAPEL: 2, SEMESTER: 3, KODE_TP: 4,
  LINGKUP_MATERI: 5, DESKRIPSI: 6, URUTAN: 7, STATUS_AKTIF: 8
};

var COL_HARIAN = {
  ID: 0, TAHUN: 1, SEMESTER: 2, KELAS: 3, KODE_MAPEL: 4,
  ID_SISWA: 5, ID_TP: 6, SKOR: 7, UPDATED_AT: 8, UPDATED_BY: 9
};

var COL_SUMATIF = {
  ID: 0, TAHUN: 1, SEMESTER: 2, KELAS: 3, KODE_MAPEL: 4,
  ID_SISWA: 5, RATA_HARIAN: 6, STS: 7, SAS: 8, NILAI_RAPORT: 9,
  UPDATED_AT: 10, UPDATED_BY: 11
};

var COL_HASIL = {
  ID: 0, TAHUN: 1, SEMESTER: 2, KELAS: 3, KODE_MAPEL: 4,
  ID_SISWA: 5, ID_TP: 6, STATUS: 7, IS_MANUAL: 8,
  UPDATED_AT: 9, UPDATED_BY: 10
};

var COL_KEHADIRAN = {
  ID: 0, TAHUN: 1, SEMESTER: 2, KELAS: 3, ID_SISWA: 4,
  SAKIT: 5, IJIN: 6, TANPA_KETERANGAN: 7, UPDATED_AT: 8, UPDATED_BY: 9
};

var _reqSheetCache = {};

function doGet(e) {
  try {
    _reqSheetCache = {};
    ensureReady_();
    var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'ping';
    if (action === 'ping') {
      return jsonOut_({ ok: true, service: 'RaporSync SD API', timestamp: new Date().toISOString() });
    }
    if (action === 'bootstrap') {
      return jsonOut_({ ok: true, data: getPublicBootstrap_() });
    }
    return jsonOut_({ ok: false, error: 'Action GET tidak dikenal.' });
  } catch (err) {
    return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  try {
    _reqSheetCache = {};
    ensureReady_();
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var req = JSON.parse(raw);
    var action = String(req.action || '');
    var auth = req.auth || {};
    var payload = req.payload || {};

    if (action === 'bootstrap') {
      return jsonOut_({ ok: true, data: getPublicBootstrap_() });
    }
    if (action === 'login') {
      return jsonOut_({ ok: true, data: handleLogin_(payload) });
    }

    var user = authenticate_(auth);

    switch (action) {
      case 'getDashboard':
        return jsonOut_({ ok: true, data: handleGetDashboard_(user, payload) });
      case 'getClassBundle':
        return jsonOut_({ ok: true, data: handleGetClassBundle_(user, payload) });
      case 'saveTarafKkm':
        return jsonOut_({ ok: true, data: handleSaveTarafKkm_(user, payload) });
      case 'getGradeMatrix':
        return jsonOut_({ ok: true, data: handleGetGradeMatrix_(user, payload) });
      case 'saveNilaiBatch':
        return jsonOut_({ ok: true, data: handleSaveNilaiBatch_(user, payload) });
      case 'getHasilMatrix':
        return jsonOut_({ ok: true, data: handleGetHasilMatrix_(user, payload) });
      case 'saveHasilBatch':
        return jsonOut_({ ok: true, data: handleSaveHasilBatch_(user, payload) });
      case 'getLegerKelas':
        return jsonOut_({ ok: true, data: handleGetLegerKelas_(user, payload) });
      case 'getJuaraKelas':
        return jsonOut_({ ok: true, data: handleGetJuaraKelas_(user, payload) });
      case 'getKehadiran':
        return jsonOut_({ ok: true, data: handleGetKehadiran_(user, payload) });
      case 'saveKehadiranBatch':
        return jsonOut_({ ok: true, data: handleSaveKehadiranBatch_(user, payload) });
      case 'listSiswa':
        return jsonOut_({ ok: true, data: handleListSiswa_(user, payload) });
      case 'saveSiswa':
        return jsonOut_({ ok: true, data: handleSaveSiswa_(user, payload) });
      case 'bulkImportSiswa':
        return jsonOut_({ ok: true, data: handleBulkImportSiswa_(user, payload) });
      case 'deleteSiswa':
        return jsonOut_({ ok: true, data: handleDeleteSiswa_(user, payload) });
      case 'listTP':
        return jsonOut_({ ok: true, data: handleListTP_(user, payload) });
      case 'saveTP':
        return jsonOut_({ ok: true, data: handleSaveTP_(user, payload) });
      case 'bulkImportTP':
        return jsonOut_({ ok: true, data: handleBulkImportTP_(user, payload) });
      case 'deleteTP':
        return jsonOut_({ ok: true, data: handleDeleteTP_(user, payload) });
      case 'getSettings':
        return jsonOut_({ ok: true, data: handleGetSettings_(user) });
      case 'saveSekolah':
        return jsonOut_({ ok: true, data: handleSaveSekolah_(user, payload) });
      case 'saveUser':
        return jsonOut_({ ok: true, data: handleSaveUser_(user, payload) });
      case 'saveMapel':
        return jsonOut_({ ok: true, data: handleSaveMapel_(user, payload) });
      default:
        return jsonOut_({ ok: false, error: 'Action POST tidak dikenal: ' + action });
    }
  } catch (err) {
    return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ensureReady_() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('MIGRATED_KKA_V13') === '1') {
    return;
  }
  setupDatabase();
  props.setProperty('MIGRATED_KKA_V13', '1');
}

var RS_CACHE_TTL = 21600;
var RS_CHUNK_SIZE = 85000;

function cacheGetJson_(baseKey) {
  try {
    var cache = CacheService.getScriptCache();
    var raw = cache.get(baseKey);
    if (!raw) return null;
    if (raw.indexOf('__CHUNKS:') === 0) {
      var n = parseInt(raw.substring(9), 10);
      if (!n || n < 1) return null;
      var keys = [];
      for (var i = 0; i < n; i++) keys.push(baseKey + ':C' + i);
      var map = cache.getAll(keys);
      var joined = '';
      for (var j = 0; j < n; j++) {
        var part = map[keys[j]];
        if (part === undefined || part === null) return null;
        joined += part;
      }
      return JSON.parse(joined);
    }
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function cachePutJson_(baseKey, obj) {
  try {
    var cache = CacheService.getScriptCache();
    var raw = JSON.stringify(obj);
    if (raw.length <= RS_CHUNK_SIZE) {
      cache.put(baseKey, raw, RS_CACHE_TTL);
      return;
    }
    var n = Math.ceil(raw.length / RS_CHUNK_SIZE);
    var map = {};
    map[baseKey] = '__CHUNKS:' + n;
    for (var i = 0; i < n; i++) {
      map[baseKey + ':C' + i] = raw.substring(i * RS_CHUNK_SIZE, (i + 1) * RS_CHUNK_SIZE);
    }
    cache.putAll(map, RS_CACHE_TTL);
  } catch (e) {
    // Abaikan jika payload melampaui batas CacheService
  }
}

function getCacheVersions_(kelas) {
  try {
    var cache = CacheService.getScriptCache();
    var keys = ['RS_VER_META', 'RS_VER_DASH', 'RS_VER_SISWA', 'RS_VER_TP'];
    if (kelas) keys.push('RS_VER_K' + Number(kelas));
    var map = cache.getAll(keys);
    return {
      meta: map['RS_VER_META'] || '0',
      dash: map['RS_VER_DASH'] || '0',
      siswa: map['RS_VER_SISWA'] || '0',
      tp: map['RS_VER_TP'] || '0',
      cls: kelas ? (map['RS_VER_K' + Number(kelas)] || '0') : '0',
    };
  } catch (e) {
    return { meta: '0', dash: '0', siswa: '0', tp: '0', cls: '0' };
  }
}

function bumpCacheVersions_(opts) {
  try {
    var cache = CacheService.getScriptCache();
    var stamp = String(Date.now()) + '_' + Math.floor(Math.random() * 1000);
    var map = {};
    if (opts.meta) map['RS_VER_META'] = stamp;
    if (opts.dash) map['RS_VER_DASH'] = stamp;
    if (opts.siswa) map['RS_VER_SISWA'] = stamp;
    if (opts.tp) map['RS_VER_TP'] = stamp;
    if (opts.kelas) map['RS_VER_K' + Number(opts.kelas)] = stamp;
    if (opts.allClasses) {
      for (var k = 1; k <= 6; k++) map['RS_VER_K' + k] = stamp;
    }
    if (Object.keys(map).length) {
      cache.putAll(map, RS_CACHE_TTL);
    }
  } catch (e) {
    // Abaikan kegagalan cache
  }
}

function createIdSeqFromRows_(rows, idColIndex, prefix) {
  var ym = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM');
  var head = prefix + '-' + ym + '-';
  var maxSeq = 0;
  for (var i = 0; i < (rows ? rows.length : 0); i++) {
    var idStr = String(rows[i][idColIndex] || '');
    if (idStr.indexOf(head) === 0) {
      var part = parseInt(idStr.substring(head.length), 10);
      if (!isNaN(part) && part > maxSeq) maxSeq = part;
    }
  }
  return function () {
    maxSeq++;
    var next = String(maxSeq);
    while (next.length < 3) next = '0' + next;
    return head + next;
  };
}

function getSheetRows_(name) {
  if (_reqSheetCache[name]) {
    return _reqSheetCache[name];
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) return { sheet: null, rows: [] };
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    var emptyRes = { sheet: sheet, rows: [] };
    _reqSheetCache[name] = emptyRes;
    return emptyRes;
  }
  var lastCol = sheet.getLastColumn();
  var rows = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  var res = { sheet: sheet, rows: rows };
  _reqSheetCache[name] = res;
  return res;
}

function invalidateReqCache_(name) {
  if (name) delete _reqSheetCache[name];
  else _reqSheetCache = {};
}

function createIdSeq_(sheet, idColIndex, prefix) {
  var ym = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM');
  var head = prefix + '-' + ym + '-';
  var maxSeq = 0;
  var lastRow = sheet ? sheet.getLastRow() : 0;
  if (lastRow > 1) {
    var vals = sheet.getRange(2, idColIndex + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < vals.length; i++) {
      var idStr = String(vals[i][0] || '');
      if (idStr.indexOf(head) === 0) {
        var part = parseInt(idStr.substring(head.length), 10);
        if (!isNaN(part) && part > maxSeq) maxSeq = part;
      }
    }
  }
  return function () {
    maxSeq++;
    var next = String(maxSeq);
    while (next.length < 3) next = '0' + next;
    return head + next;
  };
}

function appendRowsBatch_(sheet, rows) {
  if (!sheet || !rows || !rows.length) return;
  var startRow = Math.max(2, sheet.getLastRow() + 1);
  sheet.getRange(startRow, 1, rows.length, rows[0].length).setValues(rows);
}

/**
 * Mengelompokkan pembaruan baris berurutan agar ditulis dalam blok setValues seefisien mungkin,
 * tanpa menyentuh baris milik kelas/mapel lain.
 */
function applyRowUpdates_(sheet, startCol1Based, updates) {
  if (!sheet || !updates || !updates.length) return;
  updates.sort(function (a, b) { return a.rowNum - b.rowNum; });
  var i = 0;
  while (i < updates.length) {
    var startRow = updates[i].rowNum;
    var block = [updates[i].values];
    var j = i + 1;
    while (j < updates.length && updates[j].rowNum === startRow + block.length) {
      block.push(updates[j].values);
      j++;
    }
    sheet.getRange(startRow, startCol1Based, block.length, block[0].length).setValues(block);
    i = j;
  }
}

function sanitizeText_(val) {
  if (val === null || val === undefined) return '';
  var s = String(val).trim();
  if (/^[=+\-@]/.test(s)) {
    s = "'" + s;
  }
  return s;
}

function toNumOrBlank_(val) {
  if (val === '' || val === null || val === undefined) return '';
  var n = Number(val);
  if (isNaN(n)) return '';
  return Math.max(0, Math.min(100, Math.round(n * 100) / 100));
}

function generateNextId_(sheet, idColIndex, prefix) {
  var now = new Date();
  var ym = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMM');
  var head = prefix + '-' + ym + '-';
  var maxSeq = 0;
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var vals = sheet.getRange(2, idColIndex + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < vals.length; i++) {
      var idStr = String(vals[i][0] || '');
      if (idStr.indexOf(head) === 0) {
        var part = parseInt(idStr.substring(head.length), 10);
        if (!isNaN(part) && part > maxSeq) maxSeq = part;
      }
    }
  }
  var next = String(maxSeq + 1);
  while (next.length < 3) next = '0' + next;
  return head + next;
}

function parseSekolahRow_(rows) {
  if (!rows || !rows.length) {
    return {
      id: 'SCH-202607-001',
      namaSekolah: 'SDN 2 Cijemit',
      npsn: '20213535',
      nss: '101025103008',
      alamat: 'Dusun Ciloa',
      kodePos: '45565',
      desa: 'Cijemit',
      kecamatan: 'Ciniru',
      kabupaten: 'Kuningan',
      provinsi: 'Jawa Barat',
      email: '',
      kepalaSekolah: '',
      nipKepsek: '',
      tahunPelajaran: '2026/2027',
      semesterAktif: 1,
      tempatTanggalRapor: '',
      kktpDefault: 75,
    };
  }
  var r = rows[0];
  return {
    id: String(r[COL_SEKOLAH.ID] || ''),
    namaSekolah: String(r[COL_SEKOLAH.NAMA] || ''),
    npsn: String(r[COL_SEKOLAH.NPSN] || ''),
    nss: String(r[COL_SEKOLAH.NSS] || ''),
    alamat: String(r[COL_SEKOLAH.ALAMAT] || ''),
    kodePos: String(r[COL_SEKOLAH.KODE_POS] || ''),
    desa: String(r[COL_SEKOLAH.DESA] || ''),
    kecamatan: String(r[COL_SEKOLAH.KECAMATAN] || ''),
    kabupaten: String(r[COL_SEKOLAH.KABUPATEN] || ''),
    provinsi: String(r[COL_SEKOLAH.PROVINSI] || ''),
    email: String(r[COL_SEKOLAH.EMAIL] || ''),
    kepalaSekolah: String(r[COL_SEKOLAH.KEPSEK] || ''),
    nipKepsek: String(r[COL_SEKOLAH.NIP_KEPSEK] || ''),
    tahunPelajaran: String(r[COL_SEKOLAH.TAHUN_PELAJARAN] || '2026/2027'),
    semesterAktif: Number(r[COL_SEKOLAH.SEMESTER_AKTIF] || 1),
    tempatTanggalRapor: String(r[COL_SEKOLAH.TEMPAT_TANGGAL_RAPOR] || ''),
    kktpDefault: Number(r[COL_SEKOLAH.KKTP_DEFAULT] || 75),
  };
}

function getMetaCached_() {
  var ver = getCacheVersions_().meta;
  var cacheKey = 'RS_META_V' + ver;
  if (_reqSheetCache.__meta && _reqSheetCache.__metaKey === cacheKey) {
    return _reqSheetCache.__meta;
  }
  var cached = cacheGetJson_(cacheKey);
  if (cached) {
    _reqSheetCache.__meta = cached;
    _reqSheetCache.__metaKey = cacheKey;
    return cached;
  }
  var sekolah = parseSekolahRow_(getSheetRows_(SHEET_NAMES.SEKOLAH).rows);
  var mapels = getSheetRows_(SHEET_NAMES.MAPEL).rows.map(function (r) {
    return {
      id: String(r[COL_MAPEL.ID] || ''),
      kode: String(r[COL_MAPEL.KODE] || ''),
      nama: String(r[COL_MAPEL.NAMA] || ''),
      kategori: String(r[COL_MAPEL.KATEGORI] || ''),
      pemilikRole: String(r[COL_MAPEL.PEMILIK_ROLE] || 'GURU_KELAS'),
      urutan: Number(r[COL_MAPEL.URUTAN] || 99),
      kelasBerlaku: String(r[COL_MAPEL.KELAS_BERLAKU] || 'ALL').trim() || 'ALL',
    };
  }).sort(function (a, b) { return a.urutan - b.urutan; });
  var users = getSheetRows_(SHEET_NAMES.PENGGUNA).rows.map(function (r) {
    return {
      id: String(r[COL_USER.ID]),
      roleCode: String(r[COL_USER.ROLE_CODE]),
      namaTampilan: String(r[COL_USER.NAMA_TAMPILAN]),
      namaGuru: String(r[COL_USER.NAMA_GURU]),
      nipGuru: String(r[COL_USER.NIP_GURU]),
      kelasAkses: String(r[COL_USER.KELAS_AKSES]),
      mapelAkses: String(r[COL_USER.MAPEL_AKSES]),
      pinHash: String(r[COL_USER.PIN_HASH]).trim(),
      statusAktif: String(r[COL_USER.STATUS_AKTIF]),
    };
  });
  var meta = { version: ver, sekolah: sekolah, mapels: mapels, users: users };
  cachePutJson_(cacheKey, meta);
  _reqSheetCache.__meta = meta;
  _reqSheetCache.__metaKey = cacheKey;
  return meta;
}

function getSekolahObj_() {
  return getMetaCached_().sekolah;
}

function getMapelList_() {
  return getMetaCached_().mapels;
}

function isMapelForKelas_(mapelObj, kelas) {
  var spec = String((mapelObj && mapelObj.kelasBerlaku) || 'ALL').trim().toUpperCase();
  if (!spec || spec === 'ALL') return true;
  var allowed = spec.split(',').map(function (s) { return s.trim(); });
  return allowed.indexOf(String(kelas)) !== -1;
}

function getMapelForKelas_(kelas) {
  return getMapelList_().filter(function (m) { return isMapelForKelas_(m, kelas); });
}

function getPublicBootstrap_() {
  var meta = getMetaCached_();
  var users = meta.users
    .filter(function (u) { return u.statusAktif === 'AKTIF'; })
    .map(function (u) {
      return {
        id: u.id,
        roleCode: u.roleCode,
        namaTampilan: u.namaTampilan,
        namaGuru: u.namaGuru,
        kelasAkses: u.kelasAkses,
        mapelAkses: u.mapelAkses,
      };
    });
  return {
    sekolah: meta.sekolah,
    roles: users,
    mapel: meta.mapels,
  };
}

function authenticate_(auth) {
  var roleCode = String((auth && auth.roleCode) || '').trim();
  var pin = String((auth && auth.pin) || '').trim();
  if (!roleCode || !pin) {
    throw new Error('Sesi login tidak valid. Silakan login kembali.');
  }
  var users = getMetaCached_().users;
  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (u.roleCode === roleCode && u.statusAktif === 'AKTIF') {
      if (u.pinHash !== pin) {
        throw new Error('PIN salah untuk jabatan ' + u.namaTampilan + '.');
      }
      return {
        id: u.id,
        roleCode: u.roleCode,
        namaTampilan: u.namaTampilan,
        namaGuru: u.namaGuru,
        nipGuru: u.nipGuru,
        kelasAkses: u.kelasAkses,
        mapelAkses: u.mapelAkses,
      };
    }
  }
  throw new Error('Akun tidak ditemukan atau nonaktif.');
}

function handleLogin_(payload) {
  var user = authenticate_({ roleCode: payload.roleCode, pin: payload.pin });
  var meta = getMetaCached_();
  return {
    user: user,
    sekolah: meta.sekolah,
    mapel: meta.mapels,
  };
}

function resolveScope_(user, requestedKelas, requestedMapel) {
  var kelas = Number(requestedKelas || (user.kelasAkses !== 'ALL' ? user.kelasAkses : 2));
  if (user.kelasAkses !== 'ALL' && Number(user.kelasAkses) !== kelas) {
    throw new Error('Akses ditolak: Anda hanya berwenang mengelola Kelas ' + user.kelasAkses + '.');
  }
  var mapel = String(requestedMapel || (user.mapelAkses !== 'ALL' && user.mapelAkses !== 'ALL_CLASS' ? user.mapelAkses : 'PPKN'));
  if (user.roleCode === 'GURU_PAI' && mapel !== 'PAI') {
    mapel = 'PAI';
  }
  if (user.roleCode === 'GURU_PJOK' && mapel !== 'PJOK') {
    mapel = 'PJOK';
  }
  return { kelas: kelas, mapel: mapel };
}

function checkWritePermission_(user, kelas, mapelCode) {
  if (user.roleCode === 'ADMIN') return { canEdit: true, reason: '' };
  if (user.roleCode === 'GURU_PAI') {
    if (mapelCode === 'PAI') return { canEdit: true, reason: '' };
    return { canEdit: false, reason: 'Guru Mapel PAI hanya dapat mengedit mata pelajaran PAI.' };
  }
  if (user.roleCode === 'GURU_PJOK') {
    if (mapelCode === 'PJOK') return { canEdit: true, reason: '' };
    return { canEdit: false, reason: 'Guru Mapel PJOK hanya dapat mengedit mata pelajaran PJOK.' };
  }
  // Guru Kelas I - VI (termasuk dapat mengisi PAI & PJOK kelasnya)
  if (String(user.kelasAkses) !== String(kelas)) {
    return { canEdit: false, reason: 'Anda hanya berwenang mengedit Kelas ' + user.kelasAkses + '.' };
  }
  return { canEdit: true, reason: '' };
}

function getDashboardAggCached_(tahun, semester) {
  var ver = getCacheVersions_();
  var cacheKey = 'RS_DASH_' + tahun + '_S' + semester + '_V' + ver.dash + '_' + ver.meta;
  var cached = cacheGetJson_(cacheKey);
  if (cached) return cached;

  var siswaRows = getSheetRows_(SHEET_NAMES.SISWA).rows.filter(function (r) {
    return String(r[COL_SISWA.STATUS_AKTIF]) === 'AKTIF';
  });
  var tpRows = getSheetRows_(SHEET_NAMES.TP).rows.filter(function (r) {
    return String(r[COL_TP.STATUS_AKTIF]) === 'AKTIF' && Number(r[COL_TP.SEMESTER]) === semester;
  });
  var sumatifRows = getSheetRows_(SHEET_NAMES.NILAI_SUMATIF).rows.filter(function (r) {
    return String(r[COL_SUMATIF.TAHUN]) === tahun && Number(r[COL_SUMATIF.SEMESTER]) === semester;
  });

  var studentByClass = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  siswaRows.forEach(function (r) {
    var k = Number(r[COL_SISWA.KELAS]);
    studentByClass[k] = (studentByClass[k] || 0) + 1;
  });

  var tpTotalAll = tpRows.length;
  var tpByClass = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  var tpByMapel = {};
  var tpByClassMapel = {};
  tpRows.forEach(function (r) {
    var k = Number(r[COL_TP.KELAS]);
    var mpl = String(r[COL_TP.KODE_MAPEL]);
    tpByClass[k] = (tpByClass[k] || 0) + 1;
    tpByMapel[mpl] = (tpByMapel[mpl] || 0) + 1;
    var key = k + '|' + mpl;
    tpByClassMapel[key] = (tpByClassMapel[key] || 0) + 1;
  });

  var filledByClassMapel = {};
  sumatifRows.forEach(function (r) {
    if (r[COL_SUMATIF.NILAI_RAPORT] === '') return;
    var key = Number(r[COL_SUMATIF.KELAS]) + '|' + String(r[COL_SUMATIF.KODE_MAPEL]);
    filledByClassMapel[key] = (filledByClassMapel[key] || 0) + 1;
  });

  var syncClasses = [1, 2, 3, 4, 5, 6].map(function (kls) {
    var totalKls = studentByClass[kls] || 0;
    var klsMapels = getMapelForKelas_(kls);
    var filledSlot = 0;
    klsMapels.forEach(function (m) {
      filledSlot += filledByClassMapel[kls + '|' + m.kode] || 0;
    });
    var totalSlot = totalKls * klsMapels.length;
    var percentAll = totalSlot > 0 ? Math.round((filledSlot / totalSlot) * 100) : 0;
    return {
      kelas: kls,
      totalSiswa: totalKls,
      totalMapel: klsMapels.length,
      filledSlot: filledSlot,
      totalSlot: totalSlot,
      percentAll: percentAll,
      paiDone: filledByClassMapel[kls + '|PAI'] || 0,
      pjokDone: filledByClassMapel[kls + '|PJOK'] || 0,
    };
  });

  var agg = {
    totalSiswaAll: siswaRows.length,
    studentByClass: studentByClass,
    tpTotalAll: tpTotalAll,
    tpByClass: tpByClass,
    tpByMapel: tpByMapel,
    tpByClassMapel: tpByClassMapel,
    filledByClassMapel: filledByClassMapel,
    syncClasses: syncClasses,
  };
  cachePutJson_(cacheKey, agg);
  return agg;
}

function handleGetDashboard_(user, payload) {
  var sekolah = getSekolahObj_();
  var semester = Number((payload && payload.semester) || sekolah.semesterAktif || 1);
  var tahun = String((payload && payload.tahunPelajaran) || sekolah.tahunPelajaran);
  var targetKelas = user.kelasAkses !== 'ALL' ? Number(user.kelasAkses) : Number((payload && payload.kelas) || 2);
  var mapelList = getMapelForKelas_(targetKelas);
  var agg = getDashboardAggCached_(tahun, semester);

  var totalSiswaScope = (user.roleCode === 'GURU_PAI' || user.roleCode === 'GURU_PJOK' || user.roleCode === 'ADMIN')
    ? agg.totalSiswaAll
    : (agg.studentByClass[targetKelas] || 0);

  var totalTPScope = agg.tpByClass[targetKelas] || 0;
  if (user.roleCode === 'GURU_PAI') totalTPScope = agg.tpByMapel['PAI'] || 0;
  else if (user.roleCode === 'GURU_PJOK') totalTPScope = agg.tpByMapel['PJOK'] || 0;
  else if (user.roleCode === 'ADMIN') totalTPScope = agg.tpTotalAll;

  var classStudentCount = agg.studentByClass[targetKelas] || 0;
  var mapelSummary = mapelList.map(function (m) {
    var key = targetKelas + '|' + m.kode;
    return {
      kode: m.kode,
      nama: m.nama,
      pemilikRole: m.pemilikRole,
      tpCount: agg.tpByClassMapel[key] || 0,
      filledCount: agg.filledByClassMapel[key] || 0,
      totalSiswa: classStudentCount,
    };
  });

  return {
    sekolah: sekolah,
    semester: semester,
    tahunPelajaran: tahun,
    activeKelas: targetKelas,
    totalSiswaScope: totalSiswaScope,
    totalTPScope: totalTPScope,
    mapelSummary: mapelSummary,
    syncClasses: agg.syncClasses,
  };
}

function mapStudentRow_(r) {
  return {
    id: String(r[COL_SISWA.ID]),
    kelas: Number(r[COL_SISWA.KELAS]),
    nipd: String(r[COL_SISWA.NIPD] || ''),
    nisn: String(r[COL_SISWA.NISN] || ''),
    nama: String(r[COL_SISWA.NAMA] || ''),
    jk: String(r[COL_SISWA.JK] || 'L'),
    tempatLahir: String(r[COL_SISWA.TEMPAT_LAHIR] || ''),
    tanggalLahir: formatDateStr_(r[COL_SISWA.TANGGAL_LAHIR]),
    agama: String(r[COL_SISWA.AGAMA] || ''),
    sekolahSebelumnya: String(r[COL_SISWA.SEKOLAH_SEBELUMNYA] || ''),
    alamat: String(r[COL_SISWA.ALAMAT] || ''),
    namaAyah: String(r[COL_SISWA.NAMA_AYAH] || ''),
    namaIbu: String(r[COL_SISWA.NAMA_IBU] || ''),
    pekerjaanAyah: String(r[COL_SISWA.PEKERJAAN_AYAH] || ''),
    pekerjaanIbu: String(r[COL_SISWA.PEKERJAAN_IBU] || ''),
  };
}

function filterStudentsPagedFromList_(list, search, limit, offset) {
  var q = String(search || '').trim().toLowerCase();
  var filtered = !q ? list : list.filter(function (st) {
    var hay = (st.nama + ' ' + st.nisn + ' ' + st.nipd).toLowerCase();
    return hay.indexOf(q) !== -1;
  });
  var total = filtered.length;
  var lim = Math.max(1, Math.min(200, Number(limit || 50)));
  var off = Math.max(0, Number(offset || 0));
  return {
    items: filtered.slice(off, off + lim),
    total: total,
    limit: lim,
    offset: off,
  };
}

function getAllStudentsCached_() {
  var ver = getCacheVersions_().siswa;
  var cacheKey = 'RS_SISWA_ALL_V' + ver;
  var cached = cacheGetJson_(cacheKey);
  if (cached) return cached;
  var list = getSheetRows_(SHEET_NAMES.SISWA).rows
    .filter(function (r) { return String(r[COL_SISWA.STATUS_AKTIF]) === 'AKTIF'; })
    .map(mapStudentRow_)
    .sort(function (a, b) {
      if (a.kelas !== b.kelas) return a.kelas - b.kelas;
      return a.nama.localeCompare(b.nama);
    });
  cachePutJson_(cacheKey, list);
  return list;
}

function getActiveStudentsPaged_(kelas, search, limit, offset) {
  var all = getAllStudentsCached_();
  var scoped = kelas ? all.filter(function (st) { return st.kelas === Number(kelas); }) : all;
  return filterStudentsPagedFromList_(scoped, search, limit, offset);
}

function formatDateStr_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]' || (typeof v === 'object' && typeof v.getTime === 'function')) {
    if (!isNaN(v.getTime())) {
      return Utilities.formatDate(new Date(v.getTime()), 'Asia/Jakarta', 'yyyy-MM-dd');
    }
  }
  var s = String(v).trim();
  if (!s) return '';
  var isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  var dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    var dd = ('0' + dmyMatch[1]).slice(-2);
    var mm = ('0' + dmyMatch[2]).slice(-2);
    return dmyMatch[3] + '-' + mm + '-' + dd;
  }
  var parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  return s.slice(0, 10);
}

function getAllTPCached_() {
  var ver = getCacheVersions_().tp;
  var cacheKey = 'RS_TP_ALL_V' + ver;
  var cached = cacheGetJson_(cacheKey);
  if (cached) return cached;
  var list = getSheetRows_(SHEET_NAMES.TP).rows
    .filter(function (r) { return String(r[COL_TP.STATUS_AKTIF]) === 'AKTIF'; })
    .map(function (r) {
      return {
        id: String(r[COL_TP.ID]),
        kelas: Number(r[COL_TP.KELAS]),
        kodeMapel: String(r[COL_TP.KODE_MAPEL]),
        semester: Number(r[COL_TP.SEMESTER]),
        kodeTP: String(r[COL_TP.KODE_TP]),
        lingkupMateri: String(r[COL_TP.LINGKUP_MATERI] || ''),
        deskripsi: String(r[COL_TP.DESKRIPSI] || ''),
        urutan: Number(r[COL_TP.URUTAN] || 1),
      };
    })
    .sort(function (a, b) { return a.urutan - b.urutan; });
  cachePutJson_(cacheKey, list);
  return list;
}

function getActiveTPs_(kelas, mapel, semester) {
  return getAllTPCached_().filter(function (t) {
    return t.kelas === Number(kelas) && t.kodeMapel === String(mapel) && t.semester === Number(semester);
  });
}

function computeHasilForStudents_(students, tps, harianMap, rawHasilMap) {
  var out = {};
  if (rawHasilMap) {
    Object.keys(rawHasilMap).forEach(function (k) {
      out[k] = rawHasilMap[k];
    });
  }
  students.forEach(function (st) {
    var stScores = {};
    tps.forEach(function (tp) {
      var key = st.id + '|' + tp.id;
      if (harianMap && harianMap[key] !== undefined && harianMap[key] !== '') {
        stScores[tp.id] = harianMap[key];
      }
    });
    var autoMap = computeAutoTPStatusMap_(stScores);
    tps.forEach(function (tp) {
      var key = st.id + '|' + tp.id;
      if ((!out[key] || !out[key].isManual) && autoMap[tp.id]) {
        out[key] = { status: autoMap[tp.id], isManual: false };
      }
    });
  });
  return out;
}

/**
 * Mengindeks & menyimpan potongan data ringkas per kelas (1..6) di CacheService,
 * sehingga recall antar-mapel & antar-menu tidak membaca ulang ribuan baris Spreadsheet.
 */
function getClassSnapshot_(kelas, tahun, semester) {
  var k = Number(kelas);
  var sem = Number(semester);
  var thn = String(tahun);
  var ver = getCacheVersions_(k);
  var cacheKey = 'RS_CLS_K' + k + '_' + thn + '_S' + sem + '_V' + ver.cls + '_' + ver.meta;
  if (_reqSheetCache[cacheKey]) return _reqSheetCache[cacheKey];

  var cached = cacheGetJson_(cacheKey);
  if (cached) {
    _reqSheetCache[cacheKey] = cached;
    return cached;
  }

  var meta = getMetaCached_();
  var guruKelas = { namaGuru: '', nipGuru: '' };
  meta.users.forEach(function (u) {
    if (!guruKelas.namaGuru && u.statusAktif === 'AKTIF'
      && (u.roleCode === 'GURU_KELAS_' + k || String(u.kelasAkses) === String(k))) {
      guruKelas = { namaGuru: u.namaGuru || '', nipGuru: u.nipGuru || '' };
    }
  });

  var students = getSheetRows_(SHEET_NAMES.SISWA).rows
    .filter(function (r) {
      return String(r[COL_SISWA.STATUS_AKTIF]) === 'AKTIF' && Number(r[COL_SISWA.KELAS]) === k;
    })
    .map(mapStudentRow_)
    .sort(function (a, b) { return a.nama.localeCompare(b.nama); });

  var tpsByMapel = {};
  getSheetRows_(SHEET_NAMES.TP).rows.forEach(function (r) {
    if (String(r[COL_TP.STATUS_AKTIF]) === 'AKTIF' && Number(r[COL_TP.KELAS]) === k && Number(r[COL_TP.SEMESTER]) === sem) {
      var mpl = String(r[COL_TP.KODE_MAPEL]);
      if (!tpsByMapel[mpl]) tpsByMapel[mpl] = [];
      tpsByMapel[mpl].push({
        id: String(r[COL_TP.ID]),
        kelas: k,
        kodeMapel: mpl,
        semester: sem,
        kodeTP: String(r[COL_TP.KODE_TP]),
        lingkupMateri: String(r[COL_TP.LINGKUP_MATERI] || ''),
        deskripsi: String(r[COL_TP.DESKRIPSI] || ''),
        urutan: Number(r[COL_TP.URUTAN] || 1),
      });
    }
  });
  Object.keys(tpsByMapel).forEach(function (mpl) {
    tpsByMapel[mpl].sort(function (a, b) { return a.urutan - b.urutan; });
  });

  var harianByMapel = {};
  getSheetRows_(SHEET_NAMES.NILAI_HARIAN).rows.forEach(function (r) {
    if (String(r[COL_HARIAN.TAHUN]) === thn && Number(r[COL_HARIAN.SEMESTER]) === sem && Number(r[COL_HARIAN.KELAS]) === k) {
      var mpl = String(r[COL_HARIAN.KODE_MAPEL]);
      if (!harianByMapel[mpl]) harianByMapel[mpl] = {};
      harianByMapel[mpl][String(r[COL_HARIAN.ID_SISWA]) + '|' + String(r[COL_HARIAN.ID_TP])] = r[COL_HARIAN.SKOR];
    }
  });

  var sumatifByMapel = {};
  getSheetRows_(SHEET_NAMES.NILAI_SUMATIF).rows.forEach(function (r) {
    if (String(r[COL_SUMATIF.TAHUN]) === thn && Number(r[COL_SUMATIF.SEMESTER]) === sem && Number(r[COL_SUMATIF.KELAS]) === k) {
      var mpl = String(r[COL_SUMATIF.KODE_MAPEL]);
      if (!sumatifByMapel[mpl]) sumatifByMapel[mpl] = {};
      sumatifByMapel[mpl][String(r[COL_SUMATIF.ID_SISWA])] = {
        rataHarian: r[COL_SUMATIF.RATA_HARIAN],
        sts: r[COL_SUMATIF.STS],
        sas: r[COL_SUMATIF.SAS],
        nilaiRaport: r[COL_SUMATIF.NILAI_RAPORT],
      };
    }
  });

  var hasilByMapel = {};
  getSheetRows_(SHEET_NAMES.HASIL_TP).rows.forEach(function (r) {
    if (String(r[COL_HASIL.TAHUN]) === thn && Number(r[COL_HASIL.SEMESTER]) === sem && Number(r[COL_HASIL.KELAS]) === k) {
      var mpl = String(r[COL_HASIL.KODE_MAPEL]);
      if (!hasilByMapel[mpl]) hasilByMapel[mpl] = {};
      hasilByMapel[mpl][String(r[COL_HASIL.ID_SISWA]) + '|' + String(r[COL_HASIL.ID_TP])] = {
        status: String(r[COL_HASIL.STATUS] || ''),
        isManual: String(r[COL_HASIL.IS_MANUAL]).toUpperCase() === 'TRUE' || r[COL_HASIL.IS_MANUAL] === true,
      };
    }
  });

  var kehadiranMap = {};
  getSheetRows_(SHEET_NAMES.KEHADIRAN).rows.forEach(function (r) {
    if (String(r[COL_KEHADIRAN.TAHUN]) === thn && Number(r[COL_KEHADIRAN.SEMESTER]) === sem && Number(r[COL_KEHADIRAN.KELAS]) === k) {
      kehadiranMap[String(r[COL_KEHADIRAN.ID_SISWA])] = {
        sakit: Number(r[COL_KEHADIRAN.SAKIT] || 0),
        ijin: Number(r[COL_KEHADIRAN.IJIN] || 0),
        tanpaKeterangan: Number(r[COL_KEHADIRAN.TANPA_KETERANGAN] || 0),
      };
    }
  });

  var snap = {
    version: ver.cls + '_' + ver.meta,
    kelas: k,
    tahun: thn,
    semester: sem,
    guruKelas: guruKelas,
    students: students,
    tpsByMapel: tpsByMapel,
    harianByMapel: harianByMapel,
    sumatifByMapel: sumatifByMapel,
    hasilByMapel: hasilByMapel,
    kehadiranMap: kehadiranMap,
  };
  cachePutJson_(cacheKey, snap);
  _reqSheetCache[cacheKey] = snap;
  return snap;
}

function getTarafKkmMap_(kelas) {
  try {
    var raw = PropertiesService.getScriptProperties().getProperty('RS_TARAF_KKM');
    if (!raw) return {};
    var all = JSON.parse(raw);
    return (all && all[String(kelas)]) ? all[String(kelas)] : {};
  } catch (e) {
    return {};
  }
}

function handleSaveTarafKkm_(user, payload) {
  var kelas = Number(payload && payload.kelas ? payload.kelas : (user.kelasAkses !== 'ALL' ? user.kelasAkses : 2));
  if (user.kelasAkses !== 'ALL' && Number(user.kelasAkses) !== kelas) {
    throw new Error('Anda hanya berwenang mengatur KKM Kelas ' + user.kelasAkses + '.');
  }
  var incoming = (payload && payload.kkmMap) || {};
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var props = PropertiesService.getScriptProperties();
    var raw = props.getProperty('RS_TARAF_KKM');
    var all = {};
    if (raw) {
      try { all = JSON.parse(raw) || {}; } catch (e) { all = {}; }
    }
    var cur = all[String(kelas)] || {};
    var savedCount = 0;
    Object.keys(incoming).forEach(function (kode) {
      var perm = checkWritePermission_(user, kelas, kode);
      if (!perm.canEdit) return;
      var val = Number(incoming[kode]);
      if (!isNaN(val)) {
        cur[kode] = Math.max(0, Math.min(100, Math.round(val)));
        savedCount++;
      }
    });
    all[String(kelas)] = cur;
    props.setProperty('RS_TARAF_KKM', JSON.stringify(all));
    bumpCacheVersions_({ kelas: kelas });
    return { saved: savedCount, kkmMap: cur, message: 'KKM Taraf Serap tersimpan.' };
  } finally {
    lock.releaseLock();
  }
}

function handleGetClassBundle_(user, payload) {
  var sekolah = getSekolahObj_();
  var reqKelas = (payload && payload.kelas) ? Number(payload.kelas) : (user.kelasAkses !== 'ALL' ? Number(user.kelasAkses) : 2);
  if (user.kelasAkses !== 'ALL' && Number(user.kelasAkses) !== reqKelas) {
    throw new Error('Akses ditolak untuk Kelas ' + reqKelas);
  }
  var semester = Number((payload && payload.semester) || sekolah.semesterAktif || 1);
  var tahun = String((payload && payload.tahunPelajaran) || sekolah.tahunPelajaran);
  var snap = getClassSnapshot_(reqKelas, tahun, semester);

  var allClassMapels = getMapelForKelas_(reqKelas);
  var scopedMapels = allClassMapels.filter(function (m) {
    if (user.roleCode === 'GURU_PAI') return m.kode === 'PAI';
    if (user.roleCode === 'GURU_PJOK') return m.kode === 'PJOK';
    return true;
  });

  var tpsByMapel = {};
  var harianByMapel = {};
  var sumatifByMapel = {};
  var hasilByMapel = {};
  var permissionsByMapel = {};

  scopedMapels.forEach(function (m) {
    var tps = snap.tpsByMapel[m.kode] || [];
    var harian = snap.harianByMapel[m.kode] || {};
    tpsByMapel[m.kode] = tps;
    harianByMapel[m.kode] = harian;
    sumatifByMapel[m.kode] = snap.sumatifByMapel[m.kode] || {};
    hasilByMapel[m.kode] = computeHasilForStudents_(snap.students, tps, harian, snap.hasilByMapel[m.kode]);
    permissionsByMapel[m.kode] = checkWritePermission_(user, reqKelas, m.kode);
  });

  var scoresLeger = {};
  if (user.roleCode !== 'GURU_PAI' && user.roleCode !== 'GURU_PJOK') {
    allClassMapels.forEach(function (m) {
      var sMap = snap.sumatifByMapel[m.kode] || {};
      Object.keys(sMap).forEach(function (sid) {
        scoresLeger[sid + '|' + m.kode] = sMap[sid].nilaiRaport;
      });
    });
  }

  return {
    version: snap.version,
    sekolah: sekolah,
    guruKelas: snap.guruKelas,
    kelas: reqKelas,
    semester: semester,
    tahunPelajaran: tahun,
    kktp: sekolah.kktpDefault,
    allClassMapels: allClassMapels,
    mapels: scopedMapels,
    students: snap.students,
    tpsByMapel: tpsByMapel,
    harianByMapel: harianByMapel,
    sumatifByMapel: sumatifByMapel,
    hasilByMapel: hasilByMapel,
    permissionsByMapel: permissionsByMapel,
    scoresLeger: scoresLeger,
    kehadiranMap: (user.roleCode === 'GURU_PAI' || user.roleCode === 'GURU_PJOK') ? {} : snap.kehadiranMap,
    kkmMap: getTarafKkmMap_(reqKelas),
  };
}

function handleGetGradeMatrix_(user, payload) {
  var sekolah = getSekolahObj_();
  var scope = resolveScope_(user, payload.kelas, payload.mapel);
  var semester = Number(payload.semester || sekolah.semesterAktif || 1);
  var tahun = String(payload.tahunPelajaran || sekolah.tahunPelajaran);
  var perm = checkWritePermission_(user, scope.kelas, scope.mapel);

  var snap = getClassSnapshot_(scope.kelas, tahun, semester);
  var paged = filterStudentsPagedFromList_(snap.students, payload.search, payload.limit || 50, payload.offset || 0);
  var tps = snap.tpsByMapel[scope.mapel] || [];

  return {
    version: snap.version,
    kelas: scope.kelas,
    mapel: scope.mapel,
    semester: semester,
    tahunPelajaran: tahun,
    kktp: sekolah.kktpDefault,
    canEdit: perm.canEdit,
    lockReason: perm.reason,
    students: paged.items,
    total: paged.total,
    limit: paged.limit,
    offset: paged.offset,
    tps: tps,
    harianMap: snap.harianByMapel[scope.mapel] || {},
    sumatifMap: snap.sumatifByMapel[scope.mapel] || {},
  };
}

function handleSaveNilaiBatch_(user, payload) {
  var sekolah = getSekolahObj_();
  var scope = resolveScope_(user, payload.kelas, payload.mapel);
  var semester = Number(payload.semester || sekolah.semesterAktif || 1);
  var tahun = String(payload.tahunPelajaran || sekolah.tahunPelajaran);
  var perm = checkWritePermission_(user, scope.kelas, scope.mapel);
  if (!perm.canEdit) {
    throw new Error(perm.reason);
  }

  var entries = payload.entries || [];
  if (!entries.length) {
    return { saved: 0, message: 'Tidak ada perubahan nilai.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.NILAI_HARIAN);
    invalidateReqCache_(SHEET_NAMES.NILAI_SUMATIF);
    invalidateReqCache_(SHEET_NAMES.HASIL_TP);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sHarian = ss.getSheetByName(SHEET_NAMES.NILAI_HARIAN);
    var sSumatif = ss.getSheetByName(SHEET_NAMES.NILAI_SUMATIF);
    var sHasil = ss.getSheetByName(SHEET_NAMES.HASIL_TP);
    var activeTPs = getActiveTPs_(scope.kelas, scope.mapel, semester);
    var nowIso = new Date().toISOString();

    var hRows = getSheetRows_(SHEET_NAMES.NILAI_HARIAN).rows;
    var sRows = getSheetRows_(SHEET_NAMES.NILAI_SUMATIF).rows;
    var hsRows = getSheetRows_(SHEET_NAMES.HASIL_TP).rows;

    var nextNHId = createIdSeqFromRows_(hRows, COL_HARIAN.ID, 'NH');
    var nextSumId = createIdSeqFromRows_(sRows, COL_SUMATIF.ID, 'SUM');
    var nextHslId = createIdSeqFromRows_(hsRows, COL_HASIL.ID, 'HSL');

    var harianIndex = {};
    for (var i = 0; i < hRows.length; i++) {
      var hr = hRows[i];
      if (String(hr[COL_HARIAN.TAHUN]) === tahun && Number(hr[COL_HARIAN.SEMESTER]) === semester
        && Number(hr[COL_HARIAN.KELAS]) === scope.kelas && String(hr[COL_HARIAN.KODE_MAPEL]) === scope.mapel) {
        harianIndex[String(hr[COL_HARIAN.ID_SISWA]) + '|' + String(hr[COL_HARIAN.ID_TP])] = { rowNum: i + 2, skor: hr[COL_HARIAN.SKOR] };
      }
    }

    var sumatifIndex = {};
    for (var j = 0; j < sRows.length; j++) {
      var sr = sRows[j];
      if (String(sr[COL_SUMATIF.TAHUN]) === tahun && Number(sr[COL_SUMATIF.SEMESTER]) === semester
        && Number(sr[COL_SUMATIF.KELAS]) === scope.kelas && String(sr[COL_SUMATIF.KODE_MAPEL]) === scope.mapel) {
        sumatifIndex[String(sr[COL_SUMATIF.ID_SISWA])] = { rowNum: j + 2 };
      }
    }

    var hasilIndex = {};
    for (var k = 0; k < hsRows.length; k++) {
      var hsr = hsRows[k];
      if (String(hsr[COL_HASIL.TAHUN]) === tahun && Number(hsr[COL_HASIL.SEMESTER]) === semester
        && Number(hsr[COL_HASIL.KELAS]) === scope.kelas && String(hsr[COL_HASIL.KODE_MAPEL]) === scope.mapel) {
        hasilIndex[String(hsr[COL_HASIL.ID_SISWA]) + '|' + String(hsr[COL_HASIL.ID_TP])] = {
          rowNum: k + 2,
          isManual: String(hsr[COL_HASIL.IS_MANUAL]).toUpperCase() === 'TRUE' || hsr[COL_HASIL.IS_MANUAL] === true,
        };
      }
    }

    var hUpdates = [];
    var hInserts = [];
    var hslUpdates = [];
    var hslInserts = [];
    var sumUpdates = [];
    var sumInserts = [];

    var savedCount = 0;
    entries.forEach(function (entry) {
      var idSiswa = String(entry.idSiswa || '');
      if (!idSiswa) return;
      var harianObj = entry.harian || {};
      var scoresForAvg = [];
      var studentTpScores = {};

      activeTPs.forEach(function (tp) {
        var key = idSiswa + '|' + tp.id;
        var hasIncoming = Object.prototype.hasOwnProperty.call(harianObj, tp.id);
        var skorVal = hasIncoming ? toNumOrBlank_(harianObj[tp.id]) : (harianIndex[key] ? toNumOrBlank_(harianIndex[key].skor) : '');

        if (hasIncoming) {
          if (harianIndex[key]) {
            hUpdates.push({ rowNum: harianIndex[key].rowNum, values: [skorVal, nowIso, user.id] });
            harianIndex[key].skor = skorVal;
          } else if (skorVal !== '') {
            var newId = nextNHId();
            hInserts.push([newId, tahun, semester, scope.kelas, scope.mapel, idSiswa, tp.id, skorVal, nowIso, user.id]);
            harianIndex[key] = { rowNum: 0, skor: skorVal };
          }
        }

        if (skorVal !== '') {
          scoresForAvg.push(Number(skorVal));
          studentTpScores[tp.id] = Number(skorVal);
        }
      });

      var autoStatuses = computeAutoTPStatusMap_(studentTpScores);
      activeTPs.forEach(function (tp) {
        var autoStatus = autoStatuses[tp.id];
        if (!autoStatus) return;
        var key = idSiswa + '|' + tp.id;
        if (hasilIndex[key]) {
          if (!hasilIndex[key].isManual) {
            hslUpdates.push({ rowNum: hasilIndex[key].rowNum, values: [autoStatus, 'FALSE', nowIso, user.id] });
          }
        } else {
          var newHasilId = nextHslId();
          hslInserts.push([newHasilId, tahun, semester, scope.kelas, scope.mapel, idSiswa, tp.id, autoStatus, 'FALSE', nowIso, user.id]);
          hasilIndex[key] = { rowNum: 0, isManual: false };
        }
      });

      var rataHarian = scoresForAvg.length
        ? Math.round((scoresForAvg.reduce(function (acc, v) { return acc + v; }, 0) / scoresForAvg.length) * 100) / 100
        : '';
      var stsVal = toNumOrBlank_(entry.sts);
      var sasVal = toNumOrBlank_(entry.sas);
      var nilaiRaport = (rataHarian !== '' && stsVal !== '' && sasVal !== '')
        ? Math.round((Number(rataHarian) + Number(stsVal) + Number(sasVal)) / 3)
        : '';

      if (sumatifIndex[idSiswa]) {
        sumUpdates.push({ rowNum: sumatifIndex[idSiswa].rowNum, values: [rataHarian, stsVal, sasVal, nilaiRaport, nowIso, user.id] });
      } else {
        var newSumId = nextSumId();
        sumInserts.push([newSumId, tahun, semester, scope.kelas, scope.mapel, idSiswa, rataHarian, stsVal, sasVal, nilaiRaport, nowIso, user.id]);
      }
      savedCount++;
    });

    applyRowUpdates_(sHarian, COL_HARIAN.SKOR + 1, hUpdates);
    appendRowsBatch_(sHarian, hInserts);
    applyRowUpdates_(sHasil, COL_HASIL.STATUS + 1, hslUpdates);
    appendRowsBatch_(sHasil, hslInserts);
    applyRowUpdates_(sSumatif, COL_SUMATIF.RATA_HARIAN + 1, sumUpdates);
    appendRowsBatch_(sSumatif, sumInserts);
    bumpCacheVersions_({ kelas: scope.kelas, dash: true });

    return { saved: savedCount, message: 'Tersinkron ' + savedCount + ' siswa.' };
  } finally {
    lock.releaseLock();
  }
}

function computeAutoTPStatusMap_(tpScoreMap) {
  var keys = Object.keys(tpScoreMap).filter(function (k) {
    var v = tpScoreMap[k];
    return v !== '' && v !== null && v !== undefined && !isNaN(Number(v));
  });
  var result = {};
  if (!keys.length) return result;
  if (keys.length === 1) {
    result[keys[0]] = 'T';
    return result;
  }
  var minScore = Infinity;
  var maxScore = -Infinity;
  keys.forEach(function (k) {
    var n = Number(tpScoreMap[k]);
    if (n < minScore) minScore = n;
    if (n > maxScore) maxScore = n;
  });
  keys.forEach(function (k) {
    var n = Number(tpScoreMap[k]);
    result[k] = (minScore < maxScore && n === minScore) ? 'R' : 'T';
  });
  return result;
}

function handleGetHasilMatrix_(user, payload) {
  var sekolah = getSekolahObj_();
  var scope = resolveScope_(user, payload.kelas, payload.mapel);
  var semester = Number(payload.semester || sekolah.semesterAktif || 1);
  var tahun = String(payload.tahunPelajaran || sekolah.tahunPelajaran);
  var perm = checkWritePermission_(user, scope.kelas, scope.mapel);
  var mapels = getMapelList_();
  var mapelInfo = mapels.filter(function (m) { return m.kode === scope.mapel; })[0] || { kode: scope.mapel, nama: scope.mapel, pemilikRole: 'GURU_KELAS' };

  var snap = getClassSnapshot_(scope.kelas, tahun, semester);
  var paged = filterStudentsPagedFromList_(snap.students, payload.search, payload.limit || 60, payload.offset || 0);
  var tps = snap.tpsByMapel[scope.mapel] || [];
  var harianMap = snap.harianByMapel[scope.mapel] || {};
  var sumatifMap = snap.sumatifByMapel[scope.mapel] || {};
  var hasilMap = computeHasilForStudents_(paged.items, tps, harianMap, snap.hasilByMapel[scope.mapel]);

  return {
    version: snap.version,
    kelas: scope.kelas,
    mapel: scope.mapel,
    mapelNama: mapelInfo.nama,
    pemilikRole: mapelInfo.pemilikRole,
    semester: semester,
    tahunPelajaran: tahun,
    kktp: sekolah.kktpDefault || 75,
    sekolah: sekolah,
    canEdit: perm.canEdit,
    lockReason: perm.reason,
    students: paged.items,
    total: paged.total,
    limit: paged.limit,
    offset: paged.offset,
    tps: tps,
    sumatifMap: sumatifMap,
    hasilMap: hasilMap,
  };
}

function handleSaveHasilBatch_(user, payload) {
  var sekolah = getSekolahObj_();
  var scope = resolveScope_(user, payload.kelas, payload.mapel);
  var semester = Number(payload.semester || sekolah.semesterAktif || 1);
  var tahun = String(payload.tahunPelajaran || sekolah.tahunPelajaran);
  var perm = checkWritePermission_(user, scope.kelas, scope.mapel);
  if (!perm.canEdit) {
    throw new Error(perm.reason);
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.HASIL_TP);
    invalidateReqCache_(SHEET_NAMES.NILAI_HARIAN);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sHasil = ss.getSheetByName(SHEET_NAMES.HASIL_TP);
    var nowIso = new Date().toISOString();
    var hsRows = getSheetRows_(SHEET_NAMES.HASIL_TP).rows;
    var nextHslId = createIdSeqFromRows_(hsRows, COL_HASIL.ID, 'HSL');

    var hasilIndex = {};
    for (var k = 0; k < hsRows.length; k++) {
      var hsr = hsRows[k];
      if (String(hsr[COL_HASIL.TAHUN]) === tahun && Number(hsr[COL_HASIL.SEMESTER]) === semester
        && Number(hsr[COL_HASIL.KELAS]) === scope.kelas && String(hsr[COL_HASIL.KODE_MAPEL]) === scope.mapel) {
        hasilIndex[String(hsr[COL_HASIL.ID_SISWA]) + '|' + String(hsr[COL_HASIL.ID_TP])] = { rowNum: k + 2 };
      }
    }

    var hslUpdates = [];
    var hslInserts = [];

    if (payload.resetFromDaily) {
      var byStudent = {};
      getSheetRows_(SHEET_NAMES.NILAI_HARIAN).rows.forEach(function (r) {
        if (String(r[COL_HARIAN.TAHUN]) === tahun && Number(r[COL_HARIAN.SEMESTER]) === semester
          && Number(r[COL_HARIAN.KELAS]) === scope.kelas && String(r[COL_HARIAN.KODE_MAPEL]) === scope.mapel) {
          var sid = String(r[COL_HARIAN.ID_SISWA]);
          var tid = String(r[COL_HARIAN.ID_TP]);
          if (!byStudent[sid]) byStudent[sid] = {};
          byStudent[sid][tid] = r[COL_HARIAN.SKOR];
        }
      });
      var resetCount = 0;
      Object.keys(byStudent).forEach(function (sid) {
        var autoMap = computeAutoTPStatusMap_(byStudent[sid]);
        Object.keys(autoMap).forEach(function (tid) {
          var st = autoMap[tid];
          var key = sid + '|' + tid;
          if (hasilIndex[key]) {
            hslUpdates.push({ rowNum: hasilIndex[key].rowNum, values: [st, 'FALSE', nowIso, user.id] });
          } else {
            hslInserts.push([nextHslId(), tahun, semester, scope.kelas, scope.mapel, sid, tid, st, 'FALSE', nowIso, user.id]);
          }
          resetCount++;
        });
      });
      applyRowUpdates_(sHasil, COL_HASIL.STATUS + 1, hslUpdates);
      appendRowsBatch_(sHasil, hslInserts);
      bumpCacheVersions_({ kelas: scope.kelas });
      return { saved: resetCount, message: 'Berhasil menyinkronkan ulang T/R (terendah = R, lainnya = T) untuk ' + resetCount + ' sel.' };
    }

    var updates = payload.updates || [];
    var saved = 0;
    updates.forEach(function (u) {
      var status = String(u.status || '').toUpperCase();
      if (status !== 'T' && status !== 'R' && status !== '') return;
      var key = String(u.idSiswa) + '|' + String(u.idTP);
      if (hasilIndex[key]) {
        hslUpdates.push({ rowNum: hasilIndex[key].rowNum, values: [status, 'TRUE', nowIso, user.id] });
      } else {
        hslInserts.push([nextHslId(), tahun, semester, scope.kelas, scope.mapel, String(u.idSiswa), String(u.idTP), status, 'TRUE', nowIso, user.id]);
        hasilIndex[key] = { rowNum: 0 };
      }
      saved++;
    });

    applyRowUpdates_(sHasil, COL_HASIL.STATUS + 1, hslUpdates);
    appendRowsBatch_(sHasil, hslInserts);
    bumpCacheVersions_({ kelas: scope.kelas });
    return { saved: saved, message: 'Status T/R tersinkron (' + saved + ' perubahan).' };
  } finally {
    lock.releaseLock();
  }
}

function handleGetLegerKelas_(user, payload) {
  var sekolah = getSekolahObj_();
  var kelas = Number(payload.kelas || (user.kelasAkses !== 'ALL' ? user.kelasAkses : 2));
  if (user.kelasAkses !== 'ALL' && Number(user.kelasAkses) !== kelas) {
    throw new Error('Akses ditolak untuk Kelas ' + kelas);
  }
  var semester = Number(payload.semester || sekolah.semesterAktif || 1);
  var tahun = String(payload.tahunPelajaran || sekolah.tahunPelajaran);
  var mapels = getMapelForKelas_(kelas);
  var snap = getClassSnapshot_(kelas, tahun, semester);
  var students = filterStudentsPagedFromList_(snap.students, payload.search, payload.limit || 60, payload.offset || 0);

  var scores = {};
  mapels.forEach(function (m) {
    var sMap = snap.sumatifByMapel[m.kode] || {};
    Object.keys(sMap).forEach(function (sid) {
      scores[sid + '|' + m.kode] = sMap[sid].nilaiRaport;
    });
  });

  return {
    version: snap.version,
    sekolah: sekolah,
    guruKelas: snap.guruKelas,
    kelas: kelas,
    semester: semester,
    tahunPelajaran: tahun,
    mapels: mapels,
    students: students.items,
    total: students.total,
    scores: scores,
  };
}

function getJuaraAllCached_(tahun, semester) {
  var ver = getCacheVersions_();
  var cacheKey = 'RS_JUARA_' + tahun + '_S' + semester + '_V' + ver.dash + '_' + ver.meta;
  var cached = cacheGetJson_(cacheKey);
  if (cached) return cached;

  var allMapels = getMapelList_();
  var allSiswaRows = getSheetRows_(SHEET_NAMES.SISWA).rows.filter(function (r) {
    return String(r[COL_SISWA.STATUS_AKTIF]) === 'AKTIF';
  });
  var sumatifRows = getSheetRows_(SHEET_NAMES.NILAI_SUMATIF).rows.filter(function (r) {
    return String(r[COL_SUMATIF.TAHUN]) === tahun && Number(r[COL_SUMATIF.SEMESTER]) === semester;
  });

  var scoreByStudent = {};
  sumatifRows.forEach(function (r) {
    var kode = String(r[COL_SUMATIF.KODE_MAPEL]);
    var nr = r[COL_SUMATIF.NILAI_RAPORT];
    if (nr === '' || nr === null || nr === undefined || isNaN(Number(nr))) return;
    var sid = String(r[COL_SUMATIF.ID_SISWA]);
    if (!scoreByStudent[sid]) scoreByStudent[sid] = {};
    scoreByStudent[sid][kode] = Number(nr);
  });

  var byClass = {};
  [1, 2, 3, 4, 5, 6].forEach(function (kls) {
    var classMapels = allMapels.filter(function (m) { return isMapelForKelas_(m, kls); });
    var mapelCount = classMapels.length;
    var studentsInClass = allSiswaRows.filter(function (r) { return Number(r[COL_SISWA.KELAS]) === kls; });

    var ranked = studentsInClass.map(function (r) {
      var sid = String(r[COL_SISWA.ID]);
      var sMap = scoreByStudent[sid] || {};
      var totalNilai = 0;
      var filledCount = 0;
      classMapels.forEach(function (m) {
        if (Object.prototype.hasOwnProperty.call(sMap, m.kode)) {
          totalNilai += sMap[m.kode];
          filledCount++;
        }
      });
      var rataRata = filledCount > 0 ? Math.round((totalNilai / filledCount) * 100) / 100 : 0;
      return {
        id: sid,
        kelas: kls,
        nipd: String(r[COL_SISWA.NIPD] || ''),
        nisn: String(r[COL_SISWA.NISN] || ''),
        nama: String(r[COL_SISWA.NAMA] || ''),
        jk: String(r[COL_SISWA.JK] || 'L'),
        totalNilai: totalNilai,
        rataRata: rataRata,
        mapelTerisi: filledCount,
        totalMapel: mapelCount,
        isLengkap: mapelCount > 0 && filledCount >= mapelCount,
      };
    });

    ranked.sort(function (a, b) {
      if (b.totalNilai !== a.totalNilai) return b.totalNilai - a.totalNilai;
      if (b.rataRata !== a.rataRata) return b.rataRata - a.rataRata;
      if (b.mapelTerisi !== a.mapelTerisi) return b.mapelTerisi - a.mapelTerisi;
      return a.nama.localeCompare(b.nama);
    });

    ranked.forEach(function (item, idx) {
      item.peringkat = idx + 1;
    });

    byClass[kls] = {
      kelas: kls,
      totalSiswa: ranked.length,
      totalMapel: mapelCount,
      top3: ranked.slice(0, 3),
      ranking: ranked,
    };
  });

  cachePutJson_(cacheKey, byClass);
  return byClass;
}

function handleGetJuaraKelas_(user, payload) {
  var sekolah = getSekolahObj_();
  var semester = Number(payload.semester || sekolah.semesterAktif || 1);
  var tahun = String(payload.tahunPelajaran || sekolah.tahunPelajaran);

  var reqKelas = payload.kelas;
  var targetClasses = [];
  if (reqKelas === 'ALL' && user.kelasAkses === 'ALL') {
    targetClasses = [1, 2, 3, 4, 5, 6];
  } else {
    var k = Number(reqKelas && reqKelas !== 'ALL' ? reqKelas : (user.kelasAkses !== 'ALL' ? user.kelasAkses : 2));
    if (user.kelasAkses !== 'ALL' && Number(user.kelasAkses) !== k) {
      throw new Error('Akses ditolak untuk melihat Juara Kelas ' + k);
    }
    targetClasses = [k];
  }

  var byClass = getJuaraAllCached_(tahun, semester);
  return {
    sekolah: sekolah,
    semester: semester,
    tahunPelajaran: tahun,
    classes: targetClasses.map(function (kls) { return byClass[kls]; }),
  };
}

function handleGetKehadiran_(user, payload) {
  var sekolah = getSekolahObj_();
  var kelas = Number(payload.kelas || (user.kelasAkses !== 'ALL' ? user.kelasAkses : 2));
  if (user.kelasAkses !== 'ALL' && Number(user.kelasAkses) !== kelas) {
    throw new Error('Akses ditolak untuk melihat Kehadiran Kelas ' + kelas);
  }
  var semester = Number(payload.semester || sekolah.semesterAktif || 1);
  var tahun = String(payload.tahunPelajaran || sekolah.tahunPelajaran);
  var canEdit = user.roleCode === 'ADMIN' || (user.kelasAkses !== 'ALL' && Number(user.kelasAkses) === kelas);
  var lockReason = canEdit ? '' : 'Rekap ketidakhadiran kelas diisi oleh Guru Kelas atau Admin.';

  var snap = getClassSnapshot_(kelas, tahun, semester);
  var paged = filterStudentsPagedFromList_(snap.students, payload.search, payload.limit || 60, payload.offset || 0);

  return {
    version: snap.version,
    kelas: kelas,
    semester: semester,
    tahunPelajaran: tahun,
    canEdit: canEdit,
    lockReason: lockReason,
    students: paged.items,
    total: paged.total,
    kehadiranMap: snap.kehadiranMap || {},
  };
}

function handleSaveKehadiranBatch_(user, payload) {
  var sekolah = getSekolahObj_();
  var kelas = Number(payload.kelas || (user.kelasAkses !== 'ALL' ? user.kelasAkses : 2));
  if (user.roleCode === 'GURU_PAI' || user.roleCode === 'GURU_PJOK') {
    throw new Error('Rekap ketidakhadiran kelas hanya dapat diisi oleh Guru Kelas atau Admin.');
  }
  if (user.kelasAkses !== 'ALL' && Number(user.kelasAkses) !== kelas) {
    throw new Error('Anda hanya berwenang mengisi kehadiran Kelas ' + user.kelasAkses + '.');
  }
  var semester = Number(payload.semester || sekolah.semesterAktif || 1);
  var tahun = String(payload.tahunPelajaran || sekolah.tahunPelajaran);
  var entries = payload.entries || [];
  if (!entries.length) {
    return { saved: 0, message: 'Tidak ada data kehadiran yang dikirim.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.KEHADIRAN);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.KEHADIRAN);
    var rows = getSheetRows_(SHEET_NAMES.KEHADIRAN).rows;
    var nextHdrId = createIdSeqFromRows_(rows, COL_KEHADIRAN.ID, 'HDR');
    var rowIndex = {};
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (String(r[COL_KEHADIRAN.TAHUN]) === tahun
        && Number(r[COL_KEHADIRAN.SEMESTER]) === semester
        && Number(r[COL_KEHADIRAN.KELAS]) === kelas) {
        rowIndex[String(r[COL_KEHADIRAN.ID_SISWA])] = i + 2;
      }
    }

    var nowIso = new Date().toISOString();
    var khUpdates = [];
    var khInserts = [];
    var saved = 0;
    entries.forEach(function (entry) {
      var sid = String(entry.idSiswa || '');
      if (!sid) return;
      var sakit = Math.max(0, Math.floor(Number(entry.sakit || 0) || 0));
      var ijin = Math.max(0, Math.floor(Number(entry.ijin || 0) || 0));
      var alpha = Math.max(0, Math.floor(Number(entry.tanpaKeterangan || 0) || 0));

      if (rowIndex[sid]) {
        khUpdates.push({ rowNum: rowIndex[sid], values: [sakit, ijin, alpha, nowIso, user.id] });
      } else {
        khInserts.push([nextHdrId(), tahun, semester, kelas, sid, sakit, ijin, alpha, nowIso, user.id]);
      }
      saved++;
    });

    applyRowUpdates_(sheet, COL_KEHADIRAN.SAKIT + 1, khUpdates);
    appendRowsBatch_(sheet, khInserts);
    bumpCacheVersions_({ kelas: kelas });
    return { saved: saved, message: 'Kehadiran ' + saved + ' siswa tersinkron.' };
  } finally {
    lock.releaseLock();
  }
}

function handleListSiswa_(user, payload) {
  var kelas = payload.kelas ? Number(payload.kelas) : (user.kelasAkses !== 'ALL' ? Number(user.kelasAkses) : null);
  if (user.kelasAkses !== 'ALL' && kelas !== Number(user.kelasAkses)) {
    throw new Error('Anda hanya dapat melihat data siswa Kelas ' + user.kelasAkses);
  }
  return getActiveStudentsPaged_(kelas, payload.search, payload.limit || 25, payload.offset || 0);
}

function handleSaveSiswa_(user, payload) {
  if (user.roleCode === 'GURU_PAI' || user.roleCode === 'GURU_PJOK') {
    throw new Error('Data biodata siswa dikelola oleh Guru Kelas atau Admin.');
  }
  var kelas = Number(payload.kelas || (user.kelasAkses !== 'ALL' ? user.kelasAkses : 2));
  if (user.kelasAkses !== 'ALL' && Number(user.kelasAkses) !== kelas) {
    throw new Error('Anda hanya dapat mengelola siswa Kelas ' + user.kelasAkses);
  }
  var nama = sanitizeText_(payload.nama);
  if (!nama) throw new Error('Nama siswa wajib diisi.');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.SISWA);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SISWA);
    var rows = getSheetRows_(SHEET_NAMES.SISWA).rows;
    var nextSisId = createIdSeqFromRows_(rows, COL_SISWA.ID, 'SIS');
    var rowData = [
      payload.id ? String(payload.id) : nextSisId(),
      kelas,
      sanitizeText_(payload.nipd),
      sanitizeText_(payload.nisn),
      nama,
      String(payload.jk || 'L').toUpperCase() === 'P' ? 'P' : 'L',
      sanitizeText_(payload.tempatLahir),
      sanitizeText_(payload.tanggalLahir),
      sanitizeText_(payload.agama || 'Islam'),
      sanitizeText_(payload.sekolahSebelumnya),
      sanitizeText_(payload.alamat),
      sanitizeText_(payload.namaAyah),
      sanitizeText_(payload.namaIbu),
      sanitizeText_(payload.pekerjaanAyah),
      sanitizeText_(payload.pekerjaanIbu),
      'AKTIF',
    ];

    if (payload.id) {
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_SISWA.ID]) === String(payload.id)) {
          sheet.getRange(i + 2, 1, 1, rowData.length).setValues([rowData]);
          bumpCacheVersions_({ kelas: kelas, siswa: true, dash: true });
          return { id: rowData[0], message: 'Data siswa diperbarui.' };
        }
      }
    }
    sheet.appendRow(rowData);
    bumpCacheVersions_({ kelas: kelas, siswa: true, dash: true });
    return { id: rowData[0], message: 'Siswa baru berhasil ditambahkan.' };
  } finally {
    lock.releaseLock();
  }
}

function handleBulkImportSiswa_(user, payload) {
  if (user.roleCode === 'GURU_PAI' || user.roleCode === 'GURU_PJOK') {
    throw new Error('Impor siswa hanya dapat dilakukan oleh Guru Kelas atau Admin.');
  }
  var items = payload.items || [];
  if (!items.length) throw new Error('Data impor siswa kosong.');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.SISWA);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SISWA);
    var rows = getSheetRows_(SHEET_NAMES.SISWA).rows;
    var nextSisId = createIdSeqFromRows_(rows, COL_SISWA.ID, 'SIS');
    var batchRows = [];
    items.forEach(function (it) {
      var nama = sanitizeText_(it.nama);
      if (!nama) return;
      var kls = Number(it.kelas || (user.kelasAkses !== 'ALL' ? user.kelasAkses : 2));
      if (user.kelasAkses !== 'ALL' && Number(user.kelasAkses) !== kls) return;
      batchRows.push([
        nextSisId(), kls, sanitizeText_(it.nipd), sanitizeText_(it.nisn), nama,
        String(it.jk || 'L').toUpperCase() === 'P' ? 'P' : 'L',
        sanitizeText_(it.tempatLahir), sanitizeText_(it.tanggalLahir),
        sanitizeText_(it.agama || 'Islam'), sanitizeText_(it.sekolahSebelumnya),
        sanitizeText_(it.alamat), sanitizeText_(it.namaAyah), sanitizeText_(it.namaIbu),
        sanitizeText_(it.pekerjaanAyah), sanitizeText_(it.pekerjaanIbu), 'AKTIF'
      ]);
    });
    appendRowsBatch_(sheet, batchRows);
    bumpCacheVersions_({ allClasses: true, siswa: true, dash: true });
    return { imported: batchRows.length, message: batchRows.length + ' siswa berhasil diimpor.' };
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteSiswa_(user, payload) {
  if (user.roleCode === 'GURU_PAI' || user.roleCode === 'GURU_PJOK') {
    throw new Error('Akses ditolak.');
  }
  var id = String(payload.id || '');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.SISWA);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SISWA);
    var rows = getSheetRows_(SHEET_NAMES.SISWA).rows;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_SISWA.ID]) === id) {
        var delKelas = Number(rows[i][COL_SISWA.KELAS]);
        if (user.kelasAkses !== 'ALL' && delKelas !== Number(user.kelasAkses)) {
          throw new Error('Tidak berwenang menghapus siswa kelas lain.');
        }
        sheet.getRange(i + 2, COL_SISWA.STATUS_AKTIF + 1).setValue('NONAKTIF');
        bumpCacheVersions_({ kelas: delKelas, siswa: true, dash: true });
        return { message: 'Siswa dinonaktifkan.' };
      }
    }
    throw new Error('Siswa tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function handleListTP_(user, payload) {
  var scope = resolveScope_(user, payload.kelas, payload.mapel);
  var semester = Number(payload.semester || getSekolahObj_().semesterAktif || 1);
  var q = String(payload.search || '').trim().toLowerCase();
  var all = getActiveTPs_(scope.kelas, scope.mapel, semester).filter(function (t) {
    if (!q) return true;
    return (t.kodeTP + ' ' + t.lingkupMateri + ' ' + t.deskripsi).toLowerCase().indexOf(q) !== -1;
  });
  var total = all.length;
  var lim = Math.max(1, Math.min(200, Number(payload.limit || 50)));
  var off = Math.max(0, Number(payload.offset || 0));
  return {
    items: all.slice(off, off + lim),
    total: total,
    limit: lim,
    offset: off,
    canEdit: checkWritePermission_(user, scope.kelas, scope.mapel).canEdit,
  };
}

function handleSaveTP_(user, payload) {
  var scope = resolveScope_(user, payload.kelas, payload.mapel);
  var perm = checkWritePermission_(user, scope.kelas, scope.mapel);
  if (!perm.canEdit) throw new Error(perm.reason);

  var semester = Number(payload.semester || getSekolahObj_().semesterAktif || 1);
  var kodeTP = sanitizeText_(payload.kodeTP);
  var deskripsi = sanitizeText_(payload.deskripsi);
  if (!kodeTP || !deskripsi) throw new Error('Kode TP dan Deskripsi TP wajib diisi.');

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.TP);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.TP);
    var rows = getSheetRows_(SHEET_NAMES.TP).rows;
    var nextTpId = createIdSeqFromRows_(rows, COL_TP.ID, 'TP');
    var rowData = [
      payload.id ? String(payload.id) : nextTpId(),
      scope.kelas,
      scope.mapel,
      semester,
      kodeTP,
      sanitizeText_(payload.lingkupMateri),
      deskripsi,
      Number(payload.urutan || 1),
      'AKTIF',
    ];
    if (payload.id) {
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_TP.ID]) === String(payload.id)) {
          sheet.getRange(i + 2, 1, 1, rowData.length).setValues([rowData]);
          bumpCacheVersions_({ kelas: scope.kelas, tp: true, dash: true });
          return { id: rowData[0], message: 'TP diperbarui.' };
        }
      }
    }
    sheet.appendRow(rowData);
    bumpCacheVersions_({ kelas: scope.kelas, tp: true, dash: true });
    return { id: rowData[0], message: 'TP baru ditambahkan.' };
  } finally {
    lock.releaseLock();
  }
}

function handleBulkImportTP_(user, payload) {
  var items = payload.items || [];
  if (!items.length) throw new Error('Daftar TP impor kosong.');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.TP);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.TP);
    var rows = getSheetRows_(SHEET_NAMES.TP).rows;
    var nextTpId = createIdSeqFromRows_(rows, COL_TP.ID, 'TP');
    var batchRows = [];
    items.forEach(function (it, idx) {
      var kls = Number(it.kelas || (user.kelasAkses !== 'ALL' ? user.kelasAkses : 2));
      var mpl = String(it.kodeMapel || it.mapel || 'PPKN').toUpperCase().trim();
      var perm = checkWritePermission_(user, kls, mpl);
      if (!perm.canEdit) return;
      var kodeTP = sanitizeText_(it.kodeTP);
      var deskripsi = sanitizeText_(it.deskripsi);
      if (!kodeTP || !deskripsi) return;
      batchRows.push([
        nextTpId(), kls, mpl, Number(it.semester || 1), kodeTP,
        sanitizeText_(it.lingkupMateri || ''), deskripsi, Number(it.urutan || (idx + 1)), 'AKTIF'
      ]);
    });
    appendRowsBatch_(sheet, batchRows);
    bumpCacheVersions_({ allClasses: true, tp: true, dash: true });
    return { imported: batchRows.length, message: batchRows.length + ' TP berhasil diimpor.' };
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteTP_(user, payload) {
  var id = String(payload.id || '');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.TP);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.TP);
    var rows = getSheetRows_(SHEET_NAMES.TP).rows;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_TP.ID]) === id) {
        var delKelas = Number(rows[i][COL_TP.KELAS]);
        var perm = checkWritePermission_(user, delKelas, String(rows[i][COL_TP.KODE_MAPEL]));
        if (!perm.canEdit) throw new Error(perm.reason);
        sheet.getRange(i + 2, COL_TP.STATUS_AKTIF + 1).setValue('NONAKTIF');
        bumpCacheVersions_({ kelas: delKelas, tp: true, dash: true });
        return { message: 'TP dinonaktifkan.' };
      }
    }
    throw new Error('TP tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function handleGetSettings_(user) {
  var meta = getMetaCached_();
  var users = meta.users.map(function (u) {
    return {
      id: u.id,
      roleCode: u.roleCode,
      namaTampilan: u.namaTampilan,
      namaGuru: u.namaGuru,
      nipGuru: u.nipGuru,
      kelasAkses: u.kelasAkses,
      mapelAkses: u.mapelAkses,
      statusAktif: u.statusAktif,
    };
  });
  return {
    sekolah: meta.sekolah,
    mapel: meta.mapels,
    users: user.roleCode === 'ADMIN' ? users : users.filter(function (u) { return u.roleCode === user.roleCode; }),
  };
}

function handleSaveSekolah_(user, payload) {
  if (user.roleCode !== 'ADMIN') {
    throw new Error('Hanya Admin / Operator yang dapat mengubah profil sekolah & KKTP.');
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SEKOLAH);
    var rowData = [
      String(payload.id || 'SCH-202607-001'),
      sanitizeText_(payload.namaSekolah),
      sanitizeText_(payload.npsn),
      sanitizeText_(payload.nss),
      sanitizeText_(payload.alamat),
      sanitizeText_(payload.kodePos),
      sanitizeText_(payload.desa),
      sanitizeText_(payload.kecamatan),
      sanitizeText_(payload.kabupaten),
      sanitizeText_(payload.provinsi),
      sanitizeText_(payload.email),
      sanitizeText_(payload.kepalaSekolah),
      sanitizeText_(payload.nipKepsek),
      sanitizeText_(payload.tahunPelajaran || '2026/2027'),
      Number(payload.semesterAktif || 1),
      sanitizeText_(payload.tempatTanggalRapor),
      Math.max(0, Math.min(100, Number(payload.kktpDefault || 75))),
    ];
    if (sheet.getLastRow() >= 2) {
      sheet.getRange(2, 1, 1, rowData.length).setValues([rowData]);
    } else {
      sheet.appendRow(rowData);
    }
    bumpCacheVersions_({ meta: true, allClasses: true, dash: true, siswa: true, tp: true });
    return { message: 'Profil sekolah & KKTP berhasil disimpan.', sekolah: parseSekolahRow_([rowData]) };
  } finally {
    lock.releaseLock();
  }
}

function handleSaveUser_(user, payload) {
  var targetRole = String(payload.roleCode || user.roleCode);
  if (user.roleCode !== 'ADMIN' && targetRole !== user.roleCode) {
    throw new Error('Anda hanya dapat mengubah profil & PIN akun sendiri.');
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.PENGGUNA);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    var rows = getSheetRows_(SHEET_NAMES.PENGGUNA).rows;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_USER.ROLE_CODE]) === targetRole) {
        if (payload.namaGuru !== undefined) {
          sheet.getRange(i + 2, COL_USER.NAMA_GURU + 1).setValue(sanitizeText_(payload.namaGuru));
        }
        if (payload.nipGuru !== undefined) {
          sheet.getRange(i + 2, COL_USER.NIP_GURU + 1).setValue(sanitizeText_(payload.nipGuru));
        }
        if (payload.newPin && String(payload.newPin).trim().length >= 4) {
          sheet.getRange(i + 2, COL_USER.PIN_HASH + 1).setValue(String(payload.newPin).trim());
        }
        bumpCacheVersions_({ meta: true, allClasses: true });
        return { message: 'Data guru / PIN berhasil diperbarui.' };
      }
    }
    throw new Error('Pengguna tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function handleSaveMapel_(user, payload) {
  if (user.roleCode !== 'ADMIN') {
    throw new Error('Hanya Admin / Operator yang dapat mengubah daftar Mata Pelajaran.');
  }
  var kode = sanitizeText_(payload.kode).toUpperCase();
  var nama = sanitizeText_(payload.nama);
  if (!kode || !nama) throw new Error('Kode dan Nama Mapel wajib diisi.');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    invalidateReqCache_(SHEET_NAMES.MAPEL);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.MAPEL);
    var rows = getSheetRows_(SHEET_NAMES.MAPEL).rows;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_MAPEL.KODE]) === kode) {
        sheet.getRange(i + 2, COL_MAPEL.NAMA + 1, 1, 5).setValues([[
          nama,
          sanitizeText_(payload.kategori || 'WAJIB'),
          sanitizeText_(payload.pemilikRole || 'GURU_KELAS'),
          Number(payload.urutan || (i + 1)),
          sanitizeText_(payload.kelasBerlaku || rows[i][COL_MAPEL.KELAS_BERLAKU] || 'ALL'),
        ]]);
        bumpCacheVersions_({ meta: true, allClasses: true, dash: true });
        return { message: 'Mata pelajaran diperbarui.' };
      }
    }
    var newId = createIdSeqFromRows_(rows, COL_MAPEL.ID, 'MPL')();
    sheet.appendRow([newId, kode, nama, sanitizeText_(payload.kategori || 'WAJIB'), sanitizeText_(payload.pemilikRole || 'GURU_KELAS'), Number(payload.urutan || 99), sanitizeText_(payload.kelasBerlaku || 'ALL')]);
    bumpCacheVersions_({ meta: true, allClasses: true, dash: true });
    return { message: 'Mata pelajaran baru ditambahkan.' };
  } finally {
    lock.releaseLock();
  }
}
