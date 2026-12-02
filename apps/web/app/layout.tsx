import type { Metadata } from "next";
import { Archivo, Fraunces, Spline_Sans_Mono } from "next/font/google";
import { IndexRail } from "@/components/IndexRail";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  style: ["normal", "italic"],
});
const sans = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
const mono = Spline_Sans_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-spline-mono",
});

export const metadata: Metadata = {
  title: "QoreGauntlet — a Q-Day attack simulator for QoreChain dApps",
  description:
    "Hand QoreGauntlet your testnet contract and a stolen classical key — its attacker tries every way to drain it, and you get a verified report of every classical-only hole, plus the code that fixes it.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('qg-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}",
          }}
        />
      </head>
      <body className="bg-paper font-sans text-ink">
        <div className="lg:flex">
          <IndexRail />
          <div className="min-w-0 flex-1">
            <main className="mx-auto w-full max-w-[68rem] px-5 pb-16 pt-8 md:px-10 lg:px-12 lg:pt-12">
              {children}
            </main>
            <footer className="mx-auto w-full max-w-[68rem] px-5 pb-12 md:px-10 lg:px-12">
              <div className="border-t-2 border-line-strong pt-5 text-[0.8125rem] leading-relaxed text-ink-3">
                QoreGauntlet — a Q-Day attack simulator for QoreChain dApps. Testnet and local testing only;
                no mainnet code path exists. Local campaigns are labelled LOCAL ANVIL wherever their numbers
                appear and are never presented as testnet results. Source, deployment record and claim
                ledger:{" "}
                <a
                  href="https://github.com/arinze116/qoregauntlet"
                  target="_blank"
                  rel="noreferrer"
                  className="u-draw font-medium text-ink-2"
                >
                  github.com/arinze116/qoregauntlet
                </a>
                .
              </div>
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}
