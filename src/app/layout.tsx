import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { YatraProvider } from '@/lib/store';
import { AppShell } from '@/components/AppShell';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'YatraManager — Group Pilgrimage & Sleeper Bus Allocation',
  description:
    'Manage 5,000+ pilgrims, group heads, senior-first sleeper bus seat allocation with drag-and-drop, dharmashala rooms near the temple, and payments/expenses.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-stone-50 text-stone-900">
        <YatraProvider>
          <AppShell>{children}</AppShell>
        </YatraProvider>
      </body>
    </html>
  );
}
