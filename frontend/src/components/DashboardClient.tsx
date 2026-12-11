'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ROLE_OPTIONS } from '@/data/site';
import {
  fetchDashboard,
  getGasUrl,
  getStoredSession,
  loginRole,
  prefetchClassBundle,
  setGasUrl,
  testGasConnection,
  type AuthSession,
} from '@/lib/api';
import {
  IconArrowRight,
  IconBarChart,
  IconCalendar,
  IconCheckSquare,
  IconEdit,
  IconLock,
  IconRefresh,
  IconSettings,
  IconSync,
  IconTable,
  IconTrophy,
} from './Icons';

export function DashboardClient() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [gasUrlInput, setGasUrlInput] = useState('');
  const [showApiBox, setShowApiBox] = useState(false);
  const [selectedRole, setSelectedRole] = useState('GURU_KLS_2');
  const [pin, setPin] = useState('');
  const [authError, setAuthError] = useState('');
  const [pingStatus, setPingStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const [dash, setDash] = useState<Awaited<ReturnType<typeof fetchDashboard>> | null>(null);
  const [dashError, setDashError] = useState('');
  const [kelasView, setKelasView] = useState<number>(2);

  useEffect(() => {
    const url = getGasUrl();
    setGasUrlInput(url);
    if (!url) setShowApiBox(true);
    const s = getStoredSession();
    setSession(s);
    if (s) {
      const k = s.user.kelasAkses !== 'ALL' ? Number(s.user.kelasAkses) : 2;
      setKelasView(k);
    }
  }, []);

  const loadDash = async (s: AuthSession, kelas: number, force = false) => {
    setDashError('');
    setLoading(true);
    try {
      const sem = s.sekolah.semesterAktif || 1;
      const data = await fetchDashboard({ kelas, semester: sem }, force);
      setDash(data);
      void prefetchClassBundle(kelas, sem, force);
    } catch (e) {
      setDashError(e instanceof Error ? e.message : 'Gagal memuat ringkasan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session) return;
    loadDash(session, kelasView, false);
    const onCache = (ev: Event) => {
      const k = (ev as CustomEvent<{ key?: string }>).detail?.key || '';
      if (k.startsWith('dashboard:')) {
        loadDash(session, kelasView, false);
      }
    };
    window.addEventListener('raporsync-cache-updated', onCache);
    return () => window.removeEventListener('raporsync-cache-updated', onCache);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, kelasView]);

  const handleSaveApi = async () => {
    setPingStatus('Menguji koneksi ke Apps Script...');
    try {
      await testGasConnection(gasUrlInput);
      setGasUrl(gasUrlInput);
      setPingStatus('Terhubung ke Spreadsheet.');
      setShowApiBox(false);
      window.dispatchEvent(new Event('raporsync-auth-change'));
    } catch (e) {
      setPingStatus(`Koneksi gagal: ${e instanceof Error ? e.message : 'Periksa URL Web App GAS'}`);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!getGasUrl()) {
      setShowApiBox(true);
      setAuthError('Silakan tempel dan simpan URL Web App Google Apps Script terlebih dahulu.');
      return;
    }
    setLoading(true);
    try {
      const s = await loginRole(selectedRole, pin);
      setSession(s);
      const k = s.user.kelasAkses !== 'ALL' ? Number(s.user.kelasAkses) : 2;
      setKelasView(k);
      setPin('');
      window.dispatchEvent(new Event('raporsync-auth-change'));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setLoading(false);
    }
  };

  if (!session) {
    return (
      <section className="folio-hero">
        <div className="container folio-hero__grid">
          <div className="folio-hero__intro">
            <span className="mono-label" data-intro data-reveal="up">
              BUKU INDUK &amp; LEMBAR PENILAIAN DIGITAL
            </span>
            <h1 className="folio-hero__title" data-split="lines" data-intro>
              Pengolahan Nilai Raport SD Terintegrasi e-Rapor.
            </h1>
            <p className="folio-hero__lead" data-intro data-reveal="up" data-delay="0.12">
              Input nilai harian per Tujuan Pembelajaran, STS, dan SAS dalam satu buku induk. Nilai dari Guru Mapel PAI dan PJOK otomatis mengalir ke leger Kelas I hingga VI dengan format ekspor e-Rapor T/R siap unggah.
            </p>

            <div className="folio-meta-strip" data-intro data-reveal="up" data-delay="0.2">
              <div>
                <span className="mono-label">FORMULA RAPORT</span>
                <strong className="tabular">(Harian + STS + SAS) / 3</strong>
              </div>
              <div>
                <span className="mono-label">SINKRON MAPEL</span>
                <strong>PAI &amp; PJOK → Kls I–VI</strong>
              </div>
              <div>
                <span className="mono-label">KELUARAN HASIL</span>
                <strong>Dropdown T / R + .xlsx</strong>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
              <Link href="/panduan/" className="btn-outline">
                <span>Panduan Pasang Spreadsheet &amp; GitHub</span>
                <IconArrowRight size={15} />
              </Link>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setShowApiBox((v) => !v)}
              >
                <IconSync size={15} />
                <span>{getGasUrl() ? 'Ubah URL API Spreadsheet' : 'Hubungkan URL Apps Script'}</span>
              </button>
            </div>
          </div>

          <div className="folio-hero__gate" data-intro data-reveal="up" data-delay="0.15">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <div>
                <span className="mono-label">GERBANG LOGIN GURU</span>
                <h2 style={{ fontSize: 'var(--t-l)', fontWeight: 700, letterSpacing: '-0.02em' }}>
                  Pilih Jabatan &amp; Kelas
                </h2>
              </div>
              <IconLock size={20} />
            </div>

            {showApiBox && (
              <div className="notice" style={{ display: 'grid', gap: '0.6rem' }}>
                <div className="field">
                  <label htmlFor="gas-url-input">URL Web App Google Apps Script (/exec)</label>
                  <input
                    id="gas-url-input"
                    type="url"
                    className="input"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={gasUrlInput}
                    onChange={(e) => setGasUrlInput(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button type="button" className="btn-outline" onClick={handleSaveApi}>
                    Simpan &amp; Tes Koneksi
                  </button>
                  {pingStatus && <span className="text-muted">{pingStatus}</span>}
                </div>
              </div>
            )}

            <form onSubmit={handleLogin} style={{ display: 'grid', gap: '1rem' }}>
              <div className="role-grid" role="radiogroup" aria-label="Pilih Jabatan Guru">
                {ROLE_OPTIONS.map((role) => (
                  <button
                    key={role.roleCode}
                    type="button"
                    role="radio"
                    aria-checked={selectedRole === role.roleCode}
                    className={`role-tile ${selectedRole === role.roleCode ? 'is-selected' : ''}`}
                    onClick={() => setSelectedRole(role.roleCode)}
                  >
                    <span className="role-tile__badge">{role.badge}</span>
                    <span className="role-tile__name">{role.namaTampilan}</span>
                    <span className="role-tile__sub">{role.kelasLabel}</span>
                  </button>
                ))}
              </div>

              <div className="field">
                <label htmlFor="pin-input">PIN Guru (Default awal: 123456)</label>
                <input
                  id="pin-input"
                  type="password"
                  inputMode="numeric"
                  className="input tabular"
                  placeholder="Masukkan PIN akses"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  required
                />
              </div>

              {authError && (
                <div className="notice is-warn" role="alert">
                  <span>{authError}</span>
                </div>
              )}

              <button type="submit" className="btn" data-fill disabled={loading} style={{ width: '100%' }}>
                <span className="btn__fill" aria-hidden="true" />
                <span>{loading ? 'Memverifikasi...' : 'Masuk ke Ruang Kerja Guru'}</span>
                <IconArrowRight size={16} />
              </button>
            </form>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="container workspace-page">
      <div className="page-head">
        <div style={{ display: 'grid', gap: '0.25rem' }}>
          <span className="mono-label">
            {session.sekolah.namaSekolah} · TA {session.sekolah.tahunPelajaran} · SEMESTER {session.sekolah.semesterAktif}
          </span>
          <h1>Dashboard {session.user.namaTampilan}</h1>
          <p className="text-muted">
            {session.user.namaGuru} · Batas KKTP Aktif: <strong className="tabular">{session.sekolah.kktpDefault}</strong>
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {session.user.kelasAkses === 'ALL' && (
            <select
              aria-label="Pilih Kelas Tampilan"
              className="select"
              style={{ width: 'auto' }}
              value={kelasView}
              onChange={(e) => setKelasView(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6].map((k) => (
                <option key={k} value={k}>Kelas {k}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="btn-outline"
            onClick={() => loadDash(session, kelasView, true)}
            disabled={loading}
          >
            <IconRefresh size={15} />
            <span>{loading ? 'Menyegarkan...' : 'Refresh Data'}</span>
          </button>
        </div>
      </div>

      {dashError && <div className="notice is-warn">{dashError}</div>}

      {/* Grid Metrik 3 Kolom (2 Kolom di HP) */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="mono-label">SISWA AKTIF LINGKUP</span>
          <span className="kpi-card__value">{dash ? dash.totalSiswaScope : '—'}</span>
          <span className="text-muted">Kelas {dash?.activeKelas ?? kelasView}</span>
        </div>
        <div className="kpi-card">
          <span className="mono-label">TUJUAN PEMBELAJARAN</span>
          <span className="kpi-card__value">{dash ? dash.totalTPScope : '—'}</span>
          <span className="text-muted">Semester {session.sekolah.semesterAktif} aktif</span>
        </div>
        <div className="kpi-card">
          <span className="mono-label">SINKRON PAI &amp; PJOK</span>
          <span className="kpi-card__value">
            {dash
              ? `${dash.syncClasses.find((c) => c.kelas === kelasView)?.paiDone ?? 0} / ${dash.syncClasses.find((c) => c.kelas === kelasView)?.pjokDone ?? 0}`
              : '—'}
          </span>
          <span className="text-muted">Nilai raport PAI / PJOK masuk</span>
        </div>
      </div>

      {/* Pintasan Aksi Utama */}
      <div className="shortcut-grid">
        <Link href="/input/" className="card" style={{ display: 'grid', gap: '0.45rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono-label">MENU 01</span>
            <IconEdit size={18} />
          </div>
          <strong style={{ fontSize: 'var(--t-m)' }}>Input Nilai Harian, STS &amp; SAS</strong>
          <span className="text-muted">Hitung otomatis Nilai Raport = (Harian + STS + SAS) / 3</span>
        </Link>

        <Link href="/hasil/" className="card" style={{ display: 'grid', gap: '0.45rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono-label">MENU 02</span>
            <IconCheckSquare size={18} />
          </div>
          <strong style={{ fontSize: 'var(--t-m)' }}>HASIL e-Rapor (Dropdown T / R)</strong>
          <span className="text-muted">Atur ketercapaian T/R tiap TP &amp; unduh Excel format import e-Rapor</span>
        </Link>

        <Link href="/rekap/" className="card" style={{ display: 'grid', gap: '0.45rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono-label">MENU 03</span>
            <IconTable size={18} />
          </div>
          <strong style={{ fontSize: 'var(--t-m)' }}>Rekap Nilai Semua Mapel</strong>
          <span className="text-muted">Tabel rekap semua mapel, JML, Capaian Kelas &amp; Rata-Rata + Excel</span>
        </Link>

        <Link href="/taraf-serap/" className="card" style={{ display: 'grid', gap: '0.45rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono-label">MENU 04</span>
            <IconBarChart size={18} />
          </div>
          <strong style={{ fontSize: 'var(--t-m)' }}>Taraf Serap &amp; Ketuntasan</strong>
          <span className="text-muted">KKM, rata-rata/tertinggi/terendah SAS &amp; Nilai Raport, serta % ketuntasan</span>
        </Link>

        <Link href="/juara/" className="card" style={{ display: 'grid', gap: '0.45rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono-label">MENU 05</span>
            <IconTrophy size={18} />
          </div>
          <strong style={{ fontSize: 'var(--t-m)' }}>Juara Kelas (Ranking 1–3)</strong>
          <span className="text-muted">Peringkat otomatis 1–3 per kelas dari total seluruh mapel &amp; ekspor Excel</span>
        </Link>

        <Link href="/kehadiran/" className="card" style={{ display: 'grid', gap: '0.45rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono-label">MENU 06</span>
            <IconCalendar size={18} />
          </div>
          <strong style={{ fontSize: 'var(--t-m)' }}>Kehadiran (Sakit / Ijin / Alpha)</strong>
          <span className="text-muted">Rekap jumlah ketidakhadiran siswa per semester &amp; ekspor Excel</span>
        </Link>

        <Link href="/setting/" className="card" style={{ display: 'grid', gap: '0.45rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono-label">MENU 07</span>
            <IconSettings size={18} />
          </div>
          <strong style={{ fontSize: 'var(--t-m)' }}>Setting TP, Biodata Siswa &amp; PIN</strong>
          <span className="text-muted">Isi langsung atau impor masal Excel TP dan Data Siswa lengkap</span>
        </Link>
      </div>

      {/* Bagan Persentase Kelengkapan Nilai per Kelas & per Mapel */}
      {dash && (
        <div className="chart-grid">
          <div className="card" style={{ display: 'grid', gap: '0.85rem', alignContent: 'start' }}>
            <div>
              <span className="mono-label">BAGAN PERSENTASE NILAI PER KELAS (I–VI)</span>
              <h2 style={{ fontSize: 'var(--t-m)', fontWeight: 700 }}>Kelengkapan Nilai Semua Kelas</h2>
            </div>
            <div className="bar-list">
              {dash.syncClasses.map((cls) => {
                const isActive = cls.kelas === dash.activeKelas;
                return (
                  <div key={cls.kelas} className={`bar-row ${isActive ? 'is-active' : ''}`}>
                    <div className="bar-row__head">
                      <span>
                        <strong>Kelas {cls.kelas}</strong>{' '}
                        <span className="text-muted">({cls.totalSiswa} siswa)</span>
                      </span>
                      <span className="tabular" style={{ fontWeight: 700, color: cls.percentAll === 100 ? 'var(--c-accent)' : 'var(--c-fg)' }}>
                        {cls.percentAll}%
                      </span>
                    </div>
                    <div className="bar-track" role="progressbar" aria-valuenow={cls.percentAll} aria-valuemin={0} aria-valuemax={100} aria-label={`Persentase nilai Kelas ${cls.kelas}`}>
                      <div className="bar-fill" style={{ width: `${cls.percentAll}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card" style={{ display: 'grid', gap: '0.85rem', alignContent: 'start' }}>
            <div>
              <span className="mono-label">BAGAN PERSENTASE PER MAPEL · KELAS {dash.activeKelas}</span>
              <h2 style={{ fontSize: 'var(--t-m)', fontWeight: 700 }}>Progres Mata Pelajaran</h2>
            </div>
            <div className="bar-list">
              {dash.mapelSummary.map((m) => {
                const pct = m.totalSiswa > 0 ? Math.min(100, Math.round((m.filledCount / m.totalSiswa) * 100)) : 0;
                return (
                  <div key={m.kode} className="bar-row">
                    <div className="bar-row__head">
                      <span>
                        <strong>{m.nama}</strong>{' '}
                        <span className="text-muted">({m.filledCount}/{m.totalSiswa})</span>
                      </span>
                      <span className="tabular" style={{ fontWeight: 700, color: pct === 100 ? 'var(--c-accent)' : 'var(--c-fg)' }}>
                        {pct}%
                      </span>
                    </div>
                    <div className="bar-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Persentase ${m.nama}`}>
                      <div className={`bar-fill ${pct === 100 ? 'is-complete' : ''}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Rekap Progres Mapel Kelas & Sinkronisasi PAI/PJOK */}
      {dash && (
        <div className="card" style={{ display: 'grid', gap: '0.9rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <span className="mono-label">PROGRES PENILAIAN KELAS {dash.activeKelas}</span>
              <h2 style={{ fontSize: 'var(--t-l)', fontWeight: 700 }}>Kelengkapan Nilai per Mata Pelajaran</h2>
            </div>
            <span className="badge badge-ok">PAI &amp; PJOK Sinkron Dua Arah (Guru Kelas &amp; Guru Mapel)</span>
          </div>

          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Mata Pelajaran</th>
                  <th>Pengampu</th>
                  <th>Jumlah TP</th>
                  <th>Raport Terisi</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {dash.mapelSummary.map((m) => (
                  <tr key={m.kode}>
                    <td style={{ fontWeight: 600 }}>{m.nama}</td>
                    <td>
                      <span className={`badge ${m.pemilikRole === 'GURU_KELAS' ? 'badge-ok' : 'badge-warn'}`}>
                        {m.pemilikRole === 'GURU_PAI'
                          ? 'Guru PAI & Guru Kelas'
                          : m.pemilikRole === 'GURU_PJOK'
                            ? 'Guru PJOK & Guru Kelas'
                            : 'Guru Kelas'}
                      </span>
                    </td>
                    <td className="tabular" style={{ textAlign: 'center' }}>{m.tpCount}</td>
                    <td className="tabular" style={{ textAlign: 'center' }}>
                      {m.filledCount} / {m.totalSiswa}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {m.totalSiswa > 0 && m.filledCount >= m.totalSiswa ? (
                        <span className="badge badge-ok">Lengkap</span>
                      ) : (
                        <span className="badge badge-warn">Proses</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
