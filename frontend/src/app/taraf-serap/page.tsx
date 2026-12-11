import type { Metadata } from 'next';
import { TarafSerapClient } from '@/components/TarafSerapClient';

export const metadata: Metadata = {
  title: 'Taraf Serap',
  description: 'Laporan Taraf Serap nilai SAS, Nilai Raport (Rata-Rata, Tertinggi, Terendah), KKM, dan Persentase Ketuntasan per kelas.',
};

export default function TarafSerapPage() {
  return <TarafSerapClient />;
}
