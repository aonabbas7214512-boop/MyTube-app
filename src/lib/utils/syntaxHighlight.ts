export type HighlightKind =
  | "html"
  | "css"
  | "javascript"
  | "typescript"
  | "python"
  | "cpp"
  | "php"
  | "json"
  | "text";

export function detectHighlightKind(filename: string): HighlightKind {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (lower.endsWith(".css")) return "css";
  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) return "typescript";
  if (lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith(".jsx")) {
    return "javascript";
  }
  if (lower.endsWith(".py")) return "python";
  if (
    lower.endsWith(".cpp") ||
    lower.endsWith(".cc") ||
    lower.endsWith(".c") ||
    lower.endsWith(".h")
  ) {
    return "cpp";
  }
  if (lower.endsWith(".php")) return "php";
  if (lower.endsWith(".json")) return "json";
  return "text";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const KEYWORD_MAP: Record<Exclude<HighlightKind, "html" | "css" | "json" | "text">, RegExp> = {
  javascript:
    /\b(const|let|var|function|return|if|else|for|while|switch|case|break|continue|class|extends|new|try|catch|finally|throw|async|await|import|from|export|default|typeof|instanceof|true|false|null|undefined|console)\b/,
  typescript:
    /\b(const|let|var|function|return|if|else|for|while|switch|case|break|continue|class|extends|implements|interface|type|enum|readonly|private|public|protected|new|try|catch|finally|throw|async|await|import|from|export|default|as|keyof|typeof|true|false|null|undefined|string|number|boolean|void|console)\b/,
  python:
    /\b(def|return|if|elif|else|for|in|while|break|continue|class|import|from|as|try|except|finally|raise|with|lambda|pass|yield|async|await|True|False|None|and|or|not|is|print|range|len)\b/,
  cpp:
    /\b(include|define|using|namespace|std|int|long|double|float|char|bool|void|auto|const|constexpr|struct|class|public|private|protected|if|else|for|while|do|switch|case|break|continue|return|try|catch|throw|new|delete|nullptr|true|false|cout|cin|endl|vector|string)\b/,
  php:
    /\b(echo|print|function|return|if|elseif|else|for|foreach|as|while|switch|case|break|continue|class|public|private|protected|new|try|catch|throw|use|namespace|require|include|array|true|false|null)\b/,
};

/**
 * Produces strictly escaped, monospace-aligned HTML spans for the editor backdrop.
 * Never alters character widths or font weights so caret coordinates stay 1:1.
 */
export function highlightCodeToHtml(code: string, kind: HighlightKind): string {
  if (!code) return "";
  if (kind === "text") return escapeHtml(code);

  if (kind === "html") {
    const tokenRegex =
      /(<!--[\s\S]*?-->|<\/?[a-zA-Z0-9-]+|\/?>|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b[a-zA-Z-]+(?==))/g;
    let out = "";
    let last = 0;
    let m: RegExpExecArray | null = tokenRegex.exec(code);
    while (m !== null) {
      if (m.index > last) out += escapeHtml(code.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith("<!--")) {
        out += `<span class="text-slate-500">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith("<") || tok === ">" || tok === "/>") {
        out += `<span class="text-cyan-400">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith('"') || tok.startsWith("'")) {
        out += `<span class="text-emerald-300">${escapeHtml(tok)}</span>`;
      } else {
        out += `<span class="text-violet-300">${escapeHtml(tok)}</span>`;
      }
      last = m.index + tok.length;
      m = tokenRegex.exec(code);
    }
    if (last < code.length) out += escapeHtml(code.slice(last));
    return out;
  }

  if (kind === "css") {
    const tokenRegex =
      /(\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#[0-9a-fA-F]{3,8}\b|[.#]?[a-zA-Z_-][a-zA-Z0-9_-]*(?=\s*\{)|[a-zA-Z-]+(?=\s*:)|\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|dvh|%|s|ms)?\b)/g;
    let out = "";
    let last = 0;
    let m: RegExpExecArray | null = tokenRegex.exec(code);
    while (m !== null) {
      if (m.index > last) out += escapeHtml(code.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith("/*")) {
        out += `<span class="text-slate-500">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith('"') || tok.startsWith("'")) {
        out += `<span class="text-emerald-300">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith("#") && /^#[0-9a-fA-F]{3,8}$/.test(tok)) {
        out += `<span class="text-amber-300">${escapeHtml(tok)}</span>`;
      } else if (/^\d/.test(tok)) {
        out += `<span class="text-amber-300">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith(".") || tok.startsWith("#")) {
        out += `<span class="text-cyan-300">${escapeHtml(tok)}</span>`;
      } else {
        out += `<span class="text-sky-300">${escapeHtml(tok)}</span>`;
      }
      last = m.index + tok.length;
      m = tokenRegex.exec(code);
    }
    if (last < code.length) out += escapeHtml(code.slice(last));
    return out;
  }

  if (kind === "json") {
    const tokenRegex =
      /("(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?\b)/g;
    let out = "";
    let last = 0;
    let m: RegExpExecArray | null = tokenRegex.exec(code);
    while (m !== null) {
      if (m.index > last) out += escapeHtml(code.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith('"')) {
        const after = code.slice(m.index + tok.length);
        const cls = /^\s*:/.test(after) ? "text-cyan-300" : "text-emerald-300";
        out += `<span class="${cls}">${escapeHtml(tok)}</span>`;
      } else if (tok === "true" || tok === "false" || tok === "null") {
        out += `<span class="text-violet-300">${escapeHtml(tok)}</span>`;
      } else {
        out += `<span class="text-amber-300">${escapeHtml(tok)}</span>`;
      }
      last = m.index + tok.length;
      m = tokenRegex.exec(code);
    }
    if (last < code.length) out += escapeHtml(code.slice(last));
    return out;
  }

  const kwRegex = KEYWORD_MAP[kind];
  const commentPart =
    kind === "python"
      ? "#[^\\n]*"
      : kind === "php"
        ? "(?://[^\\n]*|#[^\\n]*|/\\*[\\s\\S]*?\\*/)"
        : "(?://[^\\n]*|/\\*[\\s\\S]*?\\*/)";
  const combinedRegex = new RegExp(
    `(${commentPart}|"(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|\`(?:\\\\.|[^\`\\\\])*\`|\\$[a-zA-Z_][a-zA-Z0-9_]*|\\b\\d+(?:\\.\\d+)?\\b|\\b[a-zA-Z_][a-zA-Z0-9_]*\\b)`,
    "g",
  );

  let out = "";
  let last = 0;
  let m: RegExpExecArray | null = combinedRegex.exec(code);
  while (m !== null) {
    if (m.index > last) out += escapeHtml(code.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("//") || tok.startsWith("/*") || (kind !== "cpp" && tok.startsWith("#"))) {
      out += `<span class="text-slate-500">${escapeHtml(tok)}</span>`;
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith("`")) {
      out += `<span class="text-emerald-300">${escapeHtml(tok)}</span>`;
    } else if (tok.startsWith("$")) {
      out += `<span class="text-cyan-300">${escapeHtml(tok)}</span>`;
    } else if (/^\d/.test(tok)) {
      out += `<span class="text-amber-300">${escapeHtml(tok)}</span>`;
    } else if (kwRegex.test(tok)) {
      out += `<span class="text-violet-300">${escapeHtml(tok)}</span>`;
    } else {
      out += escapeHtml(tok);
    }
    last = m.index + tok.length;
    m = combinedRegex.exec(code);
  }
  if (last < code.length) out += escapeHtml(code.slice(last));
  return out;
}
