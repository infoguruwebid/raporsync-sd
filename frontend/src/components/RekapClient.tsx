'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  fetchLegerKelas,
  getStoredSession,
  prefetchClassBundle,
  type AuthSession,
} from '@/lib/api';
import { exportRekapNilaiXlsx } from '@/lib/excel';
import { IconArrowRight, IconDownload, IconPrinter, IconRefresh } from './Icons';

export function RekapClient() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [kelas, setKelas] = useState<number>(2);
  const [semester, setSemester] = useState<number>(1);
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [leger, setLeger] = useState<Awaited<ReturnType<typeof fetchLegerKelas>> | null>(null);

  useEffect(() => {
    const s = getStoredSession();
    setSession(s);
    if (s) {
      setKelas(s.user.kelasAkses !== 'ALL' ? Number(s.user.kelasAkses) : 2);
      setSemester(s.sekolah.semesterAktif || 1);
    }
  }, []);

  const loadRekap = async (force = false) => {
    if (!session) return;
    setLoading(true);
    setErrMsg('');
    try {
      const res = await fetchLegerKelas({ kelas, semester, search }, force);
      setLeger(res);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'Gagal memuat rekap nilai.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session) return;
    loadRekap(false);
    void prefetchClassBundle(kelas, semester);
    const onCache = (ev: Event) => {
      const k = (ev as CustomEvent<{ key?: string }>).detail?.key || '';
      if (k.startsWith('leger:') || k.startsWith('bundle:')) {
        loadRekap(false);
      }
    };
    window.addEventListener('raporsync-cache-updated', onCache);
    return () => window.removeEventListener('raporsync-cache-updated', onCache);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, kelas, semester]);

  const computedRows = useMemo(() => {
    if (!leger) return [];
    const base = leger.students.map((st, idx) => {
      const scores = leger.mapels.map((m) => {
        const v = leger.scores[`${st.id}|${m.kode}`];
        return v !== '' && v !== undefined && !isNaN(Number(v)) ? Number(v) : '';
      });
      const numScores = scores.filter((v): v is number => typeof v === 'number');
      const jml = numScores.reduce((a, b) => a + b, 0);
      const rataRataNum = numScores.length ? Math.round((jml / numScores.length) * 100) / 100 : null;
      return {
        id: st.id,
        no: idx + 1,
        nama: st.nama,
        scores,
        jml,
        rataRataNum,
        rataRata: rataRataNum !== null ? rataRataNum.toFixed(1) : '-',
      };
    });

    // Hitung ranking (CAPAIAN KELAS) berdasarkan JML tertinggi lalu Rata-Rata tertinggi
    const sorted = [...base].sort((a, b) => {
      if (b.jml !== a.jml) return b.jml - a.jml;
      return (b.rataRataNum ?? 0) - (a.rataRataNum ?? 0);
    });
    const rankMap = new Map<string, number>();
    sorted.forEach((item, i) => {
      rankMap.set(item.id, i + 1);
    });

    return base.map((r) => ({
      ...r,
      capaianKelas: rankMap.get(r.id) ?? 1,
    }));
  }, [leger]);

  if (!session) {
    return (
      <section className="container workspace-page">
        <div className="card" style={{ display: 'grid', gap: '0.85rem', maxWidth: '580px' }}>
          <span className="mono-label">AKSES DIPERLUKAN</span>
          <h1>Menu Rekap Nilai</h1>
          <p className="text-muted">
            Silakan masuk terlebih dahulu melalui Gerbang Login Guru untuk melihat rekap nilai seluruh mata pelajaran, jumlah nilai, capaian kelas, dan rata-rata siswa.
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

  const sekolahObj = leger?.sekolah || session.sekolah;
  const namaSekolah = sekolahObj.namaSekolah;
  const semLabel = semester === 1 ? 'SEMESTER I (GANJIL)' : 'SEMESTER II (GENAP)';
  const canSwitchClass = session.user.kelasAkses === 'ALL';
  const romawiKelas = ['I', 'II', 'III', 'IV', 'V', 'VI'][kelas - 1] || String(kelas);
  const tempatTanggal =
    sekolahObj.tempatTanggalRapor?.trim() ||
    (sekolahObj.kabupaten
      ? `${sekolahObj.kabupaten}, ..............................`
      : '.........................., ..............................');
  const kepalaSekolah = sekolahObj.kepalaSekolah?.trim() || '........................................';
  const nipKepsek = sekolahObj.nipKepsek?.trim() || '-';
  const isOwnClass = session.user.kelasAkses !== 'ALL' && Number(session.user.kelasAkses) === kelas;
  const guruKelasNama =
    leger?.guruKelas?.namaGuru?.trim() ||
    (isOwnClass ? session.user.namaGuru?.trim() : '') ||
    '........................................';
  const guruKelasNip =
    leger?.guruKelas?.nipGuru?.trim() ||
    (isOwnClass ? session.user.nipGuru?.trim() : '') ||
    '-';

  return (
    <section className="container workspace-page">
      <div className="page-head no-print">
        <div style={{ display: 'grid', gap: '0.25rem' }}>
          <span className="mono-label">REKAPITULASI NILAI AKHIR SISWA</span>
          <h1>Rekap Nilai</h1>
          <p className="text-muted">
            Rekap nilai raport semua mata pelajaran beserta Jumlah (JML), Capaian Kelas (Peringkat), dan Rata-Rata.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-outline" onClick={() => loadRekap(true)} disabled={loading}>
            <IconRefresh size={15} />
            <span>{loading ? 'Memuat...' : 'Refresh Data'}</span>
          </button>
          {leger && (
            <>
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  exportRekapNilaiXlsx({
                    namaSekolah,
                    kelas: leger.kelas,
                    semester: leger.semester,
                    tahunPelajaran: leger.tahunPelajaran,
                    kepalaSekolah,
                    nipKepsek,
                    guruKelas: guruKelasNama,
                    nipGuru: guruKelasNip,
                    tempatTanggal,
                    mapels: leger.mapels,
                    rows: computedRows,
                  })
                }
              >
                <IconDownload size={15} />
                <span>Export Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                className="btn"
                data-fill
                title="Buka dialog cetak browser — pilih printer atau Save as PDF (A4 Landscape)"
                onClick={() => window.print()}
              >
                <span className="btn__fill" aria-hidden="true" />
                <IconPrinter size={15} />
                <span>Cetak / Simpan PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="toolbar no-print">
        <div className="field" style={{ minWidth: '130px' }}>
          <label htmlFor="rk-kelas">Kelas</label>
          <select
            id="rk-kelas"
            className="select"
            value={kelas}
            disabled={!canSwitchClass}
            onChange={(e) => setKelas(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6].map((k) => (
              <option key={k} value={k}>Kelas {k}</option>
            ))}
          </select>
        </div>

        <div className="field" style={{ minWidth: '150px' }}>
          <label htmlFor="rk-sem">Semester</label>
          <select
            id="rk-sem"
            className="select"
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
          >
            <option value={1}>Semester I (Ganjil)</option>
            <option value={2}>Semester II (Genap)</option>
          </select>
        </div>

        <div className="field" style={{ minWidth: '210px', flex: '1 1 210px' }}>
          <label htmlFor="rk-search">Cari Siswa</label>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <input
              id="rk-search"
              type="search"
              className="input"
              placeholder="Nama atau NISN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadRekap(true)}
            />
            <button type="button" className="btn-outline" onClick={() => loadRekap(true)}>
              Cari
            </button>
          </div>
        </div>
      </div>

      {errMsg && <div className="notice is-warn">{errMsg}</div>}

      {leger && (
        <div className="card rekap-card" style={{ display: 'grid', gap: '1rem' }}>
          <div className="rekap-head">
            <strong>{namaSekolah.toUpperCase()}</strong>
            <div>{semLabel}</div>
            <div>TAHUN PELAJARAN {leger.tahunPelajaran} · KELAS {leger.kelas}</div>
          </div>

          <div className="table-scroll">
            <table className="ledger-table rekap-table">
              <thead>
                <tr>
                  <th rowSpan={2} className="rekap-th-no">NO</th>
                  <th rowSpan={2} className="col-sticky-name">Nama Siswa</th>
                  <th colSpan={leger.mapels.length + 2}>REKAP MAPEL</th>
                  <th rowSpan={2} className="rekap-th-rata">Rata-Rata</th>
                </tr>
                <tr className="sub-head">
                  {leger.mapels.map((m) => (
                    <th key={m.kode} className="rekap-mapel-th">
                      <span className="rekap-mapel-label">{m.nama}</span>
                    </th>
                  ))}
                  <th className="rekap-th-jml">JML</th>
                  <th className="rekap-th-capaian">CAPAIAN KELAS</th>
                </tr>
              </thead>
              <tbody>
                {computedRows.length === 0 ? (
                  <tr>
                    <td colSpan={leger.mapels.length + 5} style={{ textAlign: 'center', padding: '1.5rem' }}>
                      Belum ada data siswa di Kelas {leger.kelas}.
                    </td>
                  </tr>
                ) : (
                  computedRows.map((row) => (
                    <tr key={row.id}>
                      <td className="tabular" style={{ textAlign: 'center' }}>{row.no}</td>
                      <td className="col-sticky-name">{row.nama}</td>
                      {row.scores.map((s, idx) => (
                        <td key={leger.mapels[idx].kode} className="tabular" style={{ textAlign: 'center' }}>
                          {s !== '' ? s : ''}
                        </td>
                      ))}
                      <td className="tabular" style={{ textAlign: 'center', fontWeight: 700 }}>
                        {row.jml > 0 ? row.jml : ''}
                      </td>
                      <td className="tabular" style={{ textAlign: 'center', fontStyle: 'italic', fontWeight: 600 }}>
                        {row.capaianKelas}
                      </td>
                      <td className="tabular" style={{ textAlign: 'center', fontWeight: 700, color: 'var(--c-accent)' }}>
                        {row.rataRata}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="rekap-sign-grid">
            <div className="rekap-sign-box">
              <span>Mengetahui,</span>
              <span>Kepala Sekolah</span>
              <div className="rekap-sign-space" aria-hidden="true" />
              <span className="rekap-sign-name">{kepalaSekolah}</span>
              <span>NIP. {nipKepsek}</span>
            </div>

            <div className="rekap-sign-box rekap-sign-box--right">
              <span>{tempatTanggal}</span>
              <span>Guru Kelas {romawiKelas}</span>
              <div className="rekap-sign-space" aria-hidden="true" />
              <span className="rekap-sign-name">{guruKelasNama}</span>
              <span>NIP. {guruKelasNip}</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
