import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "DataJejak — source and snapshot index",
    template: "%s — DataJejak",
  },
  description:
    "Find official sources and compare saved dataset snapshots without guessing why values changed.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
