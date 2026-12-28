import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'KT-Learning — Học Python trực quan 2.5D',
  description: 'Nền tảng học và thực hành lập trình Python từng bước với sân khấu 2.5D Isometric.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" data-theme="light">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
