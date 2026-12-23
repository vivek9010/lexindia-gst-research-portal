import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LexIndia | Legal Research Workspace",
  description: "A document-first Indian legal research demo."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
