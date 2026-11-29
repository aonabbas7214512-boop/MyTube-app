import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppDownloadBanner } from "@/components/AppDownloadBanner";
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
  title: "MyTube — Focused Video Learning",
  description:
    "Watch structured courses without feeds, shorts, or ads across Web Development, AI, Robotics, and Core Programming.",
};

export const viewport: Viewport = {
  themeColor: "#0a0a0c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <head><link rel="icon" href="/logo.png?v=3" type="image/png" /><link rel="apple-touch-icon" href="/logo.png?v=3" /></head>
      <body className="min-h-full bg-[#0a0a0c] text-[#f4f4f6] selection:bg-[#00E5FF]/25 selection:text-[#00E5FF]">
        <MyTubeProvider>{children}</MyTubeProvider>
        <AppDownloadBanner />
      </body>
    </html>
  );
}
