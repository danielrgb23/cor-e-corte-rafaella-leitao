import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";

const hanken = localFont({ src: "./fonts/hanken-grotesk.woff2", weight: "100 900", variable: "--font-hanken", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Comissões · Rafaella.Leitão", template: "%s · Rafaella.Leitão" },
  description: "Lançamento de serviços e controle de comissões do salão Rafaella.Leitão.",
  applicationName: "Rafaella.Leitão Comissões",
  robots: { index: false, follow: false },
  icons: { icon: [{ url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" }], apple: "/brand/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Comissões", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#1d1a17" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={hanken.variable}>
      <body>
        {children}
        <Toaster position="top-center" toastOptions={{ style: { fontFamily: "var(--font)", fontSize: "1rem" } }} />
      </body>
    </html>
  );
}
