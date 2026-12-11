'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  bulkImportSiswa,
  bulkImportTP,
  deleteSiswa,
  deleteTP,
  fetchSettings,
  fetchSiswaList,
  fetchTPList,
  filterMapelsForRoleAndClass,
  getGasUrl,
  getStoredSession,
  saveSekolah,
  saveSiswa,
  saveTP,
  saveUserAccount,
  setGasUrl,
  testGasConnection,
  type AuthSession,
  type SekolahProfile,
  type SiswaItem,
  type TPItem,
} from '@/lib/api';
import {
  downloadTemplateSiswaXlsx,
  downloadTemplateTPXlsx,
  parseExcelFile,
} from '@/lib/excel';
import { IconArrowRight, IconDownload, IconRefresh, IconTrash, IconUpload } from './Icons';

type TabKey = 'TP' | 'SISWA' | 'SEKOLAH';

const BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function formatTanggalIndo(val: string): string {
  if (!val) return '';
  const m = val.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const idx = parseInt(m[2], 10) - 1;
    const bulan = BULAN_ID[idx] || m[2];
    return `${m[3]} ${bulan} ${m[1]}`;
  }
  return val;
}

const emptySiswa = (kelas: number): Partial<SiswaItem> => ({
  kelas,
  nipd: '',
  nisn: '',
  nama: '',
  jk: 'L',
  tempatLahir: '',
  tanggalLahir: '',
  agama: 'Islam',
  sekolahSebelumnya: '',
  alamat: '',
  namaAyah: '',
  namaIbu: '',
  pekerjaanAyah: '',
  pekerjaanIbu: '',
});

