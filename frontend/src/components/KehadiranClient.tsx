'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  clearDraftLocal,
  fetchKehadiran,
  getStoredSession,
  loadDraftLocal,
  prefetchClassBundle,
  saveDraftLocal,
  saveKehadiranBatch,
  type AuthSession,
  type KehadiranEntry,
} from '@/lib/api';
import { useAutoSync } from '@/lib/useAutoSync';
import { exportKehadiranXlsx } from '@/lib/excel';
import { IconArrowRight, IconDownload, IconLock, IconPrinter, IconRefresh } from './Icons';

export function KehadiranClient() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [kelas, setKelas] = useState<number>(2);
  const [semester, setSemester] = useState<number>(1);
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);

  const [data, setData] = useState<Awaited<ReturnType<typeof fetchKehadiran>> | null>(null);
  const [draft, setDraft] = useState<Record<string, KehadiranEntry>>({});

  const dirtyStudentsRef = useRef<Set<string>>(new Set());
  const snapRef = useRef({
    draft: {} as Record<string, KehadiranEntry>,
    canEdit: false,
    kelas: 2,
    semester: 1,
  });
  const draftKey = `kehadiran:${kelas}:${semester}`;

  const { syncState, syncMessage, scheduleSync, triggerSyncNow, resetSyncState } = useAutoSync(async () => {
    const snap = snapRef.current;
    if (!snap.canEdit) return false;
    const dirtyIds = Array.from(dirtyStudentsRef.current);
    if (!dirtyIds.length) return false;
    const entries = dirtyIds.map((idSiswa) => ({
      idSiswa,
      sakit: Math.max(0, Number(snap.draft[idSiswa]?.sakit || 0)),
      ijin: Math.max(0, Number(snap.draft[idSiswa]?.ijin || 0)),
      tanpaKeterangan: Math.max(0, Number(snap.draft[idSiswa]?.tanpaKeterangan || 0)),
    }));
    await saveKehadiranBatch({ kelas: snap.kelas, semester: snap.semester, entries });
    dirtyIds.forEach((id) => dirtyStudentsRef.current.delete(id));
    if (dirtyStudentsRef.current.size === 0) {
      clearDraftLocal(`kehadiran:${snap.kelas}:${snap.semester}`);
    }
    return true;
  }, 1500);

  snapRef.current = { draft, canEdit: Boolean(data?.canEdit), kelas, semester };

  useEffect(() => {
    const s = getStoredSession();
    setSession(s);
    if (s) {
      setKelas(s.user.kelasAkses !== 'ALL' ? Number(s.user.kelasAkses) : 2);
      setSemester(s.sekolah.semesterAktif || 1);
    }
  }, []);

  const loadData = async (force = false) => {
    if (!session) return;
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetchKehadiran({ kelas, semester, search, limit: 60, offset: 0 }, force);
      setData(res);
      const init: Record<string, KehadiranEntry> = {};
      res.students.forEach((st) => {
        const k = res.kehadiranMap[st.id];
        init[st.id] = {
          sakit: k ? Number(k.sakit || 0) : 0,
          ijin: k ? Number(k.ijin || 0) : 0,
          tanpaKeterangan: k ? Number(k.tanpaKeterangan || 0) : 0,
        };
      });
      const savedDraft = res.canEdit
        ? loadDraftLocal<{ dirtyIds: string[]; values: Record<string, KehadiranEntry> }>(`kehadiran:${kelas}:${semester}`)
        : null;
      if (savedDraft?.data?.dirtyIds?.length) {
        savedDraft.data.dirtyIds.forEach((sid) => {
          if (savedDraft.data.values[sid]) init[sid] = savedDraft.data.values[sid];
          dirtyStudentsRef.current.add(sid);
        });
        setDraft(init);
        scheduleSync();
      } else {
        dirtyStudentsRef.current.clear();
        resetSyncState();
        setDraft(init);
      }
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal memuat data kehadiran.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session) return;
    loadData(false);
    void prefetchClassBundle(kelas, semester);
    const onCache = (ev: Event) => {
      const k = (ev as CustomEvent<{ key?: string }>).detail?.key || '';
      if (dirtyStudentsRef.current.size === 0 && (k.startsWith('kehadiran:') || k.startsWith('bundle:'))) {
        loadData(false);
      }
    };
    window.addEventListener('raporsync-cache-updated', onCache);
    return () => window.removeEventListener('raporsync-cache-updated', onCache);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, kelas, semester]);

  const handleSave = async () => {
    if (!data || !data.canEdit) return;
    setSaving(true);
    setMsg(null);
    try {
      data.students.forEach((st) => dirtyStudentsRef.current.add(st.id));
      const ok = await triggerSyncNow();
      if (ok) {
        setMsg({ type: 'ok', text: `Data kehadiran ${data.students.length} siswa tersimpan.` });
      }
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal menyimpan kehadiran.' });
    } finally {
      setSaving(false);
    }
  };

  const updateField = (idSiswa: string, field: keyof KehadiranEntry, rawVal: string) => {
    const val = rawVal === '' ? 0 : Math.max(0, Math.floor(Number(rawVal) || 0));
    const nextDraft = {
      ...draft,
      [idSiswa]: {
        ...(draft[idSiswa] || { sakit: 0, ijin: 0, tanpaKeterangan: 0 }),
        [field]: val,
      },
    };
    setDraft(nextDraft);
    dirtyStudentsRef.current.add(idSiswa);
    const dirtyIds = Array.from(dirtyStudentsRef.current);
    const values: Record<string, KehadiranEntry> = {};
    dirtyIds.forEach((id) => { values[id] = nextDraft[id]; });
    saveDraftLocal(draftKey, { dirtyIds, values });
    scheduleSync();
  };

  if (!session) {
    return (
      <section className="container workspace-page">
        <div className="card" style={{ display: 'grid', gap: '0.85rem', maxWidth: '580px' }}>
          <span className="mono-label">AKSES DIPERLUKAN</span>
          <h1>Menu Kehadiran Siswa</h1>
          <p className="text-muted">
            Silakan masuk terlebih dahulu melalui Gerbang Login Guru untuk mengisi rekap ketidakhadiran (Sakit, Ijin, Tanpa Keterangan).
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

  return (
    <section className="container workspace-page">
      <div className="page-head">
        <div style={{ display: 'grid', gap: '0.25rem' }}>
          <span className="mono-label">REKAP ABSENSI RAPORT · {session.sekolah.namaSekolah}</span>
          <h1>Kehadiran Siswa</h1>
          <p className="text-muted">
            Isi jumlah ketidakhadiran Sakit, Ijin, dan Tanpa Keterangan per siswa untuk dicetak ke raport.
          </p>
        </div>

        <div className="no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-outline" onClick={() => loadData(true)} disabled={loading}>
            <IconRefresh size={15} />
            <span>{loading ? 'Memuat...' : 'Refresh Data'}</span>
          </button>
          {data && (
            <>
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  exportKehadiranXlsx({
                    kelas: data.kelas,
                    semester: data.semester,
                    tahunPelajaran: data.tahunPelajaran,
                    students: data.students,
                    kehadiranMap: draft,
                  })
                }
              >
                <IconDownload size={15} />
                <span>Export Excel (.xlsx)</span>
              </button>
              <button type="button" className="btn-outline" onClick={() => window.print()}>
                <IconPrinter size={15} />
                <span>Cetak</span>
              </button>
            </>
          )}
          <button
            type="button"
            className="btn"
            data-fill
            onClick={handleSave}
            disabled={saving || !data?.canEdit}
          >
            <span className="btn__fill" aria-hidden="true" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Kehadiran'}</span>
          </button>
        </div>
      </div>

      <div className="toolbar no-print">
        <div className="field" style={{ minWidth: '130px' }}>
          <label htmlFor="kh-kelas">Kelas</label>
          <select
            id="kh-kelas"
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

        <div className="field" style={{ minWidth: '150px' }}>
          <label htmlFor="kh-sem">Semester</label>
          <select
            id="kh-sem"
            className="select"
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
          >
            <option value={1}>Semester 1 (Ganjil)</option>
            <option value={2}>Semester 2 (Genap)</option>
          </select>
        </div>

        <div className="field" style={{ minWidth: '210px', flex: '1 1 210px' }}>
          <label htmlFor="kh-search">Cari Siswa (Backend Filter)</label>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <input
              id="kh-search"
              type="search"
              className="input"
              placeholder="Nama, NISN, atau NIS..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadData(true)}
            />
            <button type="button" className="btn-outline" onClick={() => loadData(true)}>
              Cari
            </button>
          </div>
        </div>
      </div>

      {data && !data.canEdit && (
        <div className="notice is-warn">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <IconLock size={16} />
            <strong>Mode Baca:</strong> {data.lockReason}
          </span>
        </div>
      )}

      {msg && (
        <div className={`notice ${msg.type === 'ok' ? 'is-ok' : 'is-warn'}`} role="status">
          <span>{msg.text}</span>
        </div>
      )}

      {syncState !== 'idle' && (
        <div className="no-print">
          <span className={`sync-pill is-${syncState}`} role="status">
            <span className="sync-pill__dot" />
            {syncMessage}
          </span>
        </div>
      )}

      {data && (
        <div className="table-scroll">
          <table className="ledger-table ledger-striped">
            <thead>
              <tr>
                <th rowSpan={2}>No</th>
                <th rowSpan={2} className="col-sticky-name">Nama Siswa</th>
                <th rowSpan={2}>NISN</th>
                <th rowSpan={2}>NIS</th>
                <th colSpan={3}>Jml Ketidakhadiran</th>
              </tr>
              <tr className="sub-head">
                <th>Sakit</th>
                <th>Ijin</th>
                <th>Tanpa Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {data.students.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    Belum ada siswa aktif di Kelas {kelas}.
                  </td>
                </tr>
              ) : (
                data.students.map((st, idx) => {
                  const rowVal = draft[st.id] || { sakit: 0, ijin: 0, tanpaKeterangan: 0 };
                  return (
                    <tr key={st.id}>
                      <td className="tabular" style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td className="col-sticky-name">{st.nama}</td>
                      <td className="tabular" style={{ whiteSpace: 'nowrap' }}>{st.nisn || '-'}</td>
                      <td className="tabular" style={{ whiteSpace: 'nowrap' }}>{st.nipd || '-'}</td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="number"
                          min={0}
                          aria-label={`Sakit ${st.nama}`}
                          className="score-input attendance-input"
                          disabled={!data.canEdit}
                          value={rowVal.sakit}
                          onChange={(e) => updateField(st.id, 'sakit', e.target.value)}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="number"
                          min={0}
                          aria-label={`Ijin ${st.nama}`}
                          className="score-input attendance-input"
                          disabled={!data.canEdit}
                          value={rowVal.ijin}
                          onChange={(e) => updateField(st.id, 'ijin', e.target.value)}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="number"
                          min={0}
                          aria-label={`Tanpa Keterangan ${st.nama}`}
                          className="score-input attendance-input"
                          disabled={!data.canEdit}
                          value={rowVal.tanpaKeterangan}
                          onChange={(e) => updateField(st.id, 'tanpaKeterangan', e.target.value)}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
