import type { Metadata } from 'next';
import Link from 'next/link';
import { IconArrowRight } from '@/components/Icons';

export const metadata: Metadata = {
  title: 'Panduan Deploy GitHub & Google Apps Script',
  description: 'Langkah lengkap menghubungkan Google Spreadsheet, Google Apps Script Web App, dan deploy otomatis ke GitHub Pages.',
};

export default function PanduanPage() {
  return (
    <section className="container workspace-page" style={{ maxWidth: '920px' }}>
      <div className="page-head">
        <div style={{ display: 'grid', gap: '0.25rem' }}>
          <span className="mono-label">DOKUMENTASI OPERATOR SEKOLAH</span>
          <h1 data-split="lines" data-intro>Panduan Deploy &amp; Koneksi Spreadsheet</h1>
          <p className="text-muted">
            Ikuti 3 tahap singkat berikut untuk menghubungkan aplikasi GitHub Pages ini dengan Google Spreadsheet sekolah Anda.
          </p>
        </div>
      </div>

      <article className="card" style={{ display: 'grid', gap: '1.1rem' }} data-reveal="up">
        <span className="mono-label">TAHAP 01 · GOOGLE SPREADSHEET &amp; APPS SCRIPT</span>
        <h2 style={{ fontSize: 'var(--t-l)', fontWeight: 700 }}>Pasang Backend API (gas/setup.gs &amp; gas/code.gs)</h2>
        <ol style={{ display: 'grid', gap: '0.55rem', paddingLeft: '1.25rem', lineHeight: 1.65 }}>
          <li>Buat Google Spreadsheet baru di Google Drive sekolah Anda.</li>
          <li>Buka menu <strong>Ekstensi &rarr; Apps Script</strong>.</li>
          <li>Salin isi file <code>gas/setup.gs</code> dan <code>gas/code.gs</code> dari repositori GitHub Anda ke editor Apps Script.</li>
          <li>Pilih fungsi <strong><code>setupDatabase</code></strong> di toolbar atas lalu klik <strong>Jalankan (Run)</strong> untuk membuat 8 tab database dan data awal secara otomatis (Safe Migration).</li>
          <li>Klik <strong>Terapkan (Deploy) &rarr; Deployment baru &rarr; Aplikasi web</strong>: pilih <em>Jalankan sebagai: Saya</em> dan <em>Yang memiliki akses: Siapa saja</em>, lalu salin URL <code>.../exec</code>.</li>
        </ol>
      </article>

      <article className="card" style={{ display: 'grid', gap: '1.1rem' }} data-reveal="up">
        <span className="mono-label">TAHAP 02 · DEPLOY OTOMATIS KE GITHUB PAGES</span>
        <h2 style={{ fontSize: 'var(--t-l)', fontWeight: 700 }}>Aktifkan GitHub Actions</h2>
        <ol style={{ display: 'grid', gap: '0.55rem', paddingLeft: '1.25rem', lineHeight: 1.65 }}>
          <li>Push seluruh folder projek ke repositori GitHub Anda (branch <code>main</code>).</li>
          <li>Di GitHub repo, buka <strong>Settings &rarr; Pages &rarr; Source</strong> dan pilih <strong>GitHub Actions</strong>.</li>
          <li>Opsional: tambahkan Repository Variable <code>NEXT_PUBLIC_GAS_URL</code> berisi URL <code>.../exec</code> agar semua guru langsung terhubung tanpa perlu menempel URL manual.</li>
          <li>Setiap push ke <code>main</code> otomatis membangun output statis dan menayangkannya di URL GitHub Pages Anda.</li>
        </ol>
      </article>

      <article className="card" style={{ display: 'grid', gap: '1.1rem' }} data-reveal="up">
        <span className="mono-label">TAHAP 03 · ALUR KERJA GURU KELAS &amp; GURU MAPEL</span>
        <h2 style={{ fontSize: 'var(--t-l)', fontWeight: 700 }}>Sinkronisasi Otomatis PAI &amp; PJOK</h2>
        <p style={{ lineHeight: 1.65 }}>
          Guru Mapel PAI dan PJOK cukup login ke peran masing-masing, memilih Kelas I hingga VI, lalu mengisi nilai Harian, STS, SAS, serta status T/R. Data otomatis tersimpan ke Spreadsheet yang sama dan langsung muncul di menu <strong>HASIL</strong> serta <strong>Leger Kelas</strong> milik Guru Kelas I–VI.
        </p>
        <div>
          <Link href="/" className="btn" data-fill>
            <span className="btn__fill" aria-hidden="true" />
            <span>Kembali ke Gerbang Login</span>
            <IconArrowRight size={16} />
          </Link>
        </div>
      </article>
    </section>
  );
}
