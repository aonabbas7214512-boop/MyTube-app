import type { TrackId } from "@/types/mytube";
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

function runIsolatedJavaScript(code: string, timeoutMs = 4000): Promise<CodeExecutionResult> {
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
  timeoutMs = 4000,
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

const REMOTE_UNAVAILABLE_MESSAGE =
  "Execution engines are taking longer than usual. Please retry in 5 seconds.";

type RemoteMirror =
  | { kind: "piston"; url: string }
  | { kind: "wandbox"; url: string }
  | { kind: "judge0"; url: string };

const REMOTE_EXECUTION_MIRRORS: RemoteMirror[] = [
  { kind: "piston", url: "https://emkc.org/api/v2/piston/execute" },
  { kind: "piston", url: "https://piston.engineer/api/v2/execute" },
  { kind: "wandbox", url: "https://wandbox.org/api/compile.json" },
  {
    kind: "judge0",
    url: "https://ce.judge0.com/submissions?base64_encoded=false&wait=true",
  },
];

// Cache last healthy mirror briefly so repeated runs avoid retrying degraded mirrors
let cachedHealthyMirrorIdx = 0;
let cachedMirrorTimestamp = 0;
const HEALTHY_MIRROR_TTL_MS = 120_000;

const REMOTE_LANGUAGE_SPECS: Record<
  RemoteCodeLanguage,
  {
    pistonLanguage: string;
    pistonVersion: string;
    pistonFilename: string;
    wandboxCompiler: string;
    judge0Id: number;
  }
> = {
  python: {
    pistonLanguage: "python",
    pistonVersion: "3.10.0",
    pistonFilename: "main.py",
    wandboxCompiler: "cpython-3.15.2",
    judge0Id: 100,
  },
  cpp: {
    pistonLanguage: "c++",
    pistonVersion: "10.2.0",
    pistonFilename: "main.cpp",
    wandboxCompiler: "gcc-head",
    judge0Id: 105,
  },
  php: {
    pistonLanguage: "php",
    pistonVersion: "8.2.3",
    pistonFilename: "main.php",
    wandboxCompiler: "php-8.3.12",
    judge0Id: 98,
  },
  java: {
    pistonLanguage: "java",
    pistonVersion: "15.0.2",
    pistonFilename: "Main.java",
    wandboxCompiler: "openjdk-jdk-22+36",
    judge0Id: 91,
  },
  go: {
    pistonLanguage: "go",
    pistonVersion: "1.16.2",
    pistonFilename: "main.go",
    wandboxCompiler: "go-1.27.4",
    judge0Id: 107,
  },
  rust: {
    pistonLanguage: "rust",
    pistonVersion: "1.68.2",
    pistonFilename: "main.rs",
    wandboxCompiler: "rust-1.100.0",
    judge0Id: 108,
  },
};

const REMOTE_TIMEOUT_MS = 10_000;

function buildPistonPayload(language: RemoteCodeLanguage, code: string) {
  const spec = REMOTE_LANGUAGE_SPECS[language];
  return {
    language: spec.pistonLanguage,
    version: spec.pistonVersion,
    files: [{ name: spec.pistonFilename, content: code }],
  };
}

function buildWandboxPayload(language: RemoteCodeLanguage, code: string) {
  const spec = REMOTE_LANGUAGE_SPECS[language];
  // Wandbox saves Java files as prog.java, so top-level public classes must be package-private
  const normalizedCode =
    language === "java"
      ? code.replace(/\bpublic\s+(class\s+\w+)/g, "$1")
      : code;
  return {
    compiler: spec.wandboxCompiler,
    code: normalizedCode,
  };
}

function buildJudge0Payload(language: RemoteCodeLanguage, code: string) {
  return {
    source_code: code,
    language_id: REMOTE_LANGUAGE_SPECS[language].judge0Id,
  };
}

async function fetchWithAbortTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = REMOTE_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function tryPistonMirror(
  url: string,
  language: RemoteCodeLanguage,
  code: string,
  startedAt: number,
): Promise<{ result?: CodeExecutionResult; shouldFallback: boolean; timedOut?: boolean }> {
  try {
    const response = await fetchWithAbortTimeout(
      url,
      {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPistonPayload(language, code)),
      },
      REMOTE_TIMEOUT_MS,
    );

    if (!response.ok) {
      return { shouldFallback: true };
    }

    const data = (await response.json()) as {
      compile?: { stdout?: string; stderr?: string; code?: number };
      run?: { stdout?: string; stderr?: string; code?: number };
      message?: string;
    };

    if (data.message && !data.run && !data.compile) {
      return { shouldFallback: true };
    }

    const compileErr = data.compile?.stderr?.trim() ?? "";
    const runOut = data.run?.stdout ?? "";
    const runErr = data.run?.stderr ?? "";
    const combinedErr = [compileErr, runErr].filter(Boolean).join("\n");
    const hasErr =
      Boolean(combinedErr) ||
      (typeof data.compile?.code === "number" && data.compile.code !== 0) ||
      (typeof data.run?.code === "number" && data.run.code !== 0);

    return {
      shouldFallback: false,
      result: {
        stdout: runOut,
        stderr: combinedErr,
        durationMs: Math.round(performance.now() - startedAt),
        isError: hasErr,
      },
    };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    return { shouldFallback: true, timedOut };
  }
}

