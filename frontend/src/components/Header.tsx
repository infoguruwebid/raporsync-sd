'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getGasUrl, getStoredSession, setStoredSession, type AuthSession } from '@/lib/api';
import { site } from '@/data/site';
import { IconBarChart, IconBook, IconCalendar, IconCheckSquare, IconEdit, IconGrid, IconLock, IconMenu, IconSettings, IconTable, IconTrophy } from './Icons';

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [gasConnected, setGasConnected] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSession(getStoredSession());
      setGasConnected(Boolean(getGasUrl()));
    };
    sync();
    window.addEventListener('raporsync-auth-change', sync);
    return () => window.removeEventListener('raporsync-auth-change', sync);
  }, [pathname]);

  const handleLogout = () => {
    setStoredSession(null);
    setMenuOpen(false);
    window.dispatchEvent(new Event('raporsync-auth-change'));
    router.push('/');
  };

  const navItems = [
    { href: '/', label: 'Dashboard', icon: <IconGrid size={16} /> },
    { href: '/input/', label: 'Input Nilai', icon: <IconEdit size={16} /> },
    { href: '/hasil/', label: 'HASIL', icon: <IconCheckSquare size={16} /> },
    { href: '/rekap/', label: 'Rekap Nilai', icon: <IconTable size={16} /> },
    { href: '/taraf-serap/', label: 'Taraf Serap', icon: <IconBarChart size={16} /> },
    { href: '/kehadiran/', label: 'Kehadiran', icon: <IconCalendar size={16} /> },
    { href: '/juara/', label: 'Juara', icon: <IconTrophy size={16} /> },
    { href: '/setting/', label: 'Setting', icon: <IconSettings size={16} /> },
  ];

  const isCurrent = (href: string) => {
    if (href === '/') return pathname === '/' || pathname === '';
    return pathname.startsWith(href.replace(/\/$/, ''));
  };

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link href="/" className="brand" aria-label={`${site.name} Beranda`}>
          <span className="brand__mark" aria-hidden="true">
            <IconBook size={17} />
          </span>
          <span className="brand__text">
            <strong>{session?.sekolah?.namaSekolah || site.name}</strong>
            <span className="brand__sub">
              <span className={`status-dot ${gasConnected ? 'is-ok' : ''}`} data-idle-beacon />
              {session ? `${session.user.namaTampilan}` : 'Leger & e-Rapor Digital'}
            </span>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Navigasi Utama">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="nav-link draw"
              aria-current={isCurrent(item.href) ? 'page' : undefined}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="btn-outline overflow-trigger"
            aria-expanded={menuOpen}
            aria-controls="header-overflow-menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <IconMenu size={16} />
            <span>Lainnya</span>
          </button>

          {menuOpen && (
            <div id="header-overflow-menu" className="overflow-drawer" role="region" aria-label="Menu Tambahan">
              <div className="overflow-drawer__meta">
                <span className="mono-label">STATUS SESI</span>
                <strong>{session ? `${session.user.namaTampilan} (${session.user.namaGuru})` : 'Belum Login'}</strong>
                <span className="text-muted">
                  API Spreadsheet: {gasConnected ? 'Terhubung' : 'Belum Diatur'}
                </span>
              </div>
              <div className="overflow-drawer__links">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="overflow-item mobile-only-nav"
                    onClick={() => setMenuOpen(false)}
                    aria-current={isCurrent(item.href) ? 'page' : undefined}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                ))}
                <Link href="/panduan/" className="overflow-item" onClick={() => setMenuOpen(false)}>
                  <IconBook size={16} />
                  <span>Panduan Deploy & API Spreadsheet</span>
                </Link>
                {session && (
                  <button type="button" className="overflow-item is-danger" onClick={handleLogout}>
                    <IconLock size={16} />
                    <span>Keluar / Ganti Guru</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
