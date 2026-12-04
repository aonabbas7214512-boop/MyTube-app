import type { TrackId } from "@/types/mytube";
import {
  executeRemoteWithRace,
  type EngineRemoteLanguage,
} from "@/lib/executionEngine";
import { stripTypeScriptTypes } from "@/lib/tsStripper";
import { SANITIZED_MESSAGES } from "@/lib/utils/formatError";

export type CodeLanguage =
  | "web"
  | "javascript"
  | "typescript"
  | "python"
  | "cpp"
  | "php";

export type RemoteCodeLanguage =
  | "python"
  | "cpp"
  | "php"
  | "java"
  | "go"
  | "rust";

export type WorkspaceExecutionLanguage =
  | "web"
  | "javascript"
  | "typescript"
  | RemoteCodeLanguage;

export interface LanguageConfig {
  id: CodeLanguage;
  label: string;
  shortLabel: string;
  runsLocally: boolean;
  starterCode: string;
}

export interface CodeExecutionResult {
  stdout: string;
  stderr: string;
  durationMs: number;
  isError: boolean;
  htmlDoc?: string;
}

export const LANGUAGE_CONFIGS: Record<CodeLanguage, LanguageConfig> = {
  web: {
    id: "web",
    label: "HTML / CSS / JS",
    shortLabel: "HTML/CSS/JS",
    runsLocally: true,
    starterCode: `<!DOCTYPE html>
<html lang="en">
<head>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #0f111a;
      color: #f4f4f6;
      font-family: system-ui, sans-serif;
    }
    .card {
      padding: 20px 28px;
      border-radius: 14px;
      border: 1px solid rgba(0, 229, 255, 0.35);
      background: rgba(255, 255, 255, 0.04);
      text-align: center;
    }
    button {
      margin-top: 12px;
      padding: 8px 16px;
      border: none;
      border-radius: 8px;
      background: #00e5ff;
      color: #0a0a0c;
      font-weight: 600;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="card">
    <h2 id="title">Interactive Preview</h2>
    <p id="count">Clicks: 0</p>
    <button id="btn">Click Me</button>
  </div>
  <script>
    let clicks = 0;
    document.getElementById("btn").addEventListener("click", () => {
      clicks += 1;
      document.getElementById("count").textContent = "Clicks: " + clicks;
    });
  </script>
</body>
</html>`,
  },
  javascript: {
    id: "javascript",
    label: "JavaScript",
    shortLabel: "JS",
    runsLocally: true,
    starterCode: `// Practice JavaScript right next to the video
const scores = [82, 91, 76, 95, 88];

const average =
  scores.reduce((sum, n) => sum + n, 0) / scores.length;

console.log("Scores:", scores);
console.log("Average:", average.toFixed(1));
`,
  },
  typescript: {
    id: "typescript",
    label: "TypeScript",
    shortLabel: "TS",
    runsLocally: true,
    starterCode: `// Practice TypeScript right next to the video
interface LessonMetric {
  topic: string;
  minutes: number;
  completed: boolean;
}

const session: LessonMetric[] = [
  { topic: "Types & Interfaces", minutes: 24, completed: true },
  { topic: "Generics", minutes: 31, completed: true },
];

const totalMinutes = session.reduce((acc, item) => acc + item.minutes, 0);
console.log(\`Completed \${session.length} topics in \${totalMinutes} mins\`);
`,
  },
  python: {
    id: "python",
    label: "Python",
    shortLabel: "Python",
    runsLocally: false,
    starterCode: `# Practice Python right next to the video
def fibonacci(n: int) -> list[int]:
    seq = [0, 1]
    for _ in range(2, n):
        seq.append(seq[-1] + seq[-2])
    return seq[:n]

print("Fibonacci(8):", fibonacci(8))
`,
  },
  cpp: {
    id: "cpp",
    label: "C++",
    shortLabel: "C++",
    runsLocally: false,
    starterCode: `// Practice C++ right next to the video
#include <iostream>
#include <vector>

int main() {
    std::vector<int> nums = {2, 4, 6, 8, 10};
    int sum = 0;
    for (int n : nums) {
        sum += n;
    }
    std::cout << "Sum of vector: " << sum << std::endl;
    return 0;
}
`,
  },
  php: {
    id: "php",
    label: "PHP",
    shortLabel: "PHP",
    runsLocally: false,
    starterCode: `<?php
// Practice PHP right next to the video
$topics = ["Routing", "Controllers", "Database Queries"];

foreach ($topics as $index => $topic) {
    echo ($index + 1) . ". " . $topic . PHP_EOL;
}

echo "Running PHP " . phpversion() . PHP_EOL;
`,
  },
};

