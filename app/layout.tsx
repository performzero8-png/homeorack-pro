import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import InstallAppButton from './components/InstallAppButton';
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#0f172a",
};

export const metadata: Metadata = {
  title: "HomeoRack Pro – Homeopathy Rack, POS & Chamber Manager",
  description:
    "Smart inventory rack locator, POS billing, profit ledger, and patient EMR for homeopathic pharmacies and doctors.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HomeoRack Pro",
  },
  icons: {
    apple: "/api/pwa-icon?size=192",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}

  <InstallAppButton />
        <script
          dangerouslySetInnerHTML={{
            __html: `if ('serviceWorker' in navigator) { window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); }); }`,
          }}
        />
      </body>
    </html>
  );
}