import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ETA Lead Qualifier",
  description: "Score, verify, deduplicate, and export acquisition-ready local business leads."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
