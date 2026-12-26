import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Bundle seed data read via fs at runtime (Vercel demo seeding to /tmp & SEO pages)
  outputFileTracingIncludes: {
    '/api/**/*': [
      './arena/**/*',
      './roster/**/*',
      './config/**/*',
      './prompts/**/*',
      './community-roster/**/*',
      './community-twins/**/*',
      './workspaces/**/*',
    ],
    '/': ['./arena/**/*', './roster/**/*', './config/**/*', './prompts/**/*', './community-twins/**/*'],
    '/twins/**/*': ['./roster/**/*', './community-twins/**/*', './arena/**/*'],
    '/arena/**/*': ['./arena/**/*'],
    '/sitemap.xml': ['./roster/**/*', './community-twins/**/*', './arena/**/*'],
  },
};

export default nextConfig;
