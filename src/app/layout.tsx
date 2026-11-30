import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SUPPLYGUARD",
  description: "Voice-first supplier delay warnings for small manufacturers (prototype)",
  icons: { apple: "/pwa/icon-180.png" },
  appleWebApp: { capable: true, title: "SupplyGuard" },
};
export const viewport: Viewport = { themeColor: "#153d38" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
