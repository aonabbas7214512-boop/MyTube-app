/**
 * High-speed parallel multi-engine code execution orchestrator.
 * Used both by the `/api/execute` backend route and the client fallback runner.
 */

export type EngineRemoteLanguage =
  | "python"
  | "cpp"
  | "php"
  | "java"
  | "go"
  | "rust";

export interface EngineExecutionResult {
  stdout: string;
  stderr: string;
  durationMs: number;
  isError: boolean;
}

export interface ExecuteRemoteOptions {
  /** Include non-CORS public pools (safe in `/api/execute`, skipped in browser). */
  includeServerOnlyMirrors?: boolean;
  /** Strict timeout cutoff for Piston primary endpoints (default 1500ms). */
  pistonTimeoutMs?: number;
  /** Timeout cutoff for secondary sandbox engines (default 9000ms). */
  fallbackTimeoutMs?: number;
}

type MirrorKind = "piston" | "godbolt" | "wandbox" | "judge0";

interface MirrorSpec {
  id: string;
  kind: MirrorKind;
  url: string;
  serverOnly?: boolean;
  timeoutMs?: number;
}

const PISTON_TIMEOUT_MS = 1500;
const FALLBACK_TIMEOUT_MS = 9000;
const RETRY_DELAY_MS = 250;
const HEALTHY_MIRROR_TTL_MS = 120_000;

export const EXECUTION_TIMEOUT_MESSAGE =
  "Execution engines are taking longer than usual. Please retry in 5 seconds.";

const REMOTE_LANGUAGE_SPECS: Record<
  EngineRemoteLanguage,
  {
    pistonLanguage: string;
    pistonVersion: string;
    pistonFilename: string;
    godboltCompiler: string | null;
    wandboxCompiler: string;
    judge0CeId: number;
    judge0ExtraId: number;
  }
> = {
  python: {
    pistonLanguage: "python",
    pistonVersion: "3.10.0",
    pistonFilename: "main.py",
    godboltCompiler: "python312",
    wandboxCompiler: "cpython-3.15.2",
    judge0CeId: 100,
    judge0ExtraId: 25,
  },
  cpp: {
    pistonLanguage: "c++",
    pistonVersion: "10.2.0",
    pistonFilename: "main.cpp",
    godboltCompiler: "g142",
    wandboxCompiler: "gcc-head",
    judge0CeId: 105,
    judge0ExtraId: 54,
  },
  php: {
    pistonLanguage: "php",
    pistonVersion: "8.2.3",
    pistonFilename: "main.php",
    godboltCompiler: null,
    wandboxCompiler: "php-8.3.12",
    judge0CeId: 98,
    judge0ExtraId: 68,
  },
  java: {
    pistonLanguage: "java",
    pistonVersion: "15.0.2",
    pistonFilename: "Main.java",
    godboltCompiler: "java2100",
    wandboxCompiler: "openjdk-jdk-22+36",
    judge0CeId: 91,
    judge0ExtraId: 62,
  },
  go: {
    pistonLanguage: "go",
    pistonVersion: "1.16.2",
    pistonFilename: "main.go",
    godboltCompiler: "gl194",
    wandboxCompiler: "go-1.27.4",
    judge0CeId: 107,
    judge0ExtraId: 60,
  },
  rust: {
    pistonLanguage: "rust",
    pistonVersion: "1.68.2",
    pistonFilename: "main.rs",
    godboltCompiler: "r1820",
    wandboxCompiler: "rust-1.100.0",
    judge0CeId: 108,
    judge0ExtraId: 73,
  },
};

const ALL_MIRRORS: MirrorSpec[] = [
  {
    id: "piston-emkc",
    kind: "piston",
    url: "https://emkc.org/api/v2/piston/execute",
    timeoutMs: PISTON_TIMEOUT_MS,
  },
  {
    id: "piston-engineer",
    kind: "piston",
    url: "https://piston.engineer/api/v2/execute",
    timeoutMs: PISTON_TIMEOUT_MS,
  },
  {
    id: "godbolt",
    kind: "godbolt",
    url: "https://godbolt.org/api/compiler",
    timeoutMs: FALLBACK_TIMEOUT_MS,
  },
  {
    id: "wandbox",
    kind: "wandbox",
    url: "https://wandbox.org/api/compile.json",
    timeoutMs: FALLBACK_TIMEOUT_MS,
  },
  {
    id: "judge0-extra",
    kind: "judge0",
    url: "https://extra-ce.judge0.com/submissions?base64_encoded=false&wait=true",
    serverOnly: true,
    timeoutMs: FALLBACK_TIMEOUT_MS,
  },
  {
    id: "judge0-ce",
    kind: "judge0",
    url: "https://ce.judge0.com/submissions?base64_encoded=false&wait=true",
    timeoutMs: FALLBACK_TIMEOUT_MS,
  },
];

