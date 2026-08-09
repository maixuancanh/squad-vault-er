import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'SquadVault ER · Real-Time Co-Trading War Room & TEE Vault',
  description:
    'Verified Solana devnet co-trading war room powered by MagicBlock Ephemeral Rollups, Private ER, and TEE attestation.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=DM+Mono:wght@400;500&family=DM+Sans:ital,wght@0,400;0,500;0,700;1,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-black text-white antialiased selection:bg-white selection:text-black">
        {/* Ambient Grid Lines & Cursor Spotlight */}
        <div className="grid-lines" aria-hidden="true" />
        <div className="spotlight" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
