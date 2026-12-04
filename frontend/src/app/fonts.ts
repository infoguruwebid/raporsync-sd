import localFont from 'next/font/local';

export const display = localFont({
  src: [
    { path: '../fonts/schibsted-grotesk-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/schibsted-grotesk-500-normal.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/schibsted-grotesk-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/schibsted-grotesk-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-display',
  display: 'swap',
});

export const mono = localFont({
  src: [
    { path: '../fonts/jetbrains-mono-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/jetbrains-mono-500-normal.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/jetbrains-mono-600-normal.woff2', weight: '600', style: 'normal' },
  ],
  variable: '--font-mono',
  display: 'swap',
});
