import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SUPPLYGUARD",
  description: "Voice-first supplier delay warnings for small manufacturers (prototype)",
};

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
