import type { Metadata, Viewport } from "next";
import React from "react";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { AppDownloadBanner } from "@/components/AppDownloadBanner";
import { Footer } from "@/components/Footer";
import { MyTubeProvider } from "@/context/MyTubeProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://mytub.me"),
  title: {
    default: "MyTube — Watch YouTube & Code on the Same Screen (No Ads)",
    template: "%s | MyTube",
  },
  description:
    "Distraction-free learning: Watch any YouTube tutorial and practice coding in every language simultaneously on one screen. Built-in Android code editor, progress tracking, and zero ads.",
  keywords: [
    "watch youtube and code same screen",
    "mobile code editor android",
    "ad-free youtube coding tutorial",
    "practice coding online while watching video",
    "learn web dev ai python split screen",
    "progress tracking coding workspace",
    "mytube app",
  ],
  authors: [{ name: "MyTube" }],
  creator: "MyTube",
  publisher: "MyTube",
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "S9JLHtEsROgWQnw6E3IgyCxF3tmB_kdsp2oC2nlhNnY",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://mytub.me",
    siteName: "MyTube",
    title: "MyTube — Watch YouTube & Code on the Same Screen",
    description:
      "Practice coding in every language directly beneath YouTube tutorials. Zero ads, Android mobile editor, and full tech progress tracking.",
    images: [
      {
        url: "/logo.png",
        width: 1200,
        height: 630,
        alt: "MyTube Split Screen Learning & Code Editor",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MyTube — Watch YouTube & Code on the Same Screen",
    description:
      "No ads, split screen coding for every language, and built-in progress tracking for developers.",
    images: ["/logo.png"],
  },
  icons: {
    icon: "/logo.png?v=3",
    apple: "/logo.png?v=3",
  },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#0a0a0c",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "MyTube",
  url: "https://mytub.me",
  description:
    "Distraction-free learning workspace to watch YouTube programming tutorials and practice coding simultaneously on one screen.",
  applicationCategory: "EducationalApplication",
  operatingSystem: "All",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  featureList: [
    "Split screen YouTube video player and code editor",
    "In-browser multi-language code execution",
    "Mobile-first Android code editor",
    "Zero ad interruptions",
    "Progress tracking across tech roadmaps",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#0a0a0c] text-[#f4f4f6] selection:bg-[#00E5FF]/25 selection:text-[#00E5FF]">
        <MyTubeProvider>
          <div className="flex-1 flex flex-col">
            {children}
          </div>
        </MyTubeProvider>
        <AppDownloadBanner />
        <Footer />

        {/* Cloudflare Web Analytics */}
        <Script
          src="https://static.cloudflareinsights.com/beacon.min.js"
          strategy="afterInteractive"
          data-cf-beacon='{"token": "3dc25d9656494f6fa83aed023f1653d3"}'
        />
      </body>
    </html>
  );
}