import { site } from '@/data/site';

export interface AuthSession {
  roleCode: string;
  pin: string;
  user: {
    id: string;
    roleCode: string;
    namaTampilan: string;
    namaGuru: string;
    nipGuru: string;
    kelasAkses: string;
    mapelAkses: string;
  };
  sekolah: SekolahProfile;
  mapel: MapelItem[];
}

export interface SekolahProfile {
  id: string;
  namaSekolah: string;
  npsn: string;
  nss: string;
  alamat: string;
  kodePos: string;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  email: string;
  kepalaSekolah: string;
  nipKepsek: string;
  tahunPelajaran: string;
  semesterAktif: number;
  tempatTanggalRapor: string;
  kktpDefault: number;
}

export interface MapelItem {
  id: string;
  kode: string;
  nama: string;
  kategori: string;
  pemilikRole: string;
  urutan: number;
  kelasBerlaku?: string;
}

export function filterMapelsForRoleAndClass(mapels: MapelItem[], roleCode: string, kelas: number): MapelItem[] {
  return mapels.filter((m) => {
    if (roleCode === 'GURU_PAI') return m.kode === 'PAI';
    if (roleCode === 'GURU_PJOK') return m.kode === 'PJOK';
    const spec = String(m.kelasBerlaku || 'ALL').trim().toUpperCase();
    if (!spec || spec === 'ALL') return true;
    return spec.split(',').map((s) => s.trim()).includes(String(kelas));
  });
}

export interface SiswaItem {
  id: string;
  kelas: number;
  nipd: string;
  nisn: string;
  nama: string;
  jk: 'L' | 'P';
  tempatLahir: string;
  tanggalLahir: string;
  agama: string;
  sekolahSebelumnya: string;
  alamat: string;
  namaAyah: string;
  namaIbu: string;
  pekerjaanAyah: string;
  pekerjaanIbu: string;
}

export interface TPItem {
  id: string;
  kelas: number;
  kodeMapel: string;
  semester: number;
  kodeTP: string;
  lingkupMateri: string;
  deskripsi: string;
  urutan: number;
}

const GAS_URL_KEY = 'raporsync_gas_url';
const SESSION_KEY = 'raporsync_session';
const CACHE_PREFIX = 'rs_cache_v2_:';
const DRAFT_PREFIX = 'rs_draft_:';
const SWR_REVALIDATE_MS = 45_000;

interface CacheEnvelope<T = unknown> {
  data: T;
  ts: number;
  stale?: boolean;
}

// Client-Side In-Memory Cache + Persistent SWR Cache
const memoryCache = new Map<string, CacheEnvelope>();
const bgRevalidateInflight = new Map<string, Promise<unknown>>();
const bundleInflight = new Map<string, Promise<void>>();

function getCacheScope(): string {
  const s = getStoredSession();
  const urlHash = getGasUrl().slice(-16) || 'local';
  if (!s) return `${urlHash}:anon`;
  return `${urlHash}:${s.roleCode}:${s.sekolah?.tahunPelajaran || 'cur'}`;
}

function fullStorageKey(key: string): string {
  return `${CACHE_PREFIX}${getCacheScope()}:${key}`;
}

function writeCacheEntry<T>(key: string, data: T, stale = false): CacheEnvelope<T> {
  const entry: CacheEnvelope<T> = { data, ts: Date.now(), stale };
  memoryCache.set(key, entry);
  if (typeof window !== 'undefined') {
    const sk = fullStorageKey(key);
    try {
      localStorage.setItem(sk, JSON.stringify(entry));
    } catch {
      // Evict cache entries (never touch rs_draft_:) on quota pressure
      try {
        Object.keys(localStorage)
          .filter((k) => k.startsWith(CACHE_PREFIX) || k.startsWith('rs_cache_:'))
          .slice(0, 12)
          .forEach((k) => localStorage.removeItem(k));
        localStorage.setItem(sk, JSON.stringify(entry));
      } catch { /* ignore storage quota */ }
    }
  }
  return entry;
}

