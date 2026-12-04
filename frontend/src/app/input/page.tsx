import type { Metadata } from 'next';
import { InputClient } from '@/components/InputClient';

export const metadata: Metadata = {
  title: 'Input Nilai Harian, STS & SAS',
  description: 'Pengolahan nilai harian per TP, STS, SAS, dan perhitungan otomatis Nilai Raport SD.',
};

export default function InputPage() {
  return <InputClient />;
}
