import type { MetadataRoute } from 'next';
import { site } from '@/data/site';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/input/', '/hasil/', '/rekap/', '/taraf-serap/', '/kehadiran/', '/juara/', '/setting/', '/panduan/'].map((path) => ({
    url: `${site.url}${path}`,
  }));
}
