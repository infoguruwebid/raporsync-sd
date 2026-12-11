'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  clearDraftLocal,
  fetchClassBundleData,
  getStoredSession,
  loadDraftLocal,
  saveDraftLocal,
  saveTarafKkm,
  type AuthSession,
  type ClassBundleData,
} from '@/lib/api';
import { useAutoSync } from '@/lib/useAutoSync';
import { exportTarafSerapXlsx } from '@/lib/excel';
import { IconArrowRight, IconDownload, IconPrinter, IconRefresh } from './Icons';

const ROMAN_KELAS = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const KATA_KELAS = ['SATU', 'DUA', 'TIGA', 'EMPAT', 'LIMA', 'ENAM'];

function formatOneDec(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function TarafSerapClient() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [kelas, setKelas] = useState<number>(2);
  const [semester, setSemester] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [bundle, setBundle] = useState<ClassBundleData | null>(null);
  const [kkmDraft, setKkmDraft] = useState<Record<string, number>>({});

  const dirtyKkmRef = useRef<Set<string>>(new Set());
  const snapRef = useRef({
    kelas: 2,
    semester: 1,
    kkmDraft: {} as Record<string, number>,
  });

  const draftKey = `taraf_kkm:${kelas}`;

  const { syncState, syncMessage, scheduleSync, resetSyncState } = useAutoSync(async () => {
    const snap = snapRef.current;
    const keys = Array.from(dirtyKkmRef.current);
    if (!keys.length) return false;
    const patch: Record<string, number> = {};
    keys.forEach((kode) => {
      if (snap.kkmDraft[kode] !== undefined) patch[kode] = snap.kkmDraft[kode];
    });
    await saveTarafKkm({ kelas: snap.kelas, semester: snap.semester, kkmMap: patch });
    keys.forEach((k) => dirtyKkmRef.current.delete(k));
    if (dirtyKkmRef.current.size === 0) {
      clearDraftLocal(`taraf_kkm:${snap.kelas}`);
    }
    return true;
  }, 900);

  snapRef.current = { kelas, semester, kkmDraft };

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
    setErrMsg('');
    try {
      const res = await fetchClassBundleData({ kelas, semester }, force);
      setBundle(res);

      const defaultKktp = res.sekolah?.kktpDefault || session.sekolah.kktpDefault || 75;
      const merged: Record<string, number> = {};
      res.mapels.forEach((m) => {
        merged[m.kode] = res.kkmMap?.[m.kode] ?? defaultKktp;
      });
      const localDraft = loadDraftLocal<{ kkm: Record<string, number>; dirtyKeys: string[] }>(`taraf_kkm:${kelas}`);
      if (localDraft?.data?.dirtyKeys?.length) {
        localDraft.data.dirtyKeys.forEach((kode) => {
          if (localDraft.data.kkm[kode] !== undefined) {
            merged[kode] = localDraft.data.kkm[kode];
            dirtyKkmRef.current.add(kode);
          }
        });
        setKkmDraft(merged);
        scheduleSync();
      } else {
        dirtyKkmRef.current.clear();
        resetSyncState();
        setKkmDraft(merged);
      }
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'Gagal memuat data Taraf Serap.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session) return;
    loadData(false);
    const onCache = (ev: Event) => {
      const k = (ev as CustomEvent<{ key?: string }>).detail?.key || '';
      if (dirtyKkmRef.current.size === 0 && (k.startsWith('bundle:') || k.startsWith('leger:'))) {
        loadData(false);
      }
    };
    window.addEventListener('raporsync-cache-updated', onCache);
    return () => window.removeEventListener('raporsync-cache-updated', onCache);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, kelas, semester]);

  const canEditMapelKkm = (kodeMapel: string): boolean => {
    if (!session) return false;
    if (session.user.roleCode === 'ADMIN') return true;
    if (session.user.roleCode === 'GURU_PAI') return kodeMapel === 'PAI';
    if (session.user.roleCode === 'GURU_PJOK') return kodeMapel === 'PJOK';
    return String(session.user.kelasAkses) === String(kelas);
  };

  const handleKkmChange = (kodeMapel: string, rawVal: string) => {
    const parsed = rawVal === '' ? 0 : Math.max(0, Math.min(100, Math.round(Number(rawVal) || 0)));
    const nextDraft = { ...kkmDraft, [kodeMapel]: parsed };
    setKkmDraft(nextDraft);
    dirtyKkmRef.current.add(kodeMapel);
    saveDraftLocal(draftKey, {
      dirtyKeys: Array.from(dirtyKkmRef.current),
      kkm: nextDraft,
    });
    scheduleSync();
  };

  const stats = useMemo(() => {
    if (!bundle) {
      return {
        rows: [],
        jumlah: { kkm: 0, sasAvg: 0, sasMax: 0, sasMin: 0, raportAvg: 0, raportMax: 0, raportMin: 0 },
        rata: {
          kkm: '-',
          sasAvg: '-',
          sasMax: '-',
          sasMin: '-',
          raportAvg: '-',
          raportMax: '-',
          raportMin: '-',
          persentaseKet: '-',
        },
        hasSas: false,
        hasRaport: false,
      };
    }

    const defaultKktp = bundle.sekolah?.kktpDefault || 75;
    const rows = bundle.mapels.map((m, idx) => {
      const kkm = kkmDraft[m.kode] ?? bundle.kkmMap?.[m.kode] ?? defaultKktp;
      const sumMap = bundle.sumatifByMapel[m.kode] || {};

      const sasNums: number[] = [];
      const raportNums: number[] = [];
      bundle.students.forEach((st) => {
        const entry = sumMap[st.id];
        if (!entry) return;
        if (entry.sas !== '' && entry.sas !== undefined && !isNaN(Number(entry.sas))) {
          sasNums.push(Number(entry.sas));
        }
        if (entry.nilaiRaport !== '' && entry.nilaiRaport !== undefined && !isNaN(Number(entry.nilaiRaport))) {
          raportNums.push(Number(entry.nilaiRaport));
        }
      });

      const sasAvgNum = sasNums.length ? sasNums.reduce((a, b) => a + b, 0) / sasNums.length : null;
      const sasMaxNum = sasNums.length ? Math.max(...sasNums) : null;
      const sasMinNum = sasNums.length ? Math.min(...sasNums) : null;

      const raportAvgNum = raportNums.length ? raportNums.reduce((a, b) => a + b, 0) / raportNums.length : null;
      const raportMaxNum = raportNums.length ? Math.max(...raportNums) : null;
      const raportMinNum = raportNums.length ? Math.min(...raportNums) : null;

      const passedCount = raportNums.filter((v) => v >= kkm).length;
      const pctNum = raportNums.length ? Math.round((passedCount / raportNums.length) * 1000) / 10 : null;

      return {
        no: idx + 1,
        kode: m.kode,
        namaMapel: m.nama,
        kkm,
        sasAvgNum,
        sasMaxNum,
        sasMinNum,
        raportAvgNum,
        raportMaxNum,
        raportMinNum,
        pctNum,
        passedCount,
        assessedCount: raportNums.length,
        sasAvg: sasAvgNum !== null ? formatOneDec(sasAvgNum) : '-',
        sasMax: sasMaxNum !== null ? String(sasMaxNum) : '-',
        sasMin: sasMinNum !== null ? String(sasMinNum) : '-',
        raportAvg: raportAvgNum !== null ? formatOneDec(raportAvgNum) : '-',
        raportMax: raportMaxNum !== null ? String(raportMaxNum) : '-',
        raportMin: raportMinNum !== null ? String(raportMinNum) : '-',
        persentaseKet: pctNum !== null ? `${pctNum}%` : '-',
      };
    });

    const sumNum = (vals: Array<number | null>) => {
      const valid = vals.filter((v): v is number => v !== null);
      return { valid, sum: valid.reduce((a, b) => a + b, 0) };
    };

    const kkmList = rows.map((r) => r.kkm);
    const sasAvgG = sumNum(rows.map((r) => r.sasAvgNum));
    const sasMaxG = sumNum(rows.map((r) => r.sasMaxNum));
    const sasMinG = sumNum(rows.map((r) => r.sasMinNum));
    const repAvgG = sumNum(rows.map((r) => r.raportAvgNum));
    const repMaxG = sumNum(rows.map((r) => r.raportMaxNum));
    const repMinG = sumNum(rows.map((r) => r.raportMinNum));
    const pctG = sumNum(rows.map((r) => r.pctNum));

    const kkmSum = kkmList.reduce((a, b) => a + b, 0);

    return {
      rows,
      jumlah: {
        kkm: kkmSum,
        sasAvg: Math.round(sasAvgG.sum * 10) / 10,
        sasMax: sasMaxG.sum,
        sasMin: sasMinG.sum,
        raportAvg: Math.round(repAvgG.sum * 10) / 10,
        raportMax: repMaxG.sum,
        raportMin: repMinG.sum,
      },
      rata: {
        kkm: kkmList.length ? formatOneDec(kkmSum / kkmList.length) : '-',
        sasAvg: sasAvgG.valid.length ? formatOneDec(sasAvgG.sum / sasAvgG.valid.length) : '-',
        sasMax: sasMaxG.valid.length ? formatOneDec(sasMaxG.sum / sasMaxG.valid.length) : '-',
        sasMin: sasMinG.valid.length ? formatOneDec(sasMinG.sum / sasMinG.valid.length) : '-',
        raportAvg: repAvgG.valid.length ? formatOneDec(repAvgG.sum / repAvgG.valid.length) : '-',
        raportMax: repMaxG.valid.length ? formatOneDec(repMaxG.sum / repMaxG.valid.length) : '-',
        raportMin: repMinG.valid.length ? formatOneDec(repMinG.sum / repMinG.valid.length) : '-',
        persentaseKet: pctG.valid.length ? `${formatOneDec(pctG.sum / pctG.valid.length)}%` : '-',
      },
      hasSas: sasAvgG.valid.length > 0,
      hasRaport: repAvgG.valid.length > 0,
    };
  }, [bundle, kkmDraft]);

  if (!session) {
    return (
      <section className="container workspace-page">
        <div className="card" style={{ display: 'grid', gap: '0.85rem', maxWidth: '580px' }}>
          <span className="mono-label">AKSES DIPERLUKAN</span>
          <h1>Menu Taraf Serap</h1>
          <p className="text-muted">
            Silakan masuk terlebih dahulu melalui Gerbang Login Guru untuk melihat laporan Taraf Serap nilai SAS, Nilai Raport, dan Persentase Ketuntasan.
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

  const sekolahObj = bundle?.sekolah || session.sekolah;
  const namaSekolah = sekolahObj.namaSekolah;
  const tahunPelajaran = bundle?.tahunPelajaran || sekolahObj.tahunPelajaran;
  const romawiKelas = ROMAN_KELAS[kelas - 1] || String(kelas);
  const kataKelas = KATA_KELAS[kelas - 1] || '';
  const romawiSem = semester === 1 ? 'I' : 'II';
  const kataSem = semester === 1 ? 'SATU' : 'DUA';
  const canSwitchClass = session.user.kelasAkses === 'ALL';

  const tempatTanggal =
    sekolahObj.tempatTanggalRapor?.trim() ||
    (sekolahObj.kabupaten
      ? `${sekolahObj.kabupaten}, ..............................`
      : '.........................., ..............................');
  const kepalaSekolah = sekolahObj.kepalaSekolah?.trim() || '........................................';
  const nipKepsek = sekolahObj.nipKepsek?.trim() || '-';
  const isOwnClass = session.user.kelasAkses !== 'ALL' && Number(session.user.kelasAkses) === kelas;
  const guruKelasNama =
    bundle?.guruKelas?.namaGuru?.trim() ||
    (isOwnClass ? session.user.namaGuru?.trim() : '') ||
    '........................................';
  const guruKelasNip =
    bundle?.guruKelas?.nipGuru?.trim() ||
    (isOwnClass ? session.user.nipGuru?.trim() : '') ||
    '-';

  const jumlahRowArr: (string | number)[] = [
    '',
    'Jumlah',
    stats.jumlah.kkm,
    stats.hasSas ? formatOneDec(stats.jumlah.sasAvg) : '-',
    stats.hasSas ? stats.jumlah.sasMax : '-',
    stats.hasSas ? stats.jumlah.sasMin : '-',
    stats.hasRaport ? formatOneDec(stats.jumlah.raportAvg) : '-',
    stats.hasRaport ? stats.jumlah.raportMax : '-',
    stats.hasRaport ? stats.jumlah.raportMin : '-',
    '-',
  ];

  const rataRowArr: (string | number)[] = [
    '',
    'Rata-Rata',
    stats.rata.kkm,
    stats.rata.sasAvg,
    stats.rata.sasMax,
    stats.rata.sasMin,
    stats.rata.raportAvg,
    stats.rata.raportMax,
    stats.rata.raportMin,
    stats.rata.persentaseKet,
  ];

  return (
    <section className="container workspace-page">
      <div className="page-head no-print">
        <div style={{ display: 'grid', gap: '0.25rem' }}>
          <span className="mono-label">ANALISIS KETUNTASAN &amp; DAYA SERAP</span>
          <h1>Taraf Serap</h1>
          <p className="text-muted">
            Ringkasan KKM, Nilai SAS, Nilai Raport (Rata-Rata, Tertinggi, Terendah), dan Persentase Ketuntasan per Mata Pelajaran.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {syncState !== 'idle' && (
            <span className={`sync-pill is-${syncState}`} role="status" aria-live="polite">
              <span className="sync-pill__dot" aria-hidden="true" />
              <span>{syncMessage}</span>
            </span>
          )}
          <button type="button" className="btn-outline" onClick={() => loadData(true)} disabled={loading}>
            <IconRefresh size={15} />
            <span>{loading ? 'Memuat...' : 'Refresh Data'}</span>
          </button>
          {bundle && (
            <>
              <button
                type="button"
                className="btn-outline"
                onClick={() =>
                  exportTarafSerapXlsx({
                    namaSekolah,
                    kecamatan: sekolahObj.kecamatan,
                    kabupaten: sekolahObj.kabupaten,
                    kelas,
                    semester,
                    tahunPelajaran,
                    kepalaSekolah,
                    nipKepsek,
                    guruKelas: guruKelasNama,
                    nipGuru: guruKelasNip,
                    tempatTanggal,
                    rows: stats.rows.map((r) => ({
                      no: r.no,
                      namaMapel: r.namaMapel,
                      kkm: r.kkm,
                      sasAvg: r.sasAvg,
                      sasMax: r.sasMax,
                      sasMin: r.sasMin,
                      raportAvg: r.raportAvg,
                      raportMax: r.raportMax,
                      raportMin: r.raportMin,
                      persentaseKet: r.persentaseKet,
                    })),
                    jumlahRow: jumlahRowArr,
                    rataRow: rataRowArr,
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
                title="Cetak langsung atau pilih Save as PDF"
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
          <label htmlFor="ts-kelas">Kelas</label>
          <select
            id="ts-kelas"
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

        <div className="field" style={{ minWidth: '160px' }}>
          <label htmlFor="ts-sem">Semester</label>
          <select
            id="ts-sem"
            className="select"
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
          >
            <option value={1}>Semester I (Ganjil)</option>
            <option value={2}>Semester II (Genap)</option>
          </select>
        </div>

        <div className="text-muted" style={{ fontSize: 'var(--t-s)', alignSelf: 'end', paddingBottom: '0.35rem' }}>
          Nilai KKM tiap mapel dapat diubah langsung pada kolom KKM dan otomatis tersimpan.
        </div>
      </div>

      {errMsg && <div className="notice is-warn">{errMsg}</div>}

      {bundle && (
        <div className="card rekap-card taraf-card" style={{ display: 'grid', gap: '1rem' }}>
          <div className="taraf-header">
            <strong className="taraf-title">
              TARAF SERAP SEMESTER {romawiSem} TAHUN {tahunPelajaran}
            </strong>
            <div className="taraf-meta">
              <span>KELAS</span>
              <span>: {romawiKelas}{kataKelas ? ` (${kataKelas})` : ''}</span>
              <span>SEMESTER</span>
              <span>: {romawiSem} ({kataSem})</span>
              <span>SEKOLAH</span>
              <span>: {namaSekolah.toUpperCase()}</span>
              <span>KECAMATAN</span>
              <span>: {(sekolahObj.kecamatan || '-').toUpperCase()}</span>
              <span>KABUPATEN</span>
              <span>: {(sekolahObj.kabupaten || '-').toUpperCase()}</span>
            </div>
          </div>

          <div className="table-scroll">
            <table className="ledger-table rekap-table taraf-table">
              <thead>
                <tr>
                  <th rowSpan={2} className="taraf-th-no">No</th>
                  <th rowSpan={2} className="col-sticky-name">Nama Pelajaran</th>
                  <th rowSpan={2} className="taraf-th-kkm">KKM</th>
                  <th colSpan={3}>SAS</th>
                  <th colSpan={3}>Nilai Raport</th>
                  <th rowSpan={2} className="taraf-th-pct">Persentase Ket</th>
                </tr>
                <tr className="sub-head">
                  <th>Rata-Rata</th>
                  <th>Tertinggi</th>
                  <th>Terendah</th>
                  <th>Rata-Rata</th>
                  <th>Tertinggi</th>
                  <th>Terendah</th>
                </tr>
              </thead>
              <tbody>
                {stats.rows.map((r) => {
                  const editable = canEditMapelKkm(r.kode);
                  return (
                    <tr key={r.kode}>
                      <td className="tabular" style={{ textAlign: 'center' }}>{r.no}</td>
                      <td className="col-sticky-name">{r.namaMapel}</td>
                      <td className="tabular" style={{ textAlign: 'center' }}>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          aria-label={`KKM ${r.namaMapel}`}
                          className="score-input taraf-kkm-input no-print"
                          value={r.kkm}
                          disabled={!editable}
                          onChange={(e) => handleKkmChange(r.kode, e.target.value)}
                        />
                        <span className="taraf-print-kkm">{r.kkm}</span>
                      </td>
                      <td className="tabular" style={{ textAlign: 'center' }}>{r.sasAvg}</td>
                      <td className="tabular" style={{ textAlign: 'center' }}>{r.sasMax}</td>
                      <td className="tabular" style={{ textAlign: 'center' }}>{r.sasMin}</td>
                      <td className="tabular" style={{ textAlign: 'center', fontWeight: 600 }}>{r.raportAvg}</td>
                      <td className="tabular" style={{ textAlign: 'center' }}>{r.raportMax}</td>
                      <td className="tabular" style={{ textAlign: 'center' }}>{r.raportMin}</td>
                      <td
                        className="tabular"
                        style={{ textAlign: 'center', fontWeight: 700, color: r.pctNum !== null ? 'var(--c-accent)' : undefined }}
                        title={r.assessedCount ? `${r.passedCount} dari ${r.assessedCount} siswa tuntas (Nilai Raport >= ${r.kkm})` : 'Belum ada nilai raport'}
                      >
                        {r.persentaseKet}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="taraf-summary-row">
                  <td />
                  <td className="col-sticky-name">Jumlah</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.jumlah.kkm}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.hasSas ? formatOneDec(stats.jumlah.sasAvg) : '-'}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.hasSas ? stats.jumlah.sasMax : '-'}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.hasSas ? stats.jumlah.sasMin : '-'}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.hasRaport ? formatOneDec(stats.jumlah.raportAvg) : '-'}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.hasRaport ? stats.jumlah.raportMax : '-'}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.hasRaport ? stats.jumlah.raportMin : '-'}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>-</td>
                </tr>
                <tr className="taraf-summary-row">
                  <td />
                  <td className="col-sticky-name">Rata-Rata</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.rata.kkm}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.rata.sasAvg}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.rata.sasMax}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.rata.sasMin}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.rata.raportAvg}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.rata.raportMax}</td>
                  <td className="tabular" style={{ textAlign: 'center' }}>{stats.rata.raportMin}</td>
                  <td className="tabular" style={{ textAlign: 'center', fontWeight: 700, color: 'var(--c-accent)' }}>
                    {stats.rata.persentaseKet}
                  </td>
                </tr>
              </tfoot>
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
