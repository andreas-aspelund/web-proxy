import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SurfProxy",
  description: "A browser-like web proxy"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="no"><body>{children}</body></html>;
}