let cachedWinnerId: string | null = null;
let cachedWinnerTimestamp = 0;

interface MirrorAttempt {
  mirrorId: string;
  result?: EngineExecutionResult;
  shouldFallback: boolean;
}

function normalizeJavaPackagePrivate(language: EngineRemoteLanguage, code: string): string {
  // Both Wandbox (prog.java) and Godbolt (<source>) compile Java in a non-Main filename
  return language === "java"
    ? code.replace(/\bpublic\s+(class\s+\w+)/g, "$1")
    : code;
}

async function fetchWithSignal(
  url: string,
  init: RequestInit,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<Response> {
  const localController = new AbortController();
  const onParentAbort = () => localController.abort();
  if (signal.aborted) {
    localController.abort();
  } else {
    signal.addEventListener("abort", onParentAbort, { once: true });
  }
  const timer = setTimeout(() => localController.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: localController.signal,
    });
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onParentAbort);
  }
}

async function executePiston(
  mirror: MirrorSpec,
  language: EngineRemoteLanguage,
  code: string,
  startedAt: number,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<MirrorAttempt> {
  const spec = REMOTE_LANGUAGE_SPECS[language];
  try {
    const response = await fetchWithSignal(
      mirror.url,
      {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: spec.pistonLanguage,
          version: spec.pistonVersion,
          files: [{ name: spec.pistonFilename, content: code }],
        }),
      },
      signal,
      timeoutMs,
    );

    if (!response.ok) {
      return { mirrorId: mirror.id, shouldFallback: true };
    }

    const data = (await response.json()) as {
      compile?: { stdout?: string; stderr?: string; code?: number };
      run?: { stdout?: string; stderr?: string; code?: number };
      message?: string;
    };

    if (data.message && !data.run && !data.compile) {
      return { mirrorId: mirror.id, shouldFallback: true };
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
      mirrorId: mirror.id,
      shouldFallback: false,
      result: {
        stdout: runOut,
        stderr: combinedErr,
        durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
        isError: hasErr,
      },
    };
  } catch {
    return { mirrorId: mirror.id, shouldFallback: true };
  }
}

async function executeGodbolt(
  mirror: MirrorSpec,
  language: EngineRemoteLanguage,
  code: string,
  startedAt: number,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<MirrorAttempt> {
  const spec = REMOTE_LANGUAGE_SPECS[language];
  if (!spec.godboltCompiler) {
    return { mirrorId: mirror.id, shouldFallback: true };
  }

  try {
    const response = await fetchWithSignal(
      `${mirror.url}/${spec.godboltCompiler}/compile`,
      {
        method: "POST",
        credentials: "omit",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          source: normalizeJavaPackagePrivate(language, code),
          options: {
            executeParameters: { args: [], stdin: "" },
            compilerOptions: { executorRequest: true },
          },
        }),
      },
      signal,
      timeoutMs,
    );

    if (!response.ok) {
      return { mirrorId: mirror.id, shouldFallback: true };
    }

    const data = (await response.json()) as {
      code?: number;
      timedOut?: boolean;
      didExecute?: boolean;
      stdout?: Array<{ text?: string }>;
      stderr?: Array<{ text?: string }>;
      buildResult?: {
        code?: number;
        timedOut?: boolean;
        stderr?: Array<{ text?: string }>;
      };
    };

    const stdoutLines = (data.stdout ?? [])
      .map((line) => line.text ?? "")
      .join("\n");
    const stdout = stdoutLines ? `${stdoutLines}\n` : "";

    const buildErrLines = (data.buildResult?.stderr ?? [])
      .map((line) => line.text ?? "")
      .join("\n")
      .trim();
    const runErrLines = (data.stderr ?? [])
      .map((line) => line.text ?? "")
      .join("\n")
      .trim();
    const combinedErr = [buildErrLines, runErrLines].filter(Boolean).join("\n");

    if (
      data.code === -1 &&
      /compiler with id .* not found/i.test(combinedErr)
    ) {
      return { mirrorId: mirror.id, shouldFallback: true };
    }

    if (data.timedOut || data.buildResult?.timedOut) {
      return { mirrorId: mirror.id, shouldFallback: true };
    }

    const exitCode =
      typeof data.buildResult?.code === "number" && data.buildResult.code !== 0
        ? data.buildResult.code
        : typeof data.code === "number"
          ? data.code
          : 0;

    return {
      mirrorId: mirror.id,
      shouldFallback: false,
      result: {
        stdout,
        stderr: combinedErr,
        durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
        isError: exitCode !== 0 || Boolean(combinedErr),
      },
    };
  } catch {
    return { mirrorId: mirror.id, shouldFallback: true };
  }
}

