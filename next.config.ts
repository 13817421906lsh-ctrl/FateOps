import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Bundle seed data read via fs at runtime (Vercel demo seeding to /tmp)
  outputFileTracingIncludes: {
    '/api/**/*': ['./arena/**/*', './roster/**/*', './config/**/*', './prompts/**/*', './community-roster/**/*', './workspaces/**/*'],
    '/': ['./arena/**/*', './roster/**/*', './config/**/*', './prompts/**/*'],
  },
};

export default nextConfig;