function readCacheEntry<T>(key: string): CacheEnvelope<T> | null {
  if (memoryCache.has(key)) {
    return memoryCache.get(key) as CacheEnvelope<T>;
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(fullStorageKey(key));
      if (raw) {
        const parsed = JSON.parse(raw) as CacheEnvelope<T>;
        memoryCache.set(key, parsed);
        return parsed;
      }
    } catch { /* ignore */ }
  }
  return null;
}

function emitCacheUpdated(key: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('raporsync-cache-updated', { detail: { key } }));
  }
}

export function getGasUrl(): string {
  if (typeof window === 'undefined') return site.defaultGasUrl;
  return localStorage.getItem(GAS_URL_KEY) || site.defaultGasUrl || '';
}

export function setGasUrl(url: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(GAS_URL_KEY, url.trim());
  clearAllCache();
}

export function getStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function setStoredSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    sessionStorage.removeItem(SESSION_KEY);
    clearAllCache();
  } else {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

export function clearAllCache(): void {
  memoryCache.clear();
  if (typeof window === 'undefined') return;
  try {
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith('rs_cache_:')) sessionStorage.removeItem(k);
    });
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith(CACHE_PREFIX)) localStorage.removeItem(k);
    });
  } catch { /* ignore storage quota */ }
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) memoryCache.delete(key);
  }
  if (typeof window === 'undefined') return;
  const scopePrefix = `${CACHE_PREFIX}${getCacheScope()}:${prefix}`;
  try {
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith(scopePrefix)) localStorage.removeItem(k);
    });
  } catch { /* ignore */ }
}

export function markCachePrefixStale(prefix: string): void {
  for (const [key, entry] of memoryCache.entries()) {
    if (key.startsWith(prefix)) {
      memoryCache.set(key, { ...entry, stale: true });
    }
  }
  if (typeof window === 'undefined') return;
  const scopePrefix = `${CACHE_PREFIX}${getCacheScope()}:${prefix}`;
  try {
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith(scopePrefix)) {
        const raw = localStorage.getItem(k);
        if (!raw) return;
        const parsed = JSON.parse(raw) as CacheEnvelope;
        parsed.stale = true;
        localStorage.setItem(k, JSON.stringify(parsed));
      }
    });
  } catch { /* ignore */ }
}

export function saveDraftLocal<T>(draftKey: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${DRAFT_PREFIX}${draftKey}`, JSON.stringify({ ts: Date.now(), data }));
  } catch { /* ignore */ }
}

export function loadDraftLocal<T>(draftKey: string): { ts: number; data: T } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${draftKey}`);
    return raw ? (JSON.parse(raw) as { ts: number; data: T }) : null;
  } catch {
    return null;
  }
}

export function clearDraftLocal(draftKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(`${DRAFT_PREFIX}${draftKey}`);
  } catch { /* ignore */ }
}

async function fetchGasRaw<T>(
  action: string,
  payload: Record<string, unknown>,
  authOverride?: { roleCode: string; pin: string }
): Promise<T> {
  const url = getGasUrl();
  if (!url) {
    throw new Error('URL Google Apps Script belum dihubungkan. Buka menu Pengaturan Koneksi API untuk menempelkan URL Web App.');
  }
  const session = getStoredSession();
  const auth = authOverride || (session ? { roleCode: session.roleCode, pin: session.pin } : undefined);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, auth, payload }),
  });
  if (!res.ok) {
    throw new Error(`Gagal menghubungi server Apps Script (HTTP ${res.status}).`);
  }
  const json = (await res.json()) as { ok: boolean; data?: T; error?: string };
  if (!json.ok) {
    throw new Error(json.error || 'Terjadi kesalahan pada server Apps Script.');
  }
  return json.data as T;
}

