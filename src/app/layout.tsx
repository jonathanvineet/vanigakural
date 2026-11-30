import type { Metadata, Viewport } from "next";
import "./globals.css";
import { THEME_BOOT_SCRIPT } from "@/ui/theme";

export const metadata: Metadata = {
  title: "SUPPLYGUARD",
  description: "Voice-first supplier delay warnings for small manufacturers (prototype)",
  icons: { apple: "/pwa/icon-180.png" },
  appleWebApp: { capable: true, title: "SupplyGuard" },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffeb" },
    { media: "(prefers-color-scheme: dark)", color: "#161615" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // data-theme is set by the boot script before paint, so React must not complain about it.
    <html lang="en" data-theme="system" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
