'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  fetchJuaraKelas,
  getStoredSession,
  type AuthSession,
  type JuaraKelasBlock,
} from '@/lib/api';
import { exportJuaraKelasXlsx } from '@/lib/excel';
import { IconArrowRight, IconDownload, IconPrinter, IconRefresh, IconTrophy } from './Icons';

export function JuaraClient() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [kelasFilter, setKelasFilter] = useState<number | 'ALL'>(2);
  const [semester, setSemester] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchJuaraKelas>> | null>(null);

  useEffect(() => {
    const s = getStoredSession();
    setSession(s);
    if (s) {
      setSemester(s.sekolah.semesterAktif || 1);
      if (s.user.kelasAkses === 'ALL') {
        setKelasFilter('ALL');
      } else {
        setKelasFilter(Number(s.user.kelasAkses));
      }
    }
  }, []);

  const loadJuara = async (force = false) => {
    if (!session) return;
    setLoading(true);
    setErrMsg('');
    try {
      const res = await fetchJuaraKelas({ kelas: kelasFilter, semester }, force);
      setData(res);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'Gagal memuat peringkat juara kelas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session) loadJuara(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, kelasFilter, semester]);

  if (!session) {
    return (
      <section className="container workspace-page">
        <div className="card" style={{ display: 'grid', gap: '0.85rem', maxWidth: '580px' }}>
          <span className="mono-label">AKSES DIPERLUKAN</span>
          <h1>Menu Juara Kelas (Ranking 1–3)</h1>
          <p className="text-muted">
            Silakan masuk terlebih dahulu melalui Gerbang Login Guru untuk melihat daftar juara kelas 1 sampai 3 berdasarkan total nilai raport seluruh mapel.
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

  const canSwitchClass = session.user.kelasAkses === 'ALL';

  return (
    <section className="container workspace-page">
      <div className="page-head">
        <div style={{ display: 'grid', gap: '0.25rem' }}>
          <span className="mono-label">
            PEMERINGKATAN AKADEMIK · {session.sekolah.namaSekolah} · TA {session.sekolah.tahunPelajaran}
          </span>
          <h1>Juara Kelas (Ranking 1–3)</h1>
          <p className="text-muted">
            Diurutkan otomatis berdasarkan Total Nilai Raport dan Rata-Rata seluruh mata pelajaran (termasuk PAI &amp; PJOK).
          </p>
        </div>

        <div className="no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-outline" onClick={() => loadJuara(true)} disabled={loading}>
            <IconRefresh size={15} />
            <span>{loading ? 'Memuat...' : 'Refresh Data'}</span>
          </button>
          {data && data.classes.some((c) => c.ranking.length > 0) && (
            <>
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  exportJuaraKelasXlsx({
                    tahunPelajaran: data.tahunPelajaran,
                    semester: data.semester,
                    classes: data.classes,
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
        </div>
      </div>

      <div className="toolbar no-print">
        <div className="field" style={{ minWidth: '170px' }}>
          <label htmlFor="jr-kelas">Kelas</label>
          <select
            id="jr-kelas"
            className="select"
            value={String(kelasFilter)}
            disabled={!canSwitchClass}
            onChange={(e) => {
              const v = e.target.value;
              setKelasFilter(v === 'ALL' ? 'ALL' : Number(v));
            }}
          >
            {canSwitchClass && <option value="ALL">Semua Kelas (I–VI)</option>}
            {[1, 2, 3, 4, 5, 6].map((k) => (
              <option key={k} value={k}>Kelas {k}</option>
            ))}
          </select>
        </div>

        <div className="field" style={{ minWidth: '160px' }}>
          <label htmlFor="jr-sem">Semester</label>
          <select
            id="jr-sem"
            className="select"
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
          >
            <option value={1}>Semester 1 (Ganjil)</option>
            <option value={2}>Semester 2 (Genap)</option>
          </select>
        </div>
      </div>

      {errMsg && <div className="notice is-warn">{errMsg}</div>}

      {data &&
        data.classes.map((cls: JuaraKelasBlock) => {
          const hasIncompleteTop = cls.top3.some((s) => !s.isLengkap);
          return (
            <div key={cls.kelas} className="card" style={{ display: 'grid', gap: '1.1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <span className="mono-label">KELAS {cls.kelas} · SEMESTER {data.semester}</span>
                  <h2 style={{ fontSize: 'var(--t-l)', fontWeight: 700 }}>
                    Podium Juara 1–3 Kelas {cls.kelas}
                  </h2>
                </div>
                <span className="mono-label">
                  {cls.totalSiswa} SISWA · {cls.totalMapel} MAPEL AKTIF
                </span>
              </div>

              {cls.ranking.length === 0 ? (
                <div className="notice">
                  <span>Belum ada data siswa aktif di Kelas {cls.kelas}.</span>
                </div>
              ) : (
                <>
                  {hasIncompleteTop && (
                    <div className="notice is-warn">
                      <span>
                        Catatan: Sebagian siswa belum memiliki nilai lengkap untuk semua {cls.totalMapel} mapel. Peringkat bersifat sementara sampai seluruh nilai (termasuk PAI &amp; PJOK) masuk.
                      </span>
                    </div>
                  )}

                  {/* Podium 3 Kolom (2 Kolom di HP) */}
                  <div className="kpi-grid">
                    {cls.top3.map((st) => (
                      <div
                        key={st.id}
                        className={`kpi-card podium-card ${st.peringkat === 1 ? 'is-first' : ''}`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="badge badge-ok">
                            <IconTrophy size={13} />
                            <span>JUARA {st.peringkat}</span>
                          </span>
                          <span className="mono-label">
                            {st.mapelTerisi}/{st.totalMapel} MAPEL
                          </span>
                        </div>
                        <strong style={{ fontSize: 'var(--t-m)', lineHeight: 1.25 }}>{st.nama}</strong>
                        <span className="mono-label">NISN {st.nisn || '-'}</span>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.25rem', borderTop: '1px solid var(--c-line)', paddingTop: '0.45rem' }}>
                          <div>
                            <span className="mono-label">TOTAL</span>
                            <div className="kpi-card__value" style={{ fontSize: '1.35rem' }}>{st.totalNilai}</div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span className="mono-label">RATA-RATA</span>
                            <div className="kpi-card__value" style={{ fontSize: '1.35rem', color: 'var(--c-accent)' }}>
                              {st.rataRata}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tabel Peringkat Lengkap */}
                  <div className="table-scroll">
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th>PERINGKAT</th>
                          <th>NISN</th>
                          <th className="col-sticky-name">NAMA SISWA</th>
                          <th>L/P</th>
                          <th>TOTAL NILAI</th>
                          <th>RATA-RATA</th>
                          <th>MAPEL TERISI</th>
                          <th>PREDIKAT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cls.ranking.map((st) => (
                          <tr key={st.id}>
                            <td className="tabular" style={{ textAlign: 'center', fontWeight: 700 }}>
                              {st.peringkat}
                            </td>
                            <td className="tabular" style={{ whiteSpace: 'nowrap' }}>{st.nisn || '-'}</td>
                            <td className="col-sticky-name">{st.nama}</td>
                            <td style={{ textAlign: 'center' }}>{st.jk}</td>
                            <td className="tabular" style={{ textAlign: 'center', fontWeight: 700 }}>{st.totalNilai}</td>
                            <td className="tabular" style={{ textAlign: 'center', fontWeight: 700, color: 'var(--c-accent)' }}>
                              {st.rataRata}
                            </td>
                            <td className="tabular" style={{ textAlign: 'center' }}>
                              <span className={`badge ${st.isLengkap ? 'badge-ok' : 'badge-warn'}`}>
                                {st.mapelTerisi} / {st.totalMapel}
                              </span>
                            </td>
                            <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                              {st.peringkat <= 3 ? (
                                <span className="badge badge-ok">Juara {st.peringkat}</span>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          );
        })}
    </section>
  );
}
