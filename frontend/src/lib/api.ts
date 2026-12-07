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

// Client-Side In-Memory Cache (ZettBOT Bagian 9 #6)
const memoryCache = new Map<string, { data: unknown; ts: number }>();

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

const CACHE_PREFIX = 'rs_cache_:';
const DRAFT_PREFIX = 'rs_draft_:';

export function clearAllCache(): void {
  memoryCache.clear();
  if (typeof window === 'undefined') return;
  try {
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith(CACHE_PREFIX)) sessionStorage.removeItem(k);
    });
  } catch { /* ignore storage quota */ }
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) memoryCache.delete(key);
  }
  if (typeof window === 'undefined') return;
  try {
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith(`${CACHE_PREFIX}${prefix}`)) sessionStorage.removeItem(k);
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

async function callGas<T>(
  action: string,
  payload: Record<string, unknown> = {},
  options: { useCache?: boolean; cacheKey?: string; forceRefresh?: boolean; authOverride?: { roleCode: string; pin: string } } = {}
): Promise<T> {
  const url = getGasUrl();
  if (!url) {
    throw new Error('URL Google Apps Script belum dihubungkan. Buka menu Pengaturan Koneksi API untuk menempelkan URL Web App.');
  }

  const key = options.cacheKey || `${action}:${JSON.stringify(payload)}`;
  if (options.useCache && !options.forceRefresh) {
    if (memoryCache.has(key)) {
      return memoryCache.get(key)!.data as T;
    }
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(`${CACHE_PREFIX}${key}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { data: T; ts: number };
          memoryCache.set(key, parsed);
          return parsed.data;
        }
      } catch { /* ignore */ }
    }
  }

  const session = getStoredSession();
  const auth = options.authOverride || (session ? { roleCode: session.roleCode, pin: session.pin } : undefined);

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

  if (options.useCache) {
    const entry = { data: json.data, ts: Date.now() };
    memoryCache.set(key, entry);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry));
      } catch { /* ignore */ }
    }
  }
  return json.data as T;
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
  return session;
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
  invalidateCachePrefix('grade:');
  invalidateCachePrefix('hasil:');
  invalidateCachePrefix('dashboard:');
  invalidateCachePrefix('leger:');
  invalidateCachePrefix('juara:');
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
  invalidateCachePrefix('hasil:');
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
  invalidateCachePrefix('kehadiran:');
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
  invalidateCachePrefix('settings');
  invalidateCachePrefix('dashboard:');
  invalidateCachePrefix('hasil:');
  return res;
}

export async function saveUserAccount(payload: { roleCode: string; namaGuru?: string; nipGuru?: string; newPin?: string }) {
  const res = await callGas<{ message: string }>('saveUser', payload);
  invalidateCachePrefix('settings');
  return res;
}

export async function saveMapelItem(payload: Partial<MapelItem>) {
  const res = await callGas<{ message: string }>('saveMapel', payload as Record<string, unknown>);
  invalidateCachePrefix('settings');
  invalidateCachePrefix('dashboard:');
  return res;
}
