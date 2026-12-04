'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  fetchGradeMatrix,
  getStoredSession,
  saveNilaiBatch,
  type AuthSession,
} from '@/lib/api';
import { IconArrowRight, IconLock, IconRefresh } from './Icons';

type SubTab = 'ALL' | 'HARIAN' | 'SUMATIF';

export function InputClient() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [kelas, setKelas] = useState<number>(2);
  const [mapel, setMapel] = useState<string>('PPKN');
  const [semester, setSemester] = useState<number>(1);
  const [search, setSearch] = useState<string>('');
  const [subTab, setSubTab] = useState<SubTab>('ALL');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);
  const [matrix, setMatrix] = useState<Awaited<ReturnType<typeof fetchGradeMatrix>> | null>(null);

  // Draft edits keyed by student id
  const [harianDraft, setHarianDraft] = useState<Record<string, Record<string, string>>>({});
  const [stsDraft, setStsDraft] = useState<Record<string, string>>({});
  const [sasDraft, setSasDraft] = useState<Record<string, string>>({});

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

  const loadData = async (force = false) => {
    if (!session) return;
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetchGradeMatrix({ kelas, mapel, semester, search, limit: 60, offset: 0 }, force);
      setMatrix(res);
      const hInit: Record<string, Record<string, string>> = {};
      const stsInit: Record<string, string> = {};
      const sasInit: Record<string, string> = {};
      res.students.forEach((st) => {
        hInit[st.id] = {};
        res.tps.forEach((tp) => {
          const v = res.harianMap[`${st.id}|${tp.id}`];
          hInit[st.id][tp.id] = v !== undefined && v !== '' ? String(v) : '';
        });
        const sum = res.sumatifMap[st.id];
        stsInit[st.id] = sum && sum.sts !== '' && sum.sts !== undefined ? String(sum.sts) : '';
        sasInit[st.id] = sum && sum.sas !== '' && sum.sas !== undefined ? String(sum.sas) : '';
      });
      setHarianDraft(hInit);
      setStsDraft(stsInit);
      setSasDraft(sasInit);
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal memuat data nilai.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session) loadData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, kelas, mapel, semester]);

  const computeRowPreview = useMemo(() => {
    return (studentId: string) => {
      const hObj = harianDraft[studentId] || {};
      const vals = Object.values(hObj)
        .filter((v) => v !== '' && !isNaN(Number(v)))
        .map((v) => Number(v));
      const rataHarian = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : null;
      const stsStr = stsDraft[studentId] ?? '';
      const sasStr = sasDraft[studentId] ?? '';
      const sts = stsStr !== '' && !isNaN(Number(stsStr)) ? Number(stsStr) : null;
      const sas = sasStr !== '' && !isNaN(Number(sasStr)) ? Number(sasStr) : null;
      const nilaiRaport =
        rataHarian !== null && sts !== null && sas !== null
          ? Math.round((rataHarian + sts + sas) / 3)
          : null;
      return { rataHarian, nilaiRaport };
    };
  }, [harianDraft, stsDraft, sasDraft]);

  const handleSave = async () => {
    if (!matrix || !matrix.canEdit) return;
    setSaving(true);
    setMsg(null);
    try {
      const entries = matrix.students.map((st) => ({
        idSiswa: st.id,
        harian: harianDraft[st.id] || {},
        sts: stsDraft[st.id] ?? '',
        sas: sasDraft[st.id] ?? '',
      }));
      const res = await saveNilaiBatch({ kelas, mapel, semester, entries });
      setMsg({ type: 'ok', text: `${res.message} Status T/R di menu HASIL otomatis diperbarui.` });
      await loadData(true);
    } catch (e) {
      setMsg({ type: 'warn', text: e instanceof Error ? e.message : 'Gagal menyimpan nilai.' });
    } finally {
      setSaving(false);
    }
  };

  if (!session) {
    return (
      <section className="container workspace-page">
        <div className="card" style={{ display: 'grid', gap: '0.85rem', maxWidth: '580px' }}>
          <span className="mono-label">AKSES DIPERLUKAN</span>
          <h1>Menu Input Nilai (Harian, STS &amp; SAS)</h1>
          <p className="text-muted">
            Silakan masuk terlebih dahulu melalui Gerbang Login Guru (Kelas I–VI, Guru PAI, atau Guru PJOK) untuk membuka lembar input nilai.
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

  const availableMapels = session.mapel.filter((m) => {
    if (session.user.roleCode === 'GURU_PAI') return m.kode === 'PAI';
    if (session.user.roleCode === 'GURU_PJOK') return m.kode === 'PJOK';
    return true;
  });

  return (
    <section className="container workspace-page">
      <div className="page-head">
        <div style={{ display: 'grid', gap: '0.25rem' }}>
          <span className="mono-label">PENGOLAHAN NILAI · RUMUS (RATA HARIAN + STS + SAS) / 3</span>
          <h1>Input Nilai</h1>
          <p className="text-muted">
            Isi nilai Harian per TP, STS, dan SAS. Nilai Raport dihitung otomatis dan tersinkron ke menu HASIL.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-outline" onClick={() => loadData(true)} disabled={loading}>
            <IconRefresh size={15} />
            <span>{loading ? 'Memuat...' : 'Refresh Data'}</span>
          </button>
          <button
            type="button"
            className="btn"
            data-fill
            onClick={handleSave}
            disabled={saving || !matrix?.canEdit}
          >
            <span className="btn__fill" aria-hidden="true" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Semua Nilai'}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="toolbar">
        <div className="field" style={{ minWidth: '120px' }}>
          <label htmlFor="in-kelas">Kelas</label>
          <select
            id="in-kelas"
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

        <div className="field" style={{ minWidth: '210px', flex: '1 1 210px' }}>
          <label htmlFor="in-mapel">Mata Pelajaran</label>
          <select
            id="in-mapel"
            className="select"
            value={mapel}
            onChange={(e) => setMapel(e.target.value)}
          >
            {availableMapels.map((m) => (
              <option key={m.kode} value={m.kode}>
                {m.nama} {m.pemilikRole !== 'GURU_KELAS' ? '(Auto-Sync Guru Mapel)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="field" style={{ minWidth: '130px' }}>
          <label htmlFor="in-sem">Semester</label>
          <select
            id="in-sem"
            className="select"
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
          >
            <option value={1}>Semester 1 (Ganjil)</option>
            <option value={2}>Semester 2 (Genap)</option>
          </select>
        </div>

        <div className="field" style={{ minWidth: '200px', flex: '1 1 200px' }}>
          <label htmlFor="in-search">Cari Siswa (Backend Filter)</label>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <input
              id="in-search"
              type="search"
              className="input"
              placeholder="Nama atau NISN..."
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

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div className="tabs" role="tablist" aria-label="Mode Tampilan Kolom Input">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'ALL'}
            className={`tab-btn ${subTab === 'ALL' ? 'is-active' : ''}`}
            onClick={() => setSubTab('ALL')}
          >
            Lengkap (Harian + STS + SAS)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'HARIAN'}
            className={`tab-btn ${subTab === 'HARIAN' ? 'is-active' : ''}`}
            onClick={() => setSubTab('HARIAN')}
          >
            Fokus Harian per TP
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'SUMATIF'}
            className={`tab-btn ${subTab === 'SUMATIF' ? 'is-active' : ''}`}
            onClick={() => setSubTab('SUMATIF')}
          >
            Fokus STS, SAS &amp; Raport
          </button>
        </div>

        {matrix && (
          <span className="mono-label">
            MENAMPILKAN {matrix.students.length} DARI {matrix.total} SISWA · KKTP {matrix.kktp}
          </span>
        )}
      </div>

      {matrix && !matrix.canEdit && (
        <div className="notice is-warn">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <IconLock size={16} />
            <strong>Mode Baca (Tersinkron Otomatis):</strong> {matrix.lockReason}
          </span>
        </div>
      )}

      {msg && (
        <div className={`notice ${msg.type === 'ok' ? 'is-ok' : 'is-warn'}`} role="status">
          <span>{msg.text}</span>
        </div>
      )}

      {matrix && matrix.tps.length === 0 && (
        <div className="notice is-warn">
          <span>
            Belum ada Tujuan Pembelajaran (TP) untuk Kelas {kelas} mapel {mapel} Semester {semester}. Silakan isi atau impor masal TP di{' '}
            <Link href="/setting/" className="link">Menu Setting</Link>.
          </span>
        </div>
      )}

      {matrix && (
        <div className="table-scroll">
          <table className="ledger-table">
            <thead>
              <tr>
                <th rowSpan={2}>NO</th>
                <th rowSpan={2} className="col-sticky-name">NAMA SISWA</th>
                {(subTab === 'ALL' || subTab === 'HARIAN') && (
                  <th colSpan={Math.max(1, matrix.tps.length)}>
                    NILAI HARIAN (PER TUJUAN PEMBELAJARAN)
                  </th>
                )}
                <th rowSpan={2}>RATA HARIAN</th>
                {(subTab === 'ALL' || subTab === 'SUMATIF') && (
                  <>
                    <th rowSpan={2}>STS</th>
                    <th rowSpan={2}>SAS</th>
                  </>
                )}
                <th rowSpan={2}>NILAI RAPORT</th>
              </tr>
              {(subTab === 'ALL' || subTab === 'HARIAN') && (
                <tr className="sub-head">
                  {matrix.tps.length > 0 ? (
                    matrix.tps.map((tp) => (
                      <th key={tp.id} title={tp.deskripsi}>
                        {tp.kodeTP}
                      </th>
                    ))
                  ) : (
                    <th>BELUM ADA TP</th>
                  )}
                </tr>
              )}
            </thead>
            <tbody>
              {matrix.students.length === 0 ? (
                <tr>
                  <td colSpan={6 + matrix.tps.length} style={{ textAlign: 'center', padding: '1.5rem' }}>
                    Tidak ada siswa ditemukan untuk Kelas {kelas}. Tambahkan siswa di menu Setting.
                  </td>
                </tr>
              ) : (
                matrix.students.map((st, idx) => {
                  const preview = computeRowPreview(st.id);
                  return (
                    <tr key={st.id}>
                      <td className="tabular" style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td className="col-sticky-name">
                        <div>{st.nama}</div>
                        <div className="mono-label" style={{ fontSize: '0.68rem' }}>
                          NISN {st.nisn || '-'}
                        </div>
                      </td>

                      {(subTab === 'ALL' || subTab === 'HARIAN') &&
                        (matrix.tps.length > 0 ? (
                          matrix.tps.map((tp) => (
                            <td key={tp.id} style={{ textAlign: 'center' }}>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                aria-label={`Nilai ${tp.kodeTP} ${st.nama}`}
                                className="score-input"
                                disabled={!matrix.canEdit}
                                value={harianDraft[st.id]?.[tp.id] ?? ''}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setHarianDraft((prev) => ({
                                    ...prev,
                                    [st.id]: { ...(prev[st.id] || {}), [tp.id]: v },
                                  }));
                                }}
                              />
                            </td>
                          ))
                        ) : (
                          <td style={{ textAlign: 'center' }}>—</td>
                        ))}

                      <td className="tabular" style={{ textAlign: 'center', fontWeight: 600 }}>
                        {preview.rataHarian !== null ? preview.rataHarian : '—'}
                      </td>

                      {(subTab === 'ALL' || subTab === 'SUMATIF') && (
                        <>
                          <td style={{ textAlign: 'center' }}>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              aria-label={`Nilai STS ${st.nama}`}
                              className="score-input"
                              disabled={!matrix.canEdit}
                              value={stsDraft[st.id] ?? ''}
                              onChange={(e) => setStsDraft((prev) => ({ ...prev, [st.id]: e.target.value }))}
                            />
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              aria-label={`Nilai SAS ${st.nama}`}
                              className="score-input"
                              disabled={!matrix.canEdit}
                              value={sasDraft[st.id] ?? ''}
                              onChange={(e) => setSasDraft((prev) => ({ ...prev, [st.id]: e.target.value }))}
                            />
                          </td>
                        </>
                      )}

                      <td className="tabular" style={{ textAlign: 'center', fontWeight: 700, fontSize: '1rem', color: 'var(--c-accent)' }}>
                        {preview.nilaiRaport !== null ? preview.nilaiRaport : '—'}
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
