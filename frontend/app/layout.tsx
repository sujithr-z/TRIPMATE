import type { Metadata } from 'next';
import { Fredoka } from 'next/font/google';
import './globals.css';

const fredoka = Fredoka({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-fredoka',
});

export const metadata: Metadata = {
  title: 'TripMate — Your AI Travel Buddy',
  description:
    'Gamified, cinematic AI travel planning companion with interactive routes, day-by-day plans, and 3D destination exploration.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fredoka.variable}>
      <body suppressHydrationWarning className="h-full w-full overflow-hidden">
        {children}
      </body>
    </html>
  );
}
