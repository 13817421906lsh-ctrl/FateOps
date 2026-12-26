import type { MetadataRoute } from 'next';
import { getSiteBaseUrl } from '@/lib/site-url';

export default function robots(): MetadataRoute.Robots {
  const base = getSiteBaseUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/twins/', '/arena/', '/api/badge/'],
        disallow: ['/api/twins/', '/api/v1/', '/api/tasks/', '/api/providers/'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
