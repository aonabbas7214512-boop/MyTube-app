import type { TrackId } from "@/types/mytube";
import { SANITIZED_MESSAGES } from "@/lib/utils/formatError";

export type CodeLanguage =
  | "web"
  | "javascript"
  | "typescript"
  | "python"
  | "cpp"
  | "php";

export type RemoteCodeLanguage =
  | "typescript"
  | "python"
  | "cpp"
  | "php"
  | "java"
  | "go"
  | "rust";

export type WorkspaceExecutionLanguage = "javascript" | RemoteCodeLanguage;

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
    runsLocally: false,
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

const REMOTE_UNAVAILABLE_MESSAGE = SANITIZED_MESSAGES.runner;

const RETRYABLE_HTTP_STATUSES = new Set([401, 403, 429]);

type RemoteMirror =
  | { kind: "piston"; url: string }
  | { kind: "judge0"; url: string };

const REMOTE_EXECUTION_MIRRORS: RemoteMirror[] = [
  { kind: "piston", url: "https://emkc.org/api/v2/piston/execute" },
  {
    kind: "judge0",
    url: "https://ce.judge0.com/submissions?base64_encoded=false&wait=true",
  },
];

const REMOTE_LANGUAGE_SPECS: Record<
  RemoteCodeLanguage,
  {
    pistonLanguage: string;
    pistonVersion: string;
    pistonFilename: string;
    judge0Id: number;
  }
> = {
  python: {
    pistonLanguage: "python",
    pistonVersion: "3.10.0",
    pistonFilename: "main.py",
    judge0Id: 100,
  },
  cpp: {
    pistonLanguage: "c++",
    pistonVersion: "10.2.0",
    pistonFilename: "main.cpp",
    judge0Id: 105,
  },
  php: {
    pistonLanguage: "php",
    pistonVersion: "8.2.3",
    pistonFilename: "main.php",
    judge0Id: 98,
  },
  typescript: {
    pistonLanguage: "typescript",
    pistonVersion: "5.0.3",
    pistonFilename: "main.ts",
    judge0Id: 101,
  },
  java: {
    pistonLanguage: "java",
    pistonVersion: "15.0.2",
    pistonFilename: "Main.java",
    judge0Id: 91,
  },
  go: {
    pistonLanguage: "go",
    pistonVersion: "1.16.2",
    pistonFilename: "main.go",
    judge0Id: 107,
  },
  rust: {
    pistonLanguage: "rust",
    pistonVersion: "1.68.2",
    pistonFilename: "main.rs",
    judge0Id: 108,
  },
};

const REMOTE_TIMEOUT_MS = 8000;

function buildPistonPayload(language: RemoteCodeLanguage, code: string) {
  const spec = REMOTE_LANGUAGE_SPECS[language];
  return {
    language: spec.pistonLanguage,
    version: spec.pistonVersion,
    files: [{ name: spec.pistonFilename, content: code }],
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
      return {
        shouldFallback:
          RETRYABLE_HTTP_STATUSES.has(response.status) || response.status >= 500,
      };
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
      return {
        shouldFallback:
          RETRYABLE_HTTP_STATUSES.has(response.status) || response.status >= 500,
      };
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

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      stdout: "",
      stderr: SANITIZED_MESSAGES.network,
      durationMs: 0,
      isError: true,
    };
  }

  let sawTimeout = false;

  for (const mirror of REMOTE_EXECUTION_MIRRORS) {
    const attempt =
      mirror.kind === "piston"
        ? await tryPistonMirror(mirror.url, language, code, startedAt)
        : await tryJudge0Mirror(mirror.url, language, code, startedAt);

    if (attempt.result) {
      return attempt.result;
    }
    if (attempt.timedOut) {
      sawTimeout = true;
    }
    if (!attempt.shouldFallback) {
      break;
    }
  }

  return {
    stdout: "",
    stderr: sawTimeout
      ? "Execution timed out after 8 seconds. Please check your code or try again."
      : REMOTE_UNAVAILABLE_MESSAGE,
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

  return runPistonCode(language, code);
}

/**
 * High-speed workspace runner:
 * - JavaScript executes on the 0ms client-side Web Worker fast-path first,
 *   falling back to Piston only if the sandbox worker itself fails.
 * - Remote languages (TypeScript, Python, PHP, C++, Java, Go, Rust) use
 *   cached runtime versions with an 8-second AbortController timeout.
 */
export async function executeWithPistonPrimary(
  language: WorkspaceExecutionLanguage,
  code: string,
): Promise<CodeExecutionResult> {
  if (language === "javascript") {
    const localResult = await runIsolatedJavaScript(code);
    if (localResult.stderr !== SANITIZED_MESSAGES.runner) {
      return localResult;
    }

    const startedAt = performance.now();
    try {
      const response = await fetchWithAbortTimeout(
        "https://emkc.org/api/v2/piston/execute",
        {
          method: "POST",
          credentials: "omit",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language: "javascript",
            version: "18.15.0",
            files: [{ name: "main.js", content: code }],
          }),
        },
        REMOTE_TIMEOUT_MS,
      );
      if (response.ok) {
        const data = (await response.json()) as {
          run?: { stdout?: string; stderr?: string; code?: number };
        };
        if (data.run) {
          return {
            stdout: data.run.stdout ?? "",
            stderr: data.run.stderr ?? "",
            durationMs: Math.round(performance.now() - startedAt),
            isError: Boolean(data.run.stderr) || (data.run.code ?? 0) !== 0,
          };
        }
      }
    } catch {
      // Return sanitized local worker result
    }
    return localResult;
  }

  return runPistonCode(language, code);
}
