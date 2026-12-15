import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PT Global Expor Indonesia | Enterprise Trading & Export-Import ERP",
  description:
    "Centralized internal business management platform for PT Global Expor Indonesia covering international trading, undername export/import, brokerage, sourcing, logistics, and finance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-[#F5F7FA] text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
