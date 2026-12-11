import React from 'react';
import Link from 'next/link';
import { site } from '@/data/site';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div style={{ display: 'grid', gap: '0.35rem' }}>
          <span className="mono-label">ARSIP PENGOLAHAN NILAI RAPORT</span>
          <strong style={{ fontSize: 'var(--t-l)', letterSpacing: '-0.02em' }}>{site.name}</strong>
          <p className="text-muted">
            Terintegrasi Google Apps Script &amp; Google Spreadsheet · Sinkronisasi Lintas Kelas PAI &amp; PJOK ·{' '}
            <span>
              created by{' '}
              <a
                href="https://wa.me/6289514437612"
                target="_blank"
                rel="noopener noreferrer"
                className="link"
                style={{ fontWeight: 600, color: 'var(--c-fg)' }}
              >
                UbayLabs
              </a>
            </span>
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'center', fontSize: 'var(--t-s)' }}>
          <Link href="/" className="link">Dashboard</Link>
          <Link href="/input/" className="link">Input Nilai</Link>
          <Link href="/hasil/" className="link">HASIL e-Rapor</Link>
          <Link href="/rekap/" className="link">Rekap Nilai</Link>
          <Link href="/taraf-serap/" className="link">Taraf Serap</Link>
          <Link href="/kehadiran/" className="link">Kehadiran</Link>
          <Link href="/juara/" className="link">Juara Kelas</Link>
          <Link href="/setting/" className="link">Setting</Link>
          <Link href="/panduan/" className="link">Panduan Deploy</Link>
        </div>
      </div>
    </footer>
  );
}
