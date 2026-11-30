import Link from "next/link";

export const dynamic = "force-static";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#0a0a0c] text-zinc-300 px-6 py-16 max-w-3xl mx-auto font-sans leading-relaxed">
      <Link href="/" className="text-xs font-mono text-[#00E5FF] hover:underline mb-8 inline-block">
        ← Back to Workspace
      </Link>
      
      <h1 className="text-3xl font-bold text-white mb-6">Privacy Policy</h1>
      <p className="text-sm text-zinc-500 mb-8">Last updated: December 2026</p>

      <div className="space-y-6 text-sm">
        <section>
          <h2 className="text-lg font-semibold text-white mb-2">1. Local Storage First</h2>
          <p>
            MyTube stores your written code, workspace preferences, and progress tracking directly on your device using browser local storage. We do not sell or inspect your code snippets.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-2">2. YouTube Content</h2>
          <p>
            Video streams are loaded via official YouTube embedded players. YouTube may collect viewing analytics according to Google’s standard Privacy Policy. MyTube does not harvest or bypass YouTube authentication.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white mb-2">3. Anonymous Telemetry</h2>
          <p>
            We use privacy-friendly analytics (Cloudflare Web Analytics) to observe total visitor counts and page performance without using invasive tracking cookies or personal identifiers.
          </p>
        </section>
      </div>
    </main>
  );
}