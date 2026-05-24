import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Filer Cloud',
  description: 'Cross-repo knowledge aggregation for supervisory agents.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
