import type { Metadata } from "next";
import { Header } from "@/components/Header";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "QoreGauntlet · Contract security", template: "%s · QoreGauntlet" },
  description: "Q-Day attack simulator for QoreChain dApps. Compare measured campaign outcomes and verify recorded verdicts.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('qg-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}" }} />
      </head>
      <body className="min-h-screen bg-paper font-sans text-ink flex flex-col">
        <a href="#main" className="skip-link qg-button">Skip to content</a>
        <Header />
        <main id="main" tabIndex={-1} className="flex-1">{children}</main>
        <footer className="mt-16 border-t border-line">
          <div className="shell flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-5 text-[.8125rem] text-ink-2">
            <p><strong className="text-ink">QoreGauntlet</strong><span className="mx-2 text-ink-3" aria-hidden>·</span>Testnet and local only. No mainnet.</p>
            <a href="https://github.com/arinze116/qoregauntlet" className="u-draw inline-flex min-h-11 items-center font-medium text-ink">View source on GitHub</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