async function executeWandbox(
  mirror: MirrorSpec,
  language: EngineRemoteLanguage,
  code: string,
  startedAt: number,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<MirrorAttempt> {
  const spec = REMOTE_LANGUAGE_SPECS[language];
  try {
    const response = await fetchWithSignal(
      mirror.url,
      {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          compiler: spec.wandboxCompiler,
          code: normalizeJavaPackagePrivate(language, code),
        }),
      },
      signal,
      timeoutMs,
    );

    if (!response.ok) {
      return { mirrorId: mirror.id, shouldFallback: true };
    }

    const data = (await response.json()) as {
      status?: string;
      signal?: string;
      compiler_error?: string;
      compiler_message?: string;
      program_output?: string;
      program_error?: string;
      error?: string;
    };

    if (data.error && data.status === undefined) {
      return { mirrorId: mirror.id, shouldFallback: true };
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
      mirrorId: mirror.id,
      shouldFallback: false,
      result: {
        stdout,
        stderr: combinedErr,
        durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
        isError: exitNonZero || Boolean(combinedErr),
      },
    };
  } catch {
    return { mirrorId: mirror.id, shouldFallback: true };
  }
}

async function executeJudge0(
  mirror: MirrorSpec,
  language: EngineRemoteLanguage,
  code: string,
  startedAt: number,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<MirrorAttempt> {
  const spec = REMOTE_LANGUAGE_SPECS[language];
  const languageId =
    mirror.id === "judge0-extra" ? spec.judge0ExtraId : spec.judge0CeId;

  try {
    const response = await fetchWithSignal(
      mirror.url,
      {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_code: code,
          language_id: languageId,
        }),
      },
      signal,
      timeoutMs,
    );

    if (!response.ok) {
      return { mirrorId: mirror.id, shouldFallback: true };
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
      Boolean(combinedErr) ||
      (typeof data.status?.id === "number" && data.status.id !== 3);

    return {
      mirrorId: mirror.id,
      shouldFallback: false,
      result: {
        stdout,
        stderr: combinedErr,
        durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
        isError: hasErr,
      },
    };
  } catch {
    return { mirrorId: mirror.id, shouldFallback: true };
  }
}

function runMirror(
  mirror: MirrorSpec,
  language: EngineRemoteLanguage,
  code: string,
  startedAt: number,
  signal: AbortSignal,
  pistonTimeoutMs: number,
  fallbackTimeoutMs: number,
): Promise<MirrorAttempt> {
  const timeout =
    mirror.kind === "piston" ? pistonTimeoutMs : fallbackTimeoutMs;
  if (mirror.kind === "piston") {
    return executePiston(mirror, language, code, startedAt, signal, timeout);
  }
  if (mirror.kind === "godbolt") {
    return executeGodbolt(mirror, language, code, startedAt, signal, timeout);
  }
  if (mirror.kind === "wandbox") {
    return executeWandbox(mirror, language, code, startedAt, signal, timeout);
  }
  return executeJudge0(mirror, language, code, startedAt, signal, timeout);
}

/**
 * Races multiple execution mirrors in parallel.
 * Returns the first valid result and immediately aborts slower pending sockets.
 */
