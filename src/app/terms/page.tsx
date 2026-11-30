import Link from "next/link";

export const dynamic = "force-static";

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#0a0a0c] text-zinc-300 px-6 py-16 max-w-3xl mx-auto font-sans leading-relaxed">
      <Link href="/" className="text-xs font-mono text-[#00E5FF] hover:underline mb-8 inline-block">
        ← Back to Workspace
      </Link>
      
      <h1 className="text-3xl font-bold text-white mb-6">Terms of Service & Disclaimer</h1>
      <p className="text-sm text-zinc-500 mb-8">Last updated: December 2026</p>

      <div className="space-y-6 text-sm">
        <section>
          <h2 className="text-lg font-semibold text-white mb-2">1. Educational Sandbox</h2>
          <p>
            MyTube is an educational tool designed for side-by-side programming practice. Any code executed inside the sandbox environment is run at the user&apos;s own discretion.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-2">2. Third-Party Content</h2>
          <p>
            All video tutorials embedded within MyTube are the intellectual property of their respective YouTube creators. MyTube is not affiliated with, endorsed by, or sponsored by YouTube or Google LLC.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-2">3. Acceptable Use</h2>
          <p>
            Users agree not to utilize the code execution sandbox for malicious scripting, automated spam, or unauthorized network scanning.
          </p>
        </section>
      </div>
    </main>
  );
}