async function tryWandboxMirror(
  url: string,
  language: RemoteCodeLanguage,
  code: string,
  startedAt: number,
): Promise<{ result?: CodeExecutionResult; shouldFallback: boolean; timedOut?: boolean }> {
  try {
    const response = await fetchWithAbortTimeout(
      url,
      {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildWandboxPayload(language, code)),
      },
      REMOTE_TIMEOUT_MS,
    );

    if (!response.ok) {
      return { shouldFallback: true };
    }

    const data = (await response.json()) as {
      status?: string;
      signal?: string;
      compiler_output?: string;
      compiler_error?: string;
      compiler_message?: string;
      program_output?: string;
      program_error?: string;
      error?: string;
    };

    if (data.error && data.status === undefined) {
      return { shouldFallback: true };
    }

    const stdout = data.program_output ?? "";
    const compilerErr =
      data.compiler_error?.trim() || data.compiler_message?.trim() || "";
    const programErr = data.program_error?.trim() || "";
    const signalMsg = data.signal ? `Terminated with signal: ${data.signal}` : "";
    const combinedErr = [compilerErr, programErr, signalMsg]
      .filter(Boolean)
      .join("\n");
    const exitNonZero =
      typeof data.status === "string" && data.status.length > 0 && data.status !== "0";

    return {
      shouldFallback: false,
      result: {
        stdout,
        stderr: combinedErr,
        durationMs: Math.round(performance.now() - startedAt),
        isError: exitNonZero || Boolean(combinedErr),
      },
    };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    return { shouldFallback: true, timedOut };
  }
}

async function tryJudge0Mirror(
  url: string,
  language: RemoteCodeLanguage,
  code: string,
  startedAt: number,
): Promise<{ result?: CodeExecutionResult; shouldFallback: boolean; timedOut?: boolean }> {
  try {
    const response = await fetchWithAbortTimeout(
      url,
      {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildJudge0Payload(language, code)),
      },
      REMOTE_TIMEOUT_MS,
    );

    if (!response.ok) {
      return { shouldFallback: true };
    }

    const data = (await response.json()) as {
      stdout?: string | null;
      stderr?: string | null;
      compile_output?: string | null;
      message?: string | null;
      status?: { id?: number; description?: string };
    };

    const stdout = data.stdout ?? "";
    const compileErr = data.compile_output?.trim() ?? "";
    const stderr = data.stderr?.trim() ?? "";
    const statusMsg =
      data.status?.id && data.status.id > 3
        ? data.message?.trim() ||
          (!compileErr && !stderr ? data.status.description ?? "" : "")
        : "";

    const combinedErr = [compileErr, stderr, statusMsg].filter(Boolean).join("\n");
    const hasErr =
      Boolean(combinedErr) || (typeof data.status?.id === "number" && data.status.id !== 3);

    return {
      shouldFallback: false,
      result: {
        stdout,
        stderr: combinedErr,
        durationMs: Math.round(performance.now() - startedAt),
        isError: hasErr,
      },
    };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    return { shouldFallback: true, timedOut };
  }
}

async function runPistonCode(
  language: RemoteCodeLanguage,
  code: string,
): Promise<CodeExecutionResult> {
  const startedAt = performance.now();

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      stdout: "",
      stderr: SANITIZED_MESSAGES.network,
      durationMs: 0,
      isError: true,
    };
  }

  const orderedIndices = REMOTE_EXECUTION_MIRRORS.map((_, idx) => idx);
  if (
    cachedHealthyMirrorIdx > 0 &&
    cachedHealthyMirrorIdx < REMOTE_EXECUTION_MIRRORS.length &&
    Date.now() - cachedMirrorTimestamp < HEALTHY_MIRROR_TTL_MS
  ) {
    orderedIndices.splice(orderedIndices.indexOf(cachedHealthyMirrorIdx), 1);
    orderedIndices.unshift(cachedHealthyMirrorIdx);
  }

  for (const idx of orderedIndices) {
    const mirror = REMOTE_EXECUTION_MIRRORS[idx];
    const attempt =
      mirror.kind === "piston"
        ? await tryPistonMirror(mirror.url, language, code, startedAt)
        : mirror.kind === "wandbox"
          ? await tryWandboxMirror(mirror.url, language, code, startedAt)
          : await tryJudge0Mirror(mirror.url, language, code, startedAt);

    if (attempt.result) {
      cachedHealthyMirrorIdx = idx;
      cachedMirrorTimestamp = Date.now();
      return attempt.result;
    }
    if (!attempt.shouldFallback) {
      break;
    }
  }

  return {
    stdout: "",
    stderr: REMOTE_UNAVAILABLE_MESSAGE,
    durationMs: Math.round(performance.now() - startedAt),
    isError: true,
  };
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

  return runPistonCode(language, code);
}

/**
 * High-speed workspace runner:
 * - JavaScript and TypeScript execute completely client-side inside an
 *   isolated Web Worker fast-path without touching external APIs.
 * - Remote languages (Python, PHP, C++, Java, Go, Rust) iterate through the
 *   multi-endpoint Piston -> mirror -> Wandbox -> Judge0 fallback chain with a
 *   10-second AbortController timeout per attempt.
 */
export async function executeWithPistonPrimary(
  language: WorkspaceExecutionLanguage,
  code: string,
): Promise<CodeExecutionResult> {
  if (language === "javascript") {
    return runIsolatedJavaScript(code);
  }

  if (language === "typescript") {
    return runIsolatedTypeScript(code);
  }

  return runPistonCode(language, code);
}