async function callGas<T>(
  action: string,
  payload: Record<string, unknown> = {},
  options: { useCache?: boolean; cacheKey?: string; forceRefresh?: boolean; authOverride?: { roleCode: string; pin: string } } = {}
): Promise<T> {
  const key = options.cacheKey || `${action}:${JSON.stringify(payload)}`;
  if (options.useCache && !options.forceRefresh) {
    const cached = readCacheEntry<T>(key);
    if (cached) {
      const isExpired = cached.stale || Date.now() - cached.ts > SWR_REVALIDATE_MS;
      if (isExpired && !bgRevalidateInflight.has(key)) {
        const bg = fetchGasRaw<T>(action, payload, options.authOverride)
          .then((fresh) => {
            writeCacheEntry(key, fresh, false);
            emitCacheUpdated(key);
            return fresh;
          })
          .catch(() => cached.data)
          .finally(() => {
            bgRevalidateInflight.delete(key);
          });
        bgRevalidateInflight.set(key, bg);
      }
      return cached.data;
    }
  }

  const data = await fetchGasRaw<T>(action, payload, options.authOverride);
  if (options.useCache) {
    writeCacheEntry(key, data, false);
  }
  return data;
}

export async function testGasConnection(url: string): Promise<{ ok: boolean; timestamp?: string }> {
  const res = await fetch(`${url.trim()}?action=ping`, { method: 'GET' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Ping gagal');
  return data;
}

export async function loginRole(roleCode: string, pin: string): Promise<AuthSession> {
  const data = await callGas<{
    user: AuthSession['user'];
    sekolah: SekolahProfile;
    mapel: MapelItem[];
  }>('login', { roleCode, pin }, { authOverride: { roleCode, pin } });
  const session: AuthSession = { roleCode, pin, user: data.user, sekolah: data.sekolah, mapel: data.mapel };
  setStoredSession(session);
  const k = data.user.kelasAkses !== 'ALL' ? Number(data.user.kelasAkses) : 2;
  void prefetchClassBundle(k, data.sekolah.semesterAktif || 1);
  return session;
}

export interface ClassBundleData {
  version: string;
  sekolah: SekolahProfile;
  guruKelas: { namaGuru: string; nipGuru: string };
  kelas: number;
  semester: number;
  tahunPelajaran: string;
  kktp: number;
  allClassMapels: MapelItem[];
  mapels: MapelItem[];
  students: SiswaItem[];
  tpsByMapel: Record<string, TPItem[]>;
  harianByMapel: Record<string, Record<string, number | string>>;
  sumatifByMapel: Record<string, Record<string, { rataHarian: number | string; sts: number | string; sas: number | string; nilaiRaport: number | string }>>;
  hasilByMapel: Record<string, Record<string, { status: 'T' | 'R' | ''; isManual: boolean }>>;
  permissionsByMapel: Record<string, { canEdit: boolean; reason: string }>;
  scoresLeger: Record<string, number | string>;
  kehadiranMap: Record<string, KehadiranEntry>;
  kkmMap?: Record<string, number>;
}

/**
 * Mengisi cache lokal untuk semua mapel & menu dalam 1 kelas dari respons tunggal getClassBundle,
 * sehingga pindah mapel maupun pindah menu (Input/HASIL/Rekap/Kehadiran) langsung 0 ms.
 */
export function hydrateFromClassBundle(bundle: ClassBundleData): void {
  const { kelas, semester, tahunPelajaran, kktp, sekolah, students } = bundle;
  const sess = getStoredSession();
  const isMapelTeacher = sess?.user.roleCode === 'GURU_PAI' || sess?.user.roleCode === 'GURU_PJOK';

  bundle.mapels.forEach((m) => {
    const perm = bundle.permissionsByMapel[m.kode] || { canEdit: false, reason: '' };
    const tps = bundle.tpsByMapel[m.kode] || [];
    const harianMap = bundle.harianByMapel[m.kode] || {};
    const sumatifMap = bundle.sumatifByMapel[m.kode] || {};
    const hasilMap = bundle.hasilByMapel[m.kode] || {};

    const gradeKey = `grade:${JSON.stringify({ kelas, mapel: m.kode, semester, search: '', limit: 60, offset: 0 })}`;
    writeCacheEntry(gradeKey, {
      kelas,
      mapel: m.kode,
      semester,
      tahunPelajaran,
      kktp,
      canEdit: perm.canEdit,
      lockReason: perm.reason,
      students,
      total: students.length,
      limit: 60,
      offset: 0,
      tps,
      harianMap,
      sumatifMap,
    });

    const hasilKey = `hasil:${JSON.stringify({ kelas, mapel: m.kode, semester, search: '', limit: 60, offset: 0 })}`;
    writeCacheEntry(hasilKey, {
      kelas,
      mapel: m.kode,
      mapelNama: m.nama,
      pemilikRole: m.pemilikRole,
      semester,
      tahunPelajaran,
      kktp,
      sekolah,
      canEdit: perm.canEdit,
      lockReason: perm.reason,
      students,
      total: students.length,
      limit: 60,
      offset: 0,
      tps,
      sumatifMap,
      hasilMap,
    });
  });

  if (!isMapelTeacher) {
    const legerKey = `leger:${JSON.stringify({ kelas, semester, search: '' })}`;
    writeCacheEntry(legerKey, {
      sekolah,
      guruKelas: bundle.guruKelas,
      kelas,
      semester,
      tahunPelajaran,
      mapels: bundle.allClassMapels,
      students,
      total: students.length,
      scores: bundle.scoresLeger || {},
    });

    const khKey = `kehadiran:${JSON.stringify({ kelas, semester, search: '', limit: 60, offset: 0 })}`;
    const canEditKh = sess?.user.roleCode === 'ADMIN' || (sess?.user.kelasAkses !== 'ALL' && Number(sess?.user.kelasAkses) === kelas);
    writeCacheEntry(khKey, {
      kelas,
      semester,
      tahunPelajaran,
      canEdit: Boolean(canEditKh),
      lockReason: canEditKh ? '' : 'Rekap ketidakhadiran kelas diisi oleh Guru Kelas atau Admin.',
      students,
      total: students.length,
      kehadiranMap: bundle.kehadiranMap || {},
    });
  }
}

export async function prefetchClassBundle(kelas: number, semester: number, forceRefresh = false): Promise<void> {
  if (typeof window === 'undefined' || !getGasUrl() || !getStoredSession()) return;
  const inflightKey = `${kelas}:${semester}`;
  const bundleCacheKey = `bundle:${inflightKey}`;

  if (!forceRefresh) {
    const existing = readCacheEntry<ClassBundleData>(bundleCacheKey);
    if (existing && !existing.stale && Date.now() - existing.ts < SWR_REVALIDATE_MS) {
      return;
    }
  }
  if (bundleInflight.has(inflightKey)) {
    return bundleInflight.get(inflightKey);
  }
  const job = fetchGasRaw<ClassBundleData>('getClassBundle', { kelas, semester })
    .then((bundle) => {
      writeCacheEntry(bundleCacheKey, bundle, false);
      hydrateFromClassBundle(bundle);
      emitCacheUpdated(bundleCacheKey);
    })
    .catch(() => { /* silent background prefetch */ })
    .finally(() => {
      bundleInflight.delete(inflightKey);
    });
  bundleInflight.set(inflightKey, job);
  return job;
}

export async function fetchClassBundleData(
  params: { kelas: number; semester: number },
  forceRefresh = false
): Promise<ClassBundleData> {
  const data = await callGas<ClassBundleData>('getClassBundle', params, {
    useCache: true,
    cacheKey: `bundle:${params.kelas}:${params.semester}`,
    forceRefresh,
  });
  hydrateFromClassBundle(data);
  return data;
}

export async function saveTarafKkm(payload: {
  kelas: number;
  semester: number;
  kkmMap: Record<string, number>;
}): Promise<{ saved: number; kkmMap: Record<string, number>; message: string }> {
  const res = await callGas<{ saved: number; kkmMap: Record<string, number>; message: string }>('saveTarafKkm', payload);
  const bundleKey = `bundle:${payload.kelas}:${payload.semester}`;
  const cached = readCacheEntry<ClassBundleData>(bundleKey);
  if (cached?.data) {
    writeCacheEntry(bundleKey, { ...cached.data, kkmMap: { ...(cached.data.kkmMap || {}), ...res.kkmMap } }, false);
  }
  return res;
}

export function fetchDashboard(params: { kelas?: number; semester?: number }, forceRefresh = false) {
  return callGas<{
    sekolah: SekolahProfile;
    semester: number;
    tahunPelajaran: string;
    activeKelas: number;
    totalSiswaScope: number;
    totalTPScope: number;
    mapelSummary: Array<{ kode: string; nama: string; pemilikRole: string; tpCount: number; filledCount: number; totalSiswa: number }>;
    syncClasses: Array<{
      kelas: number;
      totalSiswa: number;
      totalMapel: number;
      filledSlot: number;
      totalSlot: number;
      percentAll: number;
      paiDone: number;
      pjokDone: number;
    }>;
  }>('getDashboard', params, { useCache: true, cacheKey: `dashboard:${JSON.stringify(params)}`, forceRefresh });
}

export function fetchGradeMatrix(
  params: { kelas: number; mapel: string; semester: number; search?: string; limit?: number; offset?: number },
  forceRefresh = false
) {
  return callGas<{
    kelas: number;
    mapel: string;
    semester: number;
    tahunPelajaran: string;
    kktp: number;
    canEdit: boolean;
    lockReason: string;
    students: SiswaItem[];
    total: number;
    limit: number;
    offset: number;
    tps: TPItem[];
    harianMap: Record<string, number | string>;
    sumatifMap: Record<string, { rataHarian: number | string; sts: number | string; sas: number | string; nilaiRaport: number | string }>;
  }>('getGradeMatrix', params, { useCache: true, cacheKey: `grade:${JSON.stringify(params)}`, forceRefresh });
}

export async function saveNilaiBatch(payload: {
  kelas: number;
  mapel: string;
  semester: number;
  entries: Array<{ idSiswa: string; harian: Record<string, number | string>; sts: number | string; sas: number | string }>;
}) {
  const res = await callGas<{ saved: number; message: string }>('saveNilaiBatch', payload);

  // Patch cache lokal langsung agar tidak perlu download ribuan baris ulang setelah Auto-Sync
  const gradeKey = `grade:${JSON.stringify({ kelas: payload.kelas, mapel: payload.mapel, semester: payload.semester, search: '', limit: 60, offset: 0 })}`;
  const gradeCached = readCacheEntry<{
    tps: TPItem[];
    harianMap: Record<string, number | string>;
    sumatifMap: Record<string, { rataHarian: number | string; sts: number | string; sas: number | string; nilaiRaport: number | string }>;
  }>(gradeKey);

  const legerKey = `leger:${JSON.stringify({ kelas: payload.kelas, semester: payload.semester, search: '' })}`;
  const legerCached = readCacheEntry<{ scores: Record<string, number | string> }>(legerKey);

  if (gradeCached?.data) {
    const nextHarian = { ...gradeCached.data.harianMap };
    const nextSumatif = { ...gradeCached.data.sumatifMap };
    const nextLegerScores = legerCached?.data ? { ...legerCached.data.scores } : null;

    payload.entries.forEach((entry) => {
      Object.entries(entry.harian || {}).forEach(([tpId, val]) => {
        nextHarian[`${entry.idSiswa}|${tpId}`] = val;
      });
      const scoresForAvg = gradeCached.data.tps
        .map((tp) => nextHarian[`${entry.idSiswa}|${tp.id}`])
        .filter((v) => v !== '' && v !== undefined && v !== null && !isNaN(Number(v)))
        .map(Number);
      const rataHarian = scoresForAvg.length
        ? Math.round((scoresForAvg.reduce((a, b) => a + b, 0) / scoresForAvg.length) * 100) / 100
        : '';
      const sts = entry.sts !== '' && entry.sts !== undefined && !isNaN(Number(entry.sts)) ? Number(entry.sts) : '';
      const sas = entry.sas !== '' && entry.sas !== undefined && !isNaN(Number(entry.sas)) ? Number(entry.sas) : '';
      const nilaiRaport =
        rataHarian !== '' && sts !== '' && sas !== ''
          ? Math.round((Number(rataHarian) + Number(sts) + Number(sas)) / 3)
          : '';
      nextSumatif[entry.idSiswa] = { rataHarian, sts, sas, nilaiRaport };
      if (nextLegerScores) {
        nextLegerScores[`${entry.idSiswa}|${payload.mapel}`] = nilaiRaport;
      }
    });

    writeCacheEntry(gradeKey, { ...gradeCached.data, harianMap: nextHarian, sumatifMap: nextSumatif }, false);
    if (legerCached?.data && nextLegerScores) {
      writeCacheEntry(legerKey, { ...legerCached.data, scores: nextLegerScores }, true);
    }
  } else {
    markCachePrefixStale('grade:');
    markCachePrefixStale('leger:');
  }

  markCachePrefixStale('hasil:');
  markCachePrefixStale('dashboard:');
  markCachePrefixStale('juara:');
  markCachePrefixStale('bundle:');
  return res;
}

export function fetchHasilMatrix(
  params: { kelas: number; mapel: string; semester: number; search?: string; limit?: number; offset?: number },
  forceRefresh = false
) {
  return callGas<{
    kelas: number;
    mapel: string;
    mapelNama: string;
    pemilikRole: string;
    semester: number;
    tahunPelajaran: string;
    kktp: number;
    sekolah: SekolahProfile;
    canEdit: boolean;
    lockReason: string;
    students: SiswaItem[];
    total: number;
    limit: number;
    offset: number;
    tps: TPItem[];
    sumatifMap: Record<string, { rataHarian: number | string; sts: number | string; sas: number | string; nilaiRaport: number | string }>;
    hasilMap: Record<string, { status: 'T' | 'R' | ''; isManual: boolean }>;
  }>('getHasilMatrix', params, { useCache: true, cacheKey: `hasil:${JSON.stringify(params)}`, forceRefresh });
}

export async function saveHasilBatch(payload: {
  kelas: number;
  mapel: string;
  semester: number;
  resetFromDaily?: boolean;
  updates?: Array<{ idSiswa: string; idTP: string; status: 'T' | 'R' | '' }>;
}) {
  const res = await callGas<{ saved: number; message: string }>('saveHasilBatch', payload);
  const hasilKey = `hasil:${JSON.stringify({ kelas: payload.kelas, mapel: payload.mapel, semester: payload.semester, search: '', limit: 60, offset: 0 })}`;
  const cached = readCacheEntry<{ hasilMap: Record<string, { status: 'T' | 'R' | ''; isManual: boolean }> }>(hasilKey);
  if (!payload.resetFromDaily && payload.updates?.length && cached?.data) {
    const nextMap = { ...cached.data.hasilMap };
    payload.updates.forEach((u) => {
      nextMap[`${u.idSiswa}|${u.idTP}`] = { status: u.status, isManual: true };
    });
    writeCacheEntry(hasilKey, { ...cached.data, hasilMap: nextMap }, false);
  } else {
    markCachePrefixStale('hasil:');
  }
  markCachePrefixStale('bundle:');
  return res;
}

export function fetchLegerKelas(params: { kelas: number; semester: number; search?: string }, forceRefresh = false) {
  return callGas<{
    sekolah?: SekolahProfile;
    guruKelas?: { namaGuru: string; nipGuru: string };
    kelas: number;
    semester: number;
    tahunPelajaran: string;
    mapels: MapelItem[];
    students: SiswaItem[];
    total: number;
    scores: Record<string, number | string>;
  }>('getLegerKelas', params, { useCache: true, cacheKey: `leger:${JSON.stringify(params)}`, forceRefresh });
}

export interface JuaraStudentRow {
  id: string;
  kelas: number;
  nipd: string;
  nisn: string;
  nama: string;
  jk: 'L' | 'P';
  totalNilai: number;
  rataRata: number;
  mapelTerisi: number;
  totalMapel: number;
  isLengkap: boolean;
  peringkat: number;
}

export interface JuaraKelasBlock {
  kelas: number;
  totalSiswa: number;
  totalMapel: number;
  top3: JuaraStudentRow[];
  ranking: JuaraStudentRow[];
}

export function fetchJuaraKelas(params: { kelas: number | 'ALL'; semester: number }, forceRefresh = false) {
  return callGas<{
    sekolah: SekolahProfile;
    semester: number;
    tahunPelajaran: string;
    classes: JuaraKelasBlock[];
  }>('getJuaraKelas', params, { useCache: true, cacheKey: `juara:${JSON.stringify(params)}`, forceRefresh });
}

export interface KehadiranEntry {
  sakit: number;
  ijin: number;
  tanpaKeterangan: number;
}

export function fetchKehadiran(
  params: { kelas: number; semester: number; search?: string; limit?: number; offset?: number },
  forceRefresh = false
) {
  return callGas<{
    kelas: number;
    semester: number;
    tahunPelajaran: string;
    canEdit: boolean;
    lockReason: string;
    students: SiswaItem[];
    total: number;
    kehadiranMap: Record<string, KehadiranEntry>;
  }>('getKehadiran', params, { useCache: true, cacheKey: `kehadiran:${JSON.stringify(params)}`, forceRefresh });
}

export async function saveKehadiranBatch(payload: {
  kelas: number;
  semester: number;
  entries: Array<{ idSiswa: string; sakit: number; ijin: number; tanpaKeterangan: number }>;
}) {
  const res = await callGas<{ saved: number; message: string }>('saveKehadiranBatch', payload);
  const khKey = `kehadiran:${JSON.stringify({ kelas: payload.kelas, semester: payload.semester, search: '', limit: 60, offset: 0 })}`;
  const cached = readCacheEntry<{ kehadiranMap: Record<string, KehadiranEntry> }>(khKey);
  if (cached?.data) {
    const nextMap = { ...cached.data.kehadiranMap };
    payload.entries.forEach((e) => {
      nextMap[e.idSiswa] = { sakit: e.sakit, ijin: e.ijin, tanpaKeterangan: e.tanpaKeterangan };
    });
    writeCacheEntry(khKey, { ...cached.data, kehadiranMap: nextMap }, false);
  } else {
    markCachePrefixStale('kehadiran:');
  }
  markCachePrefixStale('bundle:');
  return res;
}

export function fetchSiswaList(params: { kelas?: number; search?: string; limit?: number; offset?: number }, forceRefresh = false) {
  return callGas<{ items: SiswaItem[]; total: number; limit: number; offset: number }>(
    'listSiswa',
    params,
    { useCache: true, cacheKey: `siswa:${JSON.stringify(params)}`, forceRefresh }
  );
}

export async function saveSiswa(payload: Partial<SiswaItem>) {
  const res = await callGas<{ id: string; message: string }>('saveSiswa', payload as Record<string, unknown>);
  invalidateCachePrefix('siswa:');
  invalidateCachePrefix('grade:');
  invalidateCachePrefix('hasil:');
  invalidateCachePrefix('dashboard:');
  invalidateCachePrefix('kehadiran:');
  return res;
}

export async function bulkImportSiswa(items: Array<Partial<SiswaItem>>) {
  const res = await callGas<{ imported: number; message: string }>('bulkImportSiswa', { items });
  invalidateCachePrefix('siswa:');
  invalidateCachePrefix('grade:');
  invalidateCachePrefix('hasil:');
  invalidateCachePrefix('dashboard:');
  invalidateCachePrefix('kehadiran:');
  return res;
}

export async function deleteSiswa(id: string) {
  const res = await callGas<{ message: string }>('deleteSiswa', { id });
  invalidateCachePrefix('siswa:');
  invalidateCachePrefix('grade:');
  invalidateCachePrefix('hasil:');
  invalidateCachePrefix('dashboard:');
  invalidateCachePrefix('kehadiran:');
  return res;
}

export function fetchTPList(params: { kelas: number; mapel: string; semester: number; search?: string; limit?: number; offset?: number }, forceRefresh = false) {
  return callGas<{ items: TPItem[]; total: number; limit: number; offset: number; canEdit: boolean }>(
    'listTP',
    params,
    { useCache: true, cacheKey: `tp:${JSON.stringify(params)}`, forceRefresh }
  );
}

export async function saveTP(payload: Partial<TPItem>) {
  const res = await callGas<{ id: string; message: string }>('saveTP', payload as Record<string, unknown>);
  invalidateCachePrefix('tp:');
  invalidateCachePrefix('grade:');
  invalidateCachePrefix('hasil:');
  invalidateCachePrefix('dashboard:');
  return res;
}

export async function bulkImportTP(items: Array<Partial<TPItem>>) {
  const res = await callGas<{ imported: number; message: string }>('bulkImportTP', { items });
  invalidateCachePrefix('tp:');
  invalidateCachePrefix('grade:');
  invalidateCachePrefix('hasil:');
  invalidateCachePrefix('dashboard:');
  return res;
}

export async function deleteTP(id: string) {
  const res = await callGas<{ message: string }>('deleteTP', { id });
  invalidateCachePrefix('tp:');
  invalidateCachePrefix('grade:');
  invalidateCachePrefix('hasil:');
  invalidateCachePrefix('dashboard:');
  return res;
}

export function fetchSettings(forceRefresh = false) {
  return callGas<{
    sekolah: SekolahProfile;
    mapel: MapelItem[];
    users: Array<{ id: string; roleCode: string; namaTampilan: string; namaGuru: string; nipGuru: string; kelasAkses: string; mapelAkses: string; statusAktif: string }>;
  }>('getSettings', {}, { useCache: true, cacheKey: 'settings', forceRefresh });
}

export async function saveSekolah(payload: SekolahProfile) {
  const res = await callGas<{ message: string; sekolah: SekolahProfile }>('saveSekolah', payload as unknown as Record<string, unknown>);
  if (typeof window !== 'undefined' && res.sekolah) {
    const sess = getStoredSession();
    if (sess) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...sess, sekolah: res.sekolah }));
      window.dispatchEvent(new Event('raporsync-auth-change'));
    }
  }
  invalidateCachePrefix('settings');
  invalidateCachePrefix('dashboard:');
  invalidateCachePrefix('hasil:');
  invalidateCachePrefix('bundle:');
  invalidateCachePrefix('leger:');
  invalidateCachePrefix('juara:');
  return res;
}

export async function saveUserAccount(payload: { roleCode: string; namaGuru?: string; nipGuru?: string; newPin?: string }) {
  const res = await callGas<{ message: string }>('saveUser', payload);
  invalidateCachePrefix('settings');
  invalidateCachePrefix('bundle:');
  invalidateCachePrefix('leger:');
  return res;
}

export async function saveMapelItem(payload: Partial<MapelItem>) {
  const res = await callGas<{ message: string }>('saveMapel', payload as Record<string, unknown>);
  invalidateCachePrefix('settings');
  invalidateCachePrefix('dashboard:');
  return res;
}
