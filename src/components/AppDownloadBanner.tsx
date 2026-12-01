"use client";
import React, { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";

export function AppDownloadBanner() {
  const [closed, setClosed] = useState(false);
  if (closed) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[999999] max-w-[360px] w-full p-4 rounded-2xl border border-[#00E5FF]/40 bg-[#0a0a0c]/95 text-white shadow-2xl backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#00E5FF]/30 bg-[#00E5FF]/10 text-[#00E5FF]">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">Get MyTube Android App</h4>
            <p className="text-xs text-zinc-400">Distraction-Free Focus Mode &amp; fast access</p>
          </div>
        </div>
        <button type="button" onClick={() => setClosed(true)} className="text-zinc-400 hover:text-white p-1">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2">
        <button type="button" onClick={() => setClosed(true)} className="text-xs px-3 py-1.5 text-zinc-400 hover:text-white">
          Not Now
        </button>
        <a
          href="https://github.com/aonabbas7214512-boop/MyTube-app/releases/download/v1.0.1/MyTube.apk"
          download="MyTube.apk"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 bg-[#00E5FF] text-black font-semibold text-xs px-3.5 py-1.5 rounded-lg hover:bg-[#00E5FF]/90 transition-all cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Download APK
        </a>
      </div>
    </div>
  );
}
