import type { Metadata } from 'next';
import { JuaraClient } from '@/components/JuaraClient';

export const metadata: Metadata = {
  title: 'Juara Kelas (Ranking 1–3)',
  description: 'Daftar peringkat juara kelas 1 sampai 3 berdasarkan total nilai dan rata-rata raport seluruh mata pelajaran.',
};

export default function JuaraPage() {
  return <JuaraClient />;
}
