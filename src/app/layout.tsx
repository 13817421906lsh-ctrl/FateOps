import type { Metadata } from 'next';
import './globals.css';
import { IS_VERCEL_DEMO } from '@/lib/data-root';
import { getSiteBaseUrl } from '@/lib/site-url';

const siteUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'FateOps — Bilingual AI Employee Routing Marketplace',
  description:
    'One mind has limits. Exchange AI digital twins built from real human experience — Open-Core routing marketplace with protected .fatepkg cores, dynamic personas, and OpenAI/SSE lease gateway.',
  openGraph: {
    title: 'FateOps — Bilingual AI Employee Routing Marketplace',
    description:
      'One mind has limits. Exchange AI digital twins built from real human experience — and unlock infinite inspiration.',
    url: siteUrl,
    siteName: 'FateOps',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="min-h-screen bg-[#0B0F17] text-slate-100 antialiased overflow-hidden selection:bg-amber-500/30 selection:text-amber-100">
        {IS_VERCEL_DEMO && (
          <div style={{ background: '#78350f', color: '#fde68a', textAlign: 'center', fontSize: 12, padding: '4px 8px' }}>
            在线临时演示模式：内置角色为框架示例模板，数据保存在临时空间，实例回收后重置
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