export const LANGUAGE_ORDER: CodeLanguage[] = [
  "web",
  "javascript",
  "typescript",
  "python",
  "cpp",
  "php",
];

export function getDefaultLanguageForTrack(trackId?: TrackId): CodeLanguage {
  if (trackId === "dsa-cs") return "cpp";
  if (trackId === "ai-llms" || trackId === "robotics-ai") {
    return "python";
  }
  if (trackId === "backend-systems" || trackId === "mobile-eng") {
    return "typescript";
  }
  return "web";
}

function runIsolatedJavaScript(code: string, timeoutMs = 5000): Promise<CodeExecutionResult> {
  const startedAt = performance.now();

  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return Promise.resolve({
      stdout: "",
      stderr: SANITIZED_MESSAGES.runner,
      durationMs: 0,
      isError: true,
    });
  }

  return new Promise((resolve) => {
    const workerSource = `
      self.onmessage = function(e) {
        const logs = [];
        const errs = [];
        const formatVal = (v) => {
          if (typeof v === "string") return v;
          if (v === undefined) return "undefined";
          if (v === null) return "null";
          try { return JSON.stringify(v); } catch { return String(v); }
        };
        const console = {
          log: (...args) => logs.push(args.map(formatVal).join(" ")),
          info: (...args) => logs.push(args.map(formatVal).join(" ")),
          warn: (...args) => errs.push("[warn] " + args.map(formatVal).join(" ")),
          error: (...args) => errs.push("[error] " + args.map(formatVal).join(" ")),
        };
        try {
          const fn = new Function("console", e.data);
          const result = fn(console);
          if (result !== undefined && logs.length === 0) {
            logs.push(formatVal(result));
          }
          self.postMessage({ ok: true, stdout: logs.join("\\n"), stderr: errs.join("\\n") });
        } catch (err) {
          self.postMessage({
            ok: false,
            stdout: logs.join("\\n"),
            stderr: (errs.length ? errs.join("\\n") + "\\n" : "") + (err && err.stack ? err.message : String(err)),
          });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: "application/javascript" });
    const blobUrl = URL.createObjectURL(blob);
    const worker = new Worker(blobUrl);

    let finished = false;
    const cleanup = () => {
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
    };

    const timer = setTimeout(() => {
      if (finished) return;
      finished = true;
      cleanup();
      resolve({
        stdout: "",
        stderr: `Execution timed out after ${timeoutMs / 1000}s (check for infinite loops).`,
        durationMs: Math.round(performance.now() - startedAt),
        isError: true,
      });
    }, timeoutMs);

    worker.onmessage = (event: MessageEvent<{ ok: boolean; stdout: string; stderr: string }>) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      cleanup();
      resolve({
        stdout: event.data.stdout,
        stderr: event.data.stderr,
        durationMs: Math.round(performance.now() - startedAt),
        isError: !event.data.ok,
      });
    };

    worker.onerror = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      cleanup();
      resolve({
        stdout: "",
        stderr: SANITIZED_MESSAGES.runner,
        durationMs: Math.round(performance.now() - startedAt),
        isError: true,
      });
    };

    worker.postMessage(code);
  });
}

async function runIsolatedTypeScript(
  code: string,
  timeoutMs = 5000,
): Promise<CodeExecutionResult> {
  const startedAt = performance.now();

  try {
    const transpiledJs = stripTypeScriptTypes(code);
    const workerResult = await runIsolatedJavaScript(transpiledJs, timeoutMs);
    return {
      ...workerResult,
      durationMs: Math.max(
        workerResult.durationMs,
        Math.round(performance.now() - startedAt),
      ),
    };
  } catch (err) {
    return {
      stdout: "",
      stderr: err instanceof Error ? err.message : SANITIZED_MESSAGES.runner,
      durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
      isError: true,
    };
  }
}

let apiExecuteAvailable: boolean | null = null;

async function tryBackendExecuteRoute(
  language: EngineRemoteLanguage,
  code: string,
  timeoutMs = 7000,
): Promise<CodeExecutionResult | null> {
  if (typeof window === "undefined") return null;
  if (apiExecuteAvailable === false) return null;
  if (
    window.location.protocol !== "http:" &&
    window.location.protocol !== "https:"
  ) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("/api/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language, code }),
      signal: controller.signal,
    });

    if (response.status === 404 || response.status === 405) {
      apiExecuteAvailable = false;
      return null;
    }
    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      apiExecuteAvailable = false;
      return null;
    }

    const data = (await response.json()) as Partial<CodeExecutionResult>;
    if (typeof data.stdout !== "string" && typeof data.stderr !== "string") {
      return null;
    }

    apiExecuteAvailable = true;
    return {
      stdout: data.stdout ?? "",
      stderr: data.stderr ?? "",
      durationMs: Math.max(1, Number(data.durationMs ?? 1) || 1),
      isError: Boolean(data.isError),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function runPistonCode(
  language: RemoteCodeLanguage,
  code: string,
): Promise<CodeExecutionResult> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      stdout: "",
      stderr: SANITIZED_MESSAGES.network,
      durationMs: 0,
      isError: true,
    };
  }

  // Try /api/execute backend pool when deployed on Cloudflare Pages; skip on 404 static dev
  if (apiExecuteAvailable !== false) {
    const backendResult = await tryBackendExecuteRoute(language, code);
    if (backendResult) {
      return backendResult;
    }
  }

  return executeRemoteWithRace(language, code, {
    includeServerOnlyMirrors: false,
    pistonTimeoutMs: 1500,
    fallbackTimeoutMs: 9000,
  });
}

let pyodideWorkerInstance: Worker | null = null;
let pyodideWorkerReady = false;
let pyodideJobSeq = 0;

function getOrCreatePyodideWorker(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return null;
  }
  if (pyodideWorkerInstance) {
    return pyodideWorkerInstance;
  }

  const workerSource = `
    let pyodidePromise = null;
    async function ensurePyodide() {
      if (!pyodidePromise) {
        importScripts("https://cdn.jsdelivr.net/pyodide/v0.27.4/full/pyodide.js");
        pyodidePromise = loadPyodide({
          indexURL: "https://cdn.jsdelivr.net/pyodide/v0.27.4/full/",
        });
      }
      return pyodidePromise;
    }

    self.onmessage = async function(event) {
      const { id, code } = event.data || {};
      try {
        const pyodide = await ensurePyodide();
        await pyodide.runPythonAsync(
          "import sys, io\\n_mytube_out = io.StringIO()\\n_mytube_err = io.StringIO()\\n_mytube_orig_out = sys.stdout\\n_mytube_orig_err = sys.stderr\\nsys.stdout = _mytube_out\\nsys.stderr = _mytube_err"
        );
        let runOk = true;
        let uncaughtErr = "";
        try {
          await pyodide.runPythonAsync(code);
        } catch (pyErr) {
          runOk = false;
          uncaughtErr = pyErr && pyErr.message ? pyErr.message : String(pyErr);
        }
        const stdout = pyodide.runPython("_mytube_out.getvalue()");
        const pyStderr = pyodide.runPython("_mytube_err.getvalue()");
        pyodide.runPython("sys.stdout = _mytube_orig_out\\nsys.stderr = _mytube_orig_err");
        const stderr = [pyStderr ? pyStderr.trim() : "", uncaughtErr].filter(Boolean).join("\\n");
        self.postMessage({ id, ready: true, ok: runOk && !stderr, stdout: stdout || "", stderr });
      } catch (initErr) {
        self.postMessage({
          id,
          ready: false,
          ok: false,
          stdout: "",
          stderr: initErr && initErr.message ? initErr.message : String(initErr),
        });
      }
    };
  `;

  const blob = new Blob([workerSource], { type: "application/javascript" });
  const blobUrl = URL.createObjectURL(blob);
  const worker = new Worker(blobUrl);
  URL.revokeObjectURL(blobUrl);
  pyodideWorkerInstance = worker;
  return worker;
}

function runPyodideInWorker(
  code: string,
  timeoutMs: number,
): Promise<CodeExecutionResult & { workerInitialized: boolean }> {
  const startedAt = performance.now();
  const worker = getOrCreatePyodideWorker();
  if (!worker) {
    return Promise.resolve({
      stdout: "",
      stderr: SANITIZED_MESSAGES.runner,
      durationMs: 0,
      isError: true,
      workerInitialized: false,
    });
  }

  pyodideJobSeq += 1;
  const jobId = pyodideJobSeq;

  return new Promise((resolve) => {
    let settled = false;
    const cleanup = () => {
      worker.removeEventListener("message", onMessage);
      worker.removeEventListener("error", onError);
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      // Terminate hung worker to protect mobile RAM from infinite loops
      worker.terminate();
      pyodideWorkerInstance = null;
      pyodideWorkerReady = false;
      resolve({
        stdout: "",
        stderr: `Execution timed out after ${timeoutMs / 1000}s (check for infinite loops).`,
        durationMs: Math.round(performance.now() - startedAt),
        isError: true,
        workerInitialized: pyodideWorkerReady,
      });
    }, timeoutMs);

    const onMessage = (
      event: MessageEvent<{
        id?: number;
        ready?: boolean;
        ok?: boolean;
        stdout?: string;
        stderr?: string;
      }>,
    ) => {
      if (event.data?.id !== jobId || settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      if (event.data.ready) {
        pyodideWorkerReady = true;
      }
      resolve({
        stdout: event.data.stdout ?? "",
        stderr: event.data.stderr ?? "",
        durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
        isError: !event.data.ok,
        workerInitialized: Boolean(event.data.ready),
      });
    };

    const onError = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      worker.terminate();
      pyodideWorkerInstance = null;
      pyodideWorkerReady = false;
      resolve({
        stdout: "",
        stderr: SANITIZED_MESSAGES.runner,
        durationMs: Math.round(performance.now() - startedAt),
        isError: true,
        workerInitialized: false,
      });
    };

    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
    worker.postMessage({ id: jobId, code });
  });
}

async function runPythonFast(code: string): Promise<CodeExecutionResult> {
  // Warm Pyodide executes Python 100% locally in <50ms without network roundtrips
  if (pyodideWorkerReady) {
    const res = await runPyodideInWorker(code, 5000);
    if (res.workerInitialized) {
      return {
        stdout: res.stdout,
        stderr: res.stderr,
        durationMs: res.durationMs,
        isError: res.isError,
      };
    }
  }

  // On cold load, race Pyodide WASM initialization against the remote engine race
  try {
    return await Promise.any([
      runPyodideInWorker(code, 9000).then((res) => {
        if (!res.workerInitialized) {
          throw new Error("Pyodide cold load unavailable");
        }
        return {
          stdout: res.stdout,
          stderr: res.stderr,
          durationMs: res.durationMs,
          isError: res.isError,
        };
      }),
      runPistonCode("python", code).then((res) => {
        if (
          res.isError &&
          res.stderr.includes("Execution engines are taking longer than usual")
        ) {
          throw new Error("Remote fallback unavailable");
        }
        return res;
      }),
    ]);
  } catch {
    return runPistonCode("python", code);
  }
}

export async function executeCode(
  language: CodeLanguage,
  code: string,
): Promise<CodeExecutionResult> {
  if (language === "web") {
    return {
      stdout: "Preview updated.",
      stderr: "",
      durationMs: 1,
      isError: false,
      htmlDoc: code,
    };
  }

  if (language === "javascript") {
    return runIsolatedJavaScript(code);
  }

  if (language === "typescript") {
    return runIsolatedTypeScript(code);
  }

  if (language === "python") {
    return runPythonFast(code);
  }

  return runPistonCode(language, code);
}

/**
 * Builds an isolated HTML document for a sandboxed iframe (`sandbox="allow-scripts"`)
 * that intercepts console.log, console.warn, console.error, and uncaught errors and
 * streams JSON-serializable messages back via window.parent.postMessage.
 */
export function buildSandboxedHtmlDoc(rawHtml: string, channelId: string): string {
  const bridgeScript = `<script>
(function() {
  var CHANNEL = ${JSON.stringify(channelId)};
  function safeSerialize(val) {
    if (typeof val === "string") return val;
    if (val === undefined) return "undefined";
    if (val === null) return "null";
    if (val instanceof Error) return val.message || String(val);
    try { return JSON.stringify(val); } catch (e) { return String(val); }
  }
  function emit(level, args) {
    try {
      var text = Array.prototype.map.call(args, safeSerialize).join(" ");
      window.parent.postMessage({ source: "mytube-sandbox", channelId: CHANNEL, level: level, text: text }, "*");
    } catch (e) {}
  }
  var origLog = console.log, origWarn = console.warn, origErr = console.error;
  console.log = function() { emit("log", arguments); if (origLog) origLog.apply(console, arguments); };
  console.info = function() { emit("log", arguments); if (origLog) origLog.apply(console, arguments); };
  console.warn = function() { emit("warn", arguments); if (origWarn) origWarn.apply(console, arguments); };
  console.error = function() { emit("error", arguments); if (origErr) origErr.apply(console, arguments); };
  window.addEventListener("error", function(ev) {
    emit("error", [ev.message || "Runtime Error"]);
  });
})();
</script>`;

  if (/<head[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<head[^>]*>/i, (match) => `${match}\n${bridgeScript}`);
  }
  if (/<body[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<body[^>]*>/i, (match) => `${bridgeScript}\n${match}`);
  }
  return `<!DOCTYPE html><html><head>${bridgeScript}</head><body>${rawHtml}</body></html>`;
}

/**
 * High-speed workspace runner:
 * - Web (HTML/CSS/JS) builds an instant sandboxed DOM preview document.
 * - JavaScript, TypeScript, and warm Python execute completely client-side
 *   inside isolated Web Workers (5s infinite-loop guard) in <50ms.
 * - Cold Python races in-browser Pyodide WASM against the remote mirror pool.
 * - Other remote languages (PHP, C++, Java, Go, Rust) race Piston (`1500ms` cutoff)
 *   alongside Godbolt / Wandbox / Judge0 with automatic 1x retry.
 */
export async function executeWithPistonPrimary(
  language: WorkspaceExecutionLanguage,
  code: string,
): Promise<CodeExecutionResult> {
  if (language === "web") {
    return {
      stdout: "DOM preview updated.",
      stderr: "",
      durationMs: 1,
      isError: false,
      htmlDoc: code,
    };
  }

  if (language === "javascript") {
    return runIsolatedJavaScript(code);
  }

  if (language === "typescript") {
    return runIsolatedTypeScript(code);
  }

  if (language === "python") {
    return runPythonFast(code);
  }

  return runPistonCode(language, code);
}
