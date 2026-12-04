import type { Metadata } from 'next';
import { SettingClient } from '@/components/SettingClient';

export const metadata: Metadata = {
  title: 'Setting TP, Data Siswa & Sekolah',
  description: 'Pengaturan Tujuan Pembelajaran (manual dan impor masal), biodata lengkap siswa, KKTP, serta PIN login guru.',
};

export default function SettingPage() {
  return <SettingClient />;
}
