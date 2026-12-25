import type { Metadata } from 'next';
import './globals.css';
import { IS_VERCEL_DEMO } from '@/lib/data-root';

export const metadata: Metadata = {
  title: 'FateOps — 赛博人事调度台',
  description: '盲盒招人，不行就裁，赢家升星。Personality-Driven Multi-Agent Orchestration Console (App-Bridge + BYOK).',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="min-h-screen bg-[#0B0F17] text-slate-100 antialiased overflow-hidden selection:bg-amber-500/30 selection:text-amber-100">
        {IS_VERCEL_DEMO && (<div style={{background:'#78350f',color:'#fde68a',textAlign:'center',fontSize:12,padding:'4px 8px'}}>在线临时演示模式：数据保存在临时空间，实例回收后重置</div>)}
        {children}
      </body>
    </html>
  );
}
