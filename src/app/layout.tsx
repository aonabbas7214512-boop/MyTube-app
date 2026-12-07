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
    default: "MyTube — Split-Screen Coding Workspace & Tutorial Player",
    template: "%s | MyTube",
  },
  description:
    "Watch YouTube programming tutorials and execute code in an integrated focus-mode workspace. Instant 8-language compiler, built-in snippets, and zero-scroll developer UI.",
  keywords: [
    "split screen youtube code editor",
    "watch youtube tutorial and code same screen",
    "focus mode coding workspace",
    "clean split screen IDE",
    "youtube tutorial split view",
    "in-browser code runner python js cpp",
    "mobile coding snippets android",
    "zero-scroll online ide",
    "web development tutorial workspace",
    "mytube devtool",
  ],
  authors: [{ name: "MyTube" }],
  creator: "MyTube",
  publisher: "MyTube",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "S9JLHtEsROgWQnw6E3IgyCxF3tmB_kdsp2oC2nlhNnY",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://mytub.me",
    siteName: "MyTube",
    title: "MyTube — Split-Screen Coding Workspace & Tutorial Player",
    description:
      "Run Python, JavaScript, C++, PHP, and more with instant snippets alongside your tutorial in a distraction-free, zero-scroll interface.",
    images: [
      {
        url: "/logo.png",
        width: 1200,
        height: 630,
        alt: "MyTube Split Screen Coding Workspace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MyTube — Split-Screen Coding Workspace & Tutorial Player",
    description:
      "Run Python, JavaScript, C++, PHP, and more with instant snippets alongside your tutorial in a distraction-free, zero-scroll interface.",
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
  userScalable: false,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "MyTube",
  url: "https://mytub.me",
  description:
    "Zero-scroll split-screen workspace to watch YouTube programming tutorials and execute code in 8 languages simultaneously with built-in snippets.",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "All",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  featureList: [
    "Zero-scroll 50/50 split workspace for video and editor",
    "8 language runtimes: JavaScript, TypeScript, Python, PHP, C++, Java, Go, Rust",
    "Fast client-side Web Worker execution for JavaScript",
    "Quick-chip code snippet toolbar and auto-closing bracket engine",
    "Distraction-free integrated learning layout",
    "Local-first code persistence per language",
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
        {/* Google Analytics 4 */}
        <Script
          strategy="afterInteractive"
          src="https://www.googletagmanager.com/gtag/js?id=G-N3ZP9E4X6J"
        />
        <Script
          id="google-analytics"
          strategy="afterInteractive"
        >
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-N3ZP9E4X6J', {
              page_path: window.location.pathname,
            });
          `}
        </Script>
      </head>
      <body className="h-full overflow-hidden flex flex-col bg-[#0a0a0c] text-[#f4f4f6] selection:bg-[#00E5FF]/25 selection:text-[#00E5FF]">
        <MyTubeProvider>
          <div className="flex-1 flex flex-col h-full overflow-hidden">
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