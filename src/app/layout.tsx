import type { Metadata, Viewport } from "next";
import { getAppUrl } from "@/lib/site-url";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: getAppUrl(),
  title: {
    default: "Brokerage Hisab",
    template: "%s | Brokerage Hisab",
  },
  applicationName: "Brokerage Hisab",
  manifest: "/manifest.webmanifest",
  description:
    "Track bag brokery entries, party commissions, and brokerage summaries.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1e5b53",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-surface font-sans antialiased">
        {children}
        <script dangerouslySetInnerHTML={{ __html: `if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));` }} />
      </body>
    </html>
  );
}
