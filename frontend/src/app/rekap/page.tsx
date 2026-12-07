import type { Metadata } from 'next';
import { RekapClient } from '@/components/RekapClient';

export const metadata: Metadata = {
  title: 'Rekap Nilai Akhir Siswa',
  description: 'Rekapitulasi nilai semua mata pelajaran siswa beserta Jumlah (JML), Capaian Kelas, dan Rata-Rata.',
};

export default function RekapPage() {
  return <RekapClient />;
}