export function SettingClient() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [tab, setTab] = useState<TabKey>('TP');
  const [kelas, setKelas] = useState<number>(2);
  const [mapel, setMapel] = useState<string>('PPKN');
  const [semester, setSemester] = useState<number>(1);
  const [search, setSearch] = useState<string>('');

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);

  // TP State
  const [tps, setTps] = useState<TPItem[]>([]);
  const [canEditTp, setCanEditTp] = useState(true);
  const [tpForm, setTpForm] = useState<{ id?: string; kodeTP: string; lingkupMateri: string; deskripsi: string; urutan: number }>({
    kodeTP: '',
    lingkupMateri: '',
    deskripsi: '',
    urutan: 1,
  });

  // Siswa State
  const [siswaList, setSiswaList] = useState<SiswaItem[]>([]);
  const [siswaForm, setSiswaForm] = useState<Partial<SiswaItem>>(emptySiswa(2));

  // Sekolah & Akun State
  const [sekolah, setSekolah] = useState<SekolahProfile | null>(null);
  const [users, setUsers] = useState<Awaited<ReturnType<typeof fetchSettings>>['users']>([]);
  const [pinEdits, setPinEdits] = useState<Record<string, { namaGuru: string; nipGuru: string; newPin: string }>>({});
  const [apiInput, setApiInput] = useState('');

  useEffect(() => {
    setApiInput(getGasUrl());
    const s = getStoredSession();
    setSession(s);
    if (s) {
      const k = s.user.kelasAkses !== 'ALL' ? Number(s.user.kelasAkses) : 2;
      setKelas(k);
      setSemester(s.sekolah.semesterAktif || 1);
      setSiswaForm(emptySiswa(k));
      if (s.user.roleCode === 'GURU_PAI') setMapel('PAI');
      else if (s.user.roleCode === 'GURU_PJOK') setMapel('PJOK');
      else setMapel('PPKN');
    }
  }, []);

  const loadTP = async (force = false) => {
    if (!session) return;
    setLoading(true);
    try {
      const res = await fetchTPList({ kelas, mapel, semester, search, limit: 100, offset: 0 }, force);
      setTps(res.items);
      setCanEditTp(res.canEdit);
      setTpForm((f) => ({ ...f, urutan: res.items.length + 1 }));
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal memuat TP.' });
    } finally {
      setLoading(false);
    }
  };

  const loadSiswa = async (force = false) => {
    if (!session) return;
    setLoading(true);
    try {
      const res = await fetchSiswaList({ kelas, search, limit: 100, offset: 0 }, force);
      setSiswaList(res.items);
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal memuat data siswa.' });
    } finally {
      setLoading(false);
    }
  };

  const loadSettings = async (force = false) => {
    if (!session) return;
    setLoading(true);
    try {
      const res = await fetchSettings(force);
      setSekolah(res.sekolah);
      setUsers(res.users);
      const map: Record<string, { namaGuru: string; nipGuru: string; newPin: string }> = {};
      res.users.forEach((u) => {
        map[u.roleCode] = { namaGuru: u.namaGuru, nipGuru: u.nipGuru, newPin: '' };
      });
      setPinEdits(map);
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal memuat pengaturan.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session) return;
    setMsg(null);
    if (tab === 'TP') loadTP(false);
    else if (tab === 'SISWA') loadSiswa(false);
    else loadSettings(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, tab, kelas, mapel, semester]);

  const handleSaveTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await saveTP({
        id: tpForm.id,
        kelas,
        kodeMapel: mapel,
        semester,
        kodeTP: tpForm.kodeTP,
        lingkupMateri: tpForm.lingkupMateri,
        deskripsi: tpForm.deskripsi,
        urutan: tpForm.urutan,
      });
      setMsg({ type: 'ok', text: res.message });
      setTpForm({ kodeTP: '', lingkupMateri: '', deskripsi: '', urutan: tps.length + 2 });
      await loadTP(true);
    } catch (err) {
      setMsg({ type: 'warn', text: err instanceof Error ? err.message : 'Gagal menyimpan TP.' });
    }
  };

  const handleImportTPFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(null);
    try {
      const rows = await parseExcelFile(file);
      const mapped = rows.map((r, i) => ({
        kelas: Number(r.Kelas || r.kelas || kelas),
        kodeMapel: String(r.KodeMapel || r.Mapel || r.kodeMapel || mapel),
        semester: Number(r.Semester || r.semester || semester),
        kodeTP: String(r.KodeTP || r.Kode_TP || r.kodeTP || ''),
        lingkupMateri: String(r.LingkupMateri || r.Lingkup_Materi || r.lingkupMateri || ''),
        deskripsi: String(r.DeskripsiTP || r.Deskripsi_TP || r.Deskripsi || r.deskripsi || ''),
        urutan: Number(r.Urutan || r.urutan || i + 1),
      }));
      const res = await bulkImportTP(mapped);
      setMsg({ type: 'ok', text: res.message });
      await loadTP(true);
    } catch (err) {
      setMsg({ type: 'warn', text: err instanceof Error ? err.message : 'Gagal impor masal TP.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveSiswa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await saveSiswa({ ...siswaForm, kelas });
      setMsg({ type: 'ok', text: res.message });
      setSiswaForm(emptySiswa(kelas));
      await loadSiswa(true);
    } catch (err) {
      setMsg({ type: 'warn', text: err instanceof Error ? err.message : 'Gagal menyimpan data siswa.' });
    }
  };

  const handleImportSiswaFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(null);
    try {
      const rows = await parseExcelFile(file);
      const mapped = rows.map((r) => ({
        kelas: Number(r.Kelas || r.kelas || kelas),
        nipd: String(r.NIPD || r.NIS || r.nipd || ''),
        nisn: String(r.NISN || r.nisn || ''),
        nama: String(r.NamaSiswa || r.Nama || r.nama || ''),
        jk: (String(r.JenisKelamin || r.JK || r.jk || 'L').toUpperCase() === 'P' ? 'P' : 'L') as 'L' | 'P',
        tempatLahir: String(r.TempatLahir || r.tempatLahir || ''),
        tanggalLahir: r.TanggalLahir instanceof Date
          ? r.TanggalLahir.toISOString().slice(0, 10)
          : String(r.TanggalLahir || r.tanggalLahir || '').slice(0, 10),
        agama: String(r.Agama || r.agama || 'Islam'),
        sekolahSebelumnya: String(r.SekolahSebelumnya || r.sekolahSebelumnya || ''),
        alamat: String(r.AlamatSiswa || r.Alamat || r.alamat || ''),
        namaAyah: String(r.NamaAyah || r.namaAyah || ''),
        namaIbu: String(r.NamaIbu || r.namaIbu || ''),
        pekerjaanAyah: String(r.PekerjaanAyah || r.pekerjaanAyah || ''),
        pekerjaanIbu: String(r.PekerjaanIbu || r.pekerjaanIbu || ''),
      }));
      const res = await bulkImportSiswa(mapped);
      setMsg({ type: 'ok', text: res.message });
      await loadSiswa(true);
    } catch (err) {
      setMsg({ type: 'warn', text: err instanceof Error ? err.message : 'Gagal impor masal siswa.' });
    } finally {
      e.target.value = '';
    }
  };

  const availableMapels = useMemo(
    () => (session ? filterMapelsForRoleAndClass(session.mapel, session.user.roleCode, kelas) : []),
    [session, kelas]
  );

  useEffect(() => {
    if (availableMapels.length && !availableMapels.some((m) => m.kode === mapel)) {
      setMapel(availableMapels[0].kode);
    }
  }, [availableMapels, mapel]);

  if (!session) {
    return (
      <section className="container workspace-page">
        <div className="card" style={{ display: 'grid', gap: '0.85rem', maxWidth: '580px' }}>
          <span className="mono-label">AKSES DIPERLUKAN</span>
          <h1>Menu Setting (TP, Biodata Siswa &amp; Sekolah)</h1>
          <p className="text-muted">
            Silakan masuk terlebih dahulu melalui halaman Login untuk mengelola Tujuan Pembelajaran, data lengkap siswa, dan konfigurasi sekolah.
          </p>
          <div>
            <Link href="/" className="btn" data-fill>
              <span className="btn__fill" aria-hidden="true" />
              <span>Buka Halaman Login</span>
              <IconArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const canManageSiswa = session.user.roleCode !== 'GURU_PAI' && session.user.roleCode !== 'GURU_PJOK';

  return (
    <section className="container workspace-page">
      <div className="page-head">
        <div style={{ display: 'grid', gap: '0.25rem' }}>
          <span className="mono-label">MASTER DATA &amp; IMPOR MASAL</span>
          <h1>Setting Aplikasi</h1>
          <p className="text-muted">
            Kelola Tujuan Pembelajaran (input langsung atau impor Excel masal), biodata lengkap siswa, profil sekolah, dan PIN guru.
          </p>
        </div>

        <button
          type="button"
          className="btn-outline"
          onClick={() => (tab === 'TP' ? loadTP(true) : tab === 'SISWA' ? loadSiswa(true) : loadSettings(true))}
          disabled={loading}
        >
          <IconRefresh size={15} />
          <span>Refresh Data</span>
        </button>
      </div>

      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'TP'} className={`tab-btn ${tab === 'TP' ? 'is-active' : ''}`} onClick={() => setTab('TP')}>
          Tujuan Pembelajaran (TP)
        </button>
        <button type="button" role="tab" aria-selected={tab === 'SISWA'} className={`tab-btn ${tab === 'SISWA' ? 'is-active' : ''}`} onClick={() => setTab('SISWA')}>
          Data Siswa Lengkap
        </button>
        <button type="button" role="tab" aria-selected={tab === 'SEKOLAH'} className={`tab-btn ${tab === 'SEKOLAH' ? 'is-active' : ''}`} onClick={() => setTab('SEKOLAH')}>
          Sekolah, KKTP &amp; PIN Guru
        </button>
      </div>

      {msg && (
        <div className={`notice ${msg.type === 'ok' ? 'is-ok' : 'is-warn'}`} role="status">
          <span>{msg.text}</span>
        </div>
      )}

      {/* ==================== TAB 1: TUJUAN PEMBELAJARAN ==================== */}
      {tab === 'TP' && (
        <div style={{ display: 'grid', gap: '1rem' }}>
          <div className="toolbar">
            <div className="field" style={{ minWidth: '120px' }}>
              <label htmlFor="st-kls">Kelas</label>
              <select id="st-kls" className="select" value={kelas} disabled={session.user.kelasAkses !== 'ALL'} onChange={(e) => setKelas(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6].map((k) => <option key={k} value={k}>Kelas {k}</option>)}
              </select>
            </div>
            <div className="field" style={{ minWidth: '200px', flex: '1 1 200px' }}>
              <label htmlFor="st-mpl">Mata Pelajaran</label>
              <select id="st-mpl" className="select" value={mapel} onChange={(e) => setMapel(e.target.value)}>
                {availableMapels.map((m) => <option key={m.kode} value={m.kode}>{m.nama}</option>)}
              </select>
            </div>
            <div className="field" style={{ minWidth: '130px' }}>
              <label htmlFor="st-sem">Semester</label>
              <select id="st-sem" className="select" value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
                <option value={1}>Semester 1</option>
                <option value={2}>Semester 2</option>
              </select>
            </div>
            <div className="field" style={{ minWidth: '190px', flex: '1 1 190px' }}>
              <label htmlFor="st-q-tp">Cari TP</label>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input id="st-q-tp" className="input" placeholder="Kode atau deskripsi..." value={search} onChange={(e) => setSearch(e.target.value)} />
                <button type="button" className="btn-outline" onClick={() => loadTP(true)}>Cari</button>
              </div>
            </div>
          </div>

          <div className="card" style={{ display: 'grid', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
              <div>
                <span className="mono-label">PENGISIAN LANGSUNG &amp; IMPOR MASAL</span>
                <h2 style={{ fontSize: 'var(--t-l)', fontWeight: 700 }}>Kelola TP ({mapel} · Kelas {kelas})</h2>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn-outline" onClick={() => downloadTemplateTPXlsx(kelas, mapel, semester)}>
                  <IconDownload size={15} />
                  <span>Unduh Template Impor TP (.xlsx)</span>
                </button>
                {canEditTp && (
                  <label className="btn-outline" style={{ cursor: 'pointer' }}>
                    <IconUpload size={15} />
                    <span>Impor Masal TP (.xlsx/.csv)</span>
                    <input type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={handleImportTPFile} />
                  </label>
                )}
              </div>
            </div>

            {canEditTp ? (
              <form onSubmit={handleSaveTP} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
                <div className="field">
                  <label htmlFor="tp-kode">Kode TP (cth: TP.211)</label>
                  <input id="tp-kode" className="input tabular" placeholder={`TP.${kelas}11`} value={tpForm.kodeTP} onChange={(e) => setTpForm({ ...tpForm, kodeTP: e.target.value })} required />
                </div>
                <div className="field">
                  <label htmlFor="tp-lm">Lingkup Materi</label>
                  <input id="tp-lm" className="input" placeholder="cth: Pancasila Dasar Negaraku" value={tpForm.lingkupMateri} onChange={(e) => setTpForm({ ...tpForm, lingkupMateri: e.target.value })} />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="tp-desc">Deskripsi Tujuan Pembelajaran</label>
                  <textarea id="tp-desc" className="textarea" rows={2} placeholder="Peserta didik mampu..." value={tpForm.deskripsi} onChange={(e) => setTpForm({ ...tpForm, deskripsi: e.target.value })} required />
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button type="submit" className="btn" data-fill>
                    <span className="btn__fill" aria-hidden="true" />
                    <span>{tpForm.id ? 'Update TP' : 'Tambah TP'}</span>
                  </button>
                  {tpForm.id && (
                    <button type="button" className="btn-outline" onClick={() => setTpForm({ kodeTP: '', lingkupMateri: '', deskripsi: '', urutan: tps.length + 1 })}>
                      Batal Edit
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <div className="notice is-warn">
                <span>TP mapel PAI/PJOK dikelola oleh Guru Mapel terkait.</span>
              </div>
            )}
          </div>

          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>NO</th>
                  <th>KODE TP</th>
                  <th>LINGKUP MATERI</th>
                  <th>DESKRIPSI TUJUAN PEMBELAJARAN</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {tps.map((tp, idx) => (
                  <tr key={tp.id}>
                    <td className="tabular" style={{ textAlign: 'center' }}>{idx + 1}</td>
                    <td className="tabular" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{tp.kodeTP}</td>
                    <td>{tp.lingkupMateri || '—'}</td>
                    <td>{tp.deskripsi}</td>
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                      {canEditTp ? (
                        <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                          <button type="button" className="btn-outline" style={{ minHeight: '30px', padding: '0.25rem 0.55rem' }} onClick={() => setTpForm({ id: tp.id, kodeTP: tp.kodeTP, lingkupMateri: tp.lingkupMateri, deskripsi: tp.deskripsi, urutan: tp.urutan })}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-outline btn-warn"
                            aria-label={`Hapus ${tp.kodeTP}`}
                            style={{ minHeight: '30px', padding: '0.25rem 0.5rem' }}
                            onClick={async () => {
                              await deleteTP(tp.id);
                              await loadTP(true);
                            }}
                          >
                            <IconTrash size={14} />
                          </button>
                        </div>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: DATA SISWA ==================== */}
      {tab === 'SISWA' && (
        <div style={{ display: 'grid', gap: '1rem' }}>
          <div className="toolbar">
            <div className="field" style={{ minWidth: '120px' }}>
              <label htmlFor="sw-kls">Kelas</label>
              <select id="sw-kls" className="select" value={kelas} disabled={session.user.kelasAkses !== 'ALL'} onChange={(e) => setKelas(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6].map((k) => <option key={k} value={k}>Kelas {k}</option>)}
              </select>
            </div>
            <div className="field" style={{ flex: '1 1 220px' }}>
              <label htmlFor="sw-q">Cari Nama / NIPD / NISN</label>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input id="sw-q" className="input" placeholder="Ketik nama atau NISN..." value={search} onChange={(e) => setSearch(e.target.value)} />
                <button type="button" className="btn-outline" onClick={() => loadSiswa(true)}>Cari</button>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn-outline" onClick={() => downloadTemplateSiswaXlsx(kelas)}>
                <IconDownload size={15} />
                <span>Template Siswa (.xlsx)</span>
              </button>
              {canManageSiswa && (
                <label className="btn-outline" style={{ cursor: 'pointer' }}>
                  <IconUpload size={15} />
                  <span>Impor Masal Siswa</span>
                  <input type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={handleImportSiswaFile} />
                </label>
              )}
            </div>
          </div>

          {canManageSiswa && (
            <form onSubmit={handleSaveSiswa} className="card" style={{ display: 'grid', gap: '0.85rem' }}>
              <span className="mono-label">{siswaForm.id ? 'UBAH DATA SISWA' : 'TAMBAH SISWA BARU'} · KELAS {kelas}</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '0.75rem' }}>
                <div className="field">
                  <label htmlFor="f-nama">Nama Lengkap Siswa *</label>
                  <input id="f-nama" className="input" value={siswaForm.nama || ''} onChange={(e) => setSiswaForm({ ...siswaForm, nama: e.target.value })} required />
                </div>
                <div className="field">
                  <label htmlFor="f-nipd">NIPD / NIS</label>
                  <input id="f-nipd" className="input tabular" value={siswaForm.nipd || ''} onChange={(e) => setSiswaForm({ ...siswaForm, nipd: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="f-nisn">NISN</label>
                  <input id="f-nisn" className="input tabular" value={siswaForm.nisn || ''} onChange={(e) => setSiswaForm({ ...siswaForm, nisn: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="f-jk">Jenis Kelamin</label>
                  <select id="f-jk" className="select" value={siswaForm.jk || 'L'} onChange={(e) => setSiswaForm({ ...siswaForm, jk: e.target.value as 'L' | 'P' })}>
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="f-tl">Tempat Lahir</label>
                  <input id="f-tl" className="input" value={siswaForm.tempatLahir || ''} onChange={(e) => setSiswaForm({ ...siswaForm, tempatLahir: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="f-tgl">Tanggal Lahir</label>
                  <input id="f-tgl" type="date" className="input" value={siswaForm.tanggalLahir || ''} onChange={(e) => setSiswaForm({ ...siswaForm, tanggalLahir: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="f-skl">Sekolah Sebelumnya</label>
                  <input id="f-skl" className="input" placeholder="cth: TK Pertiwi" value={siswaForm.sekolahSebelumnya || ''} onChange={(e) => setSiswaForm({ ...siswaForm, sekolahSebelumnya: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="f-ayah">Nama Ayah</label>
                  <input id="f-ayah" className="input" value={siswaForm.namaAyah || ''} onChange={(e) => setSiswaForm({ ...siswaForm, namaAyah: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="f-ibu">Nama Ibu</label>
                  <input id="f-ibu" className="input" value={siswaForm.namaIbu || ''} onChange={(e) => setSiswaForm({ ...siswaForm, namaIbu: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="f-p-ayah">Pekerjaan Ayah</label>
                  <input id="f-p-ayah" className="input" value={siswaForm.pekerjaanAyah || ''} onChange={(e) => setSiswaForm({ ...siswaForm, pekerjaanAyah: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="f-p-ibu">Pekerjaan Ibu</label>
                  <input id="f-p-ibu" className="input" value={siswaForm.pekerjaanIbu || ''} onChange={(e) => setSiswaForm({ ...siswaForm, pekerjaanIbu: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="f-alm">Alamat Siswa</label>
                  <input id="f-alm" className="input" value={siswaForm.alamat || ''} onChange={(e) => setSiswaForm({ ...siswaForm, alamat: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="submit" className="btn" data-fill>
                  <span className="btn__fill" aria-hidden="true" />
                  <span>{siswaForm.id ? 'Simpan Perubahan Siswa' : 'Simpan Siswa Baru'}</span>
                </button>
                {siswaForm.id && (
                  <button type="button" className="btn-outline" onClick={() => setSiswaForm(emptySiswa(kelas))}>
                    Batal
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>NO</th>
                  <th>NIPD</th>
                  <th>NISN</th>
                  <th className="col-sticky-name">NAMA SISWA</th>
                  <th>L/P</th>
                  <th>TEMPAT, TGL LAHIR</th>
                  <th>SEKOLAH SEBELUMNYA</th>
                  <th>NAMA AYAH / IBU</th>
                  <th>PEKERJAAN AYAH / IBU</th>
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {siswaList.map((st, idx) => (
                  <tr key={st.id}>
                    <td className="tabular" style={{ textAlign: 'center' }}>{idx + 1}</td>
                    <td className="tabular">{st.nipd || '-'}</td>
                    <td className="tabular">{st.nisn || '-'}</td>
                    <td className="col-sticky-name">{st.nama}</td>
                    <td style={{ textAlign: 'center' }}>{st.jk}</td>
                    <td>{st.tempatLahir}{st.tanggalLahir ? `, ${formatTanggalIndo(st.tanggalLahir)}` : ''}</td>
                    <td>{st.sekolahSebelumnya || '-'}</td>
                    <td>{st.namaAyah || '-'} / {st.namaIbu || '-'}</td>
                    <td>{st.pekerjaanAyah || '-'} / {st.pekerjaanIbu || '-'}</td>
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                      {canManageSiswa ? (
                        <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                          <button type="button" className="btn-outline" style={{ minHeight: '30px', padding: '0.25rem 0.55rem' }} onClick={() => setSiswaForm(st)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-outline btn-warn"
                            aria-label={`Hapus ${st.nama}`}
                            style={{ minHeight: '30px', padding: '0.25rem 0.5rem' }}
                            onClick={async () => {
                              await deleteSiswa(st.id);
                              await loadSiswa(true);
                            }}
                          >
                            <IconTrash size={14} />
                          </button>
                        </div>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SEKOLAH, KKTP & PIN ==================== */}
      {tab === 'SEKOLAH' && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div className="card" style={{ display: 'grid', gap: '0.75rem' }}>
            <span className="mono-label">KONEKSI GOOGLE APPS SCRIPT</span>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'end' }}>
              <div className="field" style={{ flex: '1 1 320px' }}>
                <label htmlFor="set-gas-url">URL Web App Google Apps Script (/exec)</label>
                <input id="set-gas-url" type="url" className="input" value={apiInput} onChange={(e) => setApiInput(e.target.value)} />
              </div>
              <button
                type="button"
                className="btn-outline"
                onClick={async () => {
                  try {
                    await testGasConnection(apiInput);
                    setGasUrl(apiInput);
                    setMsg({ type: 'ok', text: 'Koneksi ke Google Apps Script berhasil disimpan.' });
                  } catch (err) {
                    setMsg({ type: 'warn', text: err instanceof Error ? err.message : 'Tes koneksi gagal.' });
                  }
                }}
              >
                Tes &amp; Simpan URL
              </button>
            </div>
          </div>

          {sekolah && (
            <form
              className="card"
              style={{ display: 'grid', gap: '0.9rem' }}
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await saveSekolah(sekolah);
                  setMsg({ type: 'ok', text: res.message });
                } catch (err) {
                  setMsg({ type: 'warn', text: err instanceof Error ? err.message : 'Gagal menyimpan profil sekolah.' });
                }
              }}
            >
              <span className="mono-label">IDENTITAS SEKOLAH &amp; BATAS KKTP ({session.user.roleCode === 'ADMIN' ? 'DAPAT DIEDIT' : 'KHUSUS ADMIN'})</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem' }}>
                <div className="field">
                  <label htmlFor="sk-nama">Nama Sekolah</label>
                  <input id="sk-nama" className="input" disabled={session.user.roleCode !== 'ADMIN'} value={sekolah.namaSekolah} onChange={(e) => setSekolah({ ...sekolah, namaSekolah: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="sk-npsn">NPSN</label>
                  <input id="sk-npsn" className="input tabular" disabled={session.user.roleCode !== 'ADMIN'} value={sekolah.npsn} onChange={(e) => setSekolah({ ...sekolah, npsn: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="sk-kepsek">Kepala Sekolah</label>
                  <input id="sk-kepsek" className="input" disabled={session.user.roleCode !== 'ADMIN'} value={sekolah.kepalaSekolah} onChange={(e) => setSekolah({ ...sekolah, kepalaSekolah: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="sk-nip-kepsek">NIP Kepala Sekolah</label>
                  <input id="sk-nip-kepsek" className="input tabular" placeholder="cth: 19680101 199003 1 001 atau -" disabled={session.user.roleCode !== 'ADMIN'} value={sekolah.nipKepsek} onChange={(e) => setSekolah({ ...sekolah, nipKepsek: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="sk-ta">Tahun Pelajaran</label>
                  <input id="sk-ta" className="input tabular" disabled={session.user.roleCode !== 'ADMIN'} value={sekolah.tahunPelajaran} onChange={(e) => setSekolah({ ...sekolah, tahunPelajaran: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="sk-sem">Semester Aktif</label>
                  <select id="sk-sem" className="select" disabled={session.user.roleCode !== 'ADMIN'} value={sekolah.semesterAktif} onChange={(e) => setSekolah({ ...sekolah, semesterAktif: Number(e.target.value) })}>
                    <option value={1}>1 (Ganjil)</option>
                    <option value={2}>2 (Genap)</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="sk-kktp">Batas Nilai KKTP (Otomatis T / R)</label>
                  <input id="sk-kktp" type="number" min={0} max={100} className="input tabular" disabled={session.user.roleCode !== 'ADMIN'} value={sekolah.kktpDefault} onChange={(e) => setSekolah({ ...sekolah, kktpDefault: Number(e.target.value) })} />
                </div>
              </div>
              {session.user.roleCode === 'ADMIN' && (
                <div>
                  <button type="submit" className="btn" data-fill>
                    <span className="btn__fill" aria-hidden="true" />
                    <span>Simpan Profil Sekolah &amp; KKTP</span>
                  </button>
                </div>
              )}
            </form>
          )}

          <div className="card" style={{ display: 'grid', gap: '0.85rem' }}>
            <span className="mono-label">MANAJEMEN NAMA GURU &amp; PIN LOGIN</span>
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>JABATAN</th>
                    <th>NAMA GURU</th>
                    <th>NIP / NIPPPK</th>
                    <th>PIN BARU (OPSIONAL)</th>
                    <th>SIMPAN</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const draft = pinEdits[u.roleCode] || { namaGuru: u.namaGuru, nipGuru: u.nipGuru, newPin: '' };
                    return (
                      <tr key={u.id}>
                        <td style={{ fontWeight: 600 }}>{u.namaTampilan}</td>
                        <td>
                          <input
                            aria-label={`Nama guru ${u.namaTampilan}`}
                            className="input"
                            value={draft.namaGuru}
                            onChange={(e) => setPinEdits((p) => ({ ...p, [u.roleCode]: { ...draft, namaGuru: e.target.value } }))}
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`NIP ${u.namaTampilan}`}
                            className="input tabular"
                            value={draft.nipGuru}
                            onChange={(e) => setPinEdits((p) => ({ ...p, [u.roleCode]: { ...draft, nipGuru: e.target.value } }))}
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`PIN baru ${u.namaTampilan}`}
                            type="password"
                            className="input tabular"
                            placeholder="Kosongkan jika tetap"
                            value={draft.newPin}
                            onChange={(e) => setPinEdits((p) => ({ ...p, [u.roleCode]: { ...draft, newPin: e.target.value } }))}
                          />
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            className="btn-outline"
                            onClick={async () => {
                              try {
                                const res = await saveUserAccount({ roleCode: u.roleCode, ...draft });
                                setMsg({ type: 'ok', text: res.message });
                                await loadSettings(true);
                              } catch (err) {
                                setMsg({ type: 'warn', text: err instanceof Error ? err.message : 'Gagal update akun.' });
                              }
                            }}
                          >
                            Simpan
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
