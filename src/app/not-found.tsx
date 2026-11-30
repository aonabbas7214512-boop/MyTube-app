import Link from "next/link";

export const dynamic = "force-static";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[#0a0a0c] text-white px-4 text-center">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#00E5FF]/30 bg-[#00E5FF]/10 text-[#00E5FF] text-xs font-mono uppercase tracking-wider mb-6">
        404 — Route Missing
      </div>
      
      <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-4">
        Logic Break <span className="text-[#00E5FF]">Detected</span>
      </h1>
      
      <p className="text-zinc-400 max-w-md text-sm md:text-base mb-8">
        The workspace or tutorial route you tried to access does not exist or has been shifted.
      </p>

      <Link
        href="/"
        className="px-6 py-3 rounded-lg bg-[#00E5FF] text-black font-semibold text-sm hover:bg-[#00c8e0] transition-colors shadow-[0_0_20px_rgba(0,229,255,0.35)]"
      >
        Return to Workspace
      </Link>
    </main>
  );
}