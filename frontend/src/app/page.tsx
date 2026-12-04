import type { Metadata } from 'next';
import { DashboardClient } from '@/components/DashboardClient';

export const metadata: Metadata = {
  title: 'Dashboard & Login Guru',
  description: 'Gerbang login Guru Kelas I–VI, Guru Mapel PAI, PJOK, dan Admin RaporSync SD terhubung Google Spreadsheet.',
};

export default function HomePage() {
  return <DashboardClient />;
}
