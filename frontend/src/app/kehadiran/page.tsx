import type { Metadata } from 'next';
import { KehadiranClient } from '@/components/KehadiranClient';

export const metadata: Metadata = {
  title: 'Kehadiran Siswa (Sakit, Ijin & Tanpa Keterangan)',
  description: 'Rekap jumlah ketidakhadiran siswa (Sakit, Ijin, Tanpa Keterangan) per kelas dan semester.',
};

export default function KehadiranPage() {
  return <KehadiranClient />;
}
