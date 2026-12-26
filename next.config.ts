import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Bundle seed data read via fs at runtime (Vercel demo seeding to /tmp & SEO pages)
  outputFileTracingIncludes: {
    '/api/**/*': [
      './roster/**/*',
      './config/**/*',
      './community-twins/**/*',
    ],
    '/': ['./roster/**/*', './config/**/*', './community-twins/**/*'],
    '/twins/**/*': ['./roster/**/*', './community-twins/**/*'],
    '/sitemap.xml': ['./roster/**/*', './community-twins/**/*'],
  },
};

export default nextConfig;
