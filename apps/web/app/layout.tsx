import type { Metadata } from "next";
import { Space_Grotesk, IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "QoreGauntlet — a Q-Day attack simulator for QoreChain dApps",
  description:
    "Hand QoreGauntlet your testnet contract and a stolen classical key — its attacker tries every way to drain it, and you get a verified report of every classical-only hole, plus the code that fixes it.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable}`}>
      <body>
        <header className="site">
          <div className="wrap">
            <Link href="/" className="wordmark">
              <span>QORE</span>GAUNTLET
            </Link>
            <nav className="main">
              <Link href="/targets/new">Targets</Link>
              <Link href="/leaderboard">Leaderboard</Link>
              <Link href="/fix-kit">Fix Kit</Link>
              <Link href="/methodology">Methodology</Link>
              <Link href="/targets/new" className="cta">
                New target
              </Link>
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="site">
          <div className="wrap">
            QoreGauntlet — a Q-Day attack simulator for QoreChain dApps. Testnet and local testing only; no
            mainnet code path exists. Local campaigns are labelled LOCAL ANVIL and are not testnet results.
          </div>
        </footer>
      </body>
    </html>
  );
}
