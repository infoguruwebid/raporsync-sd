import type { Metadata } from 'next';
import { HasilClient } from '@/components/HasilClient';

export const metadata: Metadata = {
  title: 'HASIL Raport & Format e-Rapor',
  description: 'Output nilai raport siswa, dropdown ketercapaian TP (T/R), leger lintas mapel, dan ekspor Excel format e-Rapor.',
};

export default function HasilPage() {
  return <HasilClient />;
}
