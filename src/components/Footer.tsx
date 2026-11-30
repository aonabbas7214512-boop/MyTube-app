import Link from "next/link";

export function Footer() {
  return (
    <footer className="w-full border-t border-zinc-800/60 bg-[#0a0a0c]/80 backdrop-blur-md py-4 px-6 text-xs text-zinc-500">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="font-mono">
          © {new Date().getFullYear()} <span className="text-zinc-300 font-semibold">MyTube</span> — Distraction-Free Split Workspace
        </p>
        
        <div className="flex items-center gap-5">
          <Link href="/privacy" className="hover:text-[#00E5FF] transition-colors">
            Privacy Policy
          </Link>
          <span className="text-zinc-700">•</span>
          <Link href="/terms" className="hover:text-[#00E5FF] transition-colors">
            Terms & Disclaimer
          </Link>
          <span className="text-zinc-700">•</span>
          <span className="inline-flex items-center gap-1.5 text-zinc-400 font-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]" />
            v1.0
          </span>
        </div>
      </div>
    </footer>
  );
}