async function raceMirrorBatch(
  mirrors: MirrorSpec[],
  language: EngineRemoteLanguage,
  code: string,
  startedAt: number,
  pistonTimeoutMs: number,
  fallbackTimeoutMs: number,
): Promise<EngineExecutionResult | null> {
  if (mirrors.length === 0) return null;

  const controllers = mirrors.map(() => new AbortController());
  const abortOthers = (winnerIndex: number) => {
    controllers.forEach((ctrl, idx) => {
      if (idx !== winnerIndex && !ctrl.signal.aborted) {
        ctrl.abort();
      }
    });
  };

  try {
    const result = await Promise.any(
      mirrors.map(async (mirror, index) => {
        const attempt = await runMirror(
          mirror,
          language,
          code,
          startedAt,
          controllers[index].signal,
          pistonTimeoutMs,
          fallbackTimeoutMs,
        );
        if (!attempt.result) {
          throw new Error(`Mirror ${mirror.id} unavailable`);
        }
        abortOthers(index);
        cachedWinnerId = mirror.id;
        cachedWinnerTimestamp = Date.now();
        return attempt.result;
      }),
    );
    return result;
  } catch {
    return null;
  }
}

function buildMirrorOrder(
  language: EngineRemoteLanguage,
  includeServerOnlyMirrors: boolean,
): MirrorSpec[] {
  const spec = REMOTE_LANGUAGE_SPECS[language];
  const eligible = ALL_MIRRORS.filter((mirror) => {
    if (mirror.serverOnly && !includeServerOnlyMirrors) return false;
    if (mirror.kind === "godbolt" && !spec.godboltCompiler) return false;
    return true;
  });

  if (
    cachedWinnerId &&
    Date.now() - cachedWinnerTimestamp < HEALTHY_MIRROR_TTL_MS
  ) {
    const winner = eligible.find((m) => m.id === cachedWinnerId);
    if (winner) {
      return [winner, ...eligible.filter((m) => m.id !== cachedWinnerId)];
    }
  }

  return eligible;
}

/**
 * Executes non-JS/TS languages via a two-tier parallel mirror race + 1x fast retry:
 * - Tier 1 races Piston primary (`1500ms` cutoff) concurrently against the
 *   fastest secondary sandbox runtime (e.g. Godbolt / Wandbox).
 * - Tier 2 performs an automatic 1x retry (250ms delay) across remaining
 *   fallback engines (`wandbox`, `judge0`) if Tier 1 fails cleanly.
 */
export async function executeRemoteWithRace(
  language: EngineRemoteLanguage,
  code: string,
  options: ExecuteRemoteOptions = {},
): Promise<EngineExecutionResult> {
  const startedAt = performance.now();
  const pistonTimeoutMs = options.pistonTimeoutMs ?? PISTON_TIMEOUT_MS;
  const fallbackTimeoutMs = options.fallbackTimeoutMs ?? FALLBACK_TIMEOUT_MS;
  const includeServerOnly = Boolean(options.includeServerOnlyMirrors);

  const ordered = buildMirrorOrder(language, includeServerOnly);

  // Tier 1: Parallel race of Piston primary (1500ms) + top 2 fastest secondary engines (Godbolt + Wandbox)
  const tier1: MirrorSpec[] = [];
  const pistonPrimary = ordered.find((m) => m.kind === "piston");
  if (pistonPrimary) tier1.push(pistonPrimary);
  for (const candidate of ordered) {
    if (candidate.kind !== "piston" && tier1.length < 3) {
      tier1.push(candidate);
    }
  }
  if (tier1.length < 2) {
    for (const candidate of ordered) {
      if (!tier1.some((m) => m.id === candidate.id)) {
        tier1.push(candidate);
      }
      if (tier1.length >= 2) break;
    }
  }

  const tier1Result = await raceMirrorBatch(
    tier1,
    language,
    code,
    startedAt,
    pistonTimeoutMs,
    fallbackTimeoutMs,
  );
  if (tier1Result) {
    return tier1Result;
  }

  // Automatic 1x fast retry (<500ms) across remaining fallback engines
  const tier1Ids = new Set(tier1.map((m) => m.id));
  const tier2 = ordered.filter((m) => !tier1Ids.has(m.id));
  const retryPool = tier2.length > 0 ? tier2 : ordered;

  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));

  const tier2Result = await raceMirrorBatch(
    retryPool,
    language,
    code,
    startedAt,
    pistonTimeoutMs,
    fallbackTimeoutMs,
  );
  if (tier2Result) {
    return tier2Result;
  }

  return {
    stdout: "",
    stderr: EXECUTION_TIMEOUT_MESSAGE,
    durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
    isError: true,
  };
}
