/**
 * Cloudflare Pages Function handling POST /api/execute cleanly alongside
 * Next.js static export (`output: "export"`).
 */
import {
  executeRemoteWithRace,
  type EngineRemoteLanguage,
} from "../../src/lib/executionEngine";

const ALLOWED_LANGUAGES = new Set<EngineRemoteLanguage>([
  "python",
  "cpp",
  "php",
  "java",
  "go",
  "rust",
]);

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS,
    },
  });
}

export const onRequestOptions = async (): Promise<Response> => {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
};

export const onRequestPost = async ({
  request,
}: {
  request: Request;
}): Promise<Response> => {
  try {
    const payload = (await request.json()) as {
      language?: string;
      code?: string;
    };

    const language = payload?.language as EngineRemoteLanguage | undefined;
    const code = typeof payload?.code === "string" ? payload.code : "";

    if (!language || !ALLOWED_LANGUAGES.has(language)) {
      return jsonResponse(
        {
          stdout: "",
          stderr: "Unsupported execution language.",
          durationMs: 0,
          isError: true,
        },
        400,
      );
    }

    const result = await executeRemoteWithRace(language, code, {
      includeServerOnlyMirrors: true,
      pistonTimeoutMs: 1500,
      fallbackTimeoutMs: 6000,
    });

    return jsonResponse(result, 200);
  } catch {
    return jsonResponse(
      {
        stdout: "",
        stderr:
          "Execution engines are taking longer than usual. Please retry in 5 seconds.",
        durationMs: 0,
        isError: true,
      },
      200,
    );
  }
};
