import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { SITE } from "@/lib/site";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const siteUrl =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Dispatch | Automate repetitive business work using plain English",
    template: "%s | Dispatch",
  },
  description: SITE.description,
  authors: [{ name: SITE.author.name, url: SITE.author.portfolio }],
  openGraph: {
    type: "website",
    siteName: "Dispatch",
    title: "Dispatch | Automate repetitive business work using plain English",
    description: SITE.description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Dispatch | Automate repetitive business work using plain English",
    description: SITE.description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
