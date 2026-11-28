import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PROOFLY — Cross-Model Evidence & Contradiction Auditor",
  description: "Don't just trust AI. See why it deserves your trust.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#07090f] text-slate-200 antialiased selection:bg-blue-500/30 selection:text-blue-100">
        {children}
      </body>
    </html>
  );
}
