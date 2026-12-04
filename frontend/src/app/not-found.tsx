import Link from 'next/link';
import { IconArrowRight } from '@/components/Icons';

export default function NotFound() {
  return (
    <section className="container workspace-page" style={{ minHeight: '60vh', placeContent: 'center' }}>
      <div className="card" style={{ maxWidth: '580px', display: 'grid', gap: '1rem', padding: '2rem' }}>
        <span className="mono-label">LEMBAR NILAI 404</span>
        <h1 style={{ fontSize: 'var(--t-xl)', fontWeight: 700, lineHeight: 1.05 }}>
          Halaman Lembar Nilai Tidak Ditemukan
        </h1>
        <p className="text-muted">
          Alamat lembar yang Anda buka tidak tersedia di arsip buku induk ini. Silakan kembali ke Beranda untuk memilih peran guru atau membuka menu penilaian.
        </p>
        <div>
          <Link href="/" className="btn" data-fill>
            <span className="btn__fill" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
            <IconArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
