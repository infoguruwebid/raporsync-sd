'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  clearDraftLocal,
  fetchHasilMatrix,
  fetchLegerKelas,
  filterMapelsForRoleAndClass,
  getStoredSession,
  loadDraftLocal,
  prefetchClassBundle,
  saveDraftLocal,
  saveHasilBatch,
  type AuthSession,
} from '@/lib/api';
import { useAutoSync } from '@/lib/useAutoSync';
import { exportHasilERaporXlsx, isSumatifComplete } from '@/lib/excel';
import { IconArrowRight, IconDownload, IconLock, IconPrinter, IconRefresh, IconSync } from './Icons';

export function HasilClient() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [tab, setTab] = useState<'ERAPOR' | 'LEGER'>('ERAPOR');
  const [kelas, setKelas] = useState<number>(2);
  const [mapel, setMapel] = useState<string>('PPKN');
  const [semester, setSemester] = useState<number>(1);
  const [search, setSearch] = useState<string>('');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);

  const [hasil, setHasil] = useState<Awaited<ReturnType<typeof fetchHasilMatrix>> | null>(null);
  const [leger, setLeger] = useState<Awaited<ReturnType<typeof fetchLegerKelas>> | null>(null);
  const [draftStatus, setDraftStatus] = useState<Record<string, 'T' | 'R' | ''>>({});

  const dirtyKeysRef = useRef<Set<string>>(new Set());
  const statusSnapRef = useRef({
    draftStatus: {} as Record<string, 'T' | 'R' | ''>,
    canEdit: false,
    kelas: 2,
    mapel: 'PPKN',
    semester: 1,
  });

  const draftKey = `hasil:${kelas}:${mapel}:${semester}`;

  const { syncState, syncMessage, scheduleSync, triggerSyncNow, resetSyncState } = useAutoSync(async () => {
    const snap = statusSnapRef.current;
    if (!snap.canEdit) return false;
    const keys = Array.from(dirtyKeysRef.current);
    if (!keys.length) return false;
    const updates = keys.map((k) => {
      const [idSiswa, idTP] = k.split('|');
      return { idSiswa, idTP, status: (snap.draftStatus[k] || '') as 'T' | 'R' | '' };
    });
    await saveHasilBatch({ kelas: snap.kelas, mapel: snap.mapel, semester: snap.semester, updates });
    keys.forEach((k) => dirtyKeysRef.current.delete(k));
    if (dirtyKeysRef.current.size === 0) {
      clearDraftLocal(`hasil:${snap.kelas}:${snap.mapel}:${snap.semester}`);
    }
    return true;
  }, 1200);

  statusSnapRef.current = {
    draftStatus,
    canEdit: Boolean(hasil?.canEdit),
    kelas,
    mapel,
    semester,
  };

  useEffect(() => {
    const s = getStoredSession();
    setSession(s);
    if (s) {
      const k = s.user.kelasAkses !== 'ALL' ? Number(s.user.kelasAkses) : 2;
      setKelas(k);
      setSemester(s.sekolah.semesterAktif || 1);
      if (s.user.roleCode === 'GURU_PAI') setMapel('PAI');
      else if (s.user.roleCode === 'GURU_PJOK') setMapel('PJOK');
      else setMapel('PPKN');
    }
  }, []);

  const loadHasil = async (force = false) => {
    if (!session) return;
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetchHasilMatrix({ kelas, mapel, semester, search, limit: 60, offset: 0 }, force);
      setHasil(res);
      const d: Record<string, 'T' | 'R' | ''> = {};
      res.students.forEach((st) => {
        res.tps.forEach((tp) => {
          const key = `${st.id}|${tp.id}`;
          d[key] = res.hasilMap[key]?.status || '';
        });
      });
      const savedDraft = res.canEdit
        ? loadDraftLocal<{ dirtyKeys: string[]; values: Record<string, 'T' | 'R' | ''> }>(`hasil:${kelas}:${mapel}:${semester}`)
        : null;
      if (savedDraft?.data?.dirtyKeys?.length) {
        savedDraft.data.dirtyKeys.forEach((k) => {
          if (savedDraft.data.values[k] !== undefined) d[k] = savedDraft.data.values[k];
          dirtyKeysRef.current.add(k);
        });
        setDraftStatus(d);
        scheduleSync();
      } else {
        dirtyKeysRef.current.clear();
        resetSyncState();
        setDraftStatus(d);
      }
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal memuat hasil e-Rapor.' });
    } finally {
      setLoading(false);
    }
  };

  const loadLeger = async (force = false) => {
    if (!session) return;
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetchLegerKelas({ kelas, semester, search }, force);
      setLeger(res);
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal memuat leger kelas.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session) return;
    if (tab === 'ERAPOR') loadHasil(false);
    else loadLeger(false);
    void prefetchClassBundle(kelas, semester);
    const onCache = (ev: Event) => {
      const k = (ev as CustomEvent<{ key?: string }>).detail?.key || '';
      if (dirtyKeysRef.current.size === 0 && (k.startsWith('hasil:') || k.startsWith('leger:') || k.startsWith('bundle:'))) {
        if (tab === 'ERAPOR') loadHasil(false);
        else loadLeger(false);
      }
    };
    window.addEventListener('raporsync-cache-updated', onCache);
    return () => window.removeEventListener('raporsync-cache-updated', onCache);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, tab, kelas, mapel, semester]);

  const handleSaveStatus = async () => {
    if (!hasil || !hasil.canEdit) return;
    setSaving(true);
    setMsg(null);
    try {
      hasil.students.forEach((st) => {
        hasil.tps.forEach((tp) => dirtyKeysRef.current.add(`${st.id}|${tp.id}`));
      });
      const ok = await triggerSyncNow();
      if (ok) {
        setMsg({ type: 'ok', text: 'Status dropdown T/R tersimpan ke Google Spreadsheet.' });
      }
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal menyimpan dropdown T/R.' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetAuto = async () => {
    if (!hasil || !hasil.canEdit) return;
    setSaving(true);
    setMsg(null);
    try {
      dirtyKeysRef.current.clear();
      clearDraftLocal(draftKey);
      resetSyncState();
      const res = await saveHasilBatch({ kelas, mapel, semester, resetFromDaily: true });
      setMsg({ type: 'ok', text: res.message });
      await loadHasil(true);
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal sinkron ulang T/R.' });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    if (!hasil) return;
    exportHasilERaporXlsx({
      mapelNama: hasil.mapelNama,
      kelas: hasil.kelas,
      students: hasil.students,
      tps: hasil.tps,
      sumatifMap: hasil.sumatifMap,
      hasilMap: Object.fromEntries(
        Object.entries(draftStatus).map(([k, v]) => [k, { status: v }])
      ),
    });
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
          <h1>Menu HASIL (Output Format e-Rapor)</h1>
          <p className="text-muted">
            Silakan masuk melalui Gerbang Login Guru untuk melihat tabel nilai raport, dropdown ketercapaian TP (T/R), dan leger lintas mapel.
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

  const canSeeLeger = session.user.roleCode !== 'GURU_PAI' && session.user.roleCode !== 'GURU_PJOK';

  return (
    <section className="container workspace-page">
      <div className="page-head">
        <div style={{ display: 'grid', gap: '0.25rem' }}>
          <span className="mono-label">OUTPUT PENILAIAN &amp; SINKRONISASI E-RAPOR</span>
          <h1>HASIL Raport</h1>
          <p className="text-muted">
            T = TP dicapai dengan Sangat Optimal · R = TP masih Perlu Peningkatan (dioptimalkan).
          </p>
        </div>

        <div className="no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-outline"
            onClick={() => (tab === 'ERAPOR' ? loadHasil(true) : loadLeger(true))}
            disabled={loading}
          >
            <IconRefresh size={15} />
            <span>Refresh Data</span>
          </button>
          {tab === 'ERAPOR' && hasil && (
            <>
              <button type="button" className="btn-outline" onClick={handleExport}>
                <IconDownload size={15} />
                <span>Export Excel e-Rapor (.xlsx)</span>
              </button>
              <button type="button" className="btn-outline" onClick={() => window.print()}>
                <IconPrinter size={15} />
                <span>Cetak</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ERAPOR'}
            className={`tab-btn ${tab === 'ERAPOR' ? 'is-active' : ''}`}
            onClick={() => setTab('ERAPOR')}
          >
            Format Import e-Rapor (T / R)
          </button>
          {canSeeLeger && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'LEGER'}
              className={`tab-btn ${tab === 'LEGER' ? 'is-active' : ''}`}
              onClick={() => setTab('LEGER')}
            >
              Leger Kelas (Semua Mapel + PAI &amp; PJOK)
            </button>
          )}
        </div>
      </div>

      {/* Toolbar Filter */}
      <div className="toolbar no-print">
        <div className="field" style={{ minWidth: '120px' }}>
          <label htmlFor="hs-kelas">Kelas</label>
          <select
            id="hs-kelas"
            className="select"
            value={kelas}
            disabled={session.user.kelasAkses !== 'ALL'}
            onChange={(e) => setKelas(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6].map((k) => (
              <option key={k} value={k}>Kelas {k}</option>
            ))}
          </select>
        </div>

        {tab === 'ERAPOR' && (
          <div className="field" style={{ minWidth: '210px', flex: '1 1 210px' }}>
            <label htmlFor="hs-mapel">Mata Pelajaran</label>
            <select
              id="hs-mapel"
              className="select"
              value={mapel}
              onChange={(e) => setMapel(e.target.value)}
            >
              {availableMapels.map((m) => (
                <option key={m.kode} value={m.kode}>
                  {m.nama} {m.pemilikRole !== 'GURU_KELAS' ? '(Sinkron Guru Mapel)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field" style={{ minWidth: '130px' }}>
          <label htmlFor="hs-sem">Semester</label>
          <select
            id="hs-sem"
            className="select"
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
          >
            <option value={1}>Semester 1</option>
            <option value={2}>Semester 2</option>
          </select>
        </div>

        <div className="field" style={{ minWidth: '190px', flex: '1 1 190px' }}>
          <label htmlFor="hs-search">Cari Siswa</label>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <input
              id="hs-search"
              type="search"
              className="input"
              placeholder="Nama atau NISN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (tab === 'ERAPOR' ? loadHasil(true) : loadLeger(true))}
            />
            <button
              type="button"
              className="btn-outline"
              onClick={() => (tab === 'ERAPOR' ? loadHasil(true) : loadLeger(true))}
            >
              Cari
            </button>
          </div>
        </div>
      </div>

      {msg && (
        <div className={`notice ${msg.type === 'ok' ? 'is-ok' : 'is-warn'}`} role="status">
          <span>{msg.text}</span>
        </div>
      )}

      {tab === 'ERAPOR' && hasil && (
        <>
          {!hasil.canEdit && (
            <div className="notice is-ok">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                <IconLock size={16} />
                <strong>Sinkronisasi Lintas Peran Aktif:</strong> Nilai dan status T/R mapel ini otomatis masuk dari inputan Guru Mapel ({hasil.pemilikRole}). Anda dapat langsung mengekspornya ke Excel e-Rapor.
              </span>
            </div>
          )}

          {hasil.canEdit && (
            <div className="no-print" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" className="btn" data-fill onClick={handleSaveStatus} disabled={saving}>
                <span className="btn__fill" aria-hidden="true" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan Dropdown T/R'}</span>
              </button>
              <button type="button" className="btn-outline" onClick={handleResetAuto} disabled={saving}>
                <IconSync size={15} />
                <span>Isi Otomatis T/R (Nilai Terendah = R, Lainnya = T)</span>
              </button>
              {syncState !== 'idle' && (
                <span className={`sync-pill is-${syncState}`} role="status">
                  <span className="sync-pill__dot" />
                  {syncMessage}
                </span>
              )}
            </div>
          )}

          <div style={{ display: 'grid', gap: '0.4rem' }}>
            <strong style={{ fontSize: 'var(--t-m)', letterSpacing: '-0.01em' }}>
              FORMAT IMPORT NILAI RAPOR {hasil.mapelNama.toUpperCase()} , KELAS {hasil.kelas}
            </strong>
          </div>

          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th rowSpan={2}>NO</th>
                  <th rowSpan={2}>NISN</th>
                  <th rowSpan={2} className="col-sticky-name">NAMA SISWA</th>
                  <th rowSpan={2}>NILAI RAPOR</th>
                  <th colSpan={Math.max(1, hasil.tps.length)}>TINGKAT KETERCAPAIAN TP</th>
                  <th rowSpan={2}>VALIDASI NILAI</th>
                </tr>
                <tr className="sub-head">
                  {hasil.tps.length > 0 ? (
                    hasil.tps.map((tp) => (
                      <th key={tp.id} title={tp.deskripsi}>
                        {tp.kodeTP}
                      </th>
                    ))
                  ) : (
                    <th>—</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {hasil.students.map((st, idx) => {
                  const sum = hasil.sumatifMap[st.id];
                  const nilaiRapor = sum && sum.nilaiRaport !== '' && sum.nilaiRaport !== undefined ? sum.nilaiRaport : '';
                  const isValid = isSumatifComplete(sum);

                  return (
                    <tr key={st.id}>
                      <td className="tabular" style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td className="tabular" style={{ whiteSpace: 'nowrap' }}>{st.nisn || '-'}</td>
                      <td className="col-sticky-name">{st.nama}</td>
                      <td className="tabular" style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.96rem' }}>
                        {nilaiRapor !== '' ? nilaiRapor : '—'}
                      </td>
                      {hasil.tps.length > 0 ? (
                        hasil.tps.map((tp) => {
                          const key = `${st.id}|${tp.id}`;
                          const val = draftStatus[key] || '';
                          return (
                            <td key={tp.id} style={{ textAlign: 'center' }}>
                              <select
                                aria-label={`Status ${tp.kodeTP} ${st.nama}`}
                                className={`tr-select ${val === 'T' ? 'is-t' : val === 'R' ? 'is-r' : ''}`}
                                disabled={!hasil.canEdit}
                                value={val}
                                onChange={(e) => {
                                  const nextVal = e.target.value as 'T' | 'R' | '';
                                  const nextDraft = { ...draftStatus, [key]: nextVal };
                                  setDraftStatus(nextDraft);
                                  dirtyKeysRef.current.add(key);
                                  const dirtyKeys = Array.from(dirtyKeysRef.current);
                                  const values: Record<string, 'T' | 'R' | ''> = {};
                                  dirtyKeys.forEach((dk) => { values[dk] = nextDraft[dk] || ''; });
                                  saveDraftLocal(draftKey, { dirtyKeys, values });
                                  scheduleSync();
                                }}
                              >
                                <option value="">-</option>
                                <option value="T">T (Tercapai Optimal)</option>
                                <option value="R">R (Perlu Dioptimalkan)</option>
                              </select>
                            </td>
                          );
                        })
                      ) : (
                        <td style={{ textAlign: 'center' }}>—</td>
                      )}
                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span className={`badge ${isValid ? 'badge-ok' : 'badge-warn'}`}>
                          {isValid ? 'Valid' : 'Belum Lengkap'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Blok Keterangan seperti pada foto e-Rapor */}
          <div className="keterangan-box">
            <strong>KETERANGAN :</strong>
            <span className="text-muted">
              Dropdown <strong>T</strong> = TP dicapai dengan Sangat Optimal · <strong>R</strong> = TP masih Perlu Dioptimalkan.
            </span>
            {hasil.tps.map((tp) => (
              <div key={tp.id} className="tabular" style={{ fontFamily: 'var(--f-body)' }}>
                &gt; <strong>{tp.kodeTP}</strong> : {tp.deskripsi}
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'LEGER' && leger && (
        <div className="card" style={{ display: 'grid', gap: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <span className="mono-label">REKAPITULASI NILAI AKHIR · TA {leger.tahunPelajaran}</span>
              <h2 style={{ fontSize: 'var(--t-l)', fontWeight: 700 }}>Leger Kelas {leger.kelas}</h2>
            </div>
            <span className="badge badge-ok">PAI &amp; PJOK Otomatis Masuk dari Guru Mapel</span>
          </div>

          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>NO</th>
                  <th className="col-sticky-name">NAMA SISWA</th>
                  {leger.mapels.map((m) => (
                    <th key={m.kode} title={m.nama}>
                      {m.kode}
                    </th>
                  ))}
                  <th>RATA-RATA</th>
                </tr>
              </thead>
              <tbody>
                {leger.students.map((st, idx) => {
                  const vals = leger.mapels
                    .map((m) => leger.scores[`${st.id}|${m.kode}`])
                    .filter((v) => v !== '' && v !== undefined && !isNaN(Number(v)))
                    .map((v) => Number(v));
                  const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '—';
                  return (
                    <tr key={st.id}>
                      <td className="tabular" style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td className="col-sticky-name">{st.nama}</td>
                      {leger.mapels.map((m) => {
                        const s = leger.scores[`${st.id}|${m.kode}`];
                        return (
                          <td key={m.kode} className="tabular" style={{ textAlign: 'center' }}>
                            {s !== '' && s !== undefined ? s : '—'}
                          </td>
                        );
                      })}
                      <td className="tabular" style={{ textAlign: 'center', fontWeight: 700, color: 'var(--c-accent)' }}>
                        {avg}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
