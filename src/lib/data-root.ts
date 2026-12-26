import fs from 'node:fs';
import path from 'node:path';

// Vercel serverless: code dir is read-only (EROFS). Redirect writable data to /tmp,
// seeding it once per instance from the bundled read-only copies. Local dev unchanged.
const SEED_DIRS = ['roster', 'config', 'arena', 'workspaces', 'community-roster', 'community-twins'];

function resolveDataRoot(): string {
  if (!process.env.VERCEL) return process.cwd();
  const root = '/tmp/fateops-data';
  try {
    if (!fs.existsSync(path.join(root, '.seeded'))) {
      fs.mkdirSync(root, { recursive: true });
      for (const dir of SEED_DIRS) {
        const src = path.join(process.cwd(), dir);
        if (fs.existsSync(src)) fs.cpSync(src, path.join(root, dir), { recursive: true });
      }
      fs.writeFileSync(path.join(root, '.seeded'), new Date().toISOString());
    }
  } catch {
    // Seeding is best-effort; stores create dirs/files on demand.
  }
  return root;
}

export const DATA_ROOT = resolveDataRoot();
export const IS_VERCEL_DEMO = Boolean(process.env.VERCEL);
