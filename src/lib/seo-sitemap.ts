import type { MetadataRoute } from 'next';
import { listAgentTwins } from './agent-twins';
import { getSiteBaseUrl } from './site-url';

export interface BuildSitemapOptions {
  baseUrl?: string;
  twinsRootDir?: string;
  communityTwinsDir?: string;
}

export function buildSitemapEntries(options: BuildSitemapOptions = {}): MetadataRoute.Sitemap {
  const base = (options.baseUrl ?? getSiteBaseUrl()).replace(/\/+$/, '');
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${base}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
  ];

  const publicTwins = listAgentTwins(
    { includePrivate: false },
    {
      twinsRootDir: options.twinsRootDir,
      communityTwinsDir: options.communityTwinsDir,
      sanitizePublic: true,
    }
  );

  for (const twin of publicTwins) {
    const parsedDate = Date.parse(twin.updatedAt);
    entries.push({
      url: `${base}/twins/${encodeURIComponent(twin.id)}`,
      lastModified: Number.isFinite(parsedDate) ? new Date(parsedDate) : now,
      changeFrequency: 'weekly',
      priority: twin.twinOrigin === 'community_pr' ? 0.9 : 0.75,
    });
  }

  return entries;
